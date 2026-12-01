// Atualiza um anel <svg class="ring"> (arco com pathLength 100) direto no elemento.
import {levelColor} from './sim.js';

export function setRing(svg, pct) {
    const v = Math.max(0, Math.min(100, pct));
    const arc = svg.querySelector('.ring-arc'), num = svg.querySelector('.ring-num');
    arc.style.strokeDashoffset = String(100 - v);
    arc.style.stroke = levelColor(v);
    if (num)
        num.textContent = String(Math.round(v));
}
