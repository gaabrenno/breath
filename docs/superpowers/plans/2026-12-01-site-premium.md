# Nova landing page do Breath — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reescrever `site/` na direção B2: topo com bloco de instalação e terminal interativo (playground), capítulo guiado pela rolagem, seletor de ambiente, instalação com sistema detectado, novidades e fim "100%", com movimento fundamentado nas skills de Emil Kowalski.

**Architecture:** Página estática sem build, publicada pelo `pages.yml` como hoje. A lógica testável fica em módulos ES puros em `site/` (sem tocar no DOM ao importar), testados no Node pelo `tests/node-run.js`; cada parte interativa tem um módulo de DOM fino que importa a lógica e se liga a `index.html`. CSS sai do `<style>` inline para `site/styles.css`. Verificação visual por um script Node que dirige o Microsoft Edge headless via CDP (`scripts/site-check.mjs`).

**Tech Stack:** HTML, CSS (transitions, `@starting-style`, `position: sticky`), JS ES modules, Web Animations API; fontes Geist e Geist Mono (Google Fonts); Node ≥ 22 (WebSocket global) para testes e para o script de verificação; Microsoft Edge headless (já instalado em `/usr/bin/microsoft-edge`).

**Spec:** `docs/superpowers/specs/2026-12-01-site-premium-design.md`

## Global Constraints

- Sem build e sem dependências novas: nada de npm, CDN de script ou framework. Fontes só do Google Fonts (`Geist`, `Geist Mono`, `display=swap`).
- `site/novidades.js` mantém `kindOf`, `notesHtml`, `releaseView` e `site/estrelas.js` mantém `formatStars`, com o mesmo comportamento (os testes atuais continuam passando sem mudança).
- Módulos de lógica em `site/` não tocam `document`/`window` ao serem importados (importáveis no Node).
- Cores de nível idênticas ao app (`extension/lib/thresholds.js`): azul `#3b8eea` < 75, amarelo `#f5c542` ≥ 75, vermelho `#e5484d` ≥ 90.
- Easing: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`. Proibido `ease-in` em UI e `transition: all`.
- Interações < 300ms; entradas explicativas até 600ms. Animar só `transform`/`opacity` (exceções: `stroke-dashoffset`/`stroke` dos anéis SVG; `filter: blur(2px)` na troca de aba).
- Pressionáveis: `:active { transform: scale(0.97) }` com `transition: transform 160ms var(--ease-out)`. Hover só dentro de `@media (hover: hover) and (pointer: fine)`. Atalhos de teclado não animam.
- `prefers-reduced-motion: reduce`: sem deslocamento; fades curtos e mudança de cor ficam; o capítulo vira três cartões estáticos.
- Sem scroll-jacking: o capítulo usa `position: sticky` com rolagem nativa.
- Sem JavaScript: texto, comando Linux do topo e links legíveis; playground e capítulo mostram estado estático coerente.
- Sem rolagem horizontal em 320px.
- Textos em pt-BR. `<title>`, `description` e `og:*` dizem "seu computador", não "Linux e do Windows".
- O aviso do winget ("ainda está sendo publicada") continua na seção Instalar; no topo, Windows mostra "Baixar instalador (.exe)" (não o comando winget).
- URL de fallback do instalador Windows: `https://github.com/gaabrenno/breath/releases/latest`. Repositório: `gaabrenno/breath`. Comando Linux: `curl -fsSL https://raw.githubusercontent.com/gaabrenno/breath/main/install.sh | bash`.
- Rodapé mantém: "Breath é um projeto independente, sem ligação com a Anthropic. Feito com Claude Code."
- Commits terminam com:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` e `Claude-Session: https://claude.ai/code/session_012h1QwtSy6m4xcUyNqcRTcx`.
- Branch: `feat/site-premium` (já criada, com o spec commitado).

## Review Focus

1. **Visitante no Android ou iPad**: o UA do Android contém "Linux" e o do iPadOS diz "Macintosh"; ambos devem ser `mobile` (topo em Linux, Instalar todo fechado, aba GNOME), nunca "Linux desktop" nem "Mac". Testes em `tests/site-sistema.test.js` (Task 2).
2. **API do GitHub sem resposta ou com limite (403/429)**: o botão Windows do topo aponta para `releases/latest`, a seção Novidades mostra o fallback atual e nada quebra; a página faz **uma** chamada de releases, não duas. Testes de `exeUrl` com lista vazia/sem asset (Task 2); `fetchReleases` memoizado (Task 2).
3. **Playground maltratado**: cliques rápidos repetidos, "+1 hora" além do reset das 5h, Enviar com sessão em 100%, Reset no meio do aviso. Esperado: números nunca passam de 100 nem ficam negativos, a janela se renova sozinha ao passar das 5h, o aviso de 90% aparece uma vez por janela. Testes em `tests/site-sim.test.js` (Task 1).
4. **Rolagem rápida ou pulo direto pelo link `#instalar`** passando pelo capítulo: o anel e o texto ficam coerentes com a posição final (sem etapa "presa"), e o aviso do capítulo não dispara fora da etapa 3. Teste de `chapterAt` nos limites (Task 4) + verificação no `site-check` com rolagem para 0.2/0.5/0.9 e para `#instalar` (Task 4).
5. **Tela estreita (320–390px) e sem JavaScript**: sem rolagem horizontal, comando de instalação inteiro visível (quebra, não corta), capítulo legível como cartões. Verificação no `site-check` com `--width 320` e `--no-js` (Task 7).

---

## Estrutura de arquivos

| Arquivo | Responsabilidade |
| --- | --- |
| `site/index.html` | Marcação de todas as seções, meta tags, carga de CSS e módulos |
| `site/styles.css` | Tokens, tipografia, layout e todo o movimento declarativo |
| `site/sim.js` | Lógica pura do playground (nível, custo, janela, previsão, aviso) |
| `site/sistema.js` | Detecção de sistema e escolhas derivadas (topo, instalar, aba) |
| `site/releases.js` | `fetchReleases()` memoizado e `exeUrl(releases)` |
| `site/novidades.js` | Seção Novidades (passa a usar `fetchReleases`) |
| `site/estrelas.js` | Inalterado |
| `site/topo.js` | Medidor do logo no cabeçalho, atalho `i`, bloco de instalação do topo, botões Copiar |
| `site/playground.js` | DOM do terminal simulado |
| `site/capitulo.js` | `chapterAt(progress)` (puro, exportado) + ligação de rolagem |
| `site/ambientes.js` | Abas do seletor de ambiente |
| `site/instalar.js` | Painéis Linux/Windows/macOS da seção Instalar |
| `scripts/site-check.mjs` | Edge headless via CDP: servidor local, capturas, erros de console, rolagem, cliques |
| `tests/site-sim.test.js`, `tests/site-sistema.test.js`, `tests/site-releases.test.js`, `tests/site-capitulo.test.js` | Testes Node das partes puras |
| `tests/node-run.js` | Lista `NODE_TESTS` ganha `estrelas`, `novidades`, `site-sim`, `site-sistema`, `site-releases`, `site-capitulo` |

Comando de testes de todas as tarefas: `npm run test:node` (Node em `~/.local/node/bin` se não estiver no PATH). Esperado ao fim de cada tarefa: `N passed, 0 failed`.

---

### Task 1: Lógica do playground (`site/sim.js`)

**Files:**
- Create: `site/sim.js`, `tests/site-sim.test.js`
- Modify: `tests/node-run.js` (adiciona `'estrelas', 'novidades', 'site-sim'` a `NODE_TESTS`)

**Interfaces:**
- Produces (todas puras, estado imutável; tempo em ms):
  - `SESSION_MS = 5 * 3600_000`
  - `levelColor(pct: number) -> '#3b8eea'|'#f5c542'|'#e5484d'`
  - `promptCost(rand: number /*0..1*/) -> integer 6..13` (= `6 + Math.floor(rand * 8)`)
  - `createSim(nowMs: number, week = 36) -> Sim` onde `Sim = {session: number, week: number, startMs: number, nowMs: number, warned: boolean}` (`session: 0`, `startMs = nowMs`, `warned: false`)
  - `sendPrompt(sim, cost, minutes = 7) -> {sim, accepted: boolean, notify: boolean}` — se `sim.session >= 100`: `accepted: false`, nada muda. Senão: avança `minutes` (via `advance`), soma `cost` à sessão e `cost / 6` à semana, ambos limitados a 100. `notify` é `true` só quando a sessão cruza 90 e `warned` era `false` (então `warned` vira `true`).
  - `advance(sim, minutes) -> Sim` — move `nowMs`; se `nowMs - startMs >= SESSION_MS`, renova a janela: `session: 0`, `warned: false`, `startMs = nowMs` (semana intacta).
  - `resetSession(sim) -> Sim` — `session: 0`, `warned: false`, `startMs = nowMs`.
  - `forecast(sim) -> {kind: 'calm'|'watch'|'runout'|'exhausted', atMs?: number, resetMs: number}`; `resetMs = startMs + SESSION_MS`. Regras: `session >= 100` → `exhausted`; `elapsed = max(20 min, nowMs - startMs)`, `rate = session / elapsed`; se `session > 25` e `nowMs + (100 - session) / rate < resetMs` → `runout` com `atMs` = esse instante; senão `session > 50` → `watch`; senão `calm`.
  - `formatHM(ms: number) -> 'HH:MM'` (hora local, `Intl`/`Date` locais)

- [ ] **Step 1: Escrever os testes que falham** em `tests/site-sim.test.js` (padrão `export default {nome: fn}` com `assertEq`/`assert` de `./assert.js`):
  - `'cores iguais às do app'`: para `p` em `[0, 50, 74, 74.9, 75, 89, 90, 100]`, `levelColor(p) === colorFor(p)` importando `colorFor` de `../extension/lib/thresholds.js`.
  - `'custo entre 6 e 13'`: `promptCost(0) === 6`, `promptCost(0.999) === 13`.
  - `'prompt soma na sessão e um sexto na semana'`: `createSim(T)` + `sendPrompt(_, 12)` → `session 12`, `week 38`, `nowMs T + 7*60000`.
  - `'nunca passa de 100'`: sessão 95 + custo 13 → `session 100`.
  - `'prompt com sessão esgotada é recusado'`: sessão 100 → `accepted false`, estado igual.
  - `'aviso de 90% uma vez por janela'`: de 85 para 91 → `notify true`; outro prompt → `notify false`; `resetSession` e subir de novo a 91 → `notify true`.
  - `'+1 hora além das 5h renova a janela'`: `advance` de 4h50 + 60 min → `session 0`, `warned false`, `startMs` = novo `nowMs`, semana igual.
  - `'previsão'`: sessão 10 → `calm`; sessão 60 com 4h decorridas → `watch`; sessão 60 com 30 min decorridos → `runout` e `atMs < resetMs`; 100 → `exhausted`.
  - `'formatHM'`: `formatHM(new Date(2026, 0, 1, 9, 5).getTime()) === '09:05'`.
- [ ] **Step 2:** Adicionar os nomes a `NODE_TESTS` e rodar `npm run test:node site-sim` → FAIL (import de `../site/sim.js` ausente). Rodar `npm run test:node estrelas` e `novidades` → PASS (já existiam, agora entram no Node e no CI).
- [ ] **Step 3:** Implementar `site/sim.js` com as assinaturas acima (sem DOM).
- [ ] **Step 4:** `npm run test:node` → todos PASS.
- [ ] **Step 5:** Commit `feat(site): lógica do playground`.

---

### Task 2: Sistema, releases e ferramenta de verificação

**Files:**
- Create: `site/sistema.js`, `site/releases.js`, `tests/site-sistema.test.js`, `tests/site-releases.test.js`, `scripts/site-check.mjs`
- Modify: `site/novidades.js` (usa `fetchReleases`), `tests/node-run.js` (adiciona `'site-sistema', 'site-releases'`)

**Interfaces:**
- Produces:
  - `detectOs({userAgent = '', platform = '', uaDataPlatform = '', maxTouchPoints = 0}) -> 'linux'|'windows'|'mac'|'mobile'|'unknown'`. Ordem: Android/iPhone/iPod/"Mobi" → `mobile`; `Macintosh` com `maxTouchPoints > 1` → `mobile`; Windows → `windows`; Mac → `mac`; Linux/X11/CrOS → `linux`; resto `unknown`. `uaDataPlatform` (de `navigator.userAgentData.platform`) tem prioridade quando presente, exceto se `mobile`.
  - `currentOs() -> mesmo tipo`, lendo `navigator` (só chamada pelos módulos de DOM).
  - `heroChoice(os) -> 'linux'|'windows'` (`windows` só para `windows`).
  - `installChoice(os) -> 'linux'|'windows'|'mac'|null` (`mobile`/`unknown` → `null`).
  - `envChoice(os) -> 'gnome'|'windows'|'mac'` (`windows`→`windows`, `mac`→`mac`, resto→`gnome`).
  - `RELEASES_API = 'https://api.github.com/repos/gaabrenno/breath/releases?per_page=8'`, `LATEST_URL = 'https://github.com/gaabrenno/breath/releases/latest'`.
  - `fetchReleases(fetchFn = globalThis.fetch) -> Promise<Release[]>`: memoizado (a mesma promessa para chamadas repetidas); filtra `draft`/`prerelease`; rejeita em `!res.ok`. `resetReleasesCache()` exportado só para testes.
  - `exeUrl(releases) -> string|null`: `browser_download_url` do primeiro asset cujo `name` casa `/_x64-setup\.exe$/` na primeira release que tiver um; `null` se nenhuma.
  - `novidades.js`: `load()` passa a usar `fetchReleases()`; exports atuais intactos.
  - `scripts/site-check.mjs` (CLI): `node scripts/site-check.mjs [--width 1440] [--height 900] [--scroll <0..1|#id>]... [--click <seletor>]... [--reduced-motion] [--no-js] [--out <dir>]`. Serve `site/` em porta livre (`node:http`), abre `microsoft-edge --headless=new --remote-debugging-port=0`, conecta por WebSocket (CDP), aplica largura/flags, executa as ações em ordem tirando uma captura PNG após cada uma (`<out>/NN-<acao>.png`, padrão `out` = scratchpad passado por `--out`), e imprime JSON `{consoleErrors: [...], horizontalOverflow: boolean, shots: [...]}`. Código de saída 1 se houver erro de console ou `scrollWidth > innerWidth`.

- [ ] **Step 1: Testes que falham.**
  - `tests/site-sistema.test.js`: UAs reais —
    - Windows 11 Chrome → `windows`;
    - macOS Safari → `mac`;
    - Ubuntu Firefox (`X11; Ubuntu; Linux x86_64`) → `linux`;
    - Android Chrome (`Linux; Android 14`) → `mobile`;
    - iPhone → `mobile`;
    - iPad (`Macintosh` + `maxTouchPoints: 5`) → `mobile`;
    - `uaDataPlatform: 'Windows'` com UA vazio → `windows`;
    - vazio → `unknown`.
    Mais tabelas de `heroChoice`, `installChoice`, `envChoice` para os cinco sistemas.
  - `tests/site-releases.test.js`:
    - `exeUrl` com release `v1.2.0` contendo `Breath_1.2.0_x64-setup.exe`, `.sig` e `latest.json` → URL do `.exe`;
    - lista vazia → `null`;
    - releases sem `.exe` → `null`;
    - `fetchReleases` com `fetchFn` falso chamado duas vezes → `fetchFn` chamado 1 vez e drafts/prereleases removidos;
    - `fetchFn` com `ok: false` → rejeita.
- [ ] **Step 2:** `npm run test:node site-` → FAIL (módulos ausentes).
- [ ] **Step 3:** Implementar `site/sistema.js` e `site/releases.js`; trocar o `fetch` de `novidades.js` por `fetchReleases()` (o filtro de draft/prerelease sai de lá).
- [ ] **Step 4:** `npm run test:node` → todos PASS (incluindo `novidades` inalterado).
- [ ] **Step 5:** Implementar `scripts/site-check.mjs`. Verificar com a página atual: `node scripts/site-check.mjs --out <scratch>/check --scroll 0.5` → imprime JSON com `consoleErrors: []`, `horizontalOverflow: false` e 2 capturas. (Erros de rede da API do GitHub em headless devem ser filtrados se forem só `api.github.com`; documentar no topo do script.)
- [ ] **Step 6:** Commit `feat(site): detecção de sistema, releases compartilhadas e verificador headless`.

---

### Task 3: Casca nova da página, cabeçalho e topo

**Files:**
- Create: `site/styles.css`, `site/topo.js`
- Modify: `site/index.html` (reescrita: `<head>`, cabeçalho, topo; demais seções portadas com marcação atual e classes novas para não perder conteúdo até as Tasks 5–6)

**Interfaces:**
- Consumes: `currentOs`, `heroChoice` (Task 2); `fetchReleases`, `exeUrl`, `LATEST_URL` (Task 2).
- Produces:
  - Tokens CSS em `:root` de `styles.css`: `--air #0d172b`, `--paper #142139`, `--deep #091122`, `--ink #e9eef8`, `--ink-soft #a3b1cc`, `--line` (borda semi-transparente), `--blue`, `--yellow`, `--red`, `--ease-out`, `--ease-in-out`, `--sans "Geist"`, `--mono "Geist Mono"`.
  - Classes base `.btn`, `.btn-primary`, `.btn-ghost` com o `:active` das Global Constraints, usadas por todas as tarefas.
  - `[data-copy="<id>"]` → botão Copiar genérico (copia `textContent` do `#id`, mostra "Copiado" por 1,6s; falha → "Selecione e copie").
  - Atributo `data-enter` + `style="--d:<ms>"` para a coreografia de entrada do topo (classe `.is-ready` no `<html>` dispara).
  - IDs: `#instalar` (âncora da seção Instalar), `#playground` (contêiner vazio do terminal, preenchido na Task 4), `#hero-install` com botões `[data-hero-os="linux|windows"]` e painéis `[data-hero-panel="linux|windows"]`, `#hero-exe` (link do instalador).

- [ ] **Step 1:** `<head>`: `<title>Breath · Seus limites do Claude na barra do seu computador</title>`, `description`/`og:*` com "barra do seu computador", fontes Geist/Geist Mono com `preconnect` e `display=swap`, `<link rel="stylesheet" href="styles.css">`, módulos `type="module"`.
- [ ] **Step 2:** Cabeçalho: logo com o arco "vivo" e o medidor "NN% da página" (lógica atual, movida para `topo.js`, atualizando atributos do próprio arco em `requestAnimationFrame`), link GitHub com `[data-estrelas]`, botão "Instalar" → `#instalar`. Atalho `i` (sem modificadores, fora de campos de texto): `document.getElementById('instalar').scrollIntoView({behavior: 'instant'})` e foco no título da seção.
- [ ] **Step 3:** Topo: rótulo mono `// para quem vive no Claude Code`, `<h1>Saiba antes do seu limite acabar.</h1>`, frase "O Breath mostra na barra do seu computador quanto você já usou do Claude na sessão de 5 horas e na semana, e avisa antes de acabar.", bloco `#hero-install`:
  - seletor Linux | Windows (`role="tablist"`);
  - painel Linux: comando + Copiar, **visível no HTML estático**;
  - painel Windows: botão "Baixar instalador (.exe)" `#hero-exe`, `href` inicial `LATEST_URL`, trocado por `exeUrl(...)` quando `fetchReleases` resolve;
  - linha "Linux · Windows 11 · macOS em breve";
  - para `currentOs() === 'mac'`, nota "macOS em breve: por enquanto, Linux e Windows 11.".
  À direita, `#playground` com um retrato estático (bandeja com anéis 42/78 e uma linha de log) para sem-JS.
- [ ] **Step 4:** Coreografia de entrada (choreograph do Emil), uma vez por carregamento, via `.is-ready` aplicada no primeiro `requestAnimationFrame`:

  | Elemento | Papel | Início | Duração | Movimento |
  | --- | --- | --- | --- | --- |
  | `h1` | Lead | 0ms | 600ms | opacity 0→1 + translateY(12px→0), `--ease-out` |
  | rótulo + frase | Support | 80ms | 500ms | opacity + 8px |
  | `#hero-install` | Support | 140ms | 500ms | opacity + 6px |
  | `#playground` | Decoration | 0ms | 400ms | só opacity |
  | cabeçalho | Static | — | — | — |

  Nada bloqueia clique; com movimento reduzido, só opacity, 200ms, sem atraso.
- [ ] **Step 5:** Portar as seções existentes (como funciona, onde, instalar, novidades, estrela, rodapé) para a casca nova sem perder texto nem IDs (`#instalar`, `#novidades`, `#versoes`, `[data-versao]`, `[data-estrelas]`, `[data-copy]`), com estilo provisório coerente com os tokens. As "brisas" ficam só no topo, opacidade máx. 0.12, desligadas em movimento reduzido.
- [ ] **Step 6:** Verificar: `npm run test:node` PASS; `node scripts/site-check.mjs --width 1440 --out <scratch>/t3` e `--width 390` e `--no-js` → `consoleErrors: []`, sem overflow; na captura `--no-js` o comando Linux aparece no topo. Conferir nas capturas que o comando de instalação está no primeiro viewport em 1440×900 e 390×844.
- [ ] **Step 7:** Commit `feat(site): nova casca, cabeçalho e topo com instalação`.

---

### Task 4: Playground e capítulo de rolagem

**Files:**
- Create: `site/playground.js`, `site/capitulo.js`, `tests/site-capitulo.test.js`
- Modify: `site/index.html` (terminal em `#playground`; seção `#como-funciona` vira o capítulo), `site/styles.css`, `tests/node-run.js` (adiciona `'site-capitulo'`)

**Interfaces:**
- Consumes: tudo de `site/sim.js` (Task 1); `.btn*`, tokens (Task 3).
- Produces:
  - `chapterAt(progress: number) -> {stage: 1|2|3, pct: number}` em `site/capitulo.js` (exportada, pura; o resto do módulo só liga DOM quando `typeof document !== 'undefined'`). `progress` limitado a [0, 1]. Terços: `[0, 1/3)` → stage 1, `pct` linear 0→70; `[1/3, 2/3)` → stage 2, 75→88; `[2/3, 1]` → stage 3, 90→100.
  - Componente visual de anel reutilizável: `<svg class="ring" viewBox="0 0 40 40">` com `circle.ring-track` e `circle.ring-arc` (`pathLength="100"`, `stroke-dasharray="100"`), valor aplicado como `stroke-dashoffset = 100 - pct` direto no `circle`; CSS `.ring-arc { transition: stroke-dashoffset 700ms var(--ease-out), stroke 200ms ease }`. Usado também pela Task 5.

- [ ] **Step 1:** Testes de `chapterAt` em `tests/site-capitulo.test.js`:
  - `0 → {1, 0}`; `1/6 → {1, 35}`; `0.3333 → stage 1`; `1/3 → {2, 75}`; `0.5 → {2, 81.5}`; `2/3 → {3, 90}`; `1 → {3, 100}`;
  - `-0.5 → {1, 0}`; `7 → {3, 100}`;
  - para todo `p` em passos de 0.01, `levelColor(chapterAt(p).pct)` é azul no stage 1, amarelo no 2, vermelho no 3.
  Rodar → FAIL.
- [ ] **Step 2:** Implementar `chapterAt` → testes PASS.
- [ ] **Step 3:** Playground (`playground.js`), comportamento do spec §3 com `sim.js`:
  - botões "⏎ Enviar prompt" (e Enter com foco dentro do terminal), "⏩ +1 hora", "↺ Reset da sessão";
  - log com as últimas 7 linhas, cada uma entrando por `@starting-style` (opacity 0 + translateY(4px) → 200ms `--ease-out`);
  - prompts de exemplo realistas em rotação (mín. 8, em pt-BR, tarefas de programação);
  - bandeja com anéis 5h/semana, número tabular e `levelColor`;
  - linha de previsão (`aria-live="polite"`): `calm` → "Tranquilo. Sessão reseta às {HH:MM}", `watch` → "Atenção, mas dá até o reset das {HH:MM}", `runout` → "Nesse ritmo, acaba às {HH:MM}, antes do reset", `exhausted` → "Sessão esgotada. Volta às {HH:MM}";
  - aviso "Claude: 90% do limite" ao `notify`: entra 400ms `ease` (translateY(12px)+opacity), fica 3,2s, sai 200ms; transitions (não keyframes);
  - prompt recusado → linha "✕ limite da sessão atingido";
  - relógio começa em `Date.now()`.
- [ ] **Step 4:** Capítulo (`#como-funciona`): seção com altura `300vh` (≥ 900px de largura) / `220vh` (abaixo), palco `position: sticky; top: <altura do cabeçalho>`.
  - No palco: anel grande (≈ 280px desktop, 200px celular) com o número no centro, texto da etapa, indicador "1/3".
  - Um laço `scroll` passivo + `requestAnimationFrame` calcula `progress` da seção, aplica `chapterAt` no `circle` e no número; troca de etapa troca o texto com fade + 8px, 250ms `--ease-out`.
  - Na etapa 3 o aviso de 90% entra uma vez (ao entrar na etapa) e sai ao voltar para a 2.
  - Textos das etapas: títulos "Veja de relance" / "Saiba antes de acabar" / "Um aviso aos 90%", com as descrições atuais da seção "Como funciona" e a frase de previsão "Nesse ritmo, você esgota a sessão por volta das 16:40".
  - Movimento reduzido ou sem JS: a seção perde a altura extra e mostra os três estados como cartões estáticos lado a lado (empilhados no celular), com o anel em 40/80/94.
- [ ] **Step 5:** Verificar:
  - `npm run test:node` PASS;
  - `node scripts/site-check.mjs --click '#playground [data-act=send]'` ×14 → captura com aviso de 90% visível, anel vermelho, sem erros;
  - `--scroll` em 0.2, 0.5 e 0.9 do capítulo (usar `--scroll '#como-funciona'` + deslocamentos) → anel azul/amarelo/vermelho e texto da etapa certa;
  - `--scroll '#instalar'` → sem erros;
  - `--reduced-motion` → cartões estáticos.
- [ ] **Step 6:** Commit `feat(site): playground e capítulo de rolagem`.

---

### Task 5 (CHECKPOINT do dono): aprovação visual

- [ ] **Step 1:** Servir `site/` localmente (`python3 -m http.server 8077 --directory site --bind 127.0.0.1`) e gerar capturas 1440 e 390 do topo, do playground com aviso e do capítulo nas três etapas.
- [ ] **Step 2:** Enviar as capturas e o endereço local ao dono e **parar** até a aprovação. Ajustes pedidos entram como commits nesta tarefa antes de seguir.

---

### Task 6: Seletor de ambiente, Instalar, Novidades e fim

**Files:**
- Create: `site/ambientes.js`, `site/instalar.js`
- Modify: `site/index.html`, `site/styles.css`

**Interfaces:**
- Consumes: `currentOs`, `envChoice`, `installChoice` (Task 2); anel reutilizável (Task 4); `[data-copy]` (Task 3).
- Produces: abas `[role=tab][data-env="gnome|kde|waybar|windows|mac"]` com painéis `[role=tabpanel][data-env-panel=…]`; painéis de instalação `#os-linux`, `#os-windows`, `#os-mac` com botões `.os-btn[aria-controls]` (mesma marcação semântica de hoje).

- [ ] **Step 1:** "Onde funciona" (`#onde`): abas GNOME, "KDE / bandeja", "waybar / i3", "Windows 11", "macOS". Cada painel:
  - uma reconstrução HTML/CSS da barra com os anéis (GNOME: barra superior + painel de detalhes; KDE: bandeja com 2 ícones + painel junto do "mouse"; waybar: módulo de texto `◔ 42% · 78%` em barra estilo waybar; Windows: barra de tarefas com bandeja e o aviso para fixar);
  - a frase da tabela atual daquele ambiente;
  - macOS: "Ainda não disponível. Está nos planos." + link `#novidades`.
  Comportamento:
  - aba inicial: `envChoice(currentOs())`; setas ←/→ trocam de aba (`aria-selected`, `tabindex`);
  - troca cruzada: o painel que sai fica `position:absolute` e some em 200ms (opacity + `blur(2px)`), o novo entra em 200ms `--ease-out` (opacity + `blur(2px)`→0), contêiner com altura da maior aba (sem salto);
  - troca por teclado sem animação.
  - Sem JS: todos os painéis visíveis empilhados.
- [ ] **Step 2:** Instalar (`#instalar`): marcação e textos atuais (comandos, nota do winget, Smart App Control, requisitos, FAQ), visual novo. `instalar.js`:
  - abre `installChoice(currentOs())` (null → todos fechados);
  - clique no aberto fecha;
  - painel abre com fade + 6px, 200ms `--ease-out`.
  - Sem JS: os três visíveis.
- [ ] **Step 3:** Novidades com o visual novo (sem mudar `novidades.js` além da Task 2). Fim "Seu fôlego chegou a 100%" + botão de estrela com `[data-estrelas]`; rodapé.
- [ ] **Step 4:** Verificar:
  - `site-check` 1440/390 clicando cada aba (`--click '[data-env=kde]'` etc.) e cada `.os-btn` → sem erros, sem overflow, sem salto de altura visível entre capturas;
  - `--no-js` → todos os painéis legíveis.
- [ ] **Step 5:** Commit `feat(site): ambientes, instalação, novidades e fim`.

---

### Task 7: Acabamento, auditoria de movimento e PR

**Files:**
- Modify: `site/index.html`, `site/styles.css`, módulos `site/*.js` conforme achados

- [ ] **Step 1:** Rodar a auditoria `review-animations` do plugin `emil@emilkowalski` (skill `emil:review-animations`; se a sessão não a listar, ler `~/.claude/plugins/cache/emilkowalski/emil/*/skills/review-animations/SKILL.md` e `STANDARDS.md` e aplicar) sobre `site/styles.css` e `site/*.js`. Corrigir todo achado de severidade alta/média; registrar no PR os baixos não corrigidos com motivo.
- [ ] **Step 2:** Checagens:
  - `site-check` com `--width 320`, `--width 390 --reduced-motion`, `--no-js` → sem overflow, sem erros;
  - foco visível percorrendo a página com Tab (captura após 10× Tab via `--key Tab`, se o script suportar; senão verificação manual descrita no PR);
  - contraste AA dos textos `--ink-soft` sobre `--air`/`--paper` (calcular e citar no PR);
  - peso (meta do spec de não piorar a performance): `index.html` + `styles.css` + `site/*.js` somados ≤ 120 KB sem compressão, nenhuma imagem raster, e no `site-check` nenhuma tarefa longa visível (rolagem do capítulo fluida na captura em sequência). Citar os números no PR.
- [ ] **Step 3:** `npm run test:node` PASS; `node --check` em cada `site/*.js` e `scripts/site-check.mjs`.
- [ ] **Step 4:** Commit `polish(site): auditoria de movimento e acessibilidade`.
- [ ] **Step 5:** Perguntar ao dono antes do push. Com o sim: `git push -u origin feat/site-premium` e `gh pr create` com resumo, capturas (anexadas como links de artifact ou descritas) e a tabela de achados da auditoria; corpo termina com a atribuição de PR do Claude Code.
