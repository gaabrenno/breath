// Lógica do playground do site: uma sessão simulada do Claude, com as mesmas
// faixas de cor e o mesmo aviso de 90% do app. Puro: não toca no DOM.

export const SESSION_MS = 5 * 3600_000;
const MIN = 60_000;
const MIN_BASE_MS = 20 * MIN; // base mínima do ritmo, para o começo da janela não exagerar

/** Cor do nível, igual a extension/lib/thresholds.js: amarelo a partir de 75, vermelho a partir de 90. */
export function levelColor(pct) {
    if (pct >= 90)
        return '#e5484d';
    if (pct >= 75)
        return '#f5c542';
    return '#3b8eea';
}

/** Custo de um prompt, em pontos percentuais da sessão (6 a 13). `rand` em [0, 1). */
export function promptCost(rand) {
    return 6 + Math.floor(rand * 8);
}

export function createSim(nowMs, week = 36) {
    return {session: 0, week, startMs: nowMs, nowMs, warned: false};
}

/** Avança o relógio; passando das 5h, a janela se renova (a semana continua). */
export function advance(sim, minutes) {
    const nowMs = sim.nowMs + minutes * MIN;
    if (nowMs - sim.startMs >= SESSION_MS)
        return {...sim, nowMs, session: 0, warned: false, startMs: nowMs};
    return {...sim, nowMs};
}

export function resetSession(sim) {
    return {...sim, session: 0, warned: false, startMs: sim.nowMs};
}

/** Um prompt: gasta `cost` da sessão e um sexto disso da semana. O aviso sai uma vez por janela.
 *  `renewed` diz se o tempo do prompt passou das 5h e a janela se renovou antes dele. */
export function sendPrompt(sim, cost, minutes = 7) {
    if (sim.session >= 100)
        return {sim, accepted: false, notify: false, renewed: false};
    const s = advance(sim, minutes);
    const renewed = s.startMs !== sim.startMs;
    const session = Math.min(100, s.session + cost);
    const week = Math.min(100, s.week + cost / 6);
    const notify = session >= 90 && !s.warned;
    return {sim: {...s, session, week, warned: s.warned || notify}, accepted: true, notify, renewed};
}

/** Previsão no estilo do app: tranquilo, atenção, acaba antes do reset ou esgotada. */
export function forecast(sim) {
    const resetMs = sim.startMs + SESSION_MS;
    if (sim.session >= 100)
        return {kind: 'exhausted', resetMs};
    const rate = sim.session / Math.max(MIN_BASE_MS, sim.nowMs - sim.startMs);
    if (sim.session > 25 && rate > 0) {
        const atMs = sim.nowMs + (100 - sim.session) / rate;
        if (atMs < resetMs)
            return {kind: 'runout', atMs, resetMs};
    }
    return {kind: sim.session > 50 ? 'watch' : 'calm', resetMs};
}

/** 'HH:MM' na hora local. */
export function formatHM(ms) {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
