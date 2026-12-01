// Harness do núcleo no Node: node tests/node-run.js [filtro]
import {existsSync} from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {dirname, join} from 'node:path';

export const NODE_TESTS = ['controller', 'credentials', 'estimate', 'format', 'notify', 'pace',
    'statecodec', 'text', 'thresholds', 'tokens', 'usage', 'win-runtime', 'win-panel', 'win-prefs',
    'estrelas', 'novidades', 'site-sim', 'site-sistema', 'site-releases', 'site-capitulo'];

const dir = dirname(fileURLToPath(import.meta.url));
const filter = process.argv[2] ?? '';
const files = NODE_TESTS.map(n => `${n}.test.js`).filter(f => f.includes(filter));

let failed = 0, passed = 0;
for (const f of files) {
    // Arquivo listado que sumiu (typo, rename) falha em vez de sumir em silêncio.
    if (!existsSync(join(dir, f))) {
        failed++;
        console.log(`FAIL ${f} (ausente)`);
        continue;
    }
    let mod;
    try {
        mod = await import(pathToFileURL(join(dir, f)).href);
    } catch (e) {
        failed++;
        console.log(`FAIL ${f} (import): ${e.message}`);
        continue;
    }
    for (const [name, fn] of Object.entries(mod.default)) {
        try {
            await fn();
            passed++;
            console.log(`PASS ${f} › ${name}`);
        } catch (e) {
            failed++;
            console.log(`FAIL ${f} › ${name}: ${e.message}`);
        }
    }
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
