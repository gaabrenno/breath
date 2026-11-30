# Validar o Breath numa máquina Windows 11

Este roteiro confere, numa máquina **Windows 11 real**, o que o CI não consegue
provar: a bandeja, os toasts, o painel, o início com o Windows, a atualização e a
desinstalação. Rode tudo **antes da primeira entrada no winget** (passo 5 de
[`windows-publicacao.md`](windows-publicacao.md)).

Cada item diz **como fazer** e **o que deve acontecer**. Anote o resultado na
tabela do fim. Se algo falhar, anote o que você viu (um print ajuda) e siga para o
próximo item: quase todos são independentes.

## Antes de começar

- **Windows 11** (build 22000 ou mais nova). O Windows 10 não é suportado.
- **Controle Inteligente de Aplicativos (*Smart App Control*) desligado.** Ele
  bloqueia apps sem assinatura, e o Breath não é assinado. Confira em Segurança do
  Windows (*Windows Security*) → Controle de aplicativos e do navegador (*App &
  browser control*) → Controle Inteligente de Aplicativos. Em várias versões do Windows 11, depois de desligado ele só volta
  reinstalando o Windows. Se não quiser desligar na sua máquina, use uma máquina
  virtual.
- **Claude Code instalado e logado** com assinatura Pro ou Max, para existir
  `%USERPROFILE%\.claude\.credentials.json`.
- **O instalador do Windows.** Para quase todo o roteiro, basta o do CI, sem
  release nenhuma (veja "De onde tirar o instalador", abaixo). Só o item 14
  (atualização) precisa de releases de verdade.
- Os comandos deste roteiro rodam no **PowerShell** (o que já vem no Windows),
  como usuário comum, sem administrador.

### De onde tirar o instalador

**Do CI (sem release).** Todo PR que mexe em `windows/` roda o workflow
**Windows**, e o job `test` guarda o instalador por 14 dias. Sem PR, rode o
workflow à mão: **Actions** → **Windows** → **Run workflow**, escolhendo o branch.

1. No GitHub, abra o PR → aba **Checks** (ou **Actions** → o run do workflow
   **Windows** desse PR).
2. No fim da página do run, em **Artifacts**, baixe **Breath-setup-windows**.
   Também dá pelo terminal: `gh run download <id do run> -n Breath-setup-windows`.
3. Vem um `.zip`. Extraia e use o `Breath_X.Y.Z_x64-setup.exe` de dentro dele.

Esse instalador não tem a assinatura da atualização, e enquanto a chave pública
não estiver no repositório (passo 2 de
[`windows-publicacao.md`](windows-publicacao.md)) a atualização automática fica
desligada nele. Isso não atrapalha nenhum item, menos o 14.

**De uma release.** Depois dos passos 1 a 4 de
[`windows-publicacao.md`](windows-publicacao.md), cada release traz o
`Breath_X.Y.Z_x64-setup.exe` entre os arquivos. É o caminho do item 14.

Os dois são o mesmo instalador sem assinatura de código: baixados pelo
navegador, os dois passam pelo aviso do SmartScreen do item 1.

Onde o Breath guarda as coisas:

| Caminho | O que é |
|---|---|
| `%LOCALAPPDATA%\Breath\Breath.exe` | O app (instalação por usuário) |
| `%LOCALAPPDATA%\Breath\uninstall.exe` | O desinstalador |
| `%LOCALAPPDATA%\Breath\state.json` | A última leitura oficial e os avisos de 90% já mostrados |
| `%LOCALAPPDATA%\Breath\prefs.json` | Preferências: `autostartSet`, `pinFirstShown`, `pinLastShownMs`, `pinNever` e, durante uma atualização, `justUpdated` |
| `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`, valor `Breath` | Iniciar com o Windows |
| `%LOCALAPPDATA%\io.github.gaabrenno.breath` | Dados do WebView2 (criado pelo próprio WebView2; a desinstalação apaga) |

Para fechar o Breath: clique direito num anel → **Sair**.

## Roteiro

### 1. Instalação pelo setup.exe

**Como fazer:** pegue o `Breath_X.Y.Z_x64-setup.exe` (do artefato do CI, já
extraído do `.zip`, ou da release) e abra. O SmartScreen deve mostrar "O Windows protegeu o computador": clique em
**Mais informações** → **Executar assim mesmo**. Siga o instalador até o fim.

**O que deve acontecer:**

- O instalador **não pede administrador** (sem a tela de UAC).
- Ao final, existem `%LOCALAPPDATA%\Breath\Breath.exe` e `uninstall.exe`, e o
  Breath aparece no menu Iniciar.
- O Breath abre sozinho, ou ao abri-lo pelo menu Iniciar, sem erro.
- O valor `Breath` aparece na chave `Run`:

  ```powershell
  Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name Breath
  ```

  Ele é criado na primeira vez que o Breath abre, não pelo instalador.

### 2. Os dois anéis aparecem

**Como fazer:** olhe a bandeja, no canto direito da barra de tarefas. Se não
estiverem lá, clique na setinha (^) que mostra os ícones ocultos.

**O que deve acontecer:** dois anéis, um da sessão de 5h e outro da semana, com a
% no centro e a cor certa (azul, amarelo a partir de 75%, vermelho a partir de
90%). Num Windows novo, o normal é eles estarem na área de ocultos (^). Anote
onde apareceram.

### 3. Convite para fixar, com três botões

**Como fazer:** na primeira abertura, espere uns 10 segundos depois de os anéis
mostrarem os números.

**O que deve acontecer:** um toast do Breath com o texto *"Fixe os anéis na barra
para vê-los sempre. Ligue "Breath · Sessão" e "Breath · Semana"."* e três
botões: **Fixar agora**, **Depois** e **Não mostrar de novo**. O toast aparece
uma vez só nesta abertura.

Para testar os outros dois botões, apague `%LOCALAPPDATA%\Breath\prefs.json`
(com o Breath fechado), abra de novo e espere o toast:

- **Depois:** o toast some e nada mais acontece.
- **Não mostrar de novo:** o toast some, e o `prefs.json` passa a ter
  `"pinNever": true`.

Apagar o `prefs.json` também apaga o `autostartSet`, então o Breath volta a se
colocar na inicialização do Windows, mesmo que você tenha desligado antes.

### 4. "Fixar agora" abre a tela certa

**Como fazer:** no toast do item 3, clique em **Fixar agora**. Depois, teste
também o clique direito num anel → **Fixar na barra…**.

**O que deve acontecer:** nos dois casos abre Configurações → Personalização →
Barra de tarefas. Em **Outros ícones da bandeja do sistema** (*Other system tray
icons*) existem os interruptores
**Breath · Sessão** e **Breath · Semana**. Ligue os dois: os anéis passam a ficar
sempre visíveis na barra, fora da área de ocultos.

### 5. Detecção de anel oculto (`rings_hidden`, experimental)

O Breath tenta descobrir se os anéis estão na área de ocultos para repetir o
convite uma vez por semana. Essa detecção é experimental: este item decide se ela
fica.

O resultado só aparece pelo comportamento. Com o Breath fechado, grave este
`prefs.json`, que diz que o convite já foi mostrado há 8 dias:

```powershell
$old = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() - 8 * 24 * 3600 * 1000
[IO.File]::WriteAllText("$env:LOCALAPPDATA\Breath\prefs.json",
  "{`"autostartSet`":true,`"pinFirstShown`":true,`"pinLastShownMs`":$old}")
```

**Como fazer e o que deve acontecer:**

- **a) Anéis fixados** (os dois interruptores do item 4 ligados): grave o arquivo,
  abra o Breath e espere 30 segundos. **Não deve** aparecer o convite. Aqui
  `rings_hidden` respondeu `false`.
- **b) Anéis ocultos** (desligue os dois interruptores, para eles irem para o ^):
  grave o arquivo de novo, abra o Breath e espere 30 segundos. **Deve** aparecer o
  convite. Aqui `rings_hidden` respondeu `true`.

**Se não bater, anote qual dos dois falhou.** Se o (b) não mostra o convite, a
detecção não enxerga os anéis ocultos (ela responde "não sei" ou `false`), e o
convite nunca se repete. Se o (a) mostra o convite, ela acusa "oculto" com os
anéis visíveis. Nos dois casos, a decisão é **remover a detecção** e manter só o
primeiro convite e o item **Fixar na barra…** do menu.

No fim, deixe os anéis fixados para os próximos itens.

### 6. Dica ao passar o mouse

**Como fazer:** passe o mouse sobre cada anel.

**O que deve acontecer:** a primeira linha é o nome do anel (**Breath · Sessão**
ou **Breath · Semana**), seguida do plano e do uso, por exemplo *"Sessão de 5h:
42%"* e quando reseta. O texto pode ser cortado no fim (o Windows aceita até 127
caracteres), mas a primeira linha aparece sempre. Os acentos aparecem certos.

### 7. Painel no clique

**Como fazer:**

1. Clique (botão esquerdo) num anel.
2. Clique dentro do painel, num espaço vazio e no texto.
3. Clique fora do painel, na área de trabalho ou em outra janela.
4. Abra de novo e aperte **Esc**.
5. Abra de novo e clique no mesmo anel.
6. Com o painel fechado, dê um **duplo clique** num anel.
7. Se tiver dois monitores, ou a barra num lugar diferente do padrão, repita o 1.

**O que deve acontecer:**

- O painel abre junto do anel, **inteiro dentro da tela**, com o título, o aviso
  de ritmo (se houver), as barras de sessão e semana, a idade do dado e os botões
  **Atualizar agora** e **Abrir uso no claude.ai**.
- Clicar **dentro** do painel não o fecha.
- Clicar **fora** fecha. Esc fecha. Clicar no mesmo anel com o painel aberto
  fecha.
- O duplo clique abre o painel e ele **fica aberto** (não abre e fecha na hora).
- O tema segue o do Windows (claro ou escuro).
- Nenhum botão do painel aparece na barra de tarefas nem no Alt+Tab.

### 8. "Atualizar agora"

**Como fazer:** no painel, clique em **Atualizar agora**. Repita pelo clique
direito num anel → **Atualizar agora**.

**O que deve acontecer:** em poucos segundos, o rodapé do painel volta a dizer
que foi atualizado agora, e os anéis mostram o valor do claude.ai.

### 9. "Abrir uso no claude.ai"

**Como fazer:** clique em **Abrir uso no claude.ai**, no painel e no menu do
clique direito.

**O que deve acontecer:** o navegador padrão abre
`https://claude.ai/settings/usage`. Os números do Breath batem com os da página.

### 10. Sem login do Claude Code

**Como fazer:** feche o Breath e o Claude Code. Renomeie o arquivo de login e
também o estado do Breath, para ele começar do zero:

```powershell
Rename-Item "$env:USERPROFILE\.claude\.credentials.json" credentials.bak
Rename-Item "$env:LOCALAPPDATA\Breath\state.json" state.bak
```

Abra o Breath e clique num anel.

**O que deve acontecer:** os dois anéis mostram **"–"** (cinza), e o painel diz
*"Faça login no Claude Code para ver seus limites."* Nada trava.

**Ao terminar, desfaça** (com o Breath fechado):

```powershell
Rename-Item "$env:USERPROFILE\.claude\credentials.bak" .credentials.json
Remove-Item "$env:LOCALAPPDATA\Breath\state.json" -ErrorAction SilentlyContinue
Rename-Item "$env:LOCALAPPDATA\Breath\state.bak" state.json
```

### 11. Aviso de 90%

O aviso sai quando um limite passa de 90%. Para não depender do uso real, grave
um `state.json` com uma leitura oficial de 95% na sessão e tire a internet, para
o Breath não substituí-la por uma leitura nova.

**Como fazer:**

1. Feche o Breath (clique direito → **Sair**). Ele só lê o `state.json` ao abrir
   e o regrava a cada consulta, então não edite com ele aberto.
2. Guarde o estado atual e grave o de teste:

   ```powershell
   $dir = "$env:LOCALAPPDATA\Breath"
   Copy-Item "$dir\state.json" "$dir\state.bak" -ErrorAction SilentlyContinue
   $now = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
   $s = $now + 2 * 3600 * 1000;       $s -= $s % 60000   # sessão reseta em 2h
   $w = $now + 3 * 24 * 3600 * 1000;  $w -= $w % 60000   # semana reseta em 3 dias
   [IO.File]::WriteAllText("$dir\state.json", "{`"official`":{`"ts`":$now,`"plan`":`"max`",`"usage`":{`"session`":{`"pct`":95,`"resetsAt`":$s},`"weekly`":{`"pct`":40,`"resetsAt`":$w},`"weeklyOpus`":null,`"weeklySonnet`":null},`"tokens5h`":0,`"tokens7d`":0,`"rate5h`":null,`"rate7d`":null},`"notified`":[]}")
   ```

   O arquivo fica assim (com os seus números de agora):

   ```json
   {"official":{"ts":1764500000000,"plan":"max",
     "usage":{"session":{"pct":95,"resetsAt":1764507180000},
              "weekly":{"pct":40,"resetsAt":1764759180000},
              "weeklyOpus":null,"weeklySonnet":null},
     "tokens5h":0,"tokens7d":0,"rate5h":null,"rate7d":null},
   "notified":[]}
   ```

3. Ligue o **modo avião** (ou desconecte a rede).
4. Abra o Breath.

**O que deve acontecer:**

- Um toast *"Claude: 90% do limite"* com *"Sessão de 5h em 95%"*. (Com
  `rate5h` e `tokens5h` vazios, o Breath não soma estimativa, então o valor fica
  em 95 mesmo que você use o Claude Code.)
- O anel da sessão fica vermelho e tracejado (valor oficial antigo), e o da
  semana mostra 40.
- Feche e abra o Breath de novo, ainda sem internet: o toast **não** se repete
  (a mesma janela só avisa uma vez).

**Ao terminar:** feche o Breath, restaure o estado e desligue o modo avião:

```powershell
Move-Item "$env:LOCALAPPDATA\Breath\state.bak" "$env:LOCALAPPDATA\Breath\state.json" -Force
```

Se não havia `state.bak`, apague o `state.json`. Abra o Breath: na primeira
consulta, os números reais voltam.

### 12. Volta depois de reiniciar o Windows

**Como fazer:** reinicie o Windows e entre na conta.

**O que deve acontecer:** o Breath abre sozinho, e os anéis aparecem já fixados
na barra. No Gerenciador de Tarefas → **Aplicativos de inicialização**, o
Breath aparece como **Habilitado**.

### 13. Uma instância só

**Como fazer:** com o Breath aberto, abra de novo pelo menu Iniciar (duas ou três
vezes).

**O que deve acontecer:** continua **um só par de anéis**. A cada nova abertura,
o painel do Breath que já está rodando aparece, junto do anel da sessão. Não
sobra outro `Breath.exe` no Gerenciador de Tarefas (só o principal e os processos
do WebView2 dele). Anote se o painel aparece mas não fecha ao clicar fora: o
Windows às vezes não entrega o foco a uma janela trazida por outro processo.

### 14. Atualização automática

Este item não dá para fazer só com o artefato do CI: o Breath só se atualiza a
partir da **release mais recente** do GitHub (o `latest.json` dela), e só aceita
um instalador assinado com a chave do atualizador. Então precisa de:

- os passos 1 a 4 de [`windows-publicacao.md`](windows-publicacao.md) feitos (a
  chave pública no repositório e a release do Windows ligada);
- uma versão **instalada** que já tenha a chave pública: o setup.exe de uma
  release (por exemplo, a primeira, `vA`), ou um artefato do CI gerado depois que
  a chave entrou no repositório;
- uma release **mais nova** que a instalada (`vB`), publicada depois.

Instalar um artefato antigo e esperar não basta: o artefato não gera
`latest.json`, então não existe "versão nova" para ele achar.

**Como fazer:**

1. Instale a versão antiga (`vA`), fixe os anéis e deixe o Breath aberto. Publique
   a versão nova (`scripts/release.sh X.Y.Z`) e espere o job `release` terminar.
2. Feche e abra o Breath. Ele procura a versão nova 30 segundos depois de abrir
   (e depois a cada 6 horas).

**O que deve acontecer:**

- Aparece a janela de progresso do instalador, sem perguntas, e o Breath reabre
  sozinho.
- Um toast *"Breath atualizado para a versão X.Y.Z"*.
- Os anéis **continuam fixados** na barra, sem voltar para a área de ocultos.
  Este é o ponto mais importante do item.
- Em Configurações → Aplicativos → Aplicativos instalados, o Breath mostra a
  versão nova.
- O `prefs.json` mantém as chaves de antes e não tem mais `justUpdated`. O valor
  `Breath` da chave `Run` continua lá.

### 15. Escala de 150%

**Como fazer:** Configurações → Sistema → Tela → **Escala** = 150%. Feche e abra
o Breath (se o Windows pedir, saia e entre na conta). Repita com 125%, se der.

**O que deve acontecer:** os anéis ficam **nítidos**, sem borrão, com o número
legível e do mesmo tamanho dos outros ícones da bandeja. O painel abre junto do
anel e inteiro dentro da tela. Anote se os anéis só ficam nítidos depois de
reabrir o Breath.

### 16. Desinstalação

**Como fazer:** Configurações → Aplicativos → Aplicativos instalados → Breath →
**Desinstalar**. O desinstalador do Tauri mostra uma caixa **Excluir dados do
aplicativo** (*Delete the application data*), desmarcada por padrão. Deixe
**desmarcada**: o Breath apaga os dados do WebView2 de qualquer jeito. (Se
quiser, repita depois do item D com a caixa marcada; o resultado deve ser o
mesmo.) Depois:

```powershell
Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name Breath   # deve dar erro
Get-ChildItem "$env:LOCALAPPDATA\Breath"
Test-Path "$env:LOCALAPPDATA\io.github.gaabrenno.breath"
```

**O que deve acontecer:**

- Os anéis somem da bandeja, e o Breath some do menu Iniciar e dos Aplicativos de
  inicialização.
- O valor `Breath` da chave `Run` não existe mais.
- Em `%LOCALAPPDATA%\Breath` não sobram `Breath.exe`, `uninstall.exe` nem
  `prefs.json`. O `state.json` **fica de propósito** (a última leitura), então a
  pasta pode continuar existindo só com ele.
- A pasta `%LOCALAPPDATA%\io.github.gaabrenno.breath` (dados do WebView2)
  **não existe mais**, com a caixa **Excluir dados do aplicativo** marcada ou
  não: o `Test-Path` acima dá `False`.

## Conferências extras

Estes pontos apareceram nas revisões do código e só dão para ver no Windows.

**A. Os contadores rodam com o painel fechado.** Deixe o painel fechado por
**mais de 30 minutos** (o WebView2 aperta os contadores de páginas escondidas
depois de uns 5 minutos), de preferência usando o Claude. Sem abrir o painel,
passe o mouse nos anéis de tempos em tempos: os valores devem continuar mudando
com o uso. Depois abra o painel: o rodapé deve dizer que a leitura tem **até uns
10 minutos** (normalmente 2). Se a idade passar muito disso, o WebView2 está
segurando os contadores do painel escondido (as flags
`--disable-background-timer-throttling` e afins do `tauri.conf.json` não
pegaram): anote quanto tempo.

**B. Reinstalar por cima mantém a escolha de iniciar com o Windows?** No
Gerenciador de Tarefas → Aplicativos de inicialização, **desabilite** o Breath.
Rode o mesmo `setup.exe` de novo (sem desinstalar antes), reinicie o Windows e
anote: o Breath abriu sozinho? Ele continua **Desabilitado** no Gerenciador de
Tarefas? O ideal é continuar desabilitado. Se o instalador rodar a desinstalação
da versão anterior antes, a escolha se perde e o Breath volta a iniciar com o
Windows: anote, para decidirmos se vale corrigir. Depois, habilite de novo.

**C. Botões do toast no app instalado.** Os itens 3 e 4 já cobrem isso. Se os
botões não aparecerem, ou não fizerem nada, anote também se o toast de 90% (item
11) aparece: os dois usam o mesmo caminho.

**D. Desinstalar e instalar de novo.** Depois do item 16, instale outra vez. O
`prefs.json` foi apagado, então o Breath volta a se colocar na inicialização e a
mostrar o convite para fixar. Anote se os anéis voltaram já fixados (o Windows
guarda essa escolha pelo caminho do executável, que é o mesmo).

**E. Instalação pelo winget (manifesto local).** Antes da entrada no winget
existir, dá para simular com um manifesto local apontando para o instalador do
CI. O winget só baixa de `https://`: suba o `Breath_X.Y.Z_x64-setup.exe` do
artefato num endereço público (por exemplo, a release de um repositório de
teste seu; o arquivo de uma release de rascunho não serve, porque pede login) e
gere o manifesto com
`wingetcreate new <url do setup.exe>` (veja o caminho A de
[`windows-publicacao.md`](windows-publicacao.md)), respondendo **não** quando
ele perguntar se deve enviar: os arquivos YAML ficam numa pasta local, que ele
mostra no fim (abaixo, `<pasta do manifesto>`). Desinstale o Breath antes. O
primeiro comando precisa de um PowerShell **de administrador**; o segundo, não:

```powershell
winget settings --enable LocalManifestFiles
winget install --manifest <pasta do manifesto>
```

**O que deve acontecer:** o `winget` instala sem perguntas e **nada abre
sozinho**: nenhum anel na bandeja, nenhum `Breath.exe` no Gerenciador de
Tarefas, nenhum valor `Breath` na chave `Run`. Abra o Breath pelo menu Iniciar:
os anéis aparecem, o convite para fixar aparece e o valor `Breath` passa a
existir na chave `Run`. Reinicie o Windows: o Breath abre sozinho.

## Registro

Copie a tabela, preencha e guarde junto da issue ou do PR da validação.

| # | Item | OK? | Observações |
|---|---|---|---|
| | Máquina (build do Windows, escala, um ou dois monitores) | | |
| 1 | Instalação pelo setup.exe | | |
| 2 | Dois anéis visíveis ou na área de ocultos | | |
| 3 | Convite para fixar com três botões | | |
| 4 | "Fixar agora" abre a tela certa | | |
| 5 | `rings_hidden`: (a) fixados = sem convite; (b) ocultos = convite | | |
| 6 | Dica ao passar o mouse | | |
| 7 | Painel: abre dentro da tela, fecha ao clicar fora, não fecha ao clicar dentro, duplo clique deixa aberto | | |
| 8 | Atualizar agora | | |
| 9 | Abrir uso no claude.ai | | |
| 10 | Sem login: "–" e o texto de login | | |
| 11 | Aviso de 90% (uma vez só) | | |
| 12 | Volta depois de reiniciar | | |
| 13 | Uma instância só | | |
| 14 | Atualização: anéis continuam fixados e toast "atualizado" | | |
| 15 | Escala de 150%: anéis nítidos | | |
| 16 | Desinstalação limpa, inclusive a pasta do WebView2 (com a caixa "Excluir dados do aplicativo" desmarcada) | | |
| A | Contadores continuam com o painel fechado por mais de 30 min | | |
| B | Reinstalar por cima: inicialização desabilitada continua desabilitada? | | |
| C | Botões do toast | | |
| D | Reinstalar depois de desinstalar | | |
| E | `winget install --manifest`: nada abre sozinho; depois de abrir pelo Iniciar, autostart funciona no reinício | | |

Depois da validação:

- Item 5 falhou: remover a detecção de anel oculto (`rings_hidden`).
- Item 14 falhou nos anéis fixados: isso pesa contra a atualização automática.
  Resolver antes do winget.
- Tudo certo: siga para o passo 5 de [`windows-publicacao.md`](windows-publicacao.md).
