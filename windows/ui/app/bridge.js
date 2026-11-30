// Adaptadores do núcleo para o Windows: chamam os comandos Rust via `invoke`
// (no lugar de api.js, store.js e logscan.js, que usam Gio/Soup no Linux).
import {ApiError} from '../../../extension/lib/errors.js';
import {normalizeState, serializeState} from '../../../extension/lib/statecodec.js';
import {parseRecords, sumRecords} from '../../../extension/lib/tokens.js';

/** @typedef {(cmd: string, args?: object) => Promise<any>} Invoke */

/**
 * @param {Invoke} invoke
 * @returns {Promise<string>} conteúdo de ~/.claude/.credentials.json
 */
export function readCredentialsVia(invoke) {
    return invoke('read_credentials');
}

/**
 * @param {Invoke} invoke
 * @param {string} token
 * @returns {Promise<object>} JSON da API de uso
 */
export async function fetchUsageVia(invoke, token) {
    let res;
    try {
        res = await invoke('fetch_usage', {token});
    } catch (e) {
        // O erro vem do Rust como texto livre: nunca deixa o token passar adiante.
        const raw = String(e?.message ?? e);
        const msg = token ? raw.split(token).join('***') : raw;
        throw new Error(`fetch_usage falhou: ${msg}`);
    }
    if (res.status !== 200)
        throw new ApiError(res.status);
    return JSON.parse(res.body);
}

/** Estado persistido via data_load/data_save (%LOCALAPPDATA%\Breath\<name>). */
export class WinStore {
    /**
     * @param {Invoke} invoke
     * @param {string} [name='state.json']
     */
    constructor(invoke, name = 'state.json') {
        this._invoke = invoke;
        this._name = name;
    }

    async load() {
        try {
            const text = await this._invoke('data_load', {name: this._name});
            return normalizeState(text === null ? null : JSON.parse(text));
        } catch {
            return normalizeState(null);
        }
    }

    async save(state) {
        await this._invoke('data_save', {name: this._name, text: serializeState(state)});
    }
}

/**
 * Soma tokens dos logs do Claude Code. O Rust devolve só os bytes novos de cada
 * arquivo; aqui fica o cache de registros por caminho (paridade com logscan.js).
 */
export class WinLogScanner {
    /** @param {Invoke} invoke */
    constructor(invoke) {
        this._invoke = invoke;
        /** @type {Map<string, object[]>} */
        this._cache = new Map();
        /** @type {Promise<unknown>|null} */
        this._resetDone = null;
    }

    /**
     * Zera os offsets do Rust uma vez, antes da primeira leitura: depois de um
     * reload da WebView o cache daqui recomeça vazio e precisa receber tudo de novo.
     */
    _ensureReset() {
        if (!this._resetDone) {
            this._resetDone = this._invoke('logs_reset').catch(e => {
                this._resetDone = null;
                throw e;
            });
        }
        return this._resetDone;
    }

    async countTokens(fromMs, toMs, mtimeFloorMs = fromMs) {
        await this._ensureReset();
        const batch = await this._invoke('logs_read', {mtimeFloorMs});
        for (const {path, reset, text} of batch.chunks) {
            const fresh = parseRecords(text);
            const prev = reset ? [] : this._cache.get(path) ?? [];
            this._cache.set(path, prev.concat(fresh));
        }
        const alive = new Set(batch.alive);
        for (const path of [...this._cache.keys()]) {
            if (!alive.has(path))
                this._cache.delete(path);
        }
        const seen = new Set();
        let total = 0;
        for (const path of batch.active) {
            const records = this._cache.get(path);
            if (records)
                total += sumRecords(records, fromMs, toMs, seen);
        }
        return total;
    }
}
