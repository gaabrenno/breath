// Fim da página: o anel grande enche até 100% uma vez, quando a seção aparece.
// Momento raro (uma vez por visita), então cabe uma animação mais longa.
import {setRing} from './anel.js';
import {levelColor} from './sim.js';

function init() {
    const ring = document.querySelector('.fim-ring .ring');
    if (!ring || matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window))
        return; // fica cheio, como no HTML
    setRing(ring, 0);
    ring.querySelector('.ring-num').textContent = '0';
    const io = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting))
            return;
        io.disconnect();
        ring.classList.add('filling');
        requestAnimationFrame(() => setRing(ring, 100));
        // O número acompanha o arco (mesma curva, mesma duração).
        const num = ring.querySelector('.ring-num'), arc = ring.querySelector('.ring-arc'), t0 = performance.now(), DUR = 1400;
        const ease = t => 1 - Math.pow(1 - t, 4);
        const tick = now => {
            const t = Math.min(1, (now - t0) / DUR);
            const v = Math.round(100 * ease(t));
            num.textContent = String(v);
            arc.style.stroke = levelColor(v); // passa por azul, amarelo e vermelho, como o app
            if (t < 1)
                requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    }, {threshold: 0.6});
    io.observe(ring);
}

if (typeof document !== 'undefined')
    init();
