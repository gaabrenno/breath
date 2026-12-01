// Terminal simulado do topo: a pessoa "usa o Claude" e vê o Breath trabalhar.
import {createSim, sendPrompt, advance, resetSession, forecast, formatHM, promptCost} from './sim.js';
import {setRing} from './anel.js';

const PROMPTS = [
    'refatore o módulo de pagamentos',
    'escreva os testes do checkout',
    'por que esse teste só quebra no CI?',
    'migre o schema do banco',
    'revise este PR inteiro',
    'ache o vazamento de memória no worker',
    'converta o projeto para TypeScript',
    'otimize essa query que leva 9 segundos',
    'gere a documentação da API',
    'explique esse regex',
];
const MAX_LINES = 7;
const TOAST_MS = 3200;

function init() {
    const root = document.getElementById('playground');
    const term = root?.querySelector('.term');
    if (!term)
        return;
    const log = term.querySelector('.term-log');
    const [ring5, ringW] = term.querySelectorAll('.tray .ring');
    const pred = term.querySelector('.tray-text');
    const toast = term.querySelector('.term-toast');
    const toastPct = toast?.querySelector('[data-toast-pct]');

    // Uma sessão já em andamento (começou há 2h), para a previsão fazer sentido logo no primeiro prompt.
    const now = Date.now();
    let sim = {...createSim(now - 120 * 60_000, 64), nowMs: now, session: 42};
    let next = 0, toastTimer = 0;

    function line(parts) {
        const div = document.createElement('div');
        for (const [cls, text] of parts) {
            const el = cls ? document.createElement(cls === 'b' ? 'b' : 'span') : document.createTextNode(text);
            if (cls) {
                if (cls !== 'b')
                    el.className = cls;
                el.textContent = text;
            }
            div.append(el);
        }
        log.append(div);
        while (log.children.length > MAX_LINES)
            log.firstElementChild.remove();
    }

    function render() {
        setRing(ring5, sim.session);
        setRing(ringW, sim.week);
        const f = forecast(sim), reset = formatHM(f.resetMs);
        const text = {
            calm: ['Tranquilo. Sessão reseta às ', reset],
            watch: ['Atenção, mas dá até o reset das ', reset],
            runout: ['Nesse ritmo, acaba às ', f.atMs && formatHM(f.atMs), ', antes do reset'],
            exhausted: ['Sessão esgotada. Volta às ', reset],
        }[f.kind];
        pred.replaceChildren(text[0], Object.assign(document.createElement('b'), {textContent: text[1]}), text[2] ?? '');
    }

    function showToast() {
        if (!toast)
            return;
        if (toastPct)
            toastPct.textContent = String(Math.round(sim.session));
        toast.setAttribute('data-show', '');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.removeAttribute('data-show'), TOAST_MS);
    }

    const actions = {
        send() {
            const cost = promptCost(Math.random());
            const r = sendPrompt(sim, cost);
            if (!r.accepted) {
                line([['term-err', '✕ limite da sessão atingido. Volta às ' + formatHM(forecast(sim).resetMs)]]);
                return;
            }
            sim = r.sim;
            if (r.renewed) {
                toast?.removeAttribute('data-show');
                line([['', '↺ '], ['b', 'janela de 5h renovada']]);
            }
            line([['', '› '], ['b', 'claude'], ['', ` "${PROMPTS[next++ % PROMPTS.length]}" `], ['term-cost', `+${cost}%`]]);
            render();
            if (r.notify)
                showToast();
        },
        hour() {
            const before = sim.startMs;
            sim = advance(sim, 60);
            line([['term-dim', `… uma hora depois, ${formatHM(sim.nowMs)}`]]);
            if (sim.startMs !== before)
                line([['', '↺ '], ['b', 'janela de 5h renovada']]);
            render();
        },
        reset() {
            sim = resetSession(sim);
            toast?.removeAttribute('data-show');
            line([['', '↺ '], ['b', 'janela de 5h renovada']]);
            render();
        },
    };

    for (const btn of term.querySelectorAll('[data-act]'))
        btn.addEventListener('click', () => actions[btn.dataset.act]());
    term.addEventListener('keydown', e => {
        if (e.key === 'Enter' && e.target === term) {
            e.preventDefault();
            actions.send();
        }
    });
    render();
}

if (typeof document !== 'undefined')
    init();
