// prefs.json do Windows e o "liga o autostart uma vez" (JS puro, invoke falso).
import {assertEq, assertRejects} from './assert.js';
import {ensureAutostart, loadPrefs, savePrefs} from '../windows/ui/app/prefs.js';

/** invoke falso: arquivos em memória e registro das chamadas. */
function fakeInvoke(files = {}, {enableFails = false, loadFails = false} = {}) {
    const calls = [];
    const invoke = async (cmd, args = {}) => {
        calls.push(cmd);
        if (cmd === 'data_load') {
            if (loadFails)
                throw new Error('io');
            return files[args.name] ?? null;
        }
        if (cmd === 'data_save') {
            files[args.name] = args.text;
            return null;
        }
        if (cmd === 'autostart_enable') {
            if (enableFails)
                throw new Error('registro');
            return null;
        }
        throw new Error(`comando inesperado ${cmd}`);
    };
    return {invoke, calls, files};
}

export default {
    'loadPrefs sem arquivo devolve {}': async () => {
        const {invoke} = fakeInvoke();
        assertEq(await loadPrefs(invoke), {});
    },
    'loadPrefs com JSON inválido ou não-objeto devolve {}': async () => {
        assertEq(await loadPrefs(fakeInvoke({'prefs.json': '{x'}).invoke), {});
        assertEq(await loadPrefs(fakeInvoke({'prefs.json': '[1]'}).invoke), {});
        assertEq(await loadPrefs(fakeInvoke({'prefs.json': 'null'}).invoke), {});
    },
    'loadPrefs propaga erro de leitura': async () => {
        await assertRejects(() => loadPrefs(fakeInvoke({}, {loadFails: true}).invoke));
    },
    'savePrefs grava prefs.json': async () => {
        const f = fakeInvoke();
        await savePrefs(f.invoke, {a: 1});
        assertEq(JSON.parse(f.files['prefs.json']), {a: 1});
    },

    'primeira execução liga e grava autostartSet': async () => {
        const f = fakeInvoke();
        assertEq(await ensureAutostart(f.invoke), true);
        assertEq(f.calls, ['data_load', 'autostart_enable', 'data_save']);
        assertEq(JSON.parse(f.files['prefs.json']), {autostartSet: true});
    },
    'preserva as outras preferências': async () => {
        const f = fakeInvoke({'prefs.json': '{"pinNever":true}'});
        await ensureAutostart(f.invoke);
        assertEq(JSON.parse(f.files['prefs.json']), {pinNever: true, autostartSet: true});
    },
    'com autostartSet não religa': async () => {
        const f = fakeInvoke({'prefs.json': '{"autostartSet":true}'});
        assertEq(await ensureAutostart(f.invoke), false);
        assertEq(f.calls, ['data_load']);
    },
    'autostartSet false também conta como já feito': async () => {
        const f = fakeInvoke({'prefs.json': '{"autostartSet":false}'});
        assertEq(await ensureAutostart(f.invoke), false);
        assertEq(f.calls, ['data_load']);
    },
    'falha ao ligar não grava (tenta de novo na próxima)': async () => {
        const f = fakeInvoke({}, {enableFails: true});
        await assertRejects(() => ensureAutostart(f.invoke));
        assertEq(f.calls, ['data_load', 'autostart_enable']);
        assertEq(f.files['prefs.json'], undefined);
    },
    'falha ao ler prefs não liga nem grava': async () => {
        const f = fakeInvoke({}, {loadFails: true});
        await assertRejects(() => ensureAutostart(f.invoke));
        assertEq(f.calls, ['data_load']);
    },
};
