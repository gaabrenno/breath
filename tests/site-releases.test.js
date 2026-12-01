import {assertEq, assertRejects} from './assert.js';
import {exeUrl, fetchReleases, resetReleasesCache} from '../site/releases.js';

const asset = name => ({name, browser_download_url: `https://github.com/gaabrenno/breath/releases/download/v1.2.0/${name}`});
const rel = (tag, names, extra = {}) => ({tag_name: tag, draft: false, prerelease: false, assets: names.map(asset), ...extra});

const fakeFetch = (body, ok = true) => {
    const calls = [];
    const fn = async url => {
        calls.push(url);
        return {ok, status: ok ? 200 : 403, json: async () => body};
    };
    return {fn, calls};
};

export default {
    'acha o instalador do Windows': () => assertEq(
        exeUrl([rel('v1.2.0', ['Breath_1.2.0_x64-setup.exe.sig', 'latest.json', 'Breath_1.2.0_x64-setup.exe'])]),
        'https://github.com/gaabrenno/breath/releases/download/v1.2.0/Breath_1.2.0_x64-setup.exe'),
    'pula release sem instalador': () => assertEq(
        exeUrl([rel('v1.2.1', []), rel('v1.2.0', ['Breath_1.2.0_x64-setup.exe'])]),
        'https://github.com/gaabrenno/breath/releases/download/v1.2.0/Breath_1.2.0_x64-setup.exe'),
    'lista vazia': () => assertEq(exeUrl([]), null),
    'nenhuma release com .exe': () => assertEq(exeUrl([rel('v1.1.1', ['breath.tar.gz'])]), null),
    'busca uma vez só e tira rascunhos': async () => {
        resetReleasesCache();
        const {fn, calls} = fakeFetch([
            rel('v1.3.0', [], {draft: true}), rel('v1.2.1-rc', [], {prerelease: true}), rel('v1.2.0', [])]);
        const a = await fetchReleases(fn);
        const b = await fetchReleases(fn);
        assertEq(calls.length, 1);
        assertEq(a.map(r => r.tag_name), ['v1.2.0']);
        assertEq(b, a);
    },
    'resposta de erro rejeita': async () => {
        resetReleasesCache();
        await assertRejects(() => fetchReleases(fakeFetch({}, false).fn));
    },
};
