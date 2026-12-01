#!/usr/bin/env node
// Verificador visual do site: serve site/ localmente, abre o Microsoft Edge
// headless via DevTools Protocol, executa ações em ordem e tira uma captura
// depois de cada uma.
//
//   node scripts/site-check.mjs [--width 1440] [--height 900] [--reduced-motion] [--no-js]
//        [--full] [--out DIR] [--browser microsoft-edge]
//        [--scroll 0.5 | --scroll '#id' | --scroll '#id@0.5'] [--click SELETOR] [--key Tab] [--wait MS] ...
//
// --scroll N rola para a fração N da página; '#id' leva o topo da seção ao
// topo da tela; '#id@F' rola até a fração F da parte "rolável" da seção
// (altura da seção menos a altura da tela), útil para seções com palco fixo.
//
// Imprime JSON {consoleErrors, horizontalOverflow, overflowing, shots} e sai com 1 se houver
// erro de console, rolagem horizontal, controle sem nome ou palco fixo cortado
// (esses dois últimos entram em consoleErrors). Falhas de rede para api.github.com e
// fonts.* são ignoradas: o headless pode não ter rede ou bater no limite da API,
// e a página já trata isso.

import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, extname, normalize, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'site');
const TYPES = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
    '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png'};
const IGNORED = /api\.github\.com|fonts\.(googleapis|gstatic)\.com|favicon/;

function parseArgs(argv) {
    const o = {width: 1440, height: 900, reduced: false, noJs: false, full: false,
        out: join(tmpdir(), 'site-check'), browser: 'microsoft-edge', actions: []};
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i], v = () => argv[++i];
        if (a === '--width') o.width = Number(v());
        else if (a === '--height') o.height = Number(v());
        else if (a === '--reduced-motion') o.reduced = true;
        else if (a === '--no-js') o.noJs = true;
        else if (a === '--full') o.full = true;
        else if (a === '--out') o.out = v();
        else if (a === '--browser') o.browser = v();
        else if (['--scroll', '--click', '--key', '--wait'].includes(a)) o.actions.push({type: a.slice(2), arg: v()});
        else throw new Error(`argumento desconhecido: ${a}`);
    }
    return o;
}

function serve() {
    const server = createServer((req, res) => {
        const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
        let file = join(ROOT, path);
        if (path.endsWith('/'))
            file = join(file, 'index.html');
        if (!file.startsWith(ROOT) || !existsSync(file)) {
            res.writeHead(404).end();
            return;
        }
        res.writeHead(200, {'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream'});
        res.end(readFileSync(file));
    });
    return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

function launch(browser) {
    const profile = mkdtempSync(join(tmpdir(), 'site-check-profile-'));
    const proc = spawn(browser, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
        '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', 'about:blank'],
    {stdio: ['ignore', 'ignore', 'pipe']});
    return new Promise((resolve, reject) => {
        let buf = '';
        const t = setTimeout(() => reject(new Error('navegador não abriu o DevTools em 20s')), 20_000);
        proc.stderr.on('data', d => {
            buf += d;
            const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
            if (m) {
                clearTimeout(t);
                resolve({proc, profile, port: new URL(m[1]).port});
            }
        });
        proc.on('exit', c => reject(new Error(`navegador saiu (${c}): ${buf.slice(-400)}`)));
    });
}

function cdp(wsUrl) {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map(), listeners = [];
    ws.onmessage = e => {
        const m = JSON.parse(e.data);
        if (m.id && pending.has(m.id)) {
            const {resolve, reject} = pending.get(m.id);
            pending.delete(m.id);
            m.error ? reject(new Error(`${m.error.message}`)) : resolve(m.result);
        } else if (m.method) {
            for (const l of listeners) l(m);
        }
    };
    return new Promise(r => {
        ws.onopen = () => r({
            send: (method, params = {}) => new Promise((resolve, reject) => {
                pending.set(++id, {resolve, reject});
                ws.send(JSON.stringify({id, method, params}));
            }),
            on: fn => listeners.push(fn),
            close: () => ws.close(),
        });
    });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
    const o = parseArgs(process.argv.slice(2));
    mkdirSync(o.out, {recursive: true});
    const server = await serve();
    const url = `http://127.0.0.1:${server.address().port}/`;
    const {proc, profile, port} = await launch(o.browser);
    const errors = [], shots = [];
    try {
        const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        const page = targets.find(t => t.type === 'page');
        const c = await cdp(page.webSocketDebuggerUrl);
        c.on(m => {
            if (m.method === 'Runtime.exceptionThrown')
                errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
            if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
                errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
            if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !IGNORED.test(m.params.entry.url ?? m.params.entry.text))
                errors.push(`${m.params.entry.text} ${m.params.entry.url ?? ''}`.trim());
        });
        await Promise.all([c.send('Page.enable'), c.send('Runtime.enable'), c.send('Log.enable')]);
        await c.send('Emulation.setDeviceMetricsOverride',
            {width: o.width, height: o.height, deviceScaleFactor: 1, mobile: o.width < 600});
        if (o.width < 600)
            await c.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5});
        await c.send('Emulation.setEmulatedMedia',
            {features: [{name: 'prefers-reduced-motion', value: o.reduced ? 'reduce' : 'no-preference'}]});
        if (o.noJs)
            await c.send('Emulation.setScriptExecutionDisabled', {value: true});
        const loaded = new Promise(r => c.on(m => m.method === 'Page.loadEventFired' && r()));
        await c.send('Page.navigate', {url});
        await loaded;
        await sleep(1500);

        const evaluate = async expr =>
            (await c.send('Runtime.evaluate', {expression: expr, returnByValue: true, awaitPromise: true})).result.value;
        const shot = async label => {
            const name = `${String(shots.length).padStart(2, '0')}-${label.replace(/[^\w.-]+/g, '_').slice(0, 40)}.png`;
            const {data} = await c.send('Page.captureScreenshot', {format: 'png', captureBeyondViewport: o.full});
            writeFileSync(join(o.out, name), Buffer.from(data, 'base64'));
            shots.push(join(o.out, name));
        };

        await shot('inicio');
        for (const a of o.actions) {
            if (a.type === 'scroll') {
                await evaluate(`(() => {
                    const a = ${JSON.stringify(a.arg)}, max = document.documentElement.scrollHeight - innerHeight;
                    if (!a.startsWith('#')) return scrollTo({top: max * Number(a), behavior: 'instant'});
                    const [sel, f] = a.split('@'), el = document.querySelector(sel);
                    if (!el) throw new Error('sem ' + sel);
                    const top = el.getBoundingClientRect().top + scrollY;
                    scrollTo({top: f === undefined ? top : top + (el.offsetHeight - innerHeight) * Number(f), behavior: 'instant'});
                })()`);
                await sleep(1000);
            } else if (a.type === 'click') {
                const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(a.arg)}); if (!el) return false; el.click(); return true; })()`);
                if (!ok)
                    errors.push(`clique: seletor não encontrado: ${a.arg}`);
                await sleep(500);
            } else if (a.type === 'key') {
                for (const type of ['keyDown', 'keyUp'])
                    await c.send('Input.dispatchKeyEvent', {type, key: a.arg, code: a.arg});
                await sleep(300);
            } else if (a.type === 'wait') {
                await sleep(Number(a.arg));
            }
            await shot(`${a.type}-${a.arg}`);
        }
        // O site usa overflow-x: clip (as brisas passam da borda de propósito), então scrollWidth
        // não basta: procura também elementos visíveis que saem da tela, fora das brisas.
        const overflowing = await evaluate(`(() => {
            const out = [];
            if (document.documentElement.scrollWidth > innerWidth) out.push('documento: ' + document.documentElement.scrollWidth + 'px');
            for (const el of document.querySelectorAll('body *')) {
                if (el.closest('.breeze, [hidden], .env-panel:not(.is-active)')) continue;
                let inScroller = false;
                // dentro de uma faixa que rola de lado (overflow-x: auto), sair da tela é esperado
                for (let p = el.parentElement; p && p !== document.body; p = p.parentElement)
                    if (/auto|scroll/.test(getComputedStyle(p).overflowX)) { inScroller = true; break; }
                if (inScroller) continue;
                const r = el.getBoundingClientRect();
                if (r.width > 0 && r.height > 0 && r.right > innerWidth + 1)
                    out.push(el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).join('.') : '') + ' até ' + Math.round(r.right) + 'px');
            }
            return out.slice(0, 5);
        })()`);
        const horizontalOverflow = overflowing.length > 0;
        // Controles sem nome (leitor de tela não tem o que anunciar) e palcos fixos (sticky)
        // cujo conteúdo não cabe na altura da tela.
        const layoutIssues = await evaluate(`(() => {
            const out = [], seen = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
            for (const el of document.querySelectorAll('a[href], button'))
                if (seen(el) && !el.closest('[inert]') && !(el.innerText.trim() || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')))
                    out.push('controle sem nome: ' + el.outerHTML.slice(0, 80));
            for (const el of document.querySelectorAll('body *'))
                if (getComputedStyle(el).position === 'sticky' && seen(el) && el.scrollHeight > el.clientHeight + 2)
                    out.push('sticky corta o conteúdo: .' + [...el.classList].join('.') + ' (' + el.scrollHeight + ' > ' + el.clientHeight + ')');
            return out;
        })()`);
        errors.push(...layoutIssues);
        c.close();
        const result = {consoleErrors: errors, horizontalOverflow, overflowing, shots};
        console.log(JSON.stringify(result, null, 2));
        process.exitCode = errors.length || horizontalOverflow ? 1 : 0;
    } finally {
        proc.kill();
        server.close();
        await sleep(300);
        rmSync(profile, {recursive: true, force: true});
    }
}

main().catch(e => {
    console.error(e.message);
    process.exit(2);
});
