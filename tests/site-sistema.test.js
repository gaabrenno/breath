import {assertEq} from './assert.js';
import {detectOs, heroChoice, installChoice, envChoice} from '../site/sistema.js';

const UA = {
    win: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
    ubuntu: 'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
    android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    chromeos: 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

export default {
    'Windows 11': () => assertEq(detectOs({userAgent: UA.win}), 'windows'),
    'macOS': () => assertEq(detectOs({userAgent: UA.mac}), 'mac'),
    'Linux desktop': () => assertEq(detectOs({userAgent: UA.ubuntu}), 'linux'),
    'ChromeOS conta como Linux': () => assertEq(detectOs({userAgent: UA.chromeos}), 'linux'),
    'Android não é Linux desktop': () => assertEq(detectOs({userAgent: UA.android}), 'mobile'),
    'iPhone': () => assertEq(detectOs({userAgent: UA.iphone}), 'mobile'),
    'iPad se diz Macintosh mas tem toque': () => assertEq(detectOs({userAgent: UA.mac, maxTouchPoints: 5}), 'mobile'),
    'userAgentData tem prioridade': () => assertEq(detectOs({uaDataPlatform: 'Windows'}), 'windows'),
    'userAgentData não esconde o celular': () =>
        assertEq(detectOs({userAgent: UA.android, uaDataPlatform: 'Linux'}), 'mobile'),
    'platform antigo como pista': () => assertEq(detectOs({platform: 'Win32'}), 'windows'),
    'sem pistas': () => assertEq(detectOs({}), 'unknown'),
    'escolha do topo': () => assertEq(
        ['linux', 'windows', 'mac', 'mobile', 'unknown'].map(heroChoice),
        ['linux', 'windows', 'linux', 'linux', 'linux']),
    'escolha da instalação': () => assertEq(
        ['linux', 'windows', 'mac', 'mobile', 'unknown'].map(installChoice),
        ['linux', 'windows', 'mac', null, null]),
    'escolha do ambiente': () => assertEq(
        ['linux', 'windows', 'mac', 'mobile', 'unknown'].map(envChoice),
        ['gnome', 'windows', 'mac', 'gnome', 'gnome']),
};
