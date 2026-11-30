import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {normalizeState, serializeState} from './statecodec.js';

Gio._promisify(Gio.File.prototype, 'load_contents_async');
Gio._promisify(Gio.File.prototype, 'replace_contents_bytes_async', 'replace_contents_finish');

/** Persiste o estado (último oficial, calibração, notificações) em JSON. */
export class Store {
    /** @param {string} path ex.: ~/.cache/breath/state.json */
    constructor(path) {
        this._file = Gio.File.new_for_path(path);
    }

    /** @returns {Promise<import('./estimate.js').State>} */
    async load() {
        try {
            const [bytes] = await this._file.load_contents_async(null);
            return normalizeState(JSON.parse(new TextDecoder().decode(bytes)));
        } catch {
            return normalizeState(null);
        }
    }

    /** @param {import('./estimate.js').State} state */
    async save(state) {
        const parent = this._file.get_parent();
        if (!parent.query_exists(null))
            parent.make_directory_with_parents(null);
        const bytes = new GLib.Bytes(new TextEncoder().encode(serializeState(state)));
        await this._file.replace_contents_bytes_async(bytes, null, false,
            Gio.FileCreateFlags.REPLACE_DESTINATION, null);
    }
}
