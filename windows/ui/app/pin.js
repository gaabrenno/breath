// Quando lembrar de fixar os anéis na barra de tarefas, e o aviso de "atualizado".
import {updatePrefs} from './prefs.js';

/** Repete o lembrete após uma semana com os anéis escondidos. */
export const PIN_REPEAT_MS = 7 * 24 * 3600e3;

/**
 * @param {{pinFirstShown?: boolean, pinLastShownMs?: number|null, pinNever?: boolean}} prefs
 * @param {number} nowMs
 * @param {boolean|null} hidden anéis escondidos no estouro da bandeja; null = desconhecido
 */
export function pinPromptDue(prefs, nowMs, hidden) {
    if (prefs.pinNever)
        return false;
    if (!prefs.pinFirstShown)
        return true;
    if (hidden !== true || typeof prefs.pinLastShownMs !== 'number')
        return false;
    return nowMs - prefs.pinLastShownMs >= PIN_REPEAT_MS;
}

/**
 * Tira `justUpdated` das prefs (gravado pelo Rust antes de reiniciar na
 * atualização). `version` só vem quando é texto não vazio e, se
 * `currentVersion` for dada, igual a ela: um instalador cancelado não vira
 * aviso falso. Sem a chave, devolve o mesmo objeto.
 * @param {object} prefs
 * @param {string} [currentVersion]
 * @returns {{version: string|null, prefs: object}}
 */
export function takeJustUpdated(prefs, currentVersion) {
    if (!('justUpdated' in prefs))
        return {version: null, prefs};
    const {justUpdated, ...rest} = prefs;
    const ok = typeof justUpdated === 'string' && justUpdated !== '' &&
        (currentVersion === undefined || justUpdated === currentVersion);
    return {version: ok ? justUpdated : null, prefs: rest};
}

/** Textos do toast de fixar (`pin_prompt`). */
export const pinTexts = t => ({
    title: t('pin.title'),
    body: t('pin.body'),
    now: t('pin.now'),
    later: t('pin.later'),
    never: t('pin.never'),
});

/**
 * Pergunta ao Rust se os anéis estão escondidos e, se for a hora
 * (`pinPromptDue`), mostra o convite e grava `pinFirstShown`/`pinLastShownMs`
 * juntos. Se o toast falhar, nada é gravado.
 * @param {{invoke: import('./prefs.js').Invoke, nowMs: number, t: Function}} deps
 * @returns {Promise<boolean>} true se mostrou
 */
export async function checkPin({invoke, nowMs, t}) {
    let hidden = null;
    try {
        const h = await invoke('rings_hidden');
        if (h === true || h === false)
            hidden = h;
    } catch {
        // desconhecido
    }
    let shown = false;
    await updatePrefs(invoke, async prefs => {
        if (!pinPromptDue(prefs, nowMs, hidden))
            return null;
        await invoke('pin_prompt', {texts: pinTexts(t)});
        shown = true;
        return {...prefs, pinFirstShown: true, pinLastShownMs: nowMs};
    });
    return shown;
}

/** "Não mostrar de novo" no toast de fixar. */
export function markPinNever(invoke) {
    return updatePrefs(invoke, prefs => ({...prefs, pinNever: true}));
}

/**
 * Na abertura: se o Rust deixou `justUpdated`, avisa por toast e remove a chave.
 * @param {{invoke: import('./prefs.js').Invoke, currentVersion?: string, t: Function}} deps
 * @returns {Promise<string|null>} a versão anunciada
 */
export async function announceUpdate({invoke, currentVersion, t}) {
    let announced = null;
    await updatePrefs(invoke, prefs => {
        const {version, prefs: next} = takeJustUpdated(prefs, currentVersion);
        if (next === prefs)
            return null;
        announced = version;
        return next;
    });
    if (announced)
        await invoke('notify', {title: t('update.done', {version: announced}), body: ''});
    return announced;
}
