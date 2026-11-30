// O que cada anel da bandeja mostra, a partir da View do Controller.
import {tooltipFor} from '../../../linux/text.js';
import {colorFor} from '../../../extension/lib/thresholds.js';
import {t} from './i18n.js';

/** Limite do tooltip da bandeja do Windows (128 unidades UTF-16 com o nulo final). */
export const TOOLTIP_MAX = 127;

const hasData = r => r && r.source !== 'none' && r.pct !== null && r.pct !== undefined;

function clip(s, max) {
    if (s.length <= max)
        return s;
    let out = s.slice(0, max);
    // não deixa meio par substituto no fim
    const last = out.charCodeAt(out.length - 1);
    if (last >= 0xd800 && last <= 0xdbff)
        out = out.slice(0, -1);
    return out;
}

/**
 * Cada tooltip começa pelo nome fixo do anel ("Breath · Sessão"): as
 * Configurações do Windows listam os ícones da bandeja pelo tooltip, e o
 * convite para fixar manda procurar esses nomes.
 * @typedef {{pct: number|null, color: string, approx: boolean, tooltip: string}} Ring
 * @returns {{session: Ring, weekly: Ring}}
 */
export function ringsPayload(view, nowMs) {
    const ring = kind => {
        const r = view[kind];
        const pct = hasData(r) ? r.pct : null;
        const {title, body} = tooltipFor(kind, view, nowMs);
        return {
            pct,
            color: colorFor(pct),
            approx: !!r && (r.source === 'stale' || r.source === 'estimate'),
            tooltip: clip(`${t(`ring.${kind}`)}\n${title}\n${body}`, TOOLTIP_MAX),
        };
    };
    return {session: ring('session'), weekly: ring('weekly')};
}
