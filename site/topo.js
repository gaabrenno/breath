// Cabeçalho, topo e botões de copiar.
import {currentOs, heroChoice} from './sistema.js';
import {fetchReleases, exeUrl} from './releases.js';

const LEVEL = p => (p >= 90 ? '#e5484d' : p >= 75 ? '#f5c542' : '#3b8eea');

// O logo do cabeçalho "consome" conforme a página rola: azul, amarelo a partir de 75%, vermelho a partir de 90%.
function meter() {
    const root = document.documentElement, top = document.querySelector('.top');
    const arc = document.getElementById('live-arc'), pct = document.getElementById('pct');
    if (!top || !arc || !pct)
        return;
    const MIN = 18, MAX = 300; // graus do arco do logo (o original tem 300°)
    let ticking = false;
    function update() {
        ticking = false;
        const max = root.scrollHeight - innerHeight;
        const p = max > 0 ? Math.min(100, Math.max(0, scrollY / max * 100)) : 100;
        const color = LEVEL(p);
        arc.setAttribute('stroke-dasharray', `${(MIN + (MAX - MIN) * p / 100).toFixed(1)} 360`);
        arc.style.stroke = color;
        pct.textContent = `${Math.round(p)}%`;
        pct.style.color = color;
        top.classList.toggle('scrolled', scrollY > 8);
        root.classList.toggle('scrolled-past', scrollY > 40); // some o convite para rolar do topo
    }
    const queue = () => {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(update);
        }
    };
    addEventListener('scroll', queue, {passive: true});
    addEventListener('resize', queue);
    update();
}

// Atalho "i": vai direto para a instalação, sem animação (ação de teclado).
function shortcut() {
    addEventListener('keydown', e => {
        if (e.key !== 'i' || e.repeat || e.ctrlKey || e.metaKey || e.altKey)
            return;
        const t = e.target;
        if (t.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"], .term'))
            return;
        const target = document.getElementById('instalar');
        if (!target)
            return;
        e.preventDefault();
        target.scrollIntoView({behavior: 'instant', block: 'start'});
        document.getElementById('instalar-titulo')?.focus({preventScroll: true});
    });
}

// Linux | Windows no topo, já no sistema de quem visita.
function heroInstall() {
    const tabs = [...document.querySelectorAll('[data-hero-os]')];
    if (!tabs.length)
        return;
    const select = (os, focus = false) => {
        for (const t of tabs) {
            const on = t.dataset.heroOs === os;
            t.setAttribute('aria-selected', String(on));
            t.tabIndex = on ? 0 : -1;
            document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
            if (on && focus)
                t.focus();
        }
    };
    for (const t of tabs) {
        t.addEventListener('click', () => select(t.dataset.heroOs));
        t.addEventListener('keydown', e => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')
                return;
            e.preventDefault();
            const i = tabs.indexOf(t), next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
            select(next.dataset.heroOs, true);
        });
    }
    select(heroChoice(currentOs()));

    const exe = document.getElementById('hero-exe');
    if (exe)
        fetchReleases().then(r => {
            const url = exeUrl(r);
            if (url)
                exe.href = url;
        }).catch(() => {}); // sem API: fica o link da última release
}

// Botões "Copiar": copiam o texto do elemento indicado em data-copy.
function copyButtons() {
    for (const btn of document.querySelectorAll('[data-copy]'))
        btn.addEventListener('click', async () => {
            const label = 'Copiar';
            try {
                await navigator.clipboard.writeText(document.getElementById(btn.dataset.copy).textContent.trim());
                btn.textContent = 'Copiado';
            } catch {
                btn.textContent = 'Selecione e copie';
            }
            clearTimeout(btn._t);
            btn._t = setTimeout(() => { btn.textContent = label; }, 1600);
        });
}

meter();
shortcut();
heroInstall();
copyButtons();
