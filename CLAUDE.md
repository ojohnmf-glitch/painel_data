# Painel Nielsen Enlatados ALP MI — contexto do projeto

Painel web para o time de Marketing JBS (Alimentos Preparados, mercado interno) visualizar os dados NielsenIQ
de enlatados (Fiambre, Salsicha, Feijoada, Carne, Almôndegas). Mistura o layout do Power BI "Visão Geral"
(`referencias/powerbi_visao_geral.png`) com as visões do Check Nielsen mensal. Base atualizada todo mês.
Responda sempre em português do Brasil, conclusão primeiro.

Leia antes de qualquer tarefa:
- `docs/01_HOSPEDAGEM_E_ACESSO.md` — onde o site roda e quem acessa (dado NIQ é licenciado e confidencial)
- `docs/02_ESPECIFICACAO_TELAS.md` — o que cada aba mostra
- `docs/03_DADOS_E_METRICAS.md` — de onde vem cada número e como calcular
- `docs/04_ROTINA_MENSAL.md` — o fluxo de atualização
- `docs/05_PLANO_DE_CONSTRUCAO.md` — fases, critérios de pronto e onde estamos

## Arquitetura (decidida, não mudar sem perguntar)
- **Site estático**, sem servidor e sem etapa de build: `site/index.html` + `site/js/*.js` (JavaScript puro, módulos ES)
  + `site/css/style.css` + Apache ECharts **copiado para `site/vendor/`** (não usar CDN: rede corporativa pode bloquear).
- **Sem Node/npm** (máquina corporativa com restrição de TI). Python 3.11+ com pandas e openpyxl para o tratamento.
- **Dados**: `scripts/preparar_dados.py` lê o(s) export(s) NIQ em `entrada/`, grava JSON compactos em `build/` (fora do Git)
  e `scripts/cifrar.py` gera `site/data/*.enc`.
  O navegador só agrega o que já veio tratado; regra de negócio fica no Python, não no JS.
- **Hospedagem (decidida em 04/12/2026)**: GitHub Pages servindo a pasta `site/`, com **dados criptografados e senha
  única do time** (opção B do doc 01). O JSON tratado é cifrado em Python (AES-256-GCM, chave derivada da senha por
  PBKDF2-SHA256, 600.000 iterações, salt e IV aleatórios a cada publicação) e decifrado no navegador com WebCrypto.
- **Decisão de 04/12/2026 (John): publicar os dados tratados ABERTOS, sem senha, por enquanto.** O John confirmou que a hospedagem é
  permitida e vai pôr senha depois. Enquanto isso, `site/data/*.json` (tratados, sem UPC) vão para o Git e o site abre direto.
  Ao ativar a senha: `python scripts/cifrar.py --nova-senha` (gera `.enc` e apaga os `.json`). Avisado: o que já foi publicado em
  claro fica no histórico do Git e pode ter sido copiado; a senha protege só as publicações seguintes.
- **Login e senha ativados em 15/12/2026 (a pedido do John).** Login único do time em `.login_painel` ou `PAINEL_LOGIN` (fora do Git, como a senha);
  a chave é derivada de "login\nsenha". O site abre na tela "Acesso restrito" e só `site/data/*.enc` são publicados;
  os `.json` em claro saíram de `site/data/`.
- Vários acessos (22/12/2026, a pedido do John): além do login principal, acessos extras ficam em `.acessos_painel` (fora do Git, uma linha `login:senha`) ou em
  `PAINEL_ACESSOS`. Os dados são cifrados com uma chave sorteada a cada publicação e `site/data/chaves.enc` guarda essa chave embrulhada uma vez por acesso.
  Tirar a linha e publicar de novo revoga o acesso. Todos os acessos veem os mesmos dados; a senha mais fraca define a proteção de todos.
- Histórico reescrito em 17/12/2026 (a pedido do John): os `site/data/*.json` antigos, o `scripts/ancoras.json` e os números em `docs/` saíram de todos os commits dos ramos. O que foi copiado antes disso não volta, e o GitHub ainda pode responder pelos commits antigos por endereço direto (hash) até a limpeza interna dele.
- Instalável no celular (17/12/2026): `site/manifest.json` + ícones `site/img/app-*.png` (marinho com o logotipo enviado pelo John). Sem service worker,
  de propósito: nada fica guardado para uso sem rede. Passo a passo de instalação no doc 01.
- Abertura da página (22/12/2026): em `site/index.html` o código entra por `<script type="module" src="js/app.js">` e **nada roda antes dele** além da rede de segurança (aviso de falha e passo da abertura).
  A checagem de versão roda depois, em segundo plano. Motivo: com a checagem antes do código, o iPhone do John (Safari) ficava sem login; confirmado por ele que voltou a abrir com a abertura refeita.
  Não voltar a pôr `await`, `fetch` ou `import()` no caminho entre a página e o login (doc 02, rodadas de 22/12/2026).
- Regra em vigor: nada em claro no Git. Só vão para o repositório os arquivos `site/data/*.enc`. `entrada/`, `.xlsx`,
  `*.json` de dados em claro (`build/`) e a senha **nunca** são commitados. O repositório pode ser público (GitHub Free)
  ou privado (GitHub Pro); trate-o sempre como público.
- Número NIQ real também não entra em `docs/`, comentário de código nem mensagem de commit (17/12/2026): registro de conferência diz o que foi
  conferido, sem o valor. O Pages serve a raiz do repositório, então `docs/` e este arquivo ficam abertos na internet, sem senha.
- A senha fica só na cabeça do John e num arquivo local fora do Git (`.senha_painel`, no `.gitignore`) ou na variável
  de ambiente `PAINEL_SENHA`. Nunca imprimir a senha em log, commit ou mensagem.

## Estrutura de pastas
```
entrada/            exports NIQ do mês (fora do Git)
scripts/            preparar_dados.py, validar_dados.py, regras.py (de-para, exclusões), cifrar.py
build/              JSON em claro, só local (fora do Git)
site/               o que é publicado (index.html, js/, css/, vendor/, data/*.enc)
docs/               especificação (fonte da verdade do projeto)
referencias/        imagem do Power BI e prints do check
.claude/skills/     /atualizar-painel e /nova-tela
```

## Regras de dado (iguais às do Check Nielsen — não divergir)
- Fonte: NielsenIQ RMS (Scantrack), AS Mod + C&C. T.BR inclui o Norte, que não é lido por região: soma das 7 regionais ≈ 83% do T.BR.
  Pesos regionais usam a soma das 7 regionais, nunca o T.BR.
- Fabricante Friboi = marcas BORDON, KITUT, ANGLO, TARGET, CARIOCA, SWIFT, BERTIN, FLUMINENSE, HEREFORD (e JBS/ANGLO como fabricante → FRIBOI).
  Seara e Confiança **não** entram. Concorrentes: Oderich, Marfrig (marca Pampeano), Frisa, Superbom, Mikitos e outros.
- Exclusões: marca PL (private label); itens FRISA SALSICHA LATA 180GX24 e SX FIAMBRE LATA 320G; linhas com KG vazio ou ≤ 0.
  Exclusões e de-para ficam em `scripts/regras.py`, nunca espalhados no código.
- Mês lido do texto de `Periods` ("agosto 26 - até s4 23/08/26"), não da data final (há período que termina no mês seguinte).
- **Distribuição (DN/DP) não se soma nem se tira média entre UPCs.** DN/DP de marca × segmento vem do export Marca × Segmento.
  DN/DP de item = valor do UPC (item com vários UPCs: máximo, com aviso "tendência, não nível exato").
  Na tela (22/12/2026, a pedido do John) esse aviso aparece uma vez, abaixo da tabela de itens ("≈ Indicador estimado a partir do principal código de barras…"); saiu de "Comparar SKUs".
  DN/DP de fabricante só se houver export nesse nível; se não houver, a tela mostra por marca.
- Preço = Valor ÷ KG (R$/kg), sempre recalculado do agregado, nunca média de preços. Célula de preço em branco se KG < 1 t no recorte.
- Share = KG (ou Valor) do recorte ÷ total da categoria no mesmo mercado e período. Δ de share em pp; Δ de volume/valor em %.
- YTD = jan até o mês de corte, comparado com o mesmo intervalo do ano anterior. Janela mensal = 13 meses terminando no corte.
  Filtro Mês com vários meses (23/12/2026, a pedido do John): dois ou mais meses marcados = soma desses meses contra os mesmos meses do ano anterior (`modo=Meses`);
  o corte passa a ser o último mês marcado, e é ele que rege os gráficos de 13 meses, de três anos e a distribuição (doc 02).
- A NIQ reprocessa meses anteriores: a cada atualização o histórico inteiro é substituído pelo export novo (não acumular).

## Regras de texto na tela
- Só números da base. Preço, promoção, DP e DN são sinais associados ao volume; o dado NIQ não prova causa.
  Qualquer causa = "[hipótese a validar com comercial/supply]".
- Léxico: share, DP, DN, YTD, p.p. (grafia na tela desde 08/12/2026); volume em toneladas; 1 casa decimal em % e p.p.; R$ mi com 1 casa; separador decimal vírgula.
- Marcas não são intercambiáveis. "Shopper" no PDV, "consumidor" em B2C.
- Rodapé fixo em toda tela: "Fonte: NielsenIQ RMS, AS Mod + C&C · corte <mês/aa> · uso interno JBS — confidencial", precedido do período em leitura desde 22/12/2026 ("Jan–nov 2026 vs. jan–nov 2025 · Fonte: …").
  Exceção (16/12/2026, a pedido do John): a tela de login mostra só o título do painel, sem abas e sem rodapé.

- Texto de apoio enxuto (22/12/2026, a pedido do John): bloco não leva fórmula por extenso, instrução de clique, lembrete do link "Colunas" nem período repetido em frase.
  Fica só legenda de cor/símbolo, base de índice, nota que muda com o dado e aviso de limite do dado (critério no doc 02, "Limpeza dos textos explicativos").

## Visual
- Paleta: Friboi 0070C0, Oderich ED7D31, Marfrig 00B050, Frisa 7030A0; Kitut FF0000, Bordon FFC000, Anglo 002060,
  Carioca FF66CC, Target 5B9BD5, Pampeano 00B050; ano anterior 7F7F7F, ano atual 1F3864. Cor fixa por marca em todo o painel.
- Layout de cartões como o Power BI de referência, mas sem vermelho de alerta como cor de marca: verde/vermelho só para variação.
- Estilo (atualizado em 04/12/2026 a pedido do John): visual moderno — fundo cinza-claro, cartões brancos com cantos arredondados,
  abas e filtros em pílula, números grandes com indicador ▲▼ e mini-gráfico, barras arredondadas, linhas suaves. Cor de interface
  (acento) 2F6FED; as cores de marca e de ano continuam as da paleta acima. Tokens em `site/css/style.css`, tema dos gráficos em `site/js/ui.js`.
- Cabeçalho e botões (atualizado em 15/12/2026 a pedido do John, inspirado no painel Friboi "In Natura ME"): faixa branca com o
  título em caixa alta azul-marinho (121A56) (fita vermelha decorativa retirada em 15/12/2026 a pedido do John); abas em faixa de largura total com
  degradê azul → marinho, texto branco em caixa alta, aba ativa com sublinhado vermelho; filtros em faixa branca com rótulos em
  caixa alta; botões de alternância unidos com borda e o ativo em marinho; botões de ação com contorno marinho. O vermelho aqui é
  só decoração de interface (sublinhado da aba ativa, E30613), nunca cor de marca nem de dado. Logotipo Friboi no canto direito do cabeçalho: versão branca enviada pelo John em 15/12/2026, em `site/img/logo-friboi.png`; nunca redesenhar nem baixar logo da internet.
- Cabeçalho (atualizado em 15/12/2026, 2ª rodada, a pedido do John): faixa do título em azul-marinho chapado (121A56) com o título em
  branco; faixa das abas em degradê azul mais claro (4A86F2 → 2F6FED → 1F3FA8); faixa de regionais e filtros em cinza-claro (E6E9F0)
  com os campos em branco. Aba "Sobre os dados" retirada.
- Cabeçalho e filtros (21/12/2026, layout enviado pelo John; substitui as duas rodadas de 15/12/2026 acima): uma faixa só em degradê azul → marinho (2B68DC → 17266F) com logotipo, título e as abas
  na mesma linha (sem caixa alta, ativa com sublinhado branco) e "Sair" em texto; filtros em caixas brancas numa linha (rótulo cinza, valor em negrito), com a **Regional como primeiro campo**
  (não há mais faixa de botões de regionais), "Mais filtros", "Limpar" (só quando há filtro) e "Exportar" em azul (1F5FD6) à direita. Indicadores sem a primeira célula escura: o primeiro número vai em azul.
- Cabeçalho e filtros (22/12/2026, três rodadas no dia, layout enviado pelo John; substitui o de 21/12/2026 acima): faixa em degradê com logotipo, título, as abas no centro dentro de um
  **grupo translúcido** (ativa em pílula branca com texto azul 1D4FC4) e Sair à direita; embaixo, **faixa branca de filtros** com cada campo em **pílula azul-clara** (EEF3FC, contorno D3DEF2;
  rótulo cinza, valor em azul-escuro 1B3F94 e negrito), "Mais filtros" em azul, "Limpar filtros" em cinza e **Exportar em pílula azul à direita**; filtro fora do padrão = pílula em azul médio (A9C4F7) com contorno e texto em azul-escuro, bem mais escura que as outras.
  O recuo do campo fica no próprio `select` (a lista do navegador repete o recuo). Degraus de folga da linha em 1440 e 1760 px, iguais no estilo e na medição dos campos (`site/js/app.js`).
  O período em leitura ("Jan–nov 2026 vs. jan–nov 2025") **não fica no cabeçalho: vai no rodapé**, antes da fonte.
  Na Visão geral não há linha de título acima dos indicadores: o foco vai no rótulo ("Share Volume Friboi") e, embaixo, um cartão por categoria ("Share Friboi Vol." + nome à esquerda, share e variação à direita, seta que abre a categoria).
  Ícones do cabeçalho são traços simples desenhados no próprio CSS (nada baixado). Estilo no último bloco de `site/css/style.css`; detalhes no doc 02.
- Fonte (22/12/2026, a pedido do John): **DM Sans** em todo o painel, arquivo em `site/vendor/dm-sans-latin.woff2` (sem CDN, licença OFL ao lado), `font-display: swap` — a página nunca espera pela fonte.
  A DM Sans não tem algarismos de largura fixa: nas tabelas, a **célula de número usa a fonte do sistema com algarismos tabulares** (`--fonte-num`, regra no fim de `site/css/style.css`);
  célula de texto leva a classe `txt` e fica em DM Sans. Exportação em PowerPoint segue em Calibri.
- Rótulo de indicador (22/12/2026): o dono do número vai no fim. Cards de share (última rodada do dia, a pedido do John): **"Share Volume Friboi"** e **"Share Valor Friboi"**, por `soFoco()`
  de `site/js/telas/shareTopo.js`; não voltar a "Share em volume da Friboi". Os outros cards usam `deFoco()` ("Preço médio da KITUT", "Variação de volume da Friboi").
- Nome do preço (22/12/2026, a pedido do John): na tela é **"Preço médio"**, nunca "Preço ponderado". O cálculo não muda (valor ÷ volume do recorte, nunca média de preços)
  e a dica do indicador continua dizendo a fórmula. "Distribuição ponderada" (DP) é termo da NIQ e não muda.
- Indicadores em faixa (23/12/2026, layout enviado pelo John): os cards do topo de cada aba são um cartão só, com células separadas por linha fina e a primeira em destaque (1B4679, texto branco);
  variação e valor do ano anterior na linha de baixo. Card novo: `celKpi()` de `site/js/telas/shareTopo.js` dentro de `.tiles` (doc 02).
- Escala de fontes única em todas as abas (bloco "padronização de fontes" no fim de `site/css/style.css`): título de cartão 17/700 (16 até 22/12/2026),
  título de seção 18/700, rótulo de caixa 14,5/700 escuro, número de caixa 30, corpo e tabela 13,5, apoio 12,5.
  Exceção (17/12/2026, doc 02 §0a-43): onde há espaço, número maior — tabela larga com a classe `maior` (14,5) e rótulo de gráfico com
  poucos pontos em 14 (`fonte` nas opções de `linhas()`/`agrupadas()`). Não aplicar em linha de 13 meses em meia largura nem em tabela sem folga.
- Cor de categoria (barras empilhadas, 23/12/2026): `COR_SEG` de `site/js/cores.js`, família de verdes com tons alternados (a pedido do John); nunca usar cor de marca em categoria.
- Cor de marca só por `corMarca()` / `corFab()` de `site/js/cores.js`; marca nova fora da paleta recebe cor de reserva fixa pelo nome.
  Cor do foco (Friboi ou a marca filtrada) só por `c.corFoco` do contexto. Listas de fabricantes nunca fixas no código: sempre os maiores em volume no recorte (auditoria de 15/12/2026, doc 02 §0a-26).
- Desktop primeiro (1366×768 sem rolagem horizontal), legível no celular.
- Navegação (16/12/2026): faixa de abas fixa no topo ao rolar; no celular os filtros ficam atrás do botão "Filtros" (mostra o recorte em uso);
  tabela que rola de lado tem a primeira coluna fixa (`site/js/tabelas.js` marca `.tabela-wrap.rola`). Tabela nova: usar `.tabela-wrap` e entra sozinha.
- Revisão geral (21/12/2026, a pedido do John; doc 02 §0a-44): trocar de aba **mantém a regional** (não volta mais para Brasil); regional padrão é escolha explícita no campo Regional
  (`painel.regiaoPadrao`, só no navegador); filtros presos abaixo do cabeçalho ao rolar, ativos em destaque e "Limpar filtros" sempre visível; cada troca de aba entra no histórico do navegador.
  Bloco com período diferente do filtro leva selo no título por `seloPer()` de `site/js/ui.js`. Linhas mensais quase retas (sem curva suave). Toda tabela simples em `.tabela-wrap` ordena pelo
  título e, se alta, ganha "Expandir tabela". Nomes: "Mercado total", "vs. ano anterior", "Var. …" (nunca "Δ" nem "AA"), "Volume em promoção (%)", "Share na categoria (%)", "Volume vendido (t)",
  "Carne em conserva", "Atacarejo (C&C)" — nome de categoria e de canal só em `scripts/regras.py`. Gráfico recebe o valor cheio; arredondar só no rótulo.
- Abas e filtro Canal (21/12/2026): ordem Visão geral, Regionais, Categorias, Concorrência, Itens. O filtro Canal vale em Regionais e, com uma regional escolhida, em Concorrência
  (números do export de abertura, por marca × categoria); nas outras abas é zerado.
  Na aba Itens (21/12/2026) o Canal também vale, inclusive em Brasil: lê `canal_itens.enc` (item × submercado), baixado só quando o filtro é usado. Giro de item = Taxa de Vendas (KG) da NIQ (doc 03); não se soma. Desde 21/12/2026 o giro não aparece mais na aba Itens (visão comercial); o dado continua na base.
- Ocultar colunas (17/12/2026): o mesmo `site/js/tabelas.js` põe o link "Colunas" acima de toda tabela em `.tabela-wrap`; a escolha fica só
  neste navegador (não vai no link) e a coluna oculta sai do Exportar e do "Copiar tabela". A primeira coluna nunca é ocultável.
- Recorte no título (17/12/2026): região e categoria aplicadas ao bloco vão no fim do título, em destaque ("Volume (t) | Mercado total | Nordeste"),
  por `rec()` / `recorteDe()` de `site/js/ui.js`. Só o que o bloco de fato usa: bloco com todas as regiões não leva a região (doc 02 §0a-41).
- "Ver em tabela" e Exportar (15/12/2026): todo gráfico passa por `grafico()` de `site/js/ui.js`, que o registra em `site/js/exportar.js`;
  daí saem o link "ver em tabela" e a exportação da aba em PowerPoint (gráficos nativos editáveis, PptxGenJS em `site/vendor/`) ou PDF
  (impressão do navegador). Desde 16/12/2026 o Exportar não abre lista: a aba entra em modo de seleção e o usuário clica nos gráficos e tabelas
  que quer levar (barra fixa no rodapé com as ações). Gráfico novo: usar `grafico()`/`linhas()`/`agrupadas()` e ele entra sozinho.

## Convenções técnicas
- Ler exports NIQ: cabeçalho é a linha cuja coluna A == "Markets"; dados até a linha em branco antes do rodapé "Exportado:".
  O styles.xml da NIQ tem `<u val="dash"/>`, que o openpyxl rejeita: corrigir em memória antes de abrir
  (há uma função `abrir_tolerante()` pronta no projeto check-code — reaproveitar).
- `sys.stdout.reconfigure(encoding="utf-8")` no início de todo script (console Windows em cp1252).
- Toda mudança em `preparar_dados.py` roda `validar_dados.py` antes de commit. Validar contra um número conhecido
  do deck do check do mesmo mês (ex.: share volume Friboi YTD, volume do mercado).
- Testar o site localmente com `python -m http.server 8000 --directory site` antes de push.
- Commits pequenos, em português, um por tela ou mudança.
