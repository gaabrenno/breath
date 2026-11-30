// Preferências do Windows em %LOCALAPPDATA%\Breath\prefs.json (objeto JSON livre)
// e a regra do autostart: liga uma vez, na primeira execução, e nunca mais.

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

/**
 * Na primeira execução (`autostartSet` ausente) liga o início com o Windows e
 * grava `autostartSet: true`. Depois disso nunca religa: se o usuário desligar
 * no Gerenciador de Tarefas, fica desligado. Se ligar falhar, não grava, e a
 * próxima abertura tenta de novo.
 * @param {Invoke} invoke
 * @returns {Promise<boolean>} true se ligou agora
 */
export async function ensureAutostart(invoke) {
    const prefs = await loadPrefs(invoke);
    if ('autostartSet' in prefs)
        return false;
    await invoke('autostart_enable');
    await savePrefs(invoke, {...prefs, autostartSet: true});
    return true;
}
