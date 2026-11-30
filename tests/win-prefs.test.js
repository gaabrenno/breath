// prefs.json do Windows e o "liga o autostart uma vez" (JS puro, invoke falso).
import {assertEq, assertRejects} from './assert.js';
import {ensureAutostart, loadPrefs, savePrefs, updatePrefs} from '../windows/ui/app/prefs.js';
import {announceUpdate, checkPin, markPinNever} from '../windows/ui/app/pin.js';
import {t} from '../windows/ui/app/i18n.js';

/** invoke falso: arquivos em memória e registro das chamadas. */
function fakeInvoke(files = {}, {enableFails = false, loadFails = false, hidden = null,
    promptFails = false, slowLoad = false} = {}) {
    const calls = [];
    const sent = {};
    const invoke = async (cmd, args = {}) => {
        calls.push(cmd);
        sent[cmd] = args;
        if (slowLoad)
            await new Promise(r => setTimeout(r, 5));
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
        if (cmd === 'rings_hidden')
            return hidden;
        if (cmd === 'pin_prompt') {
            if (promptFails)
                throw new Error('toast');
            return null;
        }
        if (cmd === 'notify')
            return null;
        throw new Error(`comando inesperado ${cmd}`);
    };
    return {invoke, calls, files, sent};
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

    'updatePrefs serializa leituras e gravações concorrentes': async () => {
        const f = fakeInvoke({'prefs.json': '{}'}, {slowLoad: true});
        await Promise.all([
            updatePrefs(f.invoke, p => ({...p, a: 1})),
            updatePrefs(f.invoke, p => ({...p, b: 2})),
            ensureAutostart(f.invoke),
        ]);
        assertEq(JSON.parse(f.files['prefs.json']), {a: 1, b: 2, autostartSet: true});
    },
    'updatePrefs: null não grava; erro não trava a fila': async () => {
        const f = fakeInvoke({'prefs.json': '{"a":1}'});
        assertEq(await updatePrefs(f.invoke, () => null), {a: 1});
        assertEq(f.calls, ['data_load']);
        await assertRejects(() => updatePrefs(f.invoke, () => { throw new Error('x'); }));
        assertEq(await updatePrefs(f.invoke, p => ({...p, b: 2})), {a: 1, b: 2});
        assertEq(JSON.parse(f.files['prefs.json']), {a: 1, b: 2});
    },

    'fixar: primeira vez mostra e grava pinFirstShown com pinLastShownMs': async () => {
        const f = fakeInvoke({'prefs.json': '{"autostartSet":true}'});
        assertEq(await checkPin({invoke: f.invoke, nowMs: 1000, t}), true);
        assertEq(f.sent.pin_prompt, {texts: {title: t('pin.title'), body: t('pin.body'),
            now: t('pin.now'), later: t('pin.later'), never: t('pin.never')}});
        assertEq(JSON.parse(f.files['prefs.json']),
            {autostartSet: true, pinFirstShown: true, pinLastShownMs: 1000});
    },
    'fixar: já mostrado e escondido há pouco não repete': async () => {
        const f = fakeInvoke({'prefs.json': '{"pinFirstShown":true,"pinLastShownMs":1000}'},
            {hidden: true});
        assertEq(await checkPin({invoke: f.invoke, nowMs: 2000, t}), false);
        assertEq(f.calls, ['rings_hidden', 'data_load']);
    },
    'fixar: rings_hidden falhando conta como desconhecido': async () => {
        const f = fakeInvoke({'prefs.json': '{"pinFirstShown":true,"pinLastShownMs":0}'});
        const invoke = (cmd, a) => (cmd === 'rings_hidden' ? Promise.reject(new Error('x')) : f.invoke(cmd, a));
        assertEq(await checkPin({invoke, nowMs: 1e12, t}), false);
    },
    'fixar: toast falhando não grava': async () => {
        const f = fakeInvoke({}, {promptFails: true});
        await assertRejects(() => checkPin({invoke: f.invoke, nowMs: 1000, t}));
        assertEq(f.files['prefs.json'], undefined);
    },
    'fixar: pin-never grava pinNever': async () => {
        const f = fakeInvoke({'prefs.json': '{"pinFirstShown":true}'});
        await markPinNever(f.invoke);
        assertEq(JSON.parse(f.files['prefs.json']), {pinFirstShown: true, pinNever: true});
    },

    'atualizado: mostra o toast uma vez e remove justUpdated': async () => {
        const f = fakeInvoke({'prefs.json': '{"autostartSet":true,"justUpdated":"1.4.0"}'});
        assertEq(await announceUpdate({invoke: f.invoke, currentVersion: '1.4.0', t}), '1.4.0');
        assertEq(f.sent.notify, {title: t('update.done', {version: '1.4.0'}), body: ''});
        assertEq(JSON.parse(f.files['prefs.json']), {autostartSet: true});
        const again = fakeInvoke(f.files);
        assertEq(await announceUpdate({invoke: again.invoke, currentVersion: '1.4.0', t}), null);
        assertEq(again.calls, ['data_load']);
    },
};
