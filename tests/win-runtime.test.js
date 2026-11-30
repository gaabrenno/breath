// Adaptadores do Windows (invoke falso). Puro: roda no Node e no gjs.
import {assert, assertEq, assertRejects} from './assert.js';
import {fixtureText} from './fixture.js';
import {ApiError} from '../extension/lib/errors.js';
import {serializeState} from '../extension/lib/statecodec.js';
import {countTokensInText} from '../extension/lib/tokens.js';
import {fetchUsageVia, readCredentialsVia, WinStore, WinLogScanner} from '../windows/ui/app/bridge.js';
import {createWinRuntime} from '../windows/ui/app/runtime.js';

const TOKEN = 'sk-ant-oat-SECRET-123';
const NOW = Date.parse('2026-11-25T20:00:00Z');
const FROM = Date.parse('2026-11-25T17:00:00Z');
const TO = Date.parse('2026-11-25T19:00:00Z');

const line = (id, ts, input) => JSON.stringify({requestId: id, timestamp: ts,
    message: {usage: {input_tokens: input, output_tokens: 0}}});
const TEXT_A = `${line('r1', '2026-11-25T18:00:00Z', 100)}\n${line('r2', '2026-11-25T18:30:00Z', 30)}\n`;
const TEXT_B = `${line('r3', '2026-11-25T18:10:00Z', 7)}\n`;

/** invoke falso: handlers por comando; registra as chamadas. */
function fakeInvoke(handlers) {
    const calls = [];
    const invoke = async (cmd, args) => {
        calls.push([cmd, args]);
        const h = handlers[cmd];
        if (!h)
            throw new Error(`comando inesperado: ${cmd}`);
        return h(args);
    };
    return {invoke, calls};
}

const creds = () => JSON.stringify({claudeAiOauth: {accessToken: TOKEN, expiresAt: NOW + 3600e3, subscriptionType: 'pro'}});

function runtimeWith(handlers, over = {}) {
    const {invoke, calls} = fakeInvoke({
        data_load: () => null,
        data_save: () => null,
        logs_reset: () => null,
        logs_read: () => ({alive: [], active: [], chunks: []}),
        ...handlers,
    });
    const views = [];
    const timers = [];
    const rt = createWinRuntime({
        invoke,
        onView: v => views.push(v),
        onNotify: () => {},
        now: () => NOW,
        log: () => {},
        setTimer: (fn, ms) => timers.push([fn, ms]),
        ...over,
    });
    return {rt, calls, views, timers};
}

export default {
    'readCredentialsVia chama read_credentials': async () => {
        const {invoke, calls} = fakeInvoke({read_credentials: () => 'abc'});
        assertEq(await readCredentialsVia(invoke), 'abc');
        assertEq(calls, [['read_credentials', undefined]]);
    },
    'fetchUsageVia: status ≠ 200 vira ApiError': async () => {
        const {invoke} = fakeInvoke({fetch_usage: () => ({status: 429, body: ''})});
        const e = await assertRejects(() => fetchUsageVia(invoke, TOKEN));
        assert(e instanceof ApiError, 'ApiError');
        assertEq(e.status, 429);
    },
    'fetchUsageVia: 200 devolve o JSON e envia o token': async () => {
        const {invoke, calls} = fakeInvoke({fetch_usage: () => ({status: 200, body: '{"a":1}'})});
        assertEq(await fetchUsageVia(invoke, TOKEN), {a: 1});
        assertEq(calls, [['fetch_usage', {token: TOKEN}]]);
    },
    'fetchUsageVia: falha do invoke não vaza o token': async () => {
        const {invoke} = fakeInvoke({fetch_usage: () => { throw `rede caiu com ${TOKEN}`; }});
        const e = await assertRejects(() => fetchUsageVia(invoke, TOKEN));
        assert(e instanceof Error, 'Error');
        assert(!String(e.message).includes(TOKEN), 'token na mensagem');
        assert(!(e instanceof ApiError), 'não é ApiError');
    },
    'WinStore.load: null e JSON inválido viram estado vazio': async () => {
        for (const v of [null, 'xx']) {
            const {invoke, calls} = fakeInvoke({data_load: () => v});
            assertEq(await new WinStore(invoke).load(), {official: null, notified: []});
            assertEq(calls, [['data_load', {name: 'state.json'}]]);
        }
    },
    'WinStore.load: normaliza o JSON salvo': async () => {
        const {invoke} = fakeInvoke({data_load: () => '{"official":{"ts":1},"notified":"x"}'});
        assertEq(await new WinStore(invoke, 'outro.json').load(), {official: {ts: 1}, notified: []});
    },
    'WinStore.save envia serializeState': async () => {
        const {invoke, calls} = fakeInvoke({data_save: () => null});
        const state = {official: null, notified: Array.from({length: 25}, (_, i) => `k${i}`)};
        await new WinStore(invoke).save(state);
        assertEq(calls, [['data_save', {name: 'state.json', text: serializeState(state)}]]);
    },
    'WinLogScanner soma como countTokensInText': async () => {
        const {invoke, calls} = fakeInvoke({logs_reset: () => null, logs_read: () => ({alive: ['a.jsonl'], active: ['a.jsonl'],
            chunks: [{path: 'a.jsonl', reset: false, text: TEXT_A}]})});
        const got = await new WinLogScanner(invoke).countTokens(FROM, TO);
        assertEq(got, countTokensInText(TEXT_A, FROM, TO, new Set()));
        assertEq(got, 130);
        assertEq(calls, [['logs_reset', undefined], ['logs_read', {mtimeFloorMs: FROM}]]);
    },
    'WinLogScanner: sem reset concatena, com reset substitui': async () => {
        const batches = [
            {alive: ['a.jsonl'], active: ['a.jsonl'], chunks: [{path: 'a.jsonl', reset: false, text: TEXT_A}]},
            {alive: ['a.jsonl'], active: ['a.jsonl'], chunks: [{path: 'a.jsonl', reset: false, text: TEXT_B}]},
            {alive: ['a.jsonl'], active: ['a.jsonl'], chunks: [{path: 'a.jsonl', reset: true, text: TEXT_B}]},
            {alive: ['a.jsonl'], active: ['a.jsonl'], chunks: [{path: 'a.jsonl', reset: true, text: ''}]},
        ];
        const {invoke} = fakeInvoke({logs_reset: () => null, logs_read: () => batches.shift()});
        const s = new WinLogScanner(invoke);
        assertEq(await s.countTokens(FROM, TO, 0), 130);
        assertEq(await s.countTokens(FROM, TO, 0), 137);
        assertEq(await s.countTokens(FROM, TO, 0), 7);
        assertEq(await s.countTokens(FROM, TO, 0), 0);
    },
    'WinLogScanner: fora de alive sai do cache; fora de active não soma': async () => {
        const batches = [
            {alive: ['a.jsonl', 'b.jsonl'], active: ['a.jsonl', 'b.jsonl'],
                chunks: [{path: 'a.jsonl', reset: false, text: TEXT_A}, {path: 'b.jsonl', reset: false, text: TEXT_B}]},
            {alive: ['a.jsonl', 'b.jsonl'], active: ['a.jsonl'], chunks: []},
            {alive: ['a.jsonl'], active: ['a.jsonl'], chunks: []},
            // b.jsonl volta sem reset: o cache antigo foi descartado, então só o texto novo conta.
            {alive: ['a.jsonl', 'b.jsonl'], active: ['a.jsonl', 'b.jsonl'],
                chunks: [{path: 'b.jsonl', reset: false, text: ''}]},
        ];
        const {invoke} = fakeInvoke({logs_reset: () => null, logs_read: () => batches.shift()});
        const s = new WinLogScanner(invoke);
        assertEq(await s.countTokens(FROM, TO, 0), 137);
        assertEq(await s.countTokens(FROM, TO, 0), 130);
        assertEq(await s.countTokens(FROM, TO, 0), 130);
        assertEq(await s.countTokens(FROM, TO, 0), 130);
    },
    'WinLogScanner: logs_reset uma vez, antes do primeiro logs_read': async () => {
        const {invoke, calls} = fakeInvoke({logs_reset: () => null,
            logs_read: () => ({alive: [], active: [], chunks: []})});
        const s = new WinLogScanner(invoke);
        await Promise.all([s.countTokens(FROM, TO, 0), s.countTokens(FROM, TO, 0)]);
        await s.countTokens(FROM, TO, 0);
        assertEq(calls.map(([c]) => c), ['logs_reset', 'logs_read', 'logs_read', 'logs_read']);
    },
    'WinLogScanner: falha no logs_reset é tentada de novo': async () => {
        let fail = true;
        const {invoke, calls} = fakeInvoke({
            logs_reset: () => { if (fail) { fail = false; throw new Error('x'); } return null; },
            logs_read: () => ({alive: [], active: [], chunks: []})});
        const s = new WinLogScanner(invoke);
        await assertRejects(() => s.countTokens(FROM, TO, 0));
        assertEq(await s.countTokens(FROM, TO, 0), 0);
        assertEq(calls.map(([c]) => c), ['logs_reset', 'logs_reset', 'logs_read']);
    },
    'WinLogScanner: seen é compartilhado entre arquivos': async () => {
        const {invoke} = fakeInvoke({logs_reset: () => null, logs_read: () => ({alive: ['a.jsonl', 'c.jsonl'], active: ['a.jsonl', 'c.jsonl'],
            chunks: [{path: 'a.jsonl', reset: false, text: TEXT_A}, {path: 'c.jsonl', reset: false, text: TEXT_A}]})});
        assertEq(await new WinLogScanner(invoke).countTokens(FROM, TO, 0), 130);
    },
    'runtime sem credenciais: View com source none e sem fetch_usage': async () => {
        const {rt, calls, views} = runtimeWith({read_credentials: () => { throw new Error('ENOENT'); }});
        await rt.refreshNow();
        assertEq(views.at(-1).session.source, 'none');
        assert(!calls.some(([c]) => c === 'fetch_usage'), 'fetch_usage chamado');
    },
    'runtime com 429 dobra o intervalo': async () => {
        const {rt} = runtimeWith({read_credentials: creds, fetch_usage: () => ({status: 429, body: ''})});
        await rt.refreshNow();
        assertEq(rt.controller.nextIntervalSec, 240);
    },
    'runtime com sucesso entrega a View oficial e salva o estado': async () => {
        const body = fixtureText('usage-pro.json');
        const {rt, calls, views} = runtimeWith({read_credentials: creds, fetch_usage: () => ({status: 200, body})});
        await rt.refreshNow();
        assertEq(views.at(-1).session.source, 'official');
        assertEq(views.at(-1).plan, 'pro');
        assert(calls.some(([c]) => c === 'data_save'), 'data_save');
    },
    'start agenda com 120000 ms e reagenda no disparo': async () => {
        const body = fixtureText('usage-pro.json');
        let fetches = 0;
        let resolve;
        let scheduled = new Promise(r => { resolve = r; });
        const timers = [];
        const {rt, views} = runtimeWith({read_credentials: creds,
            fetch_usage: () => { fetches++; return {status: 200, body}; }}, {
            setTimer: (fn, ms) => { timers.push([fn, ms]); resolve(); },
        });
        rt.start();
        await scheduled;
        assertEq(timers.map(t => t[1]), [120000]);
        assertEq(fetches, 1);
        assertEq(views.length, 1);
        scheduled = new Promise(r => { resolve = r; });
        timers[0][0]();
        await scheduled;
        assertEq(timers.map(t => t[1]), [120000, 120000]);
        assertEq(fetches, 2);
    },
    'start chamado duas vezes agenda um só ciclo': async () => {
        let fetches = 0;
        const timers = [];
        let resolve;
        const scheduled = new Promise(r => { resolve = r; });
        const {rt} = runtimeWith({read_credentials: creds,
            fetch_usage: () => { fetches++; return {status: 429, body: ''}; }}, {
            setTimer: (fn, ms) => { timers.push(ms); resolve(); },
        });
        rt.start();
        rt.start();
        await scheduled;
        await new Promise(r => setTimeout(r, 0));
        assertEq(fetches, 1);
        assertEq(timers.length, 1);
    },
    'start reagenda com o intervalo dobrado após 429': async () => {
        let resolve;
        const scheduled = new Promise(r => { resolve = r; });
        const {rt} = runtimeWith({read_credentials: creds, fetch_usage: () => ({status: 429, body: ''})}, {
            setTimer: (fn, ms) => resolve(ms),
        });
        rt.start();
        assertEq(await scheduled, 240000);
    },
};
