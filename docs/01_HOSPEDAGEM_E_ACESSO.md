# Hospedagem e acesso

## Atualização (04/12/2026, mais tarde): publicado ABERTO, sem senha, por decisão do John
Hospedagem confirmada como permitida. Dados tratados (`site/data/*.json`, sem UPC) publicados em claro; senha (opção B, já
implementada em `scripts/cifrar.py`) será ativada depois. Risco aceito: o publicado em claro fica no histórico do repositório público.

## Decisão (04/12/2026): opção B — GitHub Pages com dados criptografados e senha do time
O John escolheu B entre as opções abaixo. A seção "Como implementar B" é a especificação que o Claude Code segue.

## Conclusão
GitHub Pages sozinho não serve: o site fica público para qualquer pessoa com o link, mesmo com o repositório privado.
Controle de acesso no Pages só existe no GitHub Enterprise Cloud, com repositório de organização
([docs GitHub](https://docs.github.com/en/enterprise-cloud@latest/pages/getting-started-with-github-pages/about-privately-published-github-pages-sites)).
Dado NielsenIQ é licenciado e confidencial: link aberto = risco contratual.

Recomendação original era A (Cloudflare Access); a escolhida foi B. Se o time crescer ou a senha circular fora dele, migrar para A é simples: o site é o mesmo, muda só onde ele é servido.

## Opções

| Opção | Como funciona | Ganha | Perde |
|---|---|---|---|
| **A. Cloudflare Pages + Access (recomendada)** | Repo privado no GitHub; Cloudflare publica a cada push; Access pede e-mail e manda código (OTP) só para quem está na lista | Login individual, revoga uma pessoa sem trocar nada, log de quem acessou, grátis para time pequeno [Não verificado: plano gratuito Zero Trust até 50 usuários — conferir na criação], deploy automático | Mais uma conta (Cloudflare); o dado tratado fica em servidor de terceiro (GitHub + Cloudflare) |
| B. GitHub Pages + criptografia no navegador (ex.: StatiCrypt) | Site público, mas o HTML/JSON vai criptografado (AES); abre com senha | Tudo no GitHub, setup em minutos | Senha única compartilhada: vazou, vazou para sempre (arquivo criptografado segue público e pode ser atacado offline); sem saber quem acessou; trocar senha = todo mundo de novo |
| C. GitHub Enterprise Cloud (Pages privado) | Pages visível só para membros da organização | Fica no GitHub | Só se a JBS já tiver Enterprise Cloud; cada pessoa do time precisa de conta GitHub na organização |
| D. Canal corporativo (Power BI / SharePoint JBS) | Publicar no ambiente Microsoft da empresa | Dentro da política de TI e do contrato NIQ por definição | Não é o que você quer construir no Claude Code; SharePoint não executa site HTML (baixa o arquivo) |

### Por que A
Ao priorizar login individual e revogação por pessoa, abre-se mão de manter tudo dentro do GitHub (a Cloudflare entra
como segunda plataforma). A troca vale porque o risco principal é o dado NIQ circular fora do time, e só A e C
controlam isso por pessoa. C depende de licença que provavelmente não existe [Inferência: não há sinal de GitHub Enterprise na JBS — confirmar com TI].

### Camadas extras (barato, recomendado)
- `site/robots.txt` com `Disallow: /` e `<meta name="robots" content="noindex">`.
- Dado já agregado: o JSON publicado não leva coluna de UPC/EAN nem dado que não aparece em tela.
- Rodapé "uso interno JBS — confidencial" em toda tela.

## Antes de publicar (pendência do John, não técnica)
- Confirmar com TI/Jurídico ou com o contato da NielsenIQ se o contrato permite hospedar dado tratado em nuvem de
  terceiro (GitHub/Cloudflare) para uso interno. Se não permitir, o caminho é D, e este projeto vira protótipo.
- Lista de e-mails do time para a política do Access (preferir e-mail corporativo; regra "termina em @<domínio JBS>"
  só se TODO o domínio puder ver, o que normalmente não é o caso — usar lista nominal).

## Passo a passo da opção A (feito uma vez, ~30 min)
1. GitHub: criar repositório **privado** `painel-nielsen` na sua conta. Subir este kit (o Claude Code faz o push).
2. Cloudflare: criar conta → Workers & Pages → Create → Pages → Connect to Git → escolher o repo.
   Build command: vazio. Build output directory: `site`. Branch: `main`. Resultado: `painel-nielsen.pages.dev`.
3. Cloudflare Zero Trust → Access → Applications → Add application → Self-hosted:
   domínio `painel-nielsen.pages.dev` (e `*.painel-nielsen.pages.dev`, que cobre as prévias de cada commit).
   Policy: Allow → Emails → lista do time. Login method: One-time PIN.
4. Testar numa janela anônima: tem que pedir e-mail antes de mostrar qualquer coisa, inclusive `/data/*.json`.
5. Mandar o link ao time só depois do passo 4.

Se escolher B em vez de A: o StatiCrypt pede Node, que a máquina não tem. O Claude Code implementa o mesmo esquema
em Python (biblioteca `cryptography`, AES-GCM com chave derivada da senha por PBKDF2) e a decifragem no navegador com
WebCrypto, criptografando os JSON de `site/data/` antes do push (pedir "aplicar opção B do doc 01").

## Como implementar B (especificação)

**Plano do GitHub.** No GitHub Free, o Pages só publica a partir de repositório **público**; repositório privado com Pages
exige GitHub Pro ([planos](https://docs.github.com/en/get-started/learning-about-github/githubs-plans)). Com Free, o código
e os arquivos `.enc` ficam visíveis para qualquer pessoa. Isso é aceitável **somente porque nenhum dado em claro entra no Git**.
Com Pro, o repo pode ser privado, mas a regra continua igual (o site publicado é público de qualquer forma).

**Cifragem (`scripts/cifrar.py`)**
- Entrada: `build/*.json`. Saída: `site/data/<nome>.enc` (binário ou base64) com: versão do formato, salt (16 bytes), IV (12 bytes), texto cifrado.
- AES-256-GCM; chave = PBKDF2-HMAC-SHA256(senha, salt, 600.000 iterações). Biblioteca Python `cryptography`.
- Salt e IV novos a cada execução. Mesma senha para todos os arquivos do mês.
- Arquivo de verificação `site/data/check.enc` com um texto conhecido, para a tela de senha saber se a senha está certa sem baixar tudo.
- Senha lida de `PAINEL_SENHA` ou `.senha_painel` (fora do Git); `--nova-senha` pede no terminal com `getpass` (sem eco).
- Senha mínima: 14 caracteres, frase fácil de ditar (ex.: 4 palavras). Senha fraca = o `.enc` público pode ser quebrado offline.

**Navegador**
- `index.html` abre só com a tela de senha; nenhum número no HTML.
- WebCrypto (`crypto.subtle.importKey` + `deriveKey` PBKDF2 + `decrypt` AES-GCM) decifra `check.enc`, depois os demais.
- "Lembrar neste computador": guardar a **chave derivada** (não a senha) em `sessionStorage` por padrão; `localStorage` só se a pessoa marcar a opção, com botão "Sair" que apaga.
- Senha errada: mensagem simples, sem dizer quantas tentativas faltam (não há como limitar tentativas num site estático).
- `robots.txt` com `Disallow: /` e `<meta name="robots" content="noindex">`.

**Higiene do repositório (a falha mais provável é humana, não criptográfica)**
- `.gitignore` cobre `entrada/`, `build/`, `*.xlsx`, `site/data/*.json`, `.senha_painel`, `.login_painel`
  (o `site/data/*.json` só passou a constar de fato em 17/12/2026; até então a frase estava no doc, mas não no arquivo).
- Hook de pré-commit (`scripts/hooks/pre-commit`, em Python; ativar uma vez por clone com `git config core.hooksPath scripts/hooks`)
  que bloqueia commit com .xlsx, qualquer coisa em `site/data/` que não seja `.enc` (desde 17/12/2026; antes o `.json` passava), ou
  arquivo contendo cabeçalho de export NIQ ("Vendas (KG)", "Distribuição Ponderada", "Vendas Valor") fora de `docs/` e `scripts/`.
- Feito uma vez, em 17/12/2026: histórico reescrito para tirar os `site/data/*.json` da fase aberta, o `scripts/ancoras.json` e números
  NIQ escritos em `docs/`. Depois do push forçado, os commits antigos ainda respondem no GitHub por hash até a limpeza interna dele.
- Se algo em claro for commitado por engano: não basta apagar no commit seguinte; o histórico guarda. Reescrever o histórico
  (`git filter-repo`), forçar push e **trocar a senha**. O Claude Code deve avisar e pedir confirmação antes.

**O que B não resolve (aceito na decisão)**
- Não dá para saber quem acessou nem revogar uma pessoa; só trocar a senha de todo mundo.
- Quem já baixou um `.enc` pode guardar e tentar abrir depois. Trocar a senha protege só as publicações seguintes.
- Mandar link e senha por canais diferentes (ex.: link no e-mail, senha no Teams).

## Instalar no celular como aplicativo (17/12/2026)

O painel pode ser instalado na tela inicial do celular a partir do mesmo link (não há loja de aplicativos nem outro endereço):
- **Android (Chrome):** abrir o link → menu ⋮ → "Adicionar à tela inicial" / "Instalar app".
- **iPhone (Safari):** abrir o link → botão Compartilhar → "Adicionar à Tela de Início". No iPhone precisa ser pelo Safari.

O que é: o mesmo site, aberto em tela cheia, com ícone próprio (`site/manifest.json` e `site/img/app-*.png`: fundo marinho 121A56 com o
logotipo enviado pelo John, sem redesenho). O que não muda: pede login e senha como no navegador; os dados continuam cifrados; a cada
publicação o app instalado já abre a versão nova. Não há service worker: o painel não funciona sem rede e nada fica guardado para uso
sem conexão, de propósito (dado confidencial e sempre atualizado). Sem barra de endereço, o link do recorte não fica à vista para copiar.

## Vários acessos (22/12/2026)
- Cada acesso é um par login + senha. O principal continua em `.login_painel` / `.senha_painel`; os extras ficam em `.acessos_painel` (fora do Git), uma linha
  `login:senha` por acesso, ou na variável `PAINEL_ACESSOS` (separados por `;`).
- Como funciona: `scripts/cifrar.py` sorteia uma chave para os dados a cada publicação e grava em `site/data/chaves.enc` essa chave embrulhada uma vez por acesso
  (AES-256-GCM, chave do acesso derivada de "login\nsenha" por PBKDF2-SHA256, 600.000 iterações). O navegador tenta abrir com o que a pessoa digitou.
- Criar ou revogar: editar `.acessos_painel` e rodar `python scripts/cifrar.py`. Como a chave dos dados muda a cada publicação, quem foi revogado perde o acesso
  às publicações seguintes (o que já baixou, já viu) e todos os outros entram de novo uma vez.
- Limites: todos os acessos veem os mesmos dados (não há perfil por aba) e não há registro de quem entrou. Os arquivos são públicos, então a senha mais curta
  é a que define a proteção de todos os dados: o script avisa quando um acesso tem menos de 14 caracteres.
- Publicações seguidas (21/12/2026): o servidor do Pages guarda cada arquivo por até 10 minutos; logo depois de uma publicação o navegador podia receber
  arquivos de publicações diferentes e a tela mostrava "Dados não encontrados". Agora os pedidos de dados levam um carimbo de hora (não usam a cópia guardada),
  cada arquivo é conferido contra a publicação em uso e a mensagem orienta a aguardar e recarregar.
