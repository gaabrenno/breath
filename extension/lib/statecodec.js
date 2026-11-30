export const MAX_NOTIFIED = 20;

/**
 * Normaliza o estado lido do disco, com fallbacks para valores ausentes ou inválidos.
 * @param {unknown} raw
 * @returns {import('./estimate.js').State}
 */
export function normalizeState(raw) {
    return {
        official: raw?.official ?? null,
        notified: Array.isArray(raw?.notified) ? raw.notified : [],
    };
}

/**
 * Serializa o estado para JSON, mantendo só as últimas MAX_NOTIFIED notificações.
 * @param {import('./estimate.js').State} state
 * @returns {string}
 */
export function serializeState(state) {
    return JSON.stringify({official: state.official, notified: state.notified.slice(-MAX_NOTIFIED)});
}
