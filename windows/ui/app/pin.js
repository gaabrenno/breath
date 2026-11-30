// Quando lembrar de fixar os anéis na barra de tarefas.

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
