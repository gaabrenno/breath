// Entrada da WebView do painel: monta o runtime, liga a bandeja e o painel.
// Roda uma vez por carga da página (a janela "panel" fica escondida o tempo todo
// em que o painel não está aberto).
import {popupModel} from '../../../linux/text.js';
import {t} from './i18n.js';
import {panelHtml} from './panel.js';
import {announceUpdate, checkPin, markPinNever} from './pin.js';
import {ensureAutostart} from './prefs.js';
import {ringsPayload} from './rings.js';
import {createWinRuntime} from './runtime.js';

const {invoke} = window.__TAURI__.core;
const {listen} = window.__TAURI__.event;

const root = document.getElementById('panel');
const log = msg => console.warn(msg);
/** Última View do Controller (o painel re-renderiza com ela ao abrir). */
let lastView = null;
/** Convite para fixar: 10 s depois da primeira View e de novo a cada 24 h. */
const PIN_FIRST_DELAY_MS = 10e3;
const PIN_CHECK_EVERY_MS = 24 * 3600e3;
let pinScheduled = false;

function pinCheck() {
    checkPin({invoke, nowMs: Date.now(), t}).catch(e => log(`breath: fixar (${e})`));
}

function schedulePinCheck() {
    if (pinScheduled)
        return;
    pinScheduled = true;
    setTimeout(() => {
        pinCheck();
        setInterval(pinCheck, PIN_CHECK_EVERY_MS);
    }, PIN_FIRST_DELAY_MS);
}

const isLoggedOut = view => view.session?.source === 'none' && view.fetchedAt === null;

/** Ajusta a altura da janela ao conteúdo (a largura é fixa em 360). */
function resize() {
    const height = Math.ceil(root.getBoundingClientRect().height);
    if (height > 0)
        invoke('panel_resize', {height}).catch(e => log(`breath: panel_resize (${e})`));
}

function render() {
    if (lastView) {
        const model = popupModel(lastView, Date.now());
        root.innerHTML = panelHtml(model, t, {loggedOut: isLoggedOut(lastView)});
    }
    resize();
}

const runtime = createWinRuntime({
    invoke,
    onView(view) {
        lastView = view;
        invoke('set_rings', {payload: ringsPayload(view, Date.now())})
            .catch(e => log(`breath: set_rings (${e})`));
        render();
        schedulePinCheck();
    },
    onNotify(title, body) {
        invoke('notify', {title, body}).catch(e => log(`breath: notify (${e})`));
    },
    log,
});

function refreshNow() {
    runtime.refreshNow().catch(e => log(`breath: atualizar (${e?.name ?? e})`));
}

root.addEventListener('click', ev => {
    const button = ev.target.closest?.('[data-action]');
    if (!button)
        return;
    if (button.dataset.action === 'refresh')
        refreshNow();
    else if (button.dataset.action === 'usage')
        invoke('open_usage').catch(e => log(`breath: open_usage (${e})`));
});

document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape')
        invoke('panel_hide').catch(() => {});
});

async function boot() {
    await listen('menu-refresh', refreshNow);
    // Re-renderiza ao abrir: a idade do dado ("há 3 min") muda com o tempo.
    await listen('panel-shown', render);
    await listen('menu-pin', () =>
        invoke('open_pin_settings').catch(e => log(`breath: open_pin_settings (${e})`)));
    await listen('pin-never', () => markPinNever(invoke).catch(e => log(`breath: pinNever (${e})`)));
    await invoke('init_ui', {labels: {
        refresh: t('menu.refresh'),
        usage: t('menu.usage'),
        pin: t('menu.pin'),
        quit: t('menu.quit'),
        session: t('ring.session'),
        weekly: t('ring.weekly'),
    }});
    render();
    runtime.start();
    // Liga o início com o Windows só na primeira execução (prefs.autostartSet).
    ensureAutostart(invoke).catch(e => log(`breath: autostart (${e})`));
    // Depois de uma atualização: toast "Breath atualizado para a versão X", uma vez.
    const currentVersion = await Promise.resolve(window.__TAURI__.app?.getVersion())
        .catch(() => undefined);
    announceUpdate({invoke, currentVersion, t}).catch(e => log(`breath: atualizado (${e})`));
}

boot().catch(e => log(`breath: falha ao iniciar (${e})`));
