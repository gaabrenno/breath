// Seção Instalar: o sistema de quem visita já vem aberto; um clique troca, e
// clicar no aberto fecha. O link do .exe vem da última release.
import {currentOs, installChoice} from './sistema.js';
import {fetchReleases, exeUrl} from './releases.js';

function init() {
    const btns = [...document.querySelectorAll('.os-btn')];
    const hint = document.querySelector('.install-hint');
    if (!btns.length)
        return;

    function open(id, {animate}) {
        for (const b of btns) {
            const on = b.getAttribute('aria-controls') === id;
            b.setAttribute('aria-expanded', String(on));
            const panel = document.getElementById(b.getAttribute('aria-controls'));
            panel.hidden = !on;
            // Só anima quando a pessoa escolhe; aberto pela detecção, já aparece pronto.
            panel.classList.toggle('is-entering', on && animate);
        }
        if (hint)
            hint.hidden = id !== null;
    }

    for (const b of btns)
        b.addEventListener('click', () => {
            const id = b.getAttribute('aria-controls');
            open(b.getAttribute('aria-expanded') === 'true' ? null : id, {animate: true});
        });

    const os = installChoice(currentOs());
    open(os ? `os-${os}` : null, {animate: false});

    const exe = document.getElementById('inst-exe');
    if (exe)
        fetchReleases().then(r => {
            const url = exeUrl(r);
            if (url)
                exe.href = url;
        }).catch(() => {});
}

if (typeof document !== 'undefined')
    init();
