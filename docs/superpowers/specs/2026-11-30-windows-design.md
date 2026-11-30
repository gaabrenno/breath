# Breath — Windows — Design

Data: 2026-11-30 · Status: rascunho, aguardando aprovação

## Intenção

Levar o Breath ao **Windows** com a mesma promessa do Linux: os dois anéis
(sessão de 5h e semana) sempre à vista na barra de tarefas, com cores, estimativa,
aviso de ritmo e notificação aos 90%, **sem login e sem configuração**. O macOS
fica para uma etapa seguinte.

Restrição central: **tudo gratuito**, para quem usa e para quem mantém (sem
certificado de assinatura pago, sem serviços pagos).

## Objetivos

1. **Dois ícones na bandeja do Windows 11**, um por anel, com a % no centro e a
   mesma lógica de cores e tracejado da extensão e da bandeja Linux.
2. **Detalhes** na dica ao passar o mouse e num painel ao clicar: plano, aviso de
   ritmo, sessão, semanal (e Opus/Sonnet quando houver), reset e idade do dado.
3. **Ações**: "Atualizar agora", "Abrir uso no claude.ai", "Fixar na barra…",
   "Sair".
4. **Notificação aos 90%** (toast nativo do Windows).
5. **Convite para fixar os anéis na barra** (veja "Fixar na barra").
6. **Iniciar com o Windows**.
7. **Distribuição gratuita pelo winget** (`winget install gaabrenno.Breath`), com
   o instalador publicado no GitHub Releases.
8. **Atualização automática** própria, gratuita, com aviso por toast, como no
   Linux.
9. **Uma só lógica**: Linux e Windows usam o mesmo núcleo JS de `extension/lib/`.

## Fora do escopo

- macOS.
- **Microsoft Store**: fica para a etapa seguinte (veja "Depois: Store").
- Windows 10.
- Comando `breath` no terminal do Windows (pode vir depois, veja "Deixado para
  quem constrói").
- Tradução para outros idiomas (só a preparação, veja "Decisões").
- Mudanças de comportamento na extensão GNOME ou na bandeja Linux.

## O que não pode acontecer

- Qualquer custo para o usuário ou para o mantenedor.
- Alterar `%USERPROFILE%\.claude\.credentials.json` ou mostrar o token em logs,
  erros ou na interface.
- O token sair para qualquer host que não `api.anthropic.com` (sem seguir
  redirects, como hoje em `api.js`).
- Martelar a API: mesmo intervalo/backoff do `Controller` (120 s a 600 s).
- Quebrar o Linux: a extração do núcleo não pode mudar o comportamento nem os
  testes atuais.
- Fixar os ícones na barra por trás do usuário (ajuste `IsPromoted` no registro):
  é atalho não documentado e contra a intenção da Microsoft.
- Instalar uma atualização que não foi assinada com a chave do projeto.
- Deixar entradas de inicialização ou arquivos do programa para trás ao
  desinstalar.

## Abordagens consideradas

**Tecnologia:**

- **A) Tauri 2 (Rust + WebView2). Escolhida.** O núcleo JS puro roda sem mudança
  dentro da WebView; o painel vira HTML/CSS; a bandeja e os toasts são nativos via
  Rust. App de ~5–10 MB. O Tauri gera sozinho o instalador NSIS e tem atualizador
  oficial gratuito. Custo: o Rust entra no projeto.
- B) .NET nativo (C#). Melhor encaixe no Windows, mas exigiria reescrever ritmo,
  estimativa e calibração em C#: duas cópias para manter, o mesmo motivo pelo qual
  a reescrita foi descartada no Linux.
- C) Electron. Reaproveita o JS com facilidade, mas ~150 MB e ~100 MB de RAM para
  um indicador de barra.

**Distribuição:**

- Assinar com certificado: custo mensal ou anual. Descartada pela restrição de
  gratuidade.
- Microsoft Store (MSIX assinado pela Microsoft, conta individual gratuita):
  confiável e com atualização pela Store, mas exige conta com verificação de
  identidade, passo extra de MSIX e certificação que pode recusar o app (ele lê o
  login de outro programa e usa um endpoint não documentado). **Adiada.**
- **winget + GitHub Releases. Escolhida para agora.** Sem conta, sem
  certificação, instalador gerado pelo próprio Tauri, publicação automatizável.
  Em troca, o atualizador fica por nossa conta e o público que não usa terminal
  fica para quando a Store entrar.

## Decisões tomadas na conversa

- Windows primeiro; macOS depois.
- Os anéis devem ficar fixos na barra; aceita-se pedir uma ação ao usuário, com um
  aviso para ele fixar.
- Abordagem A (Tauri).
- Tudo gratuito para usuário e mantenedor.
- Distribuição pelo winget agora; Microsoft Store numa etapa seguinte.
- **Só Windows 11** nesta etapa (o Windows 10 saiu de suporte em outubro de 2025 e
  tem outro fluxo de fixar ícones).
- **Teste em máquina real:** o mantenedor não tem Windows agora, mas testa depois.
  O desenvolvimento segue com CI no runner Windows. A validação manual é uma etapa
  própria, com roteiro escrito, antes da primeira publicação no winget.
- **Idioma:** pt-BR. Preparar para i18n sem custo alto: os textos novos do Windows
  (painel, aviso de fixar, menu, toasts) saem de um dicionário `pt-BR`; os textos
  do núcleo compartilhado (`controller`, `text.js`, `format.js`) ficam como estão.
  Traduzir de fato fica para depois.

## Fatos verificados que sustentam o desenho

- No Windows, `~/.claude` é `%USERPROFILE%\.claude`, e as credenciais do Claude
  Code ficam em `.credentials.json`, como no Linux. `CLAUDE_CONFIG_DIR`, quando
  definido, substitui `~/.claude`.
- O Windows 11 não deixa apps se fixarem na barra sozinhos; o usuário liga cada
  ícone em Configurações → Personalização → Barra de tarefas → Outros ícones da
  bandeja (`ms-settings:taskbar`) ou arrasta da área de ocultos (^).
- Num app sem assinatura, o Windows guarda a escolha de "fixado" ligada ao
  caminho do executável e ao identificador do ícone. Por isso o app mora sempre no
  mesmo caminho e se atualiza no lugar.
- O repositório `winget-pkgs` aceita instaladores sem assinatura. A instalação
  pelo `winget` não passa pelo aviso do SmartScreen. Um download direto pelo
  navegador passa.
- O atualizador do Tauri verifica as versões com um par de chaves gerado por nós
  (gratuito), independente de certificado de código.
- O repositório é público: o GitHub Actions com runner Windows é gratuito.

## Como fica para quem usa

1. Instala com `winget install gaabrenno.Breath`. O instalador é por usuário (não
   pede administrador) e coloca o app em `%LOCALAPPDATA%\Breath`.
2. O Breath abre, aparecem dois anéis na bandeja (provavelmente na área de ocultos)
   e um toast:

   ```
   Breath
   Fixe os anéis na barra para vê-los sempre.
   [Fixar agora]   [Depois]
   ```

   "Fixar agora" abre `ms-settings:taskbar`; o toast explica que são dois
   interruptores, "Breath · Sessão" e "Breath · Semana".
3. Passando o mouse em qualquer anel:

   ```
   Claude · Plano Max
   Sessão 42% · reseta 15:00
   Semanal 67% · reseta seg 09:00
   ```

   (o tooltip do Windows tem limite de ~127 caracteres; o aviso de ritmo vai no
   painel).
4. Clique esquerdo abre o painel (janela sem bordas, ancorada perto da bandeja),
   com o mesmo conteúdo do popup Linux:

   ```
   Limites do Claude · Plano Max
   ⚠ Nesse ritmo, você vai esgotar seu limite semanal sexta de madrugada…
   Sessão de 5h   42%  reseta às 15:00
   Semanal        67%  reseta seg 09:00
   Fonte: API /usage · atualizado há 1 min
   [Atualizar agora]  [Abrir uso no claude.ai]
   ```

   Clique direito abre um menu nativo: Atualizar agora · Abrir uso no claude.ai ·
   Fixar na barra… · Sair.
5. Sem Claude Code instalado/logado: os anéis em "sem dados" e o painel diz como
   resolver ("Faça login no Claude Code").
6. Quando sai versão nova, o Breath baixa, instala em segundo plano, reinicia e
   avisa por toast ("Breath atualizado para a versão X"), como no Linux.
7. `winget uninstall gaabrenno.Breath` (ou Configurações → Aplicativos) remove o
   app e a entrada de inicialização.

## Fixar na barra

- O aviso aparece **na primeira execução**.
- Depois, se for possível detectar de forma confiável que um anel está na área de
  ocultos (comparando o retângulo do ícone, via `Shell_NotifyIconGetRect`, com o
  da área visível da bandeja), o aviso volta **no máximo uma vez por semana** e
  para de vez se o usuário escolher "Não mostrar de novo".
- Se a detecção não for confiável, fica só o aviso da primeira execução mais o
  item "Fixar na barra…" no menu. **Precisa ser validado numa máquina real antes
  de virar promessa.**
- Cada ícone tem um identificador fixo que nunca muda entre versões (GUID via
  `NIF_GUID` se a biblioteca de bandeja permitir; senão, `uID` fixo), e o
  executável fica sempre em `%LOCALAPPDATA%\Breath`, para a fixação sobreviver
  às atualizações.

## Arquitetura

```
windows/
  src-tauri/          Rust: bandeja (2 ícones), menu, toasts, autostart,
                      atualizador, comandos de arquivo/HTTP, desenho dos anéis
  ui/                 HTML/CSS/JS do painel + "runtime" que monta o Controller
  winget/             modelo do manifesto (referência; a fonte é o winget-pkgs)
extension/lib/        núcleo JS compartilhado (sem mudança de comportamento)
```

**Núcleo compartilhado.** `controller`, `pace`, `estimate`, `notify`,
`credentials`, `usage`, `tokens`, `thresholds`, `format` já são JS puro com
dependências injetadas, e `linux/text.js` (textos da View) também. A UI Windows
importa esses arquivos diretamente. O build copia `extension/lib/` e
`linux/text.js` para dentro do bundle da UI; não há cópia versionada no
repositório.

**Adaptadores Windows** (o que hoje usa GLib/Gio/Soup):

| Hoje (Linux) | No Windows |
|---|---|
| `api.js` (Soup) | comando Rust `fetch_usage(token)` com `reqwest`, sem redirects, só para `api.anthropic.com`; devolve `{status, body}`; o JS lança `ApiError` igual |
| `store.js` (Gio) | comandos Rust `state_load`/`state_save` em `%LOCALAPPDATA%\Breath\state.json` |
| `logscan.js` (Gio) | o Rust lista `.claude\projects\*\*.jsonl` com tamanho e data e devolve só os bytes novos de cada arquivo (cache incremental por arquivo, como hoje); **o JS faz o parse com `tokens.js`**, para não duplicar a regra de contagem |
| leitura de `.credentials.json` | comando Rust `read_credentials()` que lê `%CLAUDE_CONFIG_DIR%` ou `%USERPROFILE%\.claude\.credentials.json` e devolve o texto só para a WebView; nunca loga |

`ApiError` precisa sair de `api.js` (que importa Soup) para um arquivo puro, por
exemplo `extension/lib/errors.js`, reexportado por `api.js` para não mudar nada
no Linux.

**Anéis.** Desenhados em Rust (ex.: `tiny-skia`) em 16/20/24/32 px conforme o
DPI, com as mesmas cores, tracejado (estimativa) e estado "sem dados" de
`linux/icon.js`. As cores e os limiares vêm de `thresholds.js`; o JS manda ao
Rust só `{percent, state}` de cada anel.

**Ciclo.** O JS roda o `Controller` com `setTimeout` usando `nextIntervalSec`
(como na bandeja Linux). Cada `onUpdate` atualiza os dois ícones, o tooltip e o
painel; `onNotify` vira um toast.

**Instalador.** NSIS do Tauri, modo por usuário (`currentUser`), em
`%LOCALAPPDATA%\Breath`. O WebView2 já vem no Windows 11; o instalador usa o
modo de download sob demanda só como garantia. Iniciar com o Windows via
`tauri-plugin-autostart` (chave `Run` do usuário), ligado na instalação e
removido na desinstalação.

**Atualizador.** `tauri-plugin-updater` lendo um `latest.json` anexado ao Release
mais recente do GitHub. As versões são assinadas com a chave do updater do Tauri
(gerada uma vez; a privada fica nos secrets do repositório). Verifica na
abertura e a cada 6 horas; instala em silêncio e reinicia o app.

## Publicação

1. **Chave do atualizador**: o mantenedor gera uma vez
   (`tauri signer generate`) e guarda a privada e a senha nos secrets do GitHub.
   A pública vai no `tauri.conf.json`.
2. **GitHub Actions (`windows.yml`)**, runner `windows-latest`, gratuito:
   - em todo PR que mexa em `windows/` ou `extension/lib/`: testes do núcleo em
     Node, testes Rust e build;
   - numa tag de versão: gera o instalador NSIS assinado pelo updater, o
     `latest.json` e anexa ao Release.
3. **winget**: a primeira submissão ao `microsoft/winget-pkgs` é feita à mão com
   `wingetcreate` (ID `gaabrenno.Breath`). As seguintes são automáticas, com uma
   action de publicação no winget disparada pelo Release, usando um token pessoal
   do GitHub guardado nos secrets. A revisão do winget leva de horas a poucos
   dias.
4. A versão do Windows segue a mesma numeração do projeto (`scripts/release.sh`
   passa a atualizar também `tauri.conf.json` e `Cargo.toml`).
5. README e site ganham a seção Windows com `winget install gaabrenno.Breath`.

## Testes

- Os testes atuais do núcleo (`gjs -m tests/run.js`) continuam no Linux, sem
  mudança.
- Os arquivos do núcleo são JS puro, mas `tests/run.js` e alguns testes
  (`controller`, `usage`, `store`) carregam fixtures via Gio. **Decisão do
  construtor:** a leitura de fixtures passa por um helper pequeno com versão gjs e
  versão Node, e um runner Node roda no Windows os testes do núcleo, incluindo o
  `Controller`. Esse trabalho entra na conta do plano.
- Rust: testes de unidade para o desenho dos anéis (cores/estados), para o
  caminho das credenciais (`CLAUDE_CONFIG_DIR` x padrão), para a recusa de
  redirect/host no `fetch_usage` e para a leitura incremental dos logs.
- **Validação manual numa máquina Windows 11 real** antes da primeira submissão
  ao winget, com roteiro escrito em `docs/`: instalação pelo winget, os dois
  ícones, o aviso de fixar, a fixação sobrevivendo a uma atualização, o toast de
  90%, o início com o Windows e a desinstalação limpa.

## Riscos

- **Controle Inteligente de Aplicativos (Smart App Control)** do Windows 11
  bloqueia apps sem assinatura. Vem desligado na maioria das máquinas; onde
  estiver ligado, o Breath não abre. O README avisa. A Store resolve isso na etapa
  seguinte.
- **Falso positivo de antivírus** em instaladores NSIS sem assinatura. Mitigação:
  builds reproduzíveis no GitHub Actions e envio do binário para análise da
  Microsoft se acontecer (gratuito).
- **Detecção de anel oculto** pode não ser confiável (tratada em "Fixar na barra").
- **Mudança no formato das credenciais** do Claude Code no Windows: o mesmo risco
  de hoje no Linux, já tratado por `parseCredentials`.

## Depois: Store

Na etapa seguinte, o mesmo app ganha um pacote MSIX enviado à Microsoft Store
(conta individual gratuita, assinatura feita pela Microsoft). Para não fechar
essa porta agora:

- nada no app depende de estar fora de um pacote (caminhos sempre resolvidos em
  tempo de execução);
- o atualizador próprio precisa poder ser desligado no build da Store, porque lá
  quem atualiza é a Store;
- o ID do winget pode passar a apontar para a Store depois.

## Deixado para quem constrói

- Estrutura interna do projeto Tauri, bundler da UI (ou nenhum) e crates exatas.
- Visual do painel, desde que siga o popup Linux e respeite tema claro/escuro do
  Windows.
- Se a desinstalação apaga `%LOCALAPPDATA%\Breath\state.json` ou o mantém.
- Comando `breath` no Windows: só se sair quase de graça (binário Rust que lê o
  mesmo `state.json`); senão, fica para depois.
