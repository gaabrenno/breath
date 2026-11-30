// Preferências do Windows em %LOCALAPPDATA%\Breath\prefs.json (objeto JSON livre)
// e a regra do autostart: liga uma vez, na primeira execução, e nunca mais.
// Toda gravação passa por `updatePrefs`, numa fila única: dois "lê, muda,
// grava" ao mesmo tempo (autostart, fixar, atualizado) não perdem chaves.

/** @typedef {(cmd: string, args?: object) => Promise<any>} Invoke */

const NAME = 'prefs.json';

/**
 * Lê prefs.json. Arquivo ausente, JSON inválido ou não-objeto viram `{}`;
 * erro de leitura (E/S) propaga, para quem chama não sobrescrever o arquivo.
 * @param {Invoke} invoke
 */
export async function loadPrefs(invoke) {
    const text = await invoke('data_load', {name: NAME});
    if (text === null)
        return {};
    try {
        const prefs = JSON.parse(text);
        return prefs && typeof prefs === 'object' && !Array.isArray(prefs) ? prefs : {};
    } catch {
        return {};
    }
}

/**
 * @param {Invoke} invoke
 * @param {object} prefs
 */
export async function savePrefs(invoke, prefs) {
    await invoke('data_save', {name: NAME, text: JSON.stringify(prefs)});
}

/** Fim da fila de `updatePrefs` (nunca rejeita). */
let queue = Promise.resolve();

/**
 * Lê prefs.json, chama `fn(prefs)` e grava o que ela devolver; `null` ou
 * `undefined` = não grava. Uma chamada por vez, na ordem de chegada. Se `fn`
 * (ou a leitura) falhar, nada é gravado, o erro volta para quem chamou e a
 * fila segue.
 * @param {Invoke} invoke
 * @param {(prefs: object) => object|null|undefined|Promise<object|null|undefined>} fn
 * @returns {Promise<object>} as prefs depois da mudança
 */
export function updatePrefs(invoke, fn) {
    const run = queue.then(async () => {
        const prefs = await loadPrefs(invoke);
        const next = await fn(prefs);
        if (next === null || next === undefined)
            return prefs;
        await savePrefs(invoke, next);
        return next;
    });
    queue = run.catch(() => {});
    return run;
}

/**
 * Na primeira execução (`autostartSet` ausente) liga o início com o Windows e
 * grava `autostartSet: true`. Depois disso nunca religa: se o usuário desligar
 * no Gerenciador de Tarefas, fica desligado. Se ligar falhar, não grava, e a
 * próxima abertura tenta de novo.
 * @param {Invoke} invoke
 * @returns {Promise<boolean>} true se ligou agora
 */
export async function ensureAutostart(invoke) {
    let enabled = false;
    await updatePrefs(invoke, async prefs => {
        if ('autostartSet' in prefs)
            return null;
        await invoke('autostart_enable');
        enabled = true;
        return {...prefs, autostartSet: true};
    });
    return enabled;
}
