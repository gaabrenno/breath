# Nova landing page do Breath (direção B2: playground + história)

Data: 2026-12-01 · Escopo: `site/` (GitHub Pages)

## Intenção

A landing page atual funciona, mas é estática e genérica. O objetivo é uma experiência premium e personalizada, no nível dos sites do Awwwards, **sem encher de animação**: cada movimento precisa explicar o produto ou responder ao usuário.

Público: programadores que usam o Claude (Claude Code, site, app) e esbarram nos limites de 5 horas e da semana. Reconhecem um site bem feito, desconfiam de enfeite e gostam de detalhes técnicos bem resolvidos (terminal, atalhos de teclado).

O site precisa equilibrar duas coisas (palavras do dono do projeto: "que a pessoa chegue e entenda rapidamente a proposta, clique e instale, e ao mesmo tempo se encante e se divirta"):

1. Em segundos: entender o que é o Breath e achar o comando de instalação.
2. Para quem fica: encantar no caminho, com interações que explicam o produto brincando.

Referências que o dono gosta: Apple e o site do Lando Norris. O que se tira deles: o produto é o protagonista e a rolagem conta a história. No Breath, o "produto físico" são os dois anéis.

Base de boas práticas: as skills de Emil Kowalski (`emilkowalski/skills`, instaladas como plugin `emil@emilkowalski`), em especial `emil-design-eng`, `find-animation-opportunities`, `choreograph`, `animate`, `animation-performance` e `review-animations`.

## Metas, não-metas e anti-metas

**Metas**
- Topo que explica o produto em segundos e deixa instalar sem rolar (comando visível e copiável no primeiro viewport, desktop e celular).
- Um playground (terminal simulado) em que a pessoa "usa o Claude" e vê os anéis, as cores, a previsão e o aviso de 90% funcionarem.
- Um capítulo guiado pela rolagem que explica os estados (azul, amarelo, vermelho, previsão, aviso).
- Um seletor que mostra como o Breath aparece em cada ambiente (GNOME, KDE/bandeja, waybar/i3, Windows 11), com macOS como "em breve".
- Instalação com o sistema do visitante pré-selecionado.
- Página leve, sem dependências novas, rodando liso no celular.

**Não-metas**
- Não muda o app, o instalador nem o README (exceto se algum texto do site for copiado de lá).
- Não traduz o site (continua pt-BR).
- Não adiciona analytics, cookies nem formulários.

**Anti-metas (seria fracasso mesmo funcionando)**
- Animação que não explica nada: cursor customizado, texto digitado letra por letra, partículas, paralaxe de fundo, scroll-jacking (a rolagem nunca é sequestrada; o capítulo usa `position: sticky` com a rolagem nativa).
- Instalar ficar mais difícil de achar do que hoje.
- Página travando no celular ou com Lighthouse de performance pior que o atual.
- Movimento para quem pediu menos movimento (`prefers-reduced-motion`).

## Restrições

- **Sem build.** O workflow `.github/workflows/pages.yml` publica a pasta `site/` como está. Continua assim.
- `site/novidades.js` e `site/estrelas.js` são importados pelos testes (`tests/novidades.test.js`, `tests/estrelas.test.js`). As funções exportadas (`kindOf`, `notesHtml`, `releaseView`, `formatStars`) mantêm nome e comportamento. JS novo vai em módulos próprios em `site/`.
- Fontes só do Google Fonts; nenhum script de CDN.
- O aviso "a entrada no winget ainda está sendo publicada" continua até o PR microsoft/winget-pkgs#493392 ser mergeado.
- Funciona sem JavaScript no essencial: texto, comando de instalação e links legíveis; o playground e o capítulo mostram um estado estático coerente.

## Abordagens consideradas

| Abordagem | Troca | Decisão |
| --- | --- | --- |
| HTML/CSS/JS puros, sem build; CSS transitions, `@starting-style`, WAAPI e um laço de rolagem leve | Um pouco mais de código à mão para a rolagem | **Escolhida** (call do Claude, o dono delegou o "como"). Mantém Pages e testes como estão; Emil recomenda CSS/WAAPI por rodarem no compositor |
| Biblioteca via CDN (GSAP ScrollTrigger ou Motion) | Facilita o scroll; mais peso, dependência de terceiros e de CDN | Descartada: o que precisamos cabe em poucas linhas |
| Framework (Astro/React) | Componentes; exige build, muda o Pages, quebra os imports dos testes | Descartada: peso demais para uma página |

Direção visual escolhida pelo dono, entre A (produto herói, Apple), B (playground para devs) e C (editorial, Lando Norris): **B**, com a estrutura **B2** (playground no topo + capítulo de história + seletor de ambiente).

## Identidade visual

- **Mantém:** logo atual (SVG), as cores de estado do app (azul `#3b8eea`, amarelo `#f5c542`, vermelho `#e5484d`), fundo azul-noite (`#0d172b` e vizinhos), o logo do cabeçalho que "consome" conforme a página rola (já existe).
- **Reinventa:** layout, ritmo, tipografia, componentes. Call do Claude: trocar Atkinson Hyperlegible por **Geist** e **Geist Mono** (Google Fonts), família familiar ao público dev e com números tabulares; manter tamanhos generosos e contraste AA.
- Superfícies: bordas semi-transparentes e sombras suaves em vez de bordas sólidas (Emil). Raio consistente (12–16px em cartões, 8–10px em botões).

## Estrutura da página (de cima para baixo)

### 1. Cabeçalho fixo
Logo que enche com a rolagem e "NN% da página" (comportamento atual), link GitHub com estrelas (`estrelas.js`), e um botão **Instalar** que leva à seção de instalação. Atalho de teclado `i` também leva à instalação (sem animação de rolagem quando acionado pelo teclado? ver "Movimento"; usa rolagem nativa `instant`).

### 2. Topo (hero) — texto + terminal
- Esquerda: rótulo mono `// para quem vive no Claude Code`, título "Saiba antes do seu limite acabar.", uma frase de apoio, o **bloco de instalação** e a linha "Linux · Windows 11 · macOS em breve".
- Bloco de instalação do topo (decidido pelo dono):
  - Um seletor pequeno **Linux | Windows**, já marcado no sistema detectado. macOS, celular, sistema desconhecido e sem JavaScript: marcado em **Linux** (o HTML estático já vem com Linux visível).
  - **Linux:** o comando `curl … | bash` com botão Copiar.
  - **Windows, enquanto o winget não está no ar:** botão **"Baixar instalador (.exe)"** que leva ao `.exe` da versão mais recente. O nome do arquivo leva a versão (`Breath_X.Y.Z_x64-setup.exe`), então o link é resolvido pela API de Releases (a mesma chamada de `novidades.js` pode ser reaproveitada); sem resposta da API, o botão aponta para `https://github.com/gaabrenno/breath/releases/latest`. Quando o PR do winget for mergeado, o Windows passa a mostrar `winget install gaabrenno.Breath` com Copiar (mudança de uma linha, fora deste escopo).
  - **Visitante no macOS:** uma linha discreta "macOS em breve" abaixo do bloco.
- Direita: **o playground**, um terminal simulado (ver abaixo).
- No celular: texto e comando primeiro, terminal depois.

### 3. Playground (terminal simulado)
Comportamento (o protótipo do brainstorm em `.superpowers/brainstorm/…/propostas-b-v2.html` é a referência de sensação, não código a copiar):
- Botões: **Enviar prompt** (também Enter quando o terminal tem foco), **+1 hora**, **Reset da sessão**.
- Cada prompt adiciona uma linha `› claude "<prompt de exemplo realista>" +N%` e soma 6–13% na sessão e cerca de 1/6 disso na semana. Semana começa em ~36%.
- Embaixo, uma "bandeja" com os dois anéis (5h e semana), número no centro e cor por nível (azul < 75%, amarelo ≥ 75%, vermelho ≥ 90%, mesmas faixas do app).
- Uma linha de previsão no estilo do app: "Tranquilo", "Nesse ritmo, acaba às HH:MM, antes do reset", "Sessão esgotada".
- Ao passar de 90%: um aviso no estilo de notificação do sistema ("Claude: 90% do limite"), uma vez por janela, como o app.
- No limite (100%), novos prompts mostram "limite da sessão atingido".
- Horários: relativos à hora local do visitante (call do Claude: começa "agora", reset em +5h), para parecer real.
- O log mostra as últimas ~7 linhas; acessível com `aria-live="polite"` na previsão (não no log inteiro).
- O número e as cores do terminal seguem a mesma lógica de faixas do app (`extension/lib` tem as regras; o site reimplementa as poucas linhas necessárias em vez de importar, porque `site/` é publicado sozinho).

### 4. Capítulo "Seu fôlego, sempre à vista" (guiado pela rolagem)
- Seção alta (~300vh no desktop, ~220vh no celular) com um palco `position: sticky`.
- No palco: **um anel grande** (o de 5h) e, ao lado, um texto que troca por etapa. A rolagem escolhe a etapa (três terços da seção) e, dentro de cada etapa, move o preenchimento do anel numa faixa própria, para que **número e cor sigam sempre as faixas do app** (amarelo ≥ 75%, vermelho ≥ 90%):
  1. Primeiro terço, anel 0 → 70%, azul. "Veja de relance": a cor mostra o nível.
  2. Segundo terço, anel 75 → 88%, amarelo. "Saiba antes de acabar": aparece a previsão ("Nesse ritmo, você esgota a sessão por volta das 16:40").
  3. Último terço, anel 90 → 100%, vermelho. "Um aviso aos 90%": a notificação entra uma vez.
  Entre etapas o anel salta para o início da faixa seguinte com a transição normal do anel (700ms `--ease-out`), não com a rolagem. (Call do Claude.)
- Indicador discreto de etapa (1/3, 2/3, 3/3).
- Sem JS ou com movimento reduzido: as três etapas aparecem empilhadas como cartões estáticos, cada um com seu anel no nível certo.

### 5. "Onde funciona" — seletor de ambiente
- Abas: **GNOME**, **KDE / bandeja** (KDE Plasma, XFCE, Cinnamon, MATE, Budgie), **waybar / i3** (Hyprland, Sway, i3), **Windows 11**, **macOS** (em breve).
- Cada aba mostra uma mini-reconstrução em HTML/CSS da barra daquele ambiente com os anéis do Breath (GNOME: barra superior com dois anéis e o painel ao passar o mouse; KDE: dois ícones na bandeja e o painel junto do mouse; waybar: módulo de texto `◔ 42% · 78%` estilo waybar; Windows: bandeja da barra de tarefas com o aviso para fixar), e uma frase do que muda.
- macOS: mensagem "Ainda não disponível. Está nos planos." com link para as novidades.
- A aba inicial corresponde ao sistema detectado (Linux → GNOME; Windows → Windows 11; macOS → macOS; desconhecido → GNOME).
- Abas acessíveis (`role="tablist"`, setas do teclado).

### 6. Instalar
- Mantém o que existe hoje (seleção Linux / Windows / macOS, comandos, avisos do winget e do Smart App Control, requisitos e FAQ), com o visual novo.
- **Muda:** o sistema detectado já vem aberto (antes os três começavam fechados). Sistema desconhecido ou celular: todos fechados, como hoje. Clicar no aberto continua fechando.
- Botão Copiar com confirmação ("Copiado") e o comando inteiro visível (quebra de linha, sem cortar).

### 7. Novidades
`novidades.js` como hoje, com o visual novo. A versão atual também alimenta `[data-versao]`.

### 8. Fim: "Seu fôlego chegou a 100%"
Mantém a ideia atual: o logo do cabeçalho chega a 100% (vermelho) no fim da página, e o bloco final convida a dar uma estrela no GitHub. Rodapé igual ao atual ("projeto independente, sem ligação com a Anthropic").

## Movimento (regras e inventário)

Regras gerais (Emil):
- Tokens: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`. Nunca `ease-in` em UI. Nunca `transition: all`.
- Interações abaixo de 300ms; entradas explicativas de marketing podem ir a 500–600ms.
- Animar só `transform` e `opacity`. Exceções aceitas: `stroke-dashoffset` e `stroke` dos anéis SVG (elemento pequeno, é o próprio produto) e `filter: blur(≤4px)` numa troca cruzada.
- Hover só com `@media (hover: hover) and (pointer: fine)`.
- Tudo pressionável tem `:active { transform: scale(0.97) }` com `transition: transform 160ms var(--ease-out)`.
- Nada nasce de `scale(0)`; entradas partem de `scale(0.95–0.97)` + `opacity: 0`.
- Transitions (interrompíveis) em vez de keyframes para tudo que o usuário pode disparar repetidamente.
- Atalhos de teclado não animam.
- `prefers-reduced-motion: reduce`: sem deslocamento; mantém fades curtos e mudanças de cor; o capítulo de rolagem vira cartões estáticos.
- Elementos que a rolagem controla recebem `transform`/atributos diretamente no elemento (não variáveis CSS em contêiner pai), atualizados em `requestAnimationFrame`.

Inventário (o que se move e por quê):

| Momento | Propósito | Movimento |
| --- | --- | --- |
| Entrada do topo (uma vez por visita) | Explicação/primeira impressão | Título (lead) sobe 12px + fade 600ms; apoio 80ms depois; comando 140ms; terminal (decoração inicial) só fade. Stagger não uniforme; nada bloqueia clique |
| Anéis do playground | Explicação | `stroke-dashoffset` 700ms `--ease-out`; cor 200ms `ease` |
| Nova linha no log | Evitar salto | `@starting-style` opacity 0 + translateY(4px) → 200ms `--ease-out` |
| Aviso de 90% (playground e capítulo) | Estado/explicação | Entra 400ms `ease` subindo da borda inferior; sai 200ms pela mesma borda (saída mais rápida que entrada) |
| Botões | Feedback | `scale(0.97)` 160ms |
| Capítulo de rolagem | Explicação | Anel acompanha a rolagem (sem easing, é a rolagem); textos das etapas trocam com fade + 8px, 250ms `--ease-out` |
| Troca de aba do ambiente | Evitar salto | Troca cruzada 200ms com `blur(2px)` no meio; o conteúdo antigo sai do fluxo na hora (sem esperar) |
| Abrir painel de sistema na instalação | Evitar salto | Fade + 6px, 200ms `--ease-out` |
| Logo do cabeçalho | Estado | Já existe; mantém |
| "Brisas" de fundo atuais | Decoração | Ficam só no topo, mais sutis; desligadas em movimento reduzido |

Rejeitado de propósito: cursor customizado, digitação letra por letra, partículas, paralaxe, contadores numéricos animados fora do produto, animação no atalho `i`.

## Acessibilidade e qualidade

- Contraste AA no texto; foco visível (`:focus-visible`) em tudo que é clicável.
- Playground usável só com teclado; botões reais (`<button>`).
- Sem rolagem horizontal em 320px de largura.
- Fontes com `display=swap` e `preconnect`; nenhuma imagem pesada (tudo SVG/CSS).
- Meta tags atualizadas: `<title>`, `description` e `og:*` deixam de dizer "Linux e do Windows" e passam a "seu computador".

## Verificação

- `node tests/node-run.js` (ou o comando de testes atual) continua passando.
- Capturas headless em 1440px e 390px (topo, capítulo em três posições de rolagem, seletor, instalação) para revisão do dono.
- **Ponto de aprovação no meio** (call do Claude): depois de topo, playground e capítulo prontos, o dono vê o site rodando localmente e aprova a direção visual antes de seletor, instalação e acabamento.
- Auditoria final com a skill `review-animations` do Emil; achados importantes corrigidos antes do PR.
- Teste manual: teclado só, `prefers-reduced-motion`, sem JavaScript.

## Entrega

Branch `feat/site-premium`, um PR para `main`. O deploy acontece no merge (workflow do Pages).

## Calls do Claude (para o dono conferir)

1. Fontes Geist + Geist Mono no lugar da Atkinson Hyperlegible.
2. Horários do playground relativos à hora local do visitante.
3. Instalação abre o sistema detectado (antes, tudo começava fechado); desconhecido/celular continua fechado.
4. Atalho de teclado `i` para ir à instalação.
5. Capítulo de rolagem só com o anel de 5h (o semanal aparece no playground e no seletor).
6. As "brisas" ficam só no topo, mais sutis.

## Deixado para quem constrói

Textos finos de cada etapa e de cada ambiente, os prompts de exemplo do playground, as medidas exatas e as reconstruções visuais de cada barra, desde que respeitem as regras acima.
