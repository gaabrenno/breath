import {assert, assertEq} from './assert.js';
import {colorFor} from '../extension/lib/thresholds.js';
import {SESSION_MS, levelColor, promptCost, createSim, sendPrompt, advance, resetSession, forecast, formatHM}
    from '../site/sim.js';

const T = new Date(2026, 11, 1, 14, 0).getTime();
const MIN = 60_000;
const withSession = (session, minutesAgo = 0) =>
    ({...createSim(T), session, startMs: T - minutesAgo * MIN});

export default {
    'cores iguais às do app': () => {
        for (const p of [0, 50, 74, 74.9, 75, 89, 90, 100])
            assertEq(levelColor(p), colorFor(p), `pct ${p}`);
    },
    'custo entre 6 e 13': () => {
        assertEq(promptCost(0), 6);
        assertEq(promptCost(0.999), 13);
    },
    'sessão nova começa vazia e com a semana informada': () => {
        assertEq(createSim(T), {session: 0, week: 36, startMs: T, nowMs: T, warned: false});
        assertEq(createSim(T, 50).week, 50);
    },
    'prompt soma na sessão e um sexto na semana': () => {
        const {sim, accepted, notify} = sendPrompt(createSim(T), 12);
        assertEq([accepted, notify], [true, false]);
        assertEq(sim.session, 12);
        assertEq(sim.week, 38);
        assertEq(sim.nowMs, T + 7 * MIN);
    },
    'nunca passa de 100': () => {
        const {sim} = sendPrompt({...withSession(95), week: 99.5, warned: true}, 13);
        assertEq([sim.session, sim.week], [100, 100]);
    },
    'prompt com sessão esgotada é recusado': () => {
        const before = withSession(100);
        const r = sendPrompt(before, 9);
        assertEq(r.accepted, false);
        assertEq(r.notify, false);
        assertEq(r.renewed, false);
        assertEq(r.sim, before);
    },
    'aviso de 90% uma vez por janela': () => {
        let r = sendPrompt(withSession(85), 6);
        assertEq([r.sim.session, r.notify, r.sim.warned], [91, true, true]);
        r = sendPrompt(r.sim, 6);
        assertEq(r.notify, false);
        const fresh = resetSession(r.sim);
        assertEq([fresh.session, fresh.warned, fresh.startMs], [0, false, fresh.nowMs]);
        r = sendPrompt({...fresh, session: 85}, 6);
        assertEq(r.notify, true);
    },
    '+1 hora além das 5h renova a janela': () => {
        const s = {...withSession(70, 290), week: 50, warned: true};
        const next = advance(s, 60);
        assertEq(next.nowMs, T + 60 * MIN);
        assertEq([next.session, next.warned, next.startMs, next.week], [0, false, next.nowMs, 50]);
    },
    'prompt que cruza as 5h avisa que a janela renovou': () => {
        const s = {...withSession(70, 296), warned: true};
        const r = sendPrompt(s, 8);
        assertEq(r.renewed, true);
        assertEq([r.sim.session, r.sim.warned], [8, false]);
        assertEq(sendPrompt(withSession(10, 30), 8).renewed, false);
    },
    'avançar dentro da janela não mexe no uso': () => {
        const next = advance(withSession(40, 30), 60);
        assertEq([next.session, next.startMs], [40, T - 30 * MIN]);
    },
    'previsão': () => {
        assertEq(forecast(withSession(10, 30)).kind, 'calm');
        assertEq(forecast(withSession(60, 240)).kind, 'watch');
        const run = forecast(withSession(60, 30));
        assertEq(run.kind, 'runout');
        assert(run.atMs > T && run.atMs < run.resetMs, 'acaba antes do reset');
        assertEq(forecast(withSession(100, 30)).kind, 'exhausted');
        assertEq(forecast(withSession(10, 30)).resetMs, T - 30 * MIN + SESSION_MS);
    },
    'previsão no começo da janela não explode': () => {
        const f = forecast(withSession(30, 0));
        assert(f.kind === 'runout' && Number.isFinite(f.atMs), 'usa no mínimo 20 min de base');
    },
    'formatHM': () => assertEq(formatHM(new Date(2026, 0, 1, 9, 5).getTime()), '09:05'),
};
