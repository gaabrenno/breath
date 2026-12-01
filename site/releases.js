// Releases do GitHub, buscadas uma vez por página e usadas pelas Novidades e
// pelo botão do instalador do Windows.

export const RELEASES_API = 'https://api.github.com/repos/gaabrenno/breath/releases?per_page=8';
export const LATEST_URL = 'https://github.com/gaabrenno/breath/releases/latest';

let cache = null;

/** Releases publicadas (sem rascunho nem pré-release). A mesma promessa para chamadas repetidas. */
export function fetchReleases(fetchFn = globalThis.fetch) {
    cache ??= (async () => {
        const res = await fetchFn(RELEASES_API, {headers: {Accept: 'application/vnd.github+json'}});
        if (!res.ok)
            throw new Error(`HTTP ${res.status}`);
        return (await res.json()).filter(r => !r.draft && !r.prerelease);
    })();
    cache.catch(() => {}); // quem chamou trata; aqui só evita rejeição sem dono
    return cache;
}

/** Só para testes. */
export function resetReleasesCache() {
    cache = null;
}

/** Link do instalador do Windows mais recente, ou null. */
export function exeUrl(releases) {
    for (const r of releases ?? []) {
        const a = (r.assets ?? []).find(x => /_x64-setup\.exe$/.test(x.name));
        if (a)
            return a.browser_download_url;
    }
    return null;
}
