// "Funciona onde você trabalha": abas com a barra de cada ambiente.
import {currentOs, envChoice} from './sistema.js';

function init() {
    const tabs = [...document.querySelectorAll('[data-env]')];
    const stage = document.querySelector('.env-stage');
    if (!tabs.length || !stage)
        return;

    function select(env, {focus = false, instant = false} = {}) {
        // Troca por teclado não anima (é repetida e precisa ser imediata).
        stage.classList.toggle('instant', instant);
        for (const t of tabs) {
            const on = t.dataset.env === env;
            t.setAttribute('aria-selected', String(on));
            t.tabIndex = on ? 0 : -1;
            const panel = document.getElementById(t.getAttribute('aria-controls'));
            panel.hidden = false; // os painéis ficam empilhados; a visibilidade vem do CSS
            panel.classList.toggle('is-active', on);
            panel.inert = !on;
            if (on && focus)
                t.focus();
        }
    }

    for (const t of tabs) {
        t.addEventListener('click', () => select(t.dataset.env));
        t.addEventListener('keydown', e => {
            const i = tabs.indexOf(t);
            const to = {ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1}[e.key];
            if (to === undefined)
                return;
            e.preventDefault();
            select(tabs[(to + tabs.length) % tabs.length].dataset.env, {focus: true, instant: true});
        });
    }
    stage.classList.add('is-live');
    select(envChoice(currentOs()), {instant: true});
}

if (typeof document !== 'undefined')
    init();
