// Monta windows/dist/ espelhando o layout do repositório, para os imports
// relativos de windows/ui/app/*.js (../../../extension/lib/..., ../../../linux/text.js)
// valerem tanto nos testes (árvore do repo) quanto no bundle do Tauri.
//
//   dist/windows/ui/**        cópia de windows/ui/
//   dist/extension/lib/*.js   núcleo puro (sem api.js, store.js, logscan.js: usam gi://)
//   dist/linux/text.js        textos da View
import {cpSync, mkdirSync, readdirSync, rmSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const windowsDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(windowsDir, '..');
const dist = join(windowsDir, 'dist');

/** Arquivos do núcleo que dependem do GNOME e ficam fora do bundle. */
export const EXCLUDED = new Set(['api.js', 'store.js', 'logscan.js']);

rmSync(dist, {recursive: true, force: true});

cpSync(join(windowsDir, 'ui'), join(dist, 'windows', 'ui'), {recursive: true});

const libSrc = join(repo, 'extension', 'lib');
const libDst = join(dist, 'extension', 'lib');
mkdirSync(libDst, {recursive: true});
for (const f of readdirSync(libSrc)) {
    if (f.endsWith('.js') && !EXCLUDED.has(f))
        cpSync(join(libSrc, f), join(libDst, f));
}

mkdirSync(join(dist, 'linux'), {recursive: true});
cpSync(join(repo, 'linux', 'text.js'), join(dist, 'linux', 'text.js'));

console.log(`build-ui: ${dist}`);
