// Capítulo "Seu fôlego, sempre à vista": a rolagem gasta o anel grande e
// explica cada estado. chapterAt é puro; o resto só roda no navegador.
import {setRing} from './anel.js';

const STAGES = [
    {from: 0, to: 70},   // azul
    {from: 75, to: 88},  // amarelo
    {from: 90, to: 100}, // vermelho
];

/** Etapa (1 a 3) e preenchimento do anel para um progresso de 0 a 1 da seção. */
export function chapterAt(progress) {
    const p = Math.min(1, Math.max(0, Number(progress) || 0));
    const i = Math.min(2, Math.floor(p * 3));
    const local = p * 3 - i; // 0..1 dentro da etapa
    const {from, to} = STAGES[i];
    return {stage: i + 1, pct: from + (to - from) * Math.min(1, local)};
}

function init() {
    const section = document.getElementById('como-funciona');
    const track = section?.querySelector('.chapter-track');
    const ring = section?.querySelector('.chapter-ring .ring');
    if (!track || !ring)
        return;
    // Mesma condição do CSS: com menos movimento ou tela baixa, o capítulo é estático (cartões).
    const reduce = matchMedia('(prefers-reduced-motion: reduce), (max-height: 599px)');
    const steps = [...section.querySelectorAll('[data-step]')];
    const counter = section.querySelector('.chapter-count');
    const toast = section.querySelector('.chapter-toast');
    let stage = 0, ticking = false;

    function update() {
        ticking = false;
        if (reduce.matches)
            return;
        const rect = track.getBoundingClientRect();
        const span = track.offsetHeight - innerHeight;
        const {stage: s, pct} = chapterAt(span > 0 ? -rect.top / span : 0);
        if (s !== stage) {
            // Salto entre etapas: o anel anda com a transição dele; dentro da etapa, segue a rolagem.
            ring.classList.add('jump');
            clearTimeout(ring._t);
            ring._t = setTimeout(() => ring.classList.remove('jump'), 500);
            stage = s;
            for (const el of steps)
                el.classList.toggle('is-active', Number(el.dataset.step) === s);
            if (counter)
                counter.textContent = `${s} de 3`;
            if (toast)
                toast.toggleAttribute('data-show', s === 3);
        }
        setRing(ring, pct);
    }
    const queue = () => {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(update);
        }
    };
    addEventListener('scroll', queue, {passive: true});
    addEventListener('resize', queue);
    reduce.addEventListener?.('change', queue);
    section.classList.add('is-live');
    update();
}

if (typeof document !== 'undefined')
    init();
