// Qual sistema o visitante usa, e o que cada parte do site abre por causa disso.
// Puro, exceto currentOs(), que lê o navigator.

/**
 * @returns {'linux'|'windows'|'mac'|'mobile'|'unknown'}
 */
export function detectOs({userAgent = '', platform = '', uaDataPlatform = '', maxTouchPoints = 0} = {}) {
    const ua = userAgent;
    if (/Android|iPhone|iPod|Mobi/i.test(ua))
        return 'mobile';
    // iPadOS se apresenta como Mac; o toque denuncia.
    if (/Macintosh/.test(ua) && maxTouchPoints > 1)
        return 'mobile';
    const hint = `${uaDataPlatform} ${ua} ${platform}`;
    if (uaDataPlatform && /Android|iOS/i.test(uaDataPlatform))
        return 'mobile';
    if (/Windows|Win32|Win64/i.test(uaDataPlatform || hint))
        return 'windows';
    if (/mac/i.test(uaDataPlatform || hint))
        return 'mac';
    if (/Linux|X11|CrOS|Chrome OS/i.test(uaDataPlatform || hint))
        return 'linux';
    return 'unknown';
}

export function currentOs() {
    const n = globalThis.navigator;
    if (!n)
        return 'unknown';
    return detectOs({
        userAgent: n.userAgent ?? '',
        platform: n.platform ?? '',
        uaDataPlatform: n.userAgentData?.platform ?? '',
        maxTouchPoints: n.maxTouchPoints ?? 0,
    });
}

/** Aba do bloco de instalação do topo: só Linux ou Windows existem lá. */
export const heroChoice = os => (os === 'windows' ? 'windows' : 'linux');

/** Painel aberto na seção Instalar; celular e desconhecido começam fechados. */
export const installChoice = os => (['linux', 'windows', 'mac'].includes(os) ? os : null);

/** Aba inicial do seletor de ambiente. */
export const envChoice = os => (os === 'windows' || os === 'mac' ? os : 'gnome');
