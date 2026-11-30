# Publicar o Breath para Windows

Este guia mostra como ligar a publicação do app do Windows. Você faz isso **uma
vez**. Depois, cada `scripts/release.sh X.Y.Z` publica sozinho o Linux, o
instalador do Windows e, se você ligar, a versão nova no winget.

Tudo é gratuito: não precisa de certificado nem de serviço pago. O que você
precisa:

- este repositório clonado, com Node 22 (`node -v`);
- o `gh` (GitHub CLI) logado na conta `gaabrenno` (`gh auth status`).

Você não precisa de Windows nos passos 1 a 4. O passo 5 (a primeira entrada no
winget) tem um caminho pelo Linux e outro por uma máquina Windows.

## Como funciona, em resumo

1. O `scripts/release.sh X.Y.Z` grava a versão no Linux e no Windows
   (`extension/metadata.json`, `windows/src-tauri/tauri.conf.json`,
   `windows/src-tauri/Cargo.toml` e `windows/Cargo.lock`). Depois faz o commit,
   cria a tag, envia e cria a release no GitHub.
2. A release publicada dispara o job `release` do
   `.github/workflows/windows.yml` num Windows do GitHub. Ele compila o app,
   assina a atualização com a sua chave e anexa à **mesma** release três
   arquivos:
   - `Breath_X.Y.Z_x64-setup.exe`: o instalador;
   - `Breath_X.Y.Z_x64-setup.exe.sig`: a assinatura da atualização;
   - `latest.json`: o arquivo que os Breath instalados consultam para achar a
     versão nova.
3. Se a variável `WINGET_ENABLED` estiver ligada, o job `winget` abre sozinho um
   pull request com a versão nova no repositório do winget
   (`microsoft/winget-pkgs`).

Enquanto você não ligar a variável `WINDOWS_RELEASE_ENABLED`, os jobs `release`
e `winget` ficam desligados. As releases do Linux continuam normais e não ficam
vermelhas.

## 1. Gerar a chave da atualização automática

Os Breath instalados só aceitam uma atualização assinada com esta chave. Ela não
é um certificado e não custa nada.

```bash
cd windows
npm ci
npx tauri signer generate -w ~/.tauri/breath.key
cd ..
```

O `cd ..` volta para a raiz do repositório. Todos os comandos dos passos
seguintes rodam na raiz.

- O comando pede uma senha. Escolha uma e guarde num gerenciador de senhas. Ela
  vira um secret no passo 3.
- O comando cria dois arquivos:
  - `~/.tauri/breath.key`: a chave **privada**. Nunca commite este arquivo nem o
    mostre a ninguém.
  - `~/.tauri/breath.key.pub`: a chave **pública**. Ela vai no repositório.
- Faça um backup da chave privada e da senha fora do computador. **Se perder
  qualquer uma das duas, os Breath já instalados nunca mais se atualizam
  sozinhos.** Os usuários teriam de reinstalar o app à mão.

## 2. Pôr a chave pública no app

Abra `windows/src-tauri/tauri.conf.json` e troque o texto
`REPLACE_WITH_UPDATER_PUBKEY` pelo conteúdo de `~/.tauri/breath.key.pub`. O
conteúdo é uma linha só, longa, que começa com `dW50cnVzdGVk`. Fica assim:

```json
  "plugins": {
    "updater": {
      "endpoints": ["https://github.com/gaabrenno/breath/releases/latest/download/latest.json"],
      "pubkey": "dW50cnVzdGVkIGNvbW1lbnQ6...",
```

Para conferir que copiou a linha inteira:

```bash
cat ~/.tauri/breath.key.pub; echo
grep '"pubkey"' windows/src-tauri/tauri.conf.json
```

Faça o commit na `main` (`git commit -am "windows: chave do atualizador"`) e
envie. Enquanto o texto `REPLACE_...` estiver lá, o app instalado não procura
atualizações e o job `release` falha com uma mensagem explicando o motivo.

## 3. Cadastrar os dois secrets

Os secrets ficam guardados no GitHub. Ninguém consegue ler o conteúdo deles
depois de gravados, nem nos logs.

```bash
gh secret set TAURI_SIGNING_PRIVATE_KEY < ~/.tauri/breath.key
gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD   # cole a senha do passo 1 e tecle Enter
```

Se preferir a página do GitHub, use
`https://github.com/gaabrenno/breath/settings/secrets/actions` → **New
repository secret**. Os nomes são os mesmos. No primeiro, cole o conteúdo inteiro
de `~/.tauri/breath.key`.

## 4. Ligar a release do Windows e publicar uma versão

```bash
gh variable set WINDOWS_RELEASE_ENABLED --body true
```

Agora publique uma versão como sempre (com a seção da versão no `CHANGELOG.md`):

```bash
scripts/release.sh 0.2.0
```

Acompanhe em `https://github.com/gaabrenno/breath/actions` (workflow
**Windows**, job **release**). Ele leva uns 15 minutos. Quando terminar, a
release `v0.2.0` deve ter os três arquivos: `Breath_0.2.0_x64-setup.exe`, a
`.sig` e o `latest.json`. O último passo do job confere que o `latest.json`
aponta para o instalador desta release. Se ele passou, está certo.

Se o job falhar, leia a linha vermelha `Error:` no log. Importante: **Re-run
jobs** roda de novo o mesmo commit da tag. Ele não vê nada que você mudar depois
na `main`. Então o que fazer depende do erro:

- **Secret vazio** (`TAURI_SIGNING_PRIVATE_KEY`): cadastre o secret (passo 3).
  Depois, na página do job, use **Re-run jobs**. Esse é o único caso que se
  resolve com o re-run.
- **Chave pública ainda com o texto de modelo**, ou **tag diferente da versão
  do `tauri.conf.json`**: o problema está no commit da tag, e o re-run vai falhar
  igual. Corrija na `main` (passo 2, ou deixe o `scripts/release.sh` gravar a
  versão) e publique uma **versão nova** com `scripts/release.sh`. A release que
  falhou fica só com os arquivos do Linux.

Antes de um re-run, apague da release os arquivos do Windows que já tenham sido
anexados (se houver).

## 5. Primeira entrada no winget (manual, uma vez)

O winget só atualiza sozinho um pacote que já existe nele. Por isso a primeira
versão é enviada à mão. Antes, confira a licença: o repositório ainda **não tem
arquivo LICENSE**. O modelo `windows/winget/gaabrenno.Breath.yaml` diz o que está
valendo hoje ("Copyright (c) gaabrenno"). Se quiser MIT, crie o `LICENSE` antes e
use `License: MIT`.

Use como referência o modelo `windows/winget/gaabrenno.Breath.yaml`. Os valores
que importam são:

| Campo | Valor |
|---|---|
| PackageIdentifier | `gaabrenno.Breath` |
| Publisher | `gaabrenno` |
| PackageName | `Breath` |
| License | o do seu `LICENSE` (veja acima) |
| InstallerType | `nullsoft` |
| Scope | `user` |
| MinimumOSVersion | `10.0.22000.0` (Windows 11) |
| Architecture | `x64` |
| Idioma padrão | `en-US` (descrição em inglês; os moderadores esperam esse padrão). O `pt-BR` entra como idioma extra. |

A URL do instalador é a do arquivo anexado à release, por exemplo
`https://github.com/gaabrenno/breath/releases/download/v0.2.0/Breath_0.2.0_x64-setup.exe`.

Escolha **um** dos dois caminhos abaixo. Nos dois, a ferramenta cria um fork do
`microsoft/winget-pkgs` na sua conta, se ainda não houver, e abre o pull
request.

### Caminho A: numa máquina Windows, com o `wingetcreate`

É a ferramenta oficial da Microsoft. Ela só roda no Windows.

```powershell
winget install Microsoft.WingetCreate
wingetcreate new https://github.com/gaabrenno/breath/releases/download/v0.2.0/Breath_0.2.0_x64-setup.exe
```

Ela baixa o instalador, calcula o SHA256 e faz perguntas. Responda com os valores
da tabela. No fim, ela pergunta se deve enviar ("submit"): diga sim e faça login
no GitHub quando ela pedir.

### Caminho B: no Linux, com o `komac`

O `komac` faz o mesmo que o `wingetcreate` e roda no Linux. É a mesma ferramenta
que o job `winget` usa por baixo. Instale pelo binário da página de releases
(`https://github.com/russellbanks/Komac/releases`) ou com `cargo install komac`.

```bash
export GITHUB_TOKEN=<o token do passo 6>
komac new gaabrenno.Breath --version 0.2.0 \
  --urls https://github.com/gaabrenno/breath/releases/download/v0.2.0/Breath_0.2.0_x64-setup.exe
```

Ele faz as mesmas perguntas. No fim, escolha enviar.

Sobre a página do GitHub: dá para criar os arquivos do manifesto à mão no seu
fork do `winget-pkgs` e abrir o pull request pelo site. Só que você teria de
escrever três arquivos YAML no formato exato que o winget exige e calcular o
SHA256 sozinho. Não recomendo: use o A ou o B.

### Depois de enviar

- O pull request em `microsoft/winget-pkgs` passa por validação automática e por
  revisão de um moderador. Isso pode levar alguns dias. Responda se alguém
  comentar.
- Quando for aceito, qualquer pessoa instala com:

  ```powershell
  winget install gaabrenno.Breath
  ```

O app ainda não foi testado num Windows de verdade. Faça o roteiro de teste
manual antes desta primeira submissão.

## 6. Token do winget

O job `winget` precisa de um token para abrir os pull requests no
`winget-pkgs` em seu nome.

1. Abra `https://github.com/settings/tokens` → **Generate new token** →
   **Generate new token (classic)**.
2. Nome: `breath-winget`. Validade: a maior que você aceitar renovar. Anote a
   data: quando o token vencer, o job `winget` passa a falhar.
3. Marque **só** o escopo `public_repo`.
4. Gere o token, copie e cadastre:

   ```bash
   gh secret set WINGET_TOKEN   # cole o token e tecle Enter
   ```

O mesmo token serve para o `komac` do passo 5, caminho B.

## 7. Ligar o winget automático

**Só depois** que o pull request do passo 5 foi aceito:

```bash
gh variable set WINGET_ENABLED --body true
```

A partir daí, cada `scripts/release.sh X.Y.Z` faz tudo: release do Linux,
instalador do Windows, atualização automática dos Breath instalados e pull
request da versão nova no winget. Esses pull requests também passam pela
validação do winget, mas costumam ser aceitos sem você fazer nada.

## Para desligar

- Parar o Windows inteiro: `gh variable set WINDOWS_RELEASE_ENABLED --body false`.
- Parar só o winget: `gh variable set WINGET_ENABLED --body false`.
