// HTML do painel de detalhes (mesmo conteúdo do painel GTK em linux/popup.js),
// a partir de popupModel. Todo texto passa por escapeHtml.

const ESC = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};

/** @param {unknown} s */
export function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);
}

const LEVELS = new Set(['blue', 'yellow', 'red']);
const level = l => (LEVELS.has(l) ? l : 'blue');
const HEX = /^#[0-9a-fA-F]{6}$/;
const color = c => (HEX.test(c) ? c : '#888888');

function row(r) {
    const width = Math.round(Math.min(1, Math.max(0, Number(r.fraction) || 0)) * 100);
    return `<div class="row${r.dim ? ' dim' : ''}">`
        + `<div class="row-top"><span class="label">${escapeHtml(r.label)}</span>`
        + `<span class="pct">${escapeHtml(r.pct)}</span></div>`
        + `<div class="bar"><div class="fill" style="width:${width}%;background:${color(r.color)}"></div></div>`
        + `<div class="reset">${escapeHtml(r.reset)}</div>`
        + '</div>';
}

/**
 * @param {ReturnType<import('../../../linux/text.js').popupModel>} model
 * @param {(key: string, vars?: object) => string} t
 * @param {{loggedOut: boolean}} opts
 */
export function panelHtml(model, t, {loggedOut}) {
    const parts = [`<div class="title">${escapeHtml(model.title)}</div>`];
    if (loggedOut)
        parts.push(`<div class="login">${escapeHtml(t('panel.login'))}</div>`);
    if (model.warning) {
        const w = model.warning;
        const head = w.title ? `<strong>${escapeHtml(w.title)}</strong> ` : '';
        parts.push(`<div class="warning warning-${level(w.level)}">${head}${escapeHtml(w.text)}</div>`);
    }
    if (model.secondary) {
        const s = model.secondary;
        parts.push(`<div class="secondary secondary-${level(s.level)}">`
            + `<span class="dot"></span>${escapeHtml(s.text)}</div>`);
    }
    parts.push(...model.rows.map(row));
    parts.push(`<div class="footer">${escapeHtml(model.footer)}</div>`);
    parts.push('<div class="actions">'
        + `<button type="button" data-action="refresh">${escapeHtml(t('menu.refresh'))}</button>`
        + `<button type="button" data-action="usage">${escapeHtml(t('menu.usage'))}</button>`
        + '</div>');
    return parts.join('');
}
