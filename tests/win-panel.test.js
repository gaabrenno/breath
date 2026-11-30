// Textos, anéis, painel e regra de fixar do Windows (JS puro). Rodar com TZ=America/Sao_Paulo.
import {assert, assertEq} from './assert.js';
import {EMPTY_VIEW, popupModel} from '../linux/text.js';
import {MESSAGES, t} from '../windows/ui/app/i18n.js';
import {ringsPayload, TOOLTIP_MAX} from '../windows/ui/app/rings.js';
import {escapeHtml, panelHtml} from '../windows/ui/app/panel.js';
import {PIN_REPEAT_MS, pinPromptDue, takeJustUpdated} from '../windows/ui/app/pin.js';

const now = Date.parse('2026-11-25T17:32:00-03:00');
const reset = Date.parse('2026-11-25T20:00:00-03:00');
const rd = (pct, source = 'official') => ({pct, resetsAt: reset, source, ageMs: 0, deltaPct: 0});
const view = (s, w, extra = {}) => ({plan: 'max', session: s, weekly: w, weeklyOpus: null, weeklySonnet: null,
    fetchedAt: now - 60e3, ...extra});

export default {
    't troca variáveis': () =>
        assertEq(t('update.done', {version: '1.3.0'}), 'Breath atualizado para a versão 1.3.0'),
    't chave ausente devolve a chave': () => assertEq(t('x.y'), 'x.y'),
    't textos fixos': () => {
        assertEq(t('menu.refresh'), 'Atualizar agora');
        assertEq(t('menu.pin'), 'Fixar na barra…');
        assertEq(t('pin.body'),
            'Fixe os anéis na barra para vê-los sempre. Ligue "Breath · Sessão" e "Breath · Semana".');
        assertEq(Object.keys(MESSAGES['pt-BR']).length, 13);
    },

    'anéis sem dados': () => {
        const p = ringsPayload(EMPTY_VIEW, now);
        for (const r of [p.session, p.weekly]) {
            assertEq(r.pct, null);
            assertEq(r.color, '#888888');
            assertEq(r.approx, false);
        }
    },
    'anel oficial em 92 é vermelho e exato': () => {
        const p = ringsPayload(view(rd(92), rd(10)), now);
        assertEq(p.session.pct, 92);
        assertEq(p.session.color, '#e5484d');
        assertEq(p.session.approx, false);
        assertEq(p.weekly.color, '#3b8eea');
    },
    'anel estimado ou antigo é aproximado': () => {
        const p = ringsPayload(view(rd(50, 'estimate'), rd(60, 'stale')), now);
        assertEq(p.session.approx, true);
        assertEq(p.weekly.approx, true);
    },
    'tooltip do anel cabe no limite': () => {
        const p = ringsPayload(view(rd(42), rd(67)), now);
        assertEq(TOOLTIP_MAX, 127);
        assertEq(p.session.tooltip,
            'Breath · Sessão\nSessão de 5h: 42%\nSessão 42% · Semanal 67%\nClique para ver os detalhes');
        assert(p.weekly.tooltip.startsWith('Breath · Semana\nSemanal: 67%\n'), p.weekly.tooltip);
        for (const r of [p.session, p.weekly])
            assert(r.tooltip.length <= TOOLTIP_MAX, `tooltip com ${r.tooltip.length}`);
    },

    'tooltip começa pelo nome do anel mesmo sem dados ou cortado': () => {
        const p = ringsPayload(EMPTY_VIEW, now);
        assert(p.session.tooltip.startsWith(`${t('ring.session')}\n`), p.session.tooltip);
        assert(p.weekly.tooltip.startsWith(`${t('ring.weekly')}\n`), p.weekly.tooltip);
        const long = view(rd(42, 'stale'), rd(67, 'estimate'), {weeklyOpus: rd(80), weeklySonnet: rd(90)});
        for (const r of Object.values(ringsPayload(long, now))) {
            assert(r.tooltip.length <= TOOLTIP_MAX, `tooltip com ${r.tooltip.length}`);
            assert(r.tooltip.startsWith('Breath · '), r.tooltip);
        }
    },

    'escapeHtml': () => assertEq(escapeHtml(`<b>&"'`), '&lt;b&gt;&amp;&quot;&#39;'),
    'painel escapa todo texto': () => {
        const m = popupModel(view(rd(42), rd(67)), now);
        m.title = 'X <b>&"';
        m.footer = '<script>';
        const html = panelHtml(m, t, {loggedOut: false});
        assert(html.includes('&lt;b&gt;&amp;&quot;'), html);
        assert(!html.includes('<b>'), 'sem <b> cru');
        assert(!html.includes('<script>'), 'sem <script> cru');
    },
    'painel com dados tem linhas, barras e botões': () => {
        const m = popupModel(view(rd(42), rd(80, 'estimate')), now);
        const html = panelHtml(m, t, {loggedOut: false});
        assert(html.includes('data-action="refresh"'), 'refresh');
        assert(html.includes('data-action="usage"'), 'usage');
        assert(html.includes('Limites do Claude · Plano Max'), 'título');
        assert(html.includes('width:42%'), 'barra da sessão');
        assert(html.includes('#f5c542'), 'cor da semanal');
        assertEq((html.match(/class="row dim"/g) ?? []).length, 1);
        assert(!html.includes(t('panel.login')), 'sem frase de login');
    },
    'painel com aviso traz a classe do nível': () => {
        const m = popupModel(view(rd(95), rd(10)), now);
        const html = panelHtml(m, t, {loggedOut: false});
        assert(html.includes(`warning warning-${m.warning.level}`), html);
    },
    'painel deslogado mostra a frase de login': () => {
        const html = panelHtml(popupModel(EMPTY_VIEW, now), t, {loggedOut: true});
        assert(html.includes('Faça login no Claude Code para ver seus limites.'), html);
    },

    'fixar: nunca': () =>
        assertEq(pinPromptDue({pinNever: true}, now, true), false),
    'fixar: primeira vez': () => {
        assertEq(pinPromptDue({}, now, null), true);
        assertEq(pinPromptDue({pinFirstShown: false, pinLastShownMs: null}, now, false), true);
    },
    'fixar: repete se escondido há uma semana': () => {
        const prefs = {pinFirstShown: true, pinLastShownMs: now - PIN_REPEAT_MS};
        assertEq(PIN_REPEAT_MS, 7 * 24 * 3600e3);
        assertEq(pinPromptDue(prefs, now, true), true);
        assertEq(pinPromptDue({...prefs, pinLastShownMs: now - PIN_REPEAT_MS - 1}, now, true), true);
        assertEq(pinPromptDue({...prefs, pinLastShownMs: now - PIN_REPEAT_MS + 1}, now, true), false);
    },
    'fixar: não repete se visível ou desconhecido': () => {
        const prefs = {pinFirstShown: true, pinLastShownMs: now - 30 * PIN_REPEAT_MS};
        assertEq(pinPromptDue(prefs, now, false), false);
        assertEq(pinPromptDue(prefs, now, null), false);
    },

    'justUpdated: ausente não muda nada': () => {
        const prefs = {pinNever: true};
        const r = takeJustUpdated(prefs, '1.4.0');
        assertEq(r.version, null);
        assert(r.prefs === prefs, 'mesmo objeto');
    },
    'justUpdated: devolve a versão e remove a chave': () => {
        const prefs = {autostartSet: true, justUpdated: '1.4.0'};
        assertEq(takeJustUpdated(prefs, '1.4.0'), {version: '1.4.0', prefs: {autostartSet: true}});
        assertEq(takeJustUpdated(prefs), {version: '1.4.0', prefs: {autostartSet: true}});
        assertEq(prefs.justUpdated, '1.4.0'); // não muta a entrada
    },
    'justUpdated: versão diferente da atual ou inválida só remove': () => {
        assertEq(takeJustUpdated({justUpdated: '1.4.0'}, '1.3.0'), {version: null, prefs: {}});
        assertEq(takeJustUpdated({justUpdated: 7}), {version: null, prefs: {}});
        assertEq(takeJustUpdated({justUpdated: ''}), {version: null, prefs: {}});
    },
};
