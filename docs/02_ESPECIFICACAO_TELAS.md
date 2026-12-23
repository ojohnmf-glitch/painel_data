# Especificação das telas

Premissa: "check de metas" = Check Nielsen mensal de enlatados (deck de categorias + regionais + Nordeste).
Se existir meta formal (orçamento de volume/share por marca), ela entra pela aba Metas (seção 7); sem o arquivo, a aba some.

Princípio de desenho: a aba Overview responde "como estamos" em 10 segundos (layout do Power BI); as abas seguintes
respondem "onde e por quê" com as visões do check. Toda tela tem a mesma barra de filtros e o mesmo rodapé de fonte.

## 0. Barra de filtros (global, persiste entre abas e vai na URL para compartilhar a visão)
| Filtro | Valores | Padrão |
|---|---|---|
| Mercado | T.BR, 7 regionais (e mercados do NE quando houver a base NE) | T.BR |
| Período | Mês de corte (lista) + modo: Mês · YTD · Últimos 3 meses · 12 meses móveis | último mês, YTD |
| Segmento | Todos, Fiambre, Salsicha, Feijoada, Carne, Almôndegas (multi) | Todos |
| Fabricante / Marca | árvore Fabricante → Marca (multi) | Todos |
| Embalagem | conforme export (lata, sachê…) | Todos |
| Item | busca por texto | Todos |
| Medida | Volume (t) · Valor (R$) | Volume |

Botão "Limpar filtros". Filtro que zera o recorte mostra "sem venda no recorte", nunca gráfico vazio sem explicação.

## 0a. Mudança de 07/12/2026 — Resumo incorporado à Visão geral
A aba Resumo saiu (propósito sobreposto ao da Visão geral); links antigos `aba=resumo` abrem a Visão geral, que passou a ser a aba inicial.
Ordem das abas: Visão geral · Regionais · Itens · Categorias · Concorrência · Sobre os dados.
A Visão geral ganhou, logo abaixo das caixas de share (`site/js/telas/movimento.js`):
- **Quem ganha e quem perde** — três painéis de barras horizontais: Δ por fabricante (mercado, foco e concorrentes);
  Δ por categoria, mercado × foco, com Δ share em pp no rótulo; Δ por região, mercado × foco, com peso nas 7 regionais e Δ share.
  Segue o filtro Medida (t ou R$ mi). Regiões: sempre as 7 regionais.
- **O que explica a variação de share** — barras em pp por marca (soma = variação total) e por categoria (desempenho + mix,
  `M.ponteCategorias`). Some quando o recorte tem uma marca e uma categoria só.
Não migraram: frase de abertura, listas por categoria/região/marca (estão na tabela Detalhado), vendas mês a mês (série longa em
Categorias), itens que mais cresceram/caíram (aba Itens) e destaques do mês (Sinais do mês em Categorias).

## 0a-2. Visão geral — ordem e regras atuais (07/12/2026, substitui o que 0a descreve em toneladas)
1. **Caixas de share** (`caixasShare`): Share volume e Share valor do foco, nível em % e variação "−X,X p.p. vs. jan–nov/25";
   ao lado, "Variação do share dentro da categoria" (share do foco em cada categoria e Δ em p.p.).
2. **Foco × mercado — variação de volume (%)** (`movimento.js`): duas barras horizontais (mercado monitorado e foco), mesma escala,
   origem em zero, cada taxa sobre o valor anterior da própria série; frase dizendo se o foco foi melhor ou pior que o mercado.
   Mesma leitura por categoria e por região. Toneladas e R$ só no tooltip — nenhum título abre com toneladas perdidas.
3. **Contribuição para a variação do share total**: por marca (soma = Δ total) e por categoria (peso da categoria no período
   anterior × Δ share dentro dela) com o **efeito de mix em barra separada**. Cada painel mostra a linha "Fechamento" (soma × Δ total, ✓ ou ⚠).
   Tooltip da categoria traz as duas medidas lado a lado para não confundir "variação dentro da categoria" com "contribuição para o total".
4. **Share por fabricante ou marca** (`blocoShare`): um cartão só, com seletores Fabricante / Marca (`ui.shv`) e Volume / Valor (`ui.shm`;
   sem escolha, segue o filtro Medida). Barras horizontais = participação no período escolhido, com Δ p.p.; linha = 13 meses, com o nome
   da série no fim da linha quando há largura. Saíram as barras empilhadas de 3 anos.
5. Matriz região × categoria e tabela Detalhado (inalteradas).
Período: títulos usam `fmt.rotPeriodo` — "YTD jan–nov/26" só no acumulado do ano; "nov/26", "últimos 3 meses, set–nov/26" e
"últimos 12 meses, dez/25–nov/26" nos demais. Na Visão geral a grafia é "p.p." (`fmt.ppt`).

## 0a-2b. Visão geral — ajuste de 08/12/2026 (substitui o item 4 de 0a-2 e a ordem)
A pedido do John, os primeiros gráficos voltam a ser os do slide de share do check: um cartão por Fabricante e um por Marca, cada um com
barras empilhadas de 3 anos + linha mensal de 13 meses, em volume e, ao lado, em valor. O cartão único com seletores
Fabricante/Marca e Volume/Valor saiu. Ordem: caixas de share → share por fabricante → share por marca → foco × mercado (%) →
contribuição para a variação do share total → Detalhado.

## 0a-3. Regionais — regras atuais (07/12/2026)
- **Uma só fonte de verdade para a região**: o filtro Região do topo. Com uma regional no filtro, a aba abre nela. Com Brasil, o
  detalhamento abre na regional que mais perde share, o seletor chama-se "Regional em análise", o nome da região vai no título do bloco
  e um aviso explica a escolha; clicar em outra regional muda o próprio filtro do topo.
- **Matriz região × categoria** (voltou da Visão geral para cá; `cartaoMatriz` em `regional.js`), duas leituras (`ui.mx`):
  "Share e Δ share (p.p.)" — share atual + Δ em p.p., cor satura em ±5 p.p.; e "Δ volume Friboi (t)" (ou Δ valor em R$ mi com
  Medida = Valor) — Δ do foco + volume atual, cor satura no maior movimento de uma célula de categoria. Legenda com zero como
  referência; sinais sempre visíveis. Título, unidade, legenda e escala mudam com a leitura.
- **Clique na célula** abre Itens com região e categoria aplicadas (período já é o do filtro). A troca empilha no histórico: o botão
  "← Voltar para Regionais" (ou o Voltar do navegador) devolve o recorte anterior.
- **Preço**: cartão "Preço ponderado <foco> (R$/kg)" = valor ÷ volume; variação de preço sempre em cor neutra.

## 0a-4. Regionais — Abertura da regional (08/12/2026)
Bloco entre a tabela por categoria e as de DN/DP, para a regional em análise: share do foco, Δ share (p.p.), Δ volume do foco,
variação do mercado e preço ponderado por **canal** (autosserviço × cash & carry), **formato de loja**, **UF ou área** e
**região metropolitana** — os três últimos só do autosserviço. Canal e formato trazem também o share no mesmo recorte do Brasil.
Fonte: exports detalhados NORDESTE, REGIOES e SUDESTE → `abertura.json` (mercado × mês × marca × segmento, sem item).
Lista de mercados e rótulos em `regras.ABERTURA`; ficam fora microáreas, recortes que cruzam regionais e formato × RM.
Linhas com menos de 5 t da categoria no período aparecem em cinza com "base pequena". As linhas de UF e RM se sobrepõem: não somar.
Segue Região, Período, Categoria, Medida e marca; não segue Embalagem nem Item. Sem os exports detalhados, o bloco some.

## 0a-5. Itens — regras atuais (08/12/2026, substitui o trecho "Itens" do §0c)
Pergunta: quais SKUs explicam a variação de volume do recorte. Aqui toneladas são a medida de priorização.
1. **Números do topo**: itens com volume em queda (com quantos estão sem DP disponível e sem venda no período), "Queda com DP em queda",
   "Queda sem queda relevante de DP", itens com volume em alta (com quantos são novos). O critério aparece no tooltip.
2. **Ranking** "SKUs que mais contribuíram para a variação de volume no varejo monitorado": barras horizontais ordenadas pelo Δ em
   toneladas, com Δ% ao lado. Sem volume no período anterior = "sem base". Itens novos e itens que deixaram de vender entram.
   Seletor único (`ito`): Quedas e altas (padrão, 8 + 8) · Maiores quedas (15) · Maiores altas (15) · Maior volume. O mesmo seletor
   ordena a tabela (Quedas e altas = maior |Δ t|); gráfico e tabela usam a mesma lista de itens e os mesmos filtros.
3. **Bolhas (análise complementar)**: X = peso do SKU no volume do foco no **período anterior**; Y = variação de volume (%), limitada a
   ±100% no desenho; ponto acima do limite vira ▲ com contorno e o valor real fica no tooltip. Tamanho = |Δ toneladas|.
   Itens novos não têm Δ% e ficam fora do gráfico (a nota diz quantos); itens sem venda no período aparecem em −100%.
4. **Tabela** com cabeçalho em dois grupos: "Vendas, share e preço · <período> vs. <período ano anterior>" e
   "Distribuição e venda por ponto de DP · <mês de corte> vs. <mesmo mês do ano anterior>".
5. **Leituras automáticas** (descritivas, critério no tooltip; limites em `metricas.diagItem`): Queda · DP em queda (volume −2% ou pior e
   DP do mês −3 pontos ou pior, ou sem registro de DP no mês atual); Queda · DP sem queda relevante; Queda · sem DP disponível (sem DP no
   mesmo mês do ano anterior: não classifica pela distribuição); Sem venda no período; Estável (±2%); Em alta; Novo · sem base.
   Nenhuma leitura afirma causa.
6. **"≈"**: item com mais de um código de barras mostra o maior DP entre os códigos; a regra fica escrita acima da tabela e no tooltip
   da célula. Não é distribuição consolidada. "sem DP" = sem registro de DP do item no mês neste mercado.

## 0a-6. Categorias, Concorrência e padrão visual — regras atuais (08/12/2026)
**Categorias — bloco Preço**
- Ordem: números do topo → "Mesma embalagem, preço lado a lado" (largura inteira, antes da régua) → régua por marca | preço mês a mês →
  diferença de preço × share → preço por região.
- Mesma embalagem: coluna "Gramatura", grupos "<foco> × demais marcas" (a nota lista as marcas somadas) e "Índice (Demais marcas = 100)".
- Todo índice de preço traz a base no título, coluna ou valor: "Categoria = 100", "<Concorrente> = 100", "Demais marcas = 100". ("Friboi = 100" deixou de ser usado em 21/12/2026: ver o fim deste doc.)
- Diferença de preço para o concorrente e share do foco: **dois gráficos empilhados com o mesmo eixo de meses**, cada um na sua unidade
  (% de diferença de preço; % de share). Nunca eixo duplo no mesmo quadro. A nota diz que o alinhamento mostra coincidência no tempo, não causa.
- Marca escolhida no filtro fica em destaque nas linhas (as demais esmaecem); o denominador do share continua sendo a categoria inteira.
  Abaixo do gráfico de share, a nota lista as marcas que compõem "Outros" e quanto somam. O mesmo vale para o bloco de share da Visão geral.

**Concorrência**
- "Maiores avanços — concorrente × região × categoria" é o primeiro bloco depois dos números. Colunas: share (%), Δ share (p.p.) e
  Δ volume (t) lado a lado, volume (t). Ordenação inicial por Δ share; botão alterna para Δ volume (`avo`).
  Entram células com share acima do ano anterior e 1 t ou mais no período. Clique na linha abre Itens com região, categoria e as marcas
  do concorrente aplicadas; "← Voltar para Concorrência" (ou o Voltar do navegador) devolve o recorte.
- Texto: ganho de concorrente é "avanço observado naquele mercado". A base de varejo não demonstra transferência direta de compradores
  ou de vendas entre duas marcas — nunca escrever "tirou de", "ganhou de".

**Padrão visual e navegação**
- Unidades: % para participação e taxa de crescimento; **p.p.** para diferença de share e de % em promoção; pontos para DP/DN e índice;
  t para toneladas; R$/kg para preço ponderado. A mesma unidade no título, eixo, rótulo e tooltip (`opc.un`/`opc.unEixo` em `graficos.js`).
- Comparativos foco × mercado: foco (Friboi) = 0070C0, mercado/categoria = 8C8C8C (`COR.friboi`, `COR.mercado`), em todas as abas.
  Alta e queda sempre com cor **e** sinal (▲▼ ou +/−). Texto auxiliar em 5C667A (contraste ≥ 4,5:1 sobre branco).
- Fluxo: Visão geral → categoria (clique na caixa da categoria ou na barra "Por categoria") ou região (barra "Por região") → SKU
  ("Ver SKUs de <categoria> →" em Categorias; célula da matriz em Regionais; linha de Maiores avanços em Concorrência).
  `setF({ aba, de, ui, ...filtros })` empilha no histórico; Itens mostra "← Voltar para <origem>".

## 0a-7. Revisão para o gerente comercial regional (08/12/2026)
Quem usa: gerente comercial de Alimentos Preparados, um por regional. Perguntas que a primeira tela responde: como está minha regional,
onde cresço, onde caio, que item pede atenção, como está minha distribuição.
- **Regional em botões** no topo de todas as abas (Brasil + 7 regionais, nomes por extenso via `fmt.regiao`), no lugar do seletor.
  O navegador lembra a última regional escolhida (`localStorage`, chave `painel.regiao`, só o nome da regional) e o painel abre nela
  quando o link vem sem recorte; link com recorte (compartilhado) é respeitado. "Limpar filtros" não troca a regional.
- **Visão geral**, ordem: 4 indicadores (share volume, share valor, volume, valor — os dois últimos com a variação do mercado ao lado) →
  caixas por categoria → **Leitura rápida** → share por fabricante e marca → Friboi × mercado → análise detalhada (recolhida) → Detalhado.
- **Leitura rápida** (`telas/leitura.js`): quatro colunas, três linhas cada, só fatos da base, cada linha clicável:
  Onde cresce / Onde cai (marca × categoria, maior Δ da medida; variação menor que 0,1% do total do foco fica fora),
  Itens que pedem atenção (SKUs com maior queda em t, com a leitura automática da aba Itens) e Distribuição (maiores quedas de DP
  marca × categoria, mês de corte vs mesmo mês do ano anterior, e quantas combinações caíram 3 pontos ou mais). Não afirma causa.
- **Contribuição para a variação do share total** virou "Análise detalhada", recolhida por padrão (abre com um clique e fica aberta).
- **Detalhado**: cabeçalhos com unidade, coluna Δ volume (%) ao lado de Δ share (p.p.); DN/DP só aparecem quando existem no nível escolhido.
- **Regionais**: com regional escolhida, a aba abre no detalhe dela (indicadores → share mensal e marcas → categorias → DP e DN → abertura)
  e a matriz região × categoria vai para o fim, como comparação com as outras. Em Brasil, a matriz continua abrindo a aba.
- **Concorrência**: com regional escolhida, "Maiores avanços" mostra só a regional (concorrente × categoria).
- **Categorias**: o cartão de sinais avisa que é Brasil inteiro quando a regional escolhida é outra.

## 0a-8. Cabeçalho, abas e botões — visual de 15/12/2026

A pedido do John, tomando como inspiração o painel Friboi "In Natura ME". Muda só a aparência; nenhum número, filtro ou regra de dado foi alterado.

- **Cabeçalho:** faixa branca; título "PAINEL NIELSEN" em caixa alta azul-marinho, divisor vertical e "ENLATADOS ALP MI" em peso leve
  com letras espaçadas. A fita vermelha decorativa da primeira versão foi retirada no mesmo dia a pedido do John. **Sem logotipo:**
  o repositório não tem o arquivo oficial; entra à esquerda do título quando o John enviar.
- **Abas:** saíram de dentro do cabeçalho e viraram uma faixa de largura total com degradê azul → marinho; nomes em caixa alta, branco,
  negrito; aba ativa com fundo levemente mais claro e sublinhado vermelho. No celular a faixa rola de lado e a aba ativa fica à vista.
- **Regional:** pílulas com borda; a escolhida em marinho com texto branco.
- **Filtros:** faixa branca contínua com a de Regional; rótulos em caixa alta com letras espaçadas; caixas de seleção com borda;
  "Mais filtros" e "Limpar filtros" com contorno marinho (preenchem ao passar o mouse).
- **Botões de alternância dentro das telas** (ordenação, categoria, nível × variação etc.): unidos em um bloco com borda, o ativo com
  fundo marinho e texto branco. **Botões de ação** ("Ver SKUs de … →", "← Voltar …"): contorno marinho.
- **Cores:** marinho `#121A56`, vermelho de interface `#E30613`, degradê `#2F6FED → #121A56`. O vermelho de interface aparece só
  no sublinhado da aba; verde/vermelho de variação e as cores de marca continuam como estavam.
- Fora do pedido e não feito: a faixa azul com frase-resumo que existe no painel de referência (seria um bloco novo de conteúdo).

## 0a-9. Visão geral — topo de 15/12/2026 (substitui o topo descrito em 0a-2b e 0a-7)

A pedido do John. Ordem atual da aba: linha de share → variação do mercado total → share por fabricante e por marca → movimento → Detalhado.

- **Linha de share (uma linha só no notebook):** caixas "Share volume Friboi" e "Share valor Friboi" (título em 16 px negrito, período
  na linha de baixo, Δ em p.p. e "era X% em <período anterior>") e, ao lado, o cartão **"Share volume de Friboi em cada categoria"**
  (sem subtítulo; cada categoria continua clicável e abre a aba Categorias).
- **Retirados:** caixas "Volume Friboi" e "Valor Friboi" e o cartão "Leitura rápida — <regional>" (módulo `leitura.js` apagado).
  Volume e valor de Friboi continuam na tabela Detalhado e nas abas Regionais e Itens.
- **Variação Volume e Valor do Mercado Total** (`site/js/telas/mercadoTotal.js`, cartão de largura total; substituiu no mesmo dia
  os gráficos de nível "Volume/Valor Mercado Total", retirados a pedido do John): dois gráficos de barras deitadas, variação % de
  volume e de valor, com a linha "Mercado total" no topo e uma linha por categoria. Dois pares de anos nos mesmos meses do período
  escolhido: 25 vs. 24 (tom claro) e 26 vs. 25 (tom cheio); só entra o par cujos dois anos têm todos os meses na base.
  Mercado = todas as marcas do recorte (regional e categorias do filtro); filtro de marca/embalagem/item não reduz o mercado.
  Alternância "Só mercado" / "Comparar com Friboi" (`ui.mvf`, vai na URL) acrescenta as barras de Friboi (ou da marca em foco)
  nos mesmos dois pares. Cores: mercado cinza, Friboi azul; sinal e cor no rótulo. Legenda única para os dois gráficos. Texto não atribui causa.

## 0a-10. Visão geral — share por fabricante e por marca com botão Volume / Valor (15/12/2026)

A pedido do John. Ordem atual da aba: linha de share → variação do mercado total → Share por Fabricante → Share por Marca → Detalhado.

- **"Share por Fabricante (%)"** e, embaixo, **"Share por Marca (%)"**: cada cartão tem título, botão **Volume / Valor** em destaque
  (contorno marinho, maior que as outras alternâncias) e mostra uma medida por vez: barras empilhadas de 3 anos à esquerda e linha
  mensal de 13 meses à direita, com 290 px de altura. A escolha é por cartão (`ui.shf` e `ui.shm`, vão na URL); abre em Volume.
  Regras de dado inalteradas: denominador = categoria inteira no recorte, seleção de marca só destaca, "Outros" listado na legenda.
- **Retirados da Visão geral:** "Friboi × mercado — variação de volume (%)" (total, por categoria e por região) e "Análise detalhada —
  contribuição para a variação do share total de Friboi" (módulo `movimento.js` apagado). A comparação Friboi × mercado por categoria
  segue no bloco de variação do mercado total ("Comparar com Friboi"); por região, na aba Regionais. A decomposição em p.p. do share
  total (efeito de mix e desempenho) deixou de existir no painel.

## 0a-11. Filtros — ajustes de 15/12/2026

A pedido do John (substitui o que o §0 diz sobre o filtro Medida e o aviso da regional):
- Saiu o texto "o painel abre na última regional escolhida neste navegador" (o comportamento continua igual).
- Listas de múltipla escolha (Categoria, Fabricante / marca, Embalagem) ganharam a opção **"Todos"** no topo: marcada quando não há
  seleção; clicar nela limpa a seleção daquele filtro.
- **Filtro "Medida" excluído.** As telas que dependiam dele (Detalhado, Regionais, Concorrência, Categorias) passam a ler sempre em
  volume; valor continua onde tem visão própria (share valor, botão Volume / Valor dos cartões de share, colunas de valor das tabelas,
  variação de valor do mercado). Link antigo com `medida=` na URL é ignorado.

- (mesmo dia, depois) **Fabricante / Marca** passou a ficar sempre visível, ao lado de Categoria; "Mais filtros" abre só Embalagem e
  Item. "Mais/Menos filtros" e "Limpar filtros" viraram links de texto discretos (cinza, sublinhado), para não disputar com os filtros.

## 0a-12. Regionais sem Brasil; matriz região × categoria na Visão geral (15/12/2026)

A pedido do John (substitui a ordem descrita em 0a-7 para a aba Regionais):
- **Matriz "Share volume Friboi e Δ share (p.p.) por região × categoria"** saiu da aba Regionais e é o último bloco da Visão geral,
  depois do Detalhado. Mantém as duas leituras (share / Δ volume), a cor pela variação e o clique que abre Itens (com "← Voltar para
  Visão geral"). Mostra sempre as 7 regionais; a regional do filtro fica marcada.
- **Aba Regionais mostra uma regional por vez, nunca Brasil.** Ao entrar na aba, o botão "Brasil" fica desativado. Se o filtro estava
  em Brasil, a aba abre na última regional usada neste navegador (ou na primeira da lista) sem alterar o filtro: ao voltar para outra
  aba, Brasil continua selecionado. Escolher uma regional nos botões muda o filtro do painel, como antes.
- Saíram o aviso "A regional escolhida no topo é Brasil" e os botões "Regional em análise" de dentro da aba.

## 0a-13. Regionais — modelo de 15/12/2026 (substitui o conteúdo da aba descrito em 0a-3, 0a-4, 0a-7 e 0d)

A pedido do John, seguindo o modelo em PDF que ele enviou. Uma regional por vez (ver 0a-12). De cima para baixo:

1. **Cinco caixas:** Share volume, Share valor (nível, Δ em p.p. e "era X%"), Variação volume e Variação valor de Friboi na região
   (Δ % em destaque, nível atual e anterior, e a variação do mercado na região), Preço ponderado (R$/kg, variação em cor neutra e
   preço da categoria na região). Seguem a marca escolhida na tabela de marcas (`ui.rmarca`).
2. **Faixa "<REGIONAL> — VISÃO POR SKUS":** botão de largura total que abre a aba Itens filtrada na regional.
3. **Evolução do mercado total e das categorias** (linhas, 13 meses, botão Volume / Valor — `ui.rev`): mercado total em linha grossa
   e uma linha por categoria; unidade ajustada ao tamanho do recorte (t/kg, R$ mi/R$ mil).
4. **Share mensal em <regional> (%)** (linhas, 13 meses): botões Fabricantes / Marcas (`ui.rsg`) e Volume / Valor (`ui.rsm`).
   Fabricantes = Friboi, Oderich, Marfrig, Frisa e Outros; Marcas = 6 maiores da região no período e Outros. Denominador = categoria na região.
5. **Evolução do preço ponderado (R$/kg)** (largura total, 13 meses): botão Fabricante / Marca (`ui.rpg`), mais a linha da categoria
   (todas as marcas). Preço = valor ÷ volume do mês; ponto em branco se < 1 t. Com mais de uma categoria no filtro, a tela avisa que o preço mistura categorias.
6. **Evolução da distribuição numérica (DN)** e **ponderada (DP)** por marca (13 meses), cada uma com botões de categoria (`ui.rdn`,
   `ui.rdp`): marcas de Friboi em linha cheia e os 3 maiores concorrentes da região em tracejado. Valor do export Marca × Segmento,
   nunca somado entre marcas nem entre categorias.
7. **Tabela Marcas em <regional>** (clique na marca filtra a página) e **Tabela Categorias** (vendas, share volume e valor com Δ,
   preço, índice com categoria = 100, % em promoção; variação de preço e preço da categoria no tooltip).
8. **Abertura da regional** (fim da página): um recorte por vez nos botões Canal / Formato de loja / UF ou área / Região metropolitana
   (`ui.rab`); cartões-resumo descritivos (maior e menor share, quem mais ganhou e mais perdeu share, só bases ≥ 5 t) e tabela com
   barras dentro das células para Peso e Share, Δ share, vendas, Δ volume, mercado (Δ %), preço e share no Brasil no mesmo recorte.

Saíram da aba: gráfico único de share volume + valor, tabelas de DP/DN do mês (viraram gráficos de 13 meses) e a matriz (foi para a Visão geral).

## 0a-14. Regionais — ajustes e filtro Canal (15/12/2026)

A pedido do John (ajusta 0a-13):
- Caixas do topo menores; o botão "Visão por SKUs" virou um botão estreito à direita das cinco caixas, na mesma linha.
- "Abertura da regional" subiu: fica depois do gráfico de preço e antes dos gráficos de distribuição. Saíram os cartões-resumo
  (maior share, menor share, mais perdeu share).
- **Filtro "Canal"** (sempre visível, depois de Fabricante / Marca; `f.canal` na URL): lista os recortes da regional em análise —
  Canal (autosserviço, cash & carry), Formato de loja, UF ou área e Região metropolitana (os três últimos só autosserviço).
  - Vale **só na aba Regionais**; nas outras aparece inativo ("na aba Regionais"). Trocar de regional limpa a escolha.
  - Aceita mais de um recorte **do mesmo grupo** (ex.: PE + BA); marcar um de outro grupo substitui a escolha, e recortes que se
    sobrepõem não ficam juntos (BA × BA + SE, MG × MG interior, PR × PR interior), para não contar volume duas vezes.
  - Com canal escolhido, caixas, evolução do mercado, share mensal, preço e as tabelas de marcas e categorias passam a ser
    calculados do export de abertura (marca × categoria), via `M.agregarAb`. Conferência: autosserviço + cash & carry = regional.
  - Não seguem o canal: DN/DP (continua da regional inteira, com aviso), o bloco Abertura (mostra todos os recortes), a aba Itens
    e os filtros Embalagem e Item (o export de abertura não tem item). A tela mostra um aviso com o recorte ativo.

## 0b. Resumo (aba inicial, para o comercial) — HISTÓRICO, aba removida em 07/12/2026 — incluída em 04/12/2026 a pedido do John
Objetivo: responder em 10 segundos "como estamos vendendo, onde e contra quem", sem jargão.
- Frase de abertura gerada dos números (vendas do foco, variação vs ano passado, share "de cada 100 kg", mercado). Só descreve.
- 4 números: vendas do foco (t), share, preço médio, mercado total — cada um com ▲▼ vs ano passado.
- Listas com semáforo (verde = ganhou ≥ 1 pp de share; vermelho = perdeu ≥ 1 pp; cinza = estável; mesmo limiar do check):
  por categoria e por região (clicar na linha aplica o filtro), marcas do foco, concorrentes (5 maiores).
- Vendas mês a mês (13 meses) com a linha do ano passado; itens que mais cresceram e mais caíram em toneladas vs ano passado.
- Destaques do mês: 1 sinal por categoria (ou até 4 se houver uma categoria filtrada), do `sinais.json`.
- Barra de filtros simplificada: Região, Mês, Período e Categoria; Fabricante/Marca, Embalagem, Item e Medida ficam em "Mais filtros".
- A antiga Overview passou a se chamar "Visão geral".

## 0c. Telas por pergunta do comercial — incluídas em 04/12/2026 a pedido do John
Ordem das abas: Resumo · Visão geral · Onde agir · Itens · Preço · Categorias · Concorrência · Sobre os dados.
Fórmulas em `site/js/metricas.js` (`efeitos`, `ponteCategorias`, `diagItem`, `precoKg`, `indice`). Tudo descritivo: nenhuma tela afirma causa.

- **Resumo — placar e ponte de share.** A lista "Por categoria" ganhou a coluna Mercado (Δ% da categoria): bolinha verde = cresce acima
  do mercado. Dois gráficos em cascata explicam a variação de share do foco: por marca (Δ pp de cada marca; soma = Δ total) e por
  categoria (desempenho = peso da categoria no ano anterior × Δ share dentro dela; mix = share atual × Δ peso; soma exata).
- **Onde agir (substitui a aba Regional).** Responde "qual regional, em qual categoria". Efeito do share = mercado atual × Δ share;
  efeito do mercado = share anterior × Δ mercado; os dois somam a variação do foco (identidade exata). Tabela por região e ranking
  região × categoria ordenados pelo efeito do share; índice de preço vs categoria na região; DP da marca do foco com mais volume ali
  (mês de corte vs mesmo mês do ano anterior). Raio-X da região: share, preço e DP contra o Brasil, e "se tivesse o share do Brasil"
  = (share Brasil − share região) × mercado da região — referência de tamanho, não meta. Sempre as 7 regionais (filtro de Região só
  escolhe a região do raio-X).
- **Itens.** Responde "qual SKU não performa". Respeita todos os filtros; foco = Friboi ou as marcas filtradas. Por item: volume,
  Δ t, Δ %, share na categoria do item, preço, índice vs categoria, DP (≈ quando há mais de um UPC) e venda por ponto de DP (kg do mês ÷ DP).
  Leitura: "perdeu distribuição" = volume cai ≥ 2% e DP cai ≥ 3 pontos (limiar do check); "cai com DP estável" = volume cai sem essa perda.
  Volume, share e preço são do período; DP e venda por ponto são do mês de corte contra o mesmo mês do ano anterior.
  Desde 07/12/2026 a tabela tem campo de busca (item, marca ou categoria) e a ordem das visões é Maior volume (padrão),
  Maiores altas, Maiores quedas.
- **Preço.** Responde "o preço está bom / diferença para a concorrência e o mercado". Uma categoria por vez. Régua de R$/kg por marca
  com a média da categoria; índice contra a categoria e contra o maior concorrente (marca fora do foco com mais volume); 13 meses;
  diferença de preço × share; tabela por embalagem (mesma gramatura, para não misturar mix) e por região. A base não traz margem
  nem política de preço: a tela mostra posição e tendência, não julga.
- Em 07/12/2026, a pedido do John, **Preço deixou de ser aba**: o conteúdo virou a seção "Preço" dentro de Categorias, para a
  categoria escolhida nos botões da aba (YTD, sem filtro de marca e de embalagem, como o resto de Categorias).
- **Evolutivos** deixou de ser aba: a série longa aparece no fim de Categorias, para a categoria escolhida.

## 0d. Aba Regionais — redesenho de 07/12/2026 a pedido do John (substitui o "Onde agir" do §0c)
- Nome da aba: **Regionais**. Primeiro bloco: **Overview Regionais** (tabela das 7 regionais: peso, share, Δ share, efeito do share,
  categoria que mais pesa, concorrente que mais ganha). Clique na regional abre o detalhamento.
- Saíram: o ranking região × categoria e o raio-X contra o Brasil.
- **Performance Regionais | Detalhamento**: botões de regional e seletor de marca (total do foco ou uma marca dele). Os botões de regional mudam o próprio filtro global de Região (uma só fonte de verdade); com Brasil no filtro, abre na regional que mais perde share. Mostra, para a
  regional escolhida: share volume e share valor com Δ pp, vendas e preço médio; share mensal (volume e valor) de 13 meses; tabela
  por marca (clique filtra); tabela por categoria com share volume/valor, preço médio R$/kg, preço da categoria, índice e % em promoção;
  DN e DP por marca × categoria no mês de corte, com variação em pontos vs mesmo mês do ano anterior (marcas do foco e os 3 maiores
  concorrentes da região). DN/DP vêm do export Marca × Segmento e nunca são somados.
- Ainda em 07/12/2026 o John pediu para retirar a frase de abertura e o bloco **Overview Regionais**: a aba ficou só com o
  detalhamento. Sem escolha, abre na regional do filtro de Região ou, se o filtro for Brasil, na que mais perde share.
- A matriz "Share por região × categoria" foi para a **Visão geral** (entre os cartões de share e a tabela Detalhado).

## 1. Overview (layout do Power BI)
Linha 1, da esquerda para a direita:
- **Cartões Friboi** (dois: Valor e Toneladas). Nível do período filtrado + último mês, vs mês anterior, vs média 3 meses,
  vs mesmo mês do ano anterior, pico da série (mês). Diferente do Power BI: mostrar também **share Friboi** do período e Δpp
  vs ano anterior, porque é o número que o check acompanha.
- **Ranking por fabricante**: barras horizontais, métrica escolhida em seletor (Share volume · Share valor · DN · DP).
  Barra Friboi na cor Friboi, demais na cor do fabricante.
- **Evolutivo** (13 meses): colunas da métrica escolhida, rótulo do nível e da variação vs mês anterior.
  Botões: Mensal · Anual (3 anos YTD) · DP × Segmento · DP × Região.
Linha 2:
- **Ranking por item** (top 15, rolável): barra por item na cor da marca; métrica = a mesma do seletor do ranking.
- **Detalhado** (tabela): agrupar por Fabricante / Marca / Segmento / Item / Região (seletor). Colunas: Vendas valor, %,
  Vendas t, %, Preço R$/kg, DN, DP, Δ share pp vs ano anterior. Barras de dados nas células (como o Power BI).
  Linha Total. Ordenável por coluna. Botão "Copiar tabela" (cola no Excel).

### Topo: share por fabricante e por marca (07/12/2026, a pedido do John — slide de share do check)
Dois cartões no topo da aba (etiqueta "Fabricante" e "Marca" no alto, junto da legenda), cada um com barras empilhadas de 3 anos (mesmo período do filtro; YTD por padrão) e linha mensal de
13 meses com rótulo em todos os pontos. Fabricante: Friboi, Oderich, Marfrig, Frisa e Outros. Marca: as 7 maiores do recorte e Outros
nas barras; as 5 maiores e Outros na linha. Respeita Região, Mês, Período, Categoria e Medida; ignora o filtro de marca, embalagem e
item (é a composição do mercado). Código em `site/js/telas/shareTopo.js`.
Desde 07/12/2026 cada faixa mostra volume e valor lado a lado (barras + linha de cada um), com uma legenda única; por isso o filtro
de Medida não muda este bloco. As marcas são escolhidas pelo volume.

Acima dessas faixas, caixas de share do foco (07/12/2026): share valor e share volume com Δ pp vs ano anterior
(empilhadas, sem mini-gráfico nem texto de vendas), e o share volume por categoria (com o share valor em letra menor), todos com a variação em pp.

**Retirados em 07/12/2026 a pedido do John:** os cartões "Overview Friboi" (vendas valor e volume), o ranking por fabricante,
o evolutivo e o ranking por item. A aba ficou com as caixas de share, os dois cartões de share (fabricante e marca) e a tabela
Detalhado. O que este documento descreve abaixo sobre esses quatro blocos fica como histórico.

### Decisões de implementação (fase 2, 04/12/2026)
- **Foco** dos cartões e do evolutivo = seleção do filtro Fabricante/Marca; sem filtro, Friboi. O título vira "Overview <foco>".
- Rankings e Detalhado mostram todos os fabricantes/itens do recorte (o ranking por fabricante ignora o filtro de marca).
- **DN/DP**: não há export por fabricante, então o ranking em DN/DP vira "Ranking por marca". Como o export é marca × segmento
  e DN/DP não se soma, com mais de um segmento no filtro usa-se o maior segmento do foco (indicado no título). Mês = corte.
- **Embalagem** = gramatura (`PESO/VOLUMEN`): o material é sempre alumínio no export atual.
- Evolutivo Mensal/Anual tem seletor Nível · Share · Preço; rótulo de variação vs mês anterior (mensal) ou ano anterior (anual).
- Cartões: "vs média 3m" = mês de corte vs média dos 3 meses anteriores; "Período vs AA" = período filtrado vs mesmo período do ano anterior.
- Escala: só T.BR (o Power BI de referência somava T.BR + regionais, dobrando o volume).

## 2. Categorias (visões das abas 07–15 do check)
Seletor de categoria no topo (Fiambre padrão). Para a categoria:
- KPIs: volume YTD (t, Δ%), valor YTD (R$ mi, Δ%), preço R$/kg (Δ%), share Friboi (pp).
- **Share por marca, 13 meses** (linhas, cor por marca, Friboi total em linha mais grossa).
- **Share YTD por marca, 3 anos** (colunas agrupadas, ano anterior cinza, atual azul escuro).
- **Preço médio YTD R$/kg** das 4 maiores marcas + total da categoria, 3 anos.
- **DP e DN por marca**, 13 meses (duas linhas pequenas lado a lado; fonte = export Marca × Segmento).
- **% do volume em promoção** por marca (YTD vs ano anterior).
- Quadro "Sinais do mês" (motor de regras, ver doc 03 §5): até 4 frases descritivas, sem causa.

Implementação: categoria escolhida nos botões do topo; a aba usa Mercado, Mês de corte e Medida dos filtros globais e sempre YTD
(os filtros de segmento, marca, embalagem e item não se aplicam aqui). Marcas mostradas = share ≥ 1% no YTD. Sinais calculados no T.BR.

## 3. Regional (mapa regional do check)
- **Matriz região × categoria**: share Friboi YTD e Δpp, célula colorida por Δpp (escala divergente centrada em 0).
- **Δ volume % × Δ share pp por região** (dispersão; tamanho da bolha = peso da região no volume das 7 regionais).
- Tabela por região: peso no volume, Δ% volume mercado, share Friboi, Δpp, concorrente que mais ganha.
- Nota fixa: "Norte não é lido por região; pesos sobre a soma das 7 regionais".

Implementação: respeita período, segmento, marca (foco; sem filtro = Friboi), embalagem, item e medida; o filtro de Mercado não se aplica.

## 4. Concorrência
**Versão atual (07/12/2026)** — cenário dos concorrentes, sem repetir o que a Visão geral já mostra (o share por fabricante em 3 anos saiu daqui):
- Placar: share de Oderich, Marfrig, Frisa e de todos os concorrentes somados, com Δpp e vendas. Segue o filtro Medida (volume ou valor).
- Share mensal dos concorrentes (13 meses), só os três, com rótulo em caixa — escala própria, sem Friboi.
- Onde avançam — por categoria e por região: matriz concorrente × linha, share e Δpp; cor = Δpp do concorrente (verde ganhou, vermelho perdeu).
  A matriz por região mostra sempre as 7 regionais e a linha "Fora das 7 regionais" (Brasil − soma das regionais; na prática o Norte).
- Maiores avanços: 10 combinações concorrente × região × categoria com maior ganho por share (= mercado atual × Δ share).
- Mantidos: índice de preço (Friboi = 100), % do volume em promoção, DP das marcas líderes.
- A decomposição do Δ valor virou uma tabela (mercado e cada fabricante: efeito volume, preço e mix), no lugar das duas cascatas.

Especificação original:
- Friboi × Oderich × Marfrig × Frisa: share volume e valor YTD (3 anos), Δpp.
- **Índice de preço** vs Friboi = 100, por categoria (tabela + barras). Convenção única até 21/12/2026: Friboi = 100; desde então, preço Friboi ÷ preço do concorrente × 100 (ver o fim deste doc).
- % promo por fabricante. DP das marcas líderes de cada fabricante.
- **Decomposição do Δ valor** (efeito volume, preço, mix) mercado e Friboi, YTD — waterfall.

Implementação: respeita mercado, período (3 anos = o mesmo período deslocado 12 e 24 meses), segmento e embalagem; ignora marca e item.
Decomposição pela fórmula do doc 03 §4, conferida com o deck de ago/26.

## 5. Evolutivos (aba "Evolutivos" do Power BI)
Série longa (todo o histórico do export) da métrica e recorte escolhidos, com linha do ano anterior sobreposta.
Útil para sazonalidade. Opção de exportar o gráfico em PNG (ECharts tem nativo).

## 6. Nordeste (fase 3, só se a base NE estiver no export)
Canal (C&C × AS), formatos de AS, UFs e RMs: share Friboi e Δpp por segmento × mercado; itens que mais ganham/perdem
por canal; linha do tempo de 25 meses por item (volume, preço, DP, DN).

## 7. Metas (opcional)
Só aparece se existir `site/data/metas.json`. Realizado × meta de volume (t) e share por marca × segmento × mês,
farol (≥100% verde, 95–99,9% amarelo, < 95% vermelho), acumulado do ano. Meta vem de planilha que o John mantém
(`entrada/metas.xlsx`, colunas: ano, mes, marca, segmento, meta_t, meta_share_pct).

## 8. Sobre os dados
Corte, data da atualização, fonte, regras de exclusão, de-para de fabricante, avisos (reprocessamento NIQ, Norte),
glossário (DN, DP, share, pp, YTD). Gerado a partir de `site/data/meta.json`.

## Fora do escopo da v1
- Aba "Dinâmico" (tabela dinâmica livre do Power BI): fase 4, se o time pedir depois de usar.
- Login por perfil, comentários, exportação de PPT (já existe o Gerador Check Nielsen para isso).


## Convenções de texto e formato (revisão de 07/12/2026)
- Mercado `T.BR` aparece sempre como "Brasil" (`fmt.regiao`).
- Comparação com o ano anterior: "vs ano passado" em cartões, legendas e subtítulos; "vs AA" só em cabeçalho de tabela (está no glossário).
- Volume abaixo de 100 kg aparece em kg e valor abaixo de R$ 100 mil em "R$ mil" (evita "0,0 t" e "R$ 0,0 mi").
- Na aba Categorias, nenhum bloco usa o filtro de marca (inclusive a série longa).

## 0a-15. Categorias — ajustes (15/12/2026)

Pedido do John. Substitui o que as seções anteriores dizem sobre a aba Categorias onde houver conflito.

- **Ordem das abas**: Visão geral → Regionais → Categorias → Itens → Concorrência → Sobre os dados.
- **Share por marca (13 meses) e Share YTD por marca (3 anos)**: botão Volume / Valor em cada cartão. Os dois botões
  mudam o mesmo estado (`ui.csm`), para os dois gráficos nunca ficarem em medidas diferentes.
- **Evolução do preço ponderado por marca (R$/kg)**: linhas mensais (13 meses) das maiores marcas e da categoria
  (tracejada), no lugar do antigo gráfico de preço YTD. Preço = valor ÷ volume do mês; ponto em branco se < 1 t.
- **Volume em promoção**: botão Marca / Fabricante (`ui.cpg`).
- **Sinais do mês**: retirado.
- **Distribuição**: DN e DP em dois cartões separados, com a mesma altura dos gráficos da aba Regionais.
- **Índice de preço Friboi · concorrente = 100**: seletor "Concorrente de referência" (`ui.crv`) com as marcas
  concorrentes presentes no recorte; padrão = maior concorrente em volume.
- **Retirados**: tabela "Mesma embalagem, preço lado a lado" e gráfico "Diferença de preço … e share Friboi".
- **Régua de preço por marca**: só marcas presentes no mercado filtrado — 1 t ou mais no período **e** venda no mês de corte.
- **Evolução — <categoria>**: seletor "Ver" (`ui.evb`) com Friboi (total) e as marcas da categoria; legenda
  "Performance <nome>" (ex.: "Performance Friboi").

## 0a-16. Concorrência — ajustes (15/12/2026)

Pedido do John. Substitui o que as seções anteriores dizem sobre a aba Concorrência onde houver conflito.

- **Share mensal dos concorrentes**: ao lado das linhas de 13 meses, barras com o share YTD (jan até o mês de corte) dos 3 anos
  disponíveis por concorrente; sobre cada barra, o share e a variação em p.p. contra o ano anterior.
- **Onde avançam — por categoria / por região**: botão Fabricante / Marca (`ui.cng`, vale para as duas tabelas). Em Marca, as
  colunas são as maiores marcas concorrentes do recorte (até 6).
- **Linha que abre**: clicar no nome da categoria (`ui.cxc`) abre, logo abaixo e recuadas, as 7 regionais daquela categoria;
  clicar no nome da região (`ui.cxr`) abre as categorias daquela região. Uma linha aberta por tabela; clicar de novo fecha.
  Share = concorrente ÷ categoria naquela região; variação em p.p. vs mesmo período do ano anterior.
- **Volume em promoção por fabricante**: botões Todas / categoria (`ui.cpc`).
- **Retirado**: tabela "DP das marcas líderes de cada fabricante".

## 0a-17. Filtros, cabeçalho e padronização (15/12/2026)

Pedido do John. Substitui as seções anteriores onde houver conflito.

- **Limpar filtros** volta tudo ao padrão, inclusive a regional (Brasil). Na aba Regionais, que não tem Brasil, segue a última regional.
- **Aba "Sobre os dados" retirada.** Abas: Visão geral · Regionais · Categorias · Itens · Concorrência.
- **Visual**: cabeçalho marinho chapado com título branco; abas em degradê azul mais claro; faixa de regionais e filtros em cinza-claro.
- **Fontes**: escala única (ver CLAUDE.md → Visual).
- **Cores de marca**: sempre de `cores.js`; marca fora da paleta ganha cor de reserva fixa pelo nome.
- **Como cada filtro vale** (auditado bloco a bloco em todas as abas):
  - Regional, Mês, Período e Categoria valem em todas as abas. Exceções por natureza: blocos que comparam as 7 regionais
    (matriz região × categoria, "Onde avançam — por região", "Preço por região"), gráficos mês a mês (sempre 13 meses) e
    gráficos de 3 anos com "YTD" no título.
  - **Categorias** passou a seguir Período (antes era sempre YTD), Categoria (os botões mostram só as categorias filtradas),
    Fabricante / Marca (caixa de share, bloco de preço e evolução usam a marca filtrada como foco) e Embalagem.
  - **Embalagem** vale para a marca e para o mercado: o share passa a ser dentro das embalagens escolhidas
    (`contexto().cat` mantém `embs`). DN/DP, abertura da regional e recorte de canal não têm embalagem.
  - **Item** restringe só os números da marca; não se aplica em Categorias nem em Concorrência.
  - **Fabricante / Marca** não se aplica em Concorrência.
  - Quando um filtro ativo não vale para algum bloco da aba, aparece no topo a caixa "Como os filtros valem aqui" (`avisoFiltros()` em `app.js`).

## 0a-18. Visão geral — Mercado Total por categoria e por região (15/12/2026)

Pedido do John. Substitui o cartão "Variação Volume e Valor do Mercado Total" (0a-9).

- Dois cartões lado a lado: **"Mercado Total | Variação x Categoria"** (mercado do filtro de Regional) e
  **"Mercado Total | Variação x Região"** (Brasil e as 7 regionais, sempre todas; a regional escolhida fica em negrito).
- Cada cartão tem botão Volume / Valor próprio (`ui.mcv`, `ui.mrv`) e o botão Só mercado / Comparar com Friboi (`ui.mvf`, comum aos dois).
- Ordem das barras: par mais recente primeiro (YTD 26 vs. 25), depois o anterior (YTD 25 vs. 24). Com Friboi, a barra de Friboi
  fica logo abaixo da barra do mercado do mesmo período.

## 0a-19. Limpeza de textos, fontes e rótulos (15/12/2026)

Pedido do John. Vale para todas as abas.

- **Textos**: notas que só definem a métrica (DN, DP, preço = valor ÷ volume, como ler o eixo) foram retiradas ou reduzidas a
  uma linha. Ficam: instrução de clique, legenda de cor, base do índice e a ressalva de causa
  ("Qualquer causa = [hipótese a validar com comercial/supply]") onde a tela descreve movimento de concorrente ou de item.
  Nota nova só entra se o número puder ser lido errado sem ela.
- **Fontes**: matrizes região × categoria com nomes de linha e coluna em 13,5–14 px e valor em 14,5 px; cabeçalho de tabela 13 px;
  rótulos e eixos de gráfico no mínimo 12,5 px no desktop.
- **Rótulos nos gráficos de linha** (`linhas()` em `graficos.js`): toda linha mostra o valor do último ponto; quando duas
  terminam quase juntas, fica só o da mais grossa / maior (o outro está no tooltip). A linha principal do gráfico
  (`rotulos: true`: mercado total em Regionais, Friboi no share e no preço de Categorias) mostra todos os pontos.

## 0a-20. Visão geral — Mercado Total: altura e botão de período (15/12/2026)

Ajusta 0a-18.

- Os dois cartões (por categoria e por região) têm a mesma altura. Botão de período (`ui.mpa`, comum aos dois): por padrão
  só o par mais recente ("Só 26 vs. 25"); "Incluir 25 vs. 24" acrescenta o par anterior.

## 0a-21. Visão geral — ordem final e matriz (15/12/2026)

- Ordem da aba: caixas de share → Mercado Total (categoria e região) → Share por Fabricante / Marca → matriz região × categoria → **Detalhado (último)**.
- Matriz: título "Share Volume Friboi e Variação do Share Friboi | Região × Categoria"; legenda de cor logo abaixo do título, antes da tabela.

## 0a-22. Categorias — caixas do topo e tabela "Brasil e regiões" (15/12/2026)

Pedido do John (ajusta 0a-15).

- **Caixas do topo**: Variação do Mercado Total (volume da categoria, todas as marcas), Variação Volume Friboi, Share Volume Friboi
  e Preço Ponderado da Categoria. As caixas de variação mostram a % em destaque e, embaixo, as toneladas de agora e de antes.
  Saíram "Volume <categoria> (t)" e "Valor <categoria> (R$)".
- **Tabela "<Categoria>: Brasil e regiões"** (fim da aba, modelo do Check): Total Brasil + 7 regionais; preço ponderado da categoria,
  peso da região (volume da região ÷ soma das 7 regionais) e as 3 maiores marcas em volume com share volume e variação em p.p.
  Nome da marca na cor da marca. Segue Mês, Período e Embalagem; mostra sempre todas as regiões.

## 0a-23. Itens — tabela no topo, visão da concorrência e comparador de SKUs (15/12/2026)

Pedido do John. A aba Itens passa a ter, nesta ordem:

1. **Botão de visão** "Itens Friboi" / "Itens da concorrência" (`ui.itv`). As duas listas nunca se misturam. O filtro Fabricante / Marca
   restringe dentro da visão; se o filtro só tiver marcas do outro lado (ex.: link vindo de Concorrência), a visão acompanha o filtro.
2. **Tabela "Todos os itens da <Friboi | concorrência | marca>"**, agora no começo da página. Dois blocos com cabeçalho e fundo próprios:
   "Vendas, share, preço e promoção" (marinho; período vs. ano anterior) e "Distribuição" (verde-petróleo, colunas com fundo claro e
   divisória; mês de corte vs. mesmo mês do ano anterior). Coluna nova **% promo** = kg em promoção ÷ kg do item, com variação em p.p.
   Ponto com a cor da marca ao lado do nome do item.
3. **Ranking** "SKUs da Friboi que mais contribuíram para a variação de volume no varejo monitorado" (o nome acompanha a visão). Altas em
   cima, quedas embaixo; botões na ordem Altas e quedas · Maiores altas · Maiores quedas · Maior volume.
4. **Comparar SKUs do mercado**: até 6 SKUs de qualquer marca (`ui.cmp`, índices separados por ponto; "-" = vazio). Sem escolha, sugere o
   maior SKU de Friboi e o maior da concorrência no recorte. Tabela lado a lado (vendas, Δ%, share na categoria, preço, índice, % promo,
   DP, DN) e linha de 13 meses com a métrica escolhida (`ui.cmm`: volume, share na categoria, preço, DP). Cor da marca; segundo SKU da
   mesma marca em tracejado. Segue Regional, Mês, Período e Categoria; não segue Fabricante / Marca, Embalagem nem Item.

Retirados: as 4 caixas do topo (itens em queda / em alta) e o gráfico "Análise complementar — peso do SKU × variação de volume".
DP/DN de item seguem a regra do UPC (≈ = maior código de barras, tendência). Preço em branco abaixo de 1 t.

## 0a-24. Padrão de rótulos nos gráficos de linha (15/12/2026)

Pedido do John. Regra única: **uma linha de destaque por gráfico leva rótulo em todos os pontos** (com contorno branco para não se
confundir com as outras linhas); as demais ficam só com o rótulo do último mês. Implementado em `destacar()` de `site/js/graficos.js`.

- Destaque = "Mercado total", "Friboi (total)" ou o fabricante FRIBOI quando existe essa linha.
- Em gráfico por marca (sem linha Friboi total): a maior marca do foco no recorte (Friboi por padrão, ou a marca filtrada); em
  Categorias, a marca clicada na legenda/seleção quando houver.
- Aplicado em Regionais (share, preço, DN, DP) e Categorias (preço por marca, DN, DP), além dos três que já seguiam a regra.
- Fora da regra: comparador de SKUs (Itens), onde nenhum SKU é o principal.

## 0a-25. "Ver em tabela" e Exportar (PowerPoint editável / PDF) (15/12/2026)

Pedido do John. Um mecanismo único em `site/js/exportar.js`, alimentado pelo `grafico()` de `site/js/ui.js` (que guarda no elemento a
opção do ECharts já desenhada). Nenhuma regra de negócio nova: só se lê o que a tela calculou.

**Ver em tabela.** Todo gráfico do painel (linhas e barras; hoje são todos) ganha um link discreto "ver em tabela" logo abaixo. Abre
uma caixa com categorias nas linhas e séries nas colunas, no mesmo formato de número do gráfico, rodapé de fonte e botão "Copiar para
o Excel" (números sem unidade, vírgula decimal). Gráfico novo entra sozinho; se precisar de título extra, formato ou escala própria,
passar `_exp: { titulo, fmt, escala, serie, eixo }` na opção.

**Exportar.** Botão "Exportar" à direita da faixa de regionais (no celular, junto de "Limpar filtros"). Lista os gráficos e tabelas da
aba aberta, com os filtros da tela; a pessoa marca o que quer e escolhe:
- **PowerPoint (.pptx)**: um slide por visualização, 16:9, título, recorte e rodapé de fonte. Gráfico = gráfico nativo do PowerPoint
  (editável: dados, cores, rótulos), com as cores de marca. Tabela = tabela nativa, 14 linhas por slide, com as cores de fundo da tela.
  Biblioteca PptxGenJS 4.0.1 (MIT) copiada em `site/vendor/pptxgen.bundle.js`, carregada só na hora de exportar.
- **PDF**: monta uma folha de impressão (A4 deitado, uma visualização por página) e abre a impressão do navegador; a pessoa escolhe
  "Salvar como PDF". Sem biblioteca extra.

Limites conhecidos: no PowerPoint as linhas tracejadas saem contínuas e só gráficos com até 2 linhas levam rótulo em todos os pontos
(a biblioteca não permite por série); caixas de número (KPI) não são exportadas. O arquivo exportado carrega o rodapé
"uso interno JBS — confidencial" em toda página.

## 0a-26. Auditoria completa do painel (15/12/2026)

**O que foi conferido**
- Tratamento: os 5 exports NIQ lidos até o fim; `fatos.json` recalculado de forma independente a partir do export (17.194 linhas, diferença só de
  arredondamento); `distrib.json` e `abertura.json` idênticos ao export; as 3 âncoras do check batem (volume YTD do Brasil, share volume Friboi e preço médio; números só em `scripts/ancoras.json`, fora do Git).
- Tela: 10 combinações de filtros × 5 abas, cada número de caixa, gráfico e tabela comparado com um cálculo independente em pandas
  (14.706 valores; nenhuma divergência de cálculo). 180 combinações de filtro/aba/largura sem erro nem rolagem horizontal. Exportação PPT/PDF das 5 abas.

**Correções aplicadas**
- Números e formato: variação de preço não mostra mais −100% quando o preço atual fica em branco (< 1 t); arredondamento e sinal de menos
  únicos em todo o painel (cor ▲▼ segue o número arredondado; "±0,0" sem cor).
- Fabricantes: listas fixas (Friboi, Oderich, Marfrig, Frisa) trocadas pelos **maiores em volume no recorte** em Share por Fabricante, Regionais
  e Concorrência (ex.: Superbom é o 2º em Grande SP e não aparecia). Fabricante/marca fora da paleta recebe cor de reserva fixa.
- Foco diferente de Friboi (filtro de marca): cor do foco passa a ser a da marca/fabricante (`c.corFoco`), botão "Comparar com <foco>",
  destaque das linhas e lista de concorrentes pelo fabricante do foco.
- Visão geral · Detalhado: por Região mostra o foco em cada regional (antes share 100% em todas), total rotulado "Soma das 7 regionais";
  DN/DP com o mês no cabeçalho; "—" sempre no fim da ordenação; quem vendeu só no ano anterior tem linha (−100%); mensagem quando não há linha.
- Share: 7 maiores marcas na medida do cartão (volume ou valor); mês sem venda do grupo = 0% e não buraco; legendas e textos corrigidos.
- Categorias/Preço/Série longa: títulos com o número real de anos e meses; variação do preço da categoria com a regra de 1 t; "Outros" com o
  período; concorrente de referência sempre no gráfico mês a mês; séries sem nenhum ponto não entram; opção "Volume (t)" no lugar de "Nível (volume ou valor)".
- Regionais: textos "no recorte" quando há Canal; nota da abertura diz quando os recortes se sobrepõem ou não cobrem o autosserviço
  (ex.: formatos do Grande RJ); série de preço vazia não entra.
- Itens: item sem DP no mês atual (e com DP no ano anterior) é lido como "Queda · DP em queda", como diz o critério; comparador grava os SKUs
  pelo nome na URL (link sobrevive à atualização mensal; link antigo ainda abre) e sem repetição; trocar de visão com filtro de marca do outro lado
  limpa o filtro; "Voltar" funciona em link aberto direto; exportação da tabela filtrada pela busca diz o termo no título.
- Distribuição: nota quando o DN/DP da marca inclui item excluído das vendas (FRISA SALSICHA LATA 180GX24, SX FIAMBRE LATA 320G).
- Filtros e URL: valor inválido no link (marca, categoria, embalagem, período, regional, canal) é descartado em vez de travar a tela; aviso
  "Período incompleto" quando o período começa antes do primeiro mês da base; "recorte vindo de…" some ao mudar filtro; a regional mostrada na
  aba Regionais vai para o link (`reg=`); girar/rolar no celular não redesenha a tela (só mudança de largura); um único redesenho ao navegar.
- Rótulos de período padronizados (`fmt.rotPeriodo`) e código morto retirado.

**Mantido como está (regra documentada, não é erro)**
- Régua de preço só com marcas com venda no período e no mês de corte; caixas de categoria sem venda ficam ocultas.
- DN/DP de marca vem do export Marca × Segmento, então inclui os itens excluídos das vendas (agora com nota na tela).

## 0a-27. Tela de login ativada (15/12/2026)

- O painel passa a abrir na tela "Acesso restrito": **login e senha únicos do time** (escolhidos pelo John), opção "Lembrar neste computador" e botão "Sair" no cabeçalho.
- Dados publicados só cifrados (`site/data/*.enc`, AES-256-GCM, chave por PBKDF2-SHA256 com 600.000 iterações); os `.json` em claro saíram do site.
- A chave sai de "login + senha" juntos (login sem diferenciar maiúsculas): os dois precisam estar certos; não há lista de usuários no site.
- Link com recorte (aba e filtros) é respeitado depois do login. Login ou senha errados mostram "Login ou senha incorretos." e não abrem nada.
- Limites: um login só para todos (sem login por pessoa nem registro de acesso); o que foi publicado em claro antes ficou no histórico do Git até a reescrita de 17/12/2026 (§0a-42).
- Trocar login ou senha: `python scripts/cifrar.py --nova-senha` (pede os dois) e novo push (doc 04). Ficam em `.login_painel` e `.senha_painel`, fora do Git.

## 0a-28. Aba oculta "Marketing" (16/12/2026)

- **Acesso só pelo link** `…/#aba=marketing`: não há botão na faixa de abas. Passa pela mesma tela de login. "Oculta" é só ausência de botão:
  quem tem o login e o link abre; não é uma segunda camada de segurança.
- Uma categoria por vez (botões no topo). Segue Regional, Mês, Período, Categoria e Fabricante / Marca (define o foco); não segue Item.
  Código em `site/js/telas/marketing.js`; fórmulas em `site/js/metricas.js` (bloco "aba Marketing").
- Blocos (glossário de métricas NIQ, só o que a base atual permite):
  1. **Share valor e distribuição ponderada** — por marca (regional do filtro) ou por regional (uma marca). Mês de corte vs. mesmo mês do ano anterior.
     Share valor, DP, share ÷ DP × 100 e a variação do share repartida em efeito DP e efeito share ÷ DP (ponto médio; os dois somam a variação).
     **Limite:** share ÷ DP não é o fato NIQ "Share nas lojas vendedoras" — a DP do export é média semanal e ponderada pela base da NIQ, e a razão
     passa de 100 em 39% dos casos da base (ex.: Kitut Fiambre Brasil nov/26 = 110). Ler a direção, não o nível. Para o fato exato, pedir à NIQ
     "Share Valor nas Lojas Vendedoras" no export.
  2. **Qualidade da distribuição** = DP ÷ DN, 13 meses e mês vs. ano anterior (em branco com DN < 1 ponto).
  3. **Venda por ponto de DP** = kg do mês ÷ DP do mês, por marca (em branco com DP < 1 ponto). Mês inteiro, sem dividir por semanas.
  4. **Contribuição ao crescimento** = variação absoluta da marca ÷ total da categoria no ano anterior × 100 (as barras somam a variação da
     categoria), em volume ou valor; e **inflação** = Δ% valor − Δ% volume, por marca e categoria.
  5. **Desempenho regional contra o Brasil** = crescimento da regional − crescimento do Brasil (p.p.), mercado e foco; "Diferença" = venda do
     ano anterior × essa diferença.
  6. **Gap de preço** = preço da marca − preço da categoria e − preço do maior concorrente do recorte, em R$/kg, ao lado dos índices.
- Conferido contra cálculo independente (Brasil, Fiambre, nov/26 e YTD 26): share valor, DP e os dois efeitos de Kitut; contribuição,
  inflação, preço e gap de Bordon. Todos iguais aos da tela (números não ficam no doc: dado NIQ não vai em claro para o Git).

## 0a-29. Rótulos da linha de destaque só no primeiro e no último mês (16/12/2026)

- Substitui o trecho de 0a-24 que mandava rotular todos os pontos da linha de destaque: agora ela leva rótulo **só no primeiro e no
  último mês com dado**; as demais linhas continuam só com o rótulo do último mês. Os valores intermediários seguem no tooltip e em "ver em tabela".
- Regra única em `linhas()` de `site/js/graficos.js`, então vale para Regionais, Categorias, Concorrência/Preço e Marketing.
  A Visão geral não tem gráfico de linha com rótulo em todos os pontos e não muda.

## 0a-30. Exportar — escolha clicando na tela, sem lista (16/12/2026)

- Substitui a caixa com lista de caixas de seleção de 0a-25. O botão Exportar põe a aba em **modo de seleção**: cada gráfico e cada
  tabela ganha contorno tracejado e um círculo no canto; o clique marca (contorno azul e ✓) ou desmarca. Nada vem marcado.
- Barra fixa no rodapé: contagem, "Selecionar todos", "Limpar", "PowerPoint (.pptx)", "PDF" e "Cancelar" (Esc também cancela).
  Sem seleção, a barra avisa "Clique em pelo menos um gráfico ou tabela.".
- Enquanto o modo está ligado, abas, regionais e filtros ficam travados e os botões dentro da aba não respondem (a seleção não se
  perde por um clique errado). O arquivo gerado é o mesmo de antes (0a-25). Código em `abrirExportar()` de `site/js/exportar.js`.

## 0a-31. Matriz região × categoria — terceira leitura: variação de preço (16/12/2026)

- Além de "Share e Δ share (p.p.)" e "Δ volume (ou valor) do foco", a matriz ganha o botão **"Δ preço (%)"** (`mx=preco` na URL).
- Célula: variação % do preço do foco (R$/kg) contra o mesmo período do ano anterior, com o preço atual embaixo. Preço = valor ÷ kg
  do agregado da célula (a coluna Total recalcula do total, não é média); em branco com menos de 1 t no período atual ou no anterior.
  Não depende do botão Volume / Valor.
- Cor: azul para alta e laranja para queda, saturando em ±20% — preço não é bom nem ruim por si, então verde/vermelho ficam só
  para share e volume. Mesma função (`cartaoMatriz` em `site/js/telas/regional.js`) para a Visão geral.

## 0a-32. Toda aba abre em Brasil (16/12/2026) — substituído em 21/12/2026 por §0a-44: a regional segue entre abas

- Ao trocar de aba pela faixa de abas, o filtro Regional volta para **Brasil**. Exceção: Regionais, que não tem leitura de Brasil
  e abre na última regional usada. Os demais filtros (mês, período, categoria, marca) continuam valendo entre abas.
- Abrir o site sem recorte no link também começa em Brasil (antes abria na última regional usada neste navegador).
- Continuam respeitados: link com regional explícita (`mercado=` na URL) e os atalhos que levam a regional de propósito
  (clique na matriz região × categoria e "Visão por SKUs" abrem Itens já na regional). Dentro da aba, a regional ainda pode ser trocada.

## 0a-33. Rótulos dos gráficos de linha — regra automática (16/12/2026, substitui 0a-24 e 0a-29)

- Vale para todas as linhas do gráfico (não há mais "linha de destaque" com rótulo diferente; o destaque só engrossa a linha):
  - **linhas afastadas** e gráfico com largura suficiente (38 px ou mais por mês): rótulo em **todos os meses de todas as linhas**;
    rótulos que se sobrepõem (linhas coincidentes) são ocultados e ficam no tooltip;
  - **linhas próximas** ou gráfico estreito (celular): rótulo só no **primeiro e no último mês de cada linha**, à esquerda e à direita,
    afastados na vertical quando se encostam.
- "Próximas" = em mais de 15% dos meses há duas linhas a menos de 7% da altura do eixo uma da outra; linhas praticamente coincidentes
  (menos de 1%) não contam. A decisão é refeita a cada desenho, então o mesmo gráfico pode mudar de modo conforme o filtro.
- Regra única em `linhas()` de `site/js/graficos.js`: Regionais, Categorias, Itens, Concorrência e Marketing. A Visão geral usa
  gráficos próprios e não muda; o gráfico "Share mensal dos concorrentes" (Concorrência) também é próprio (rótulo em caixa, como a
  Visão geral) e não segue esta regra. A série longa com zoom (Categorias) passa por `linhas()` e segue a regra.

## 0a-34. Itens — "Adicionar SKU" com campo de pesquisa (16/12/2026)

- No comparador de SKUs (0a-23), o botão "+ Adicionar SKU…" abre uma caixa com **campo de pesquisa** e a lista de SKUs agrupada por
  marca (Friboi primeiro), com as toneladas do período ao lado. A pesquisa ignora acento e maiúsculas e aceita várias palavras em
  qualquer ordem, no nome do SKU ou da marca ("feijoada bordon").
- Enter adiciona o primeiro resultado; setas percorrem a lista; Esc ou clique fora fecha. O restante do comparador não muda.

## 0a-35. Categorias — retirada de visualizações repetidas (16/12/2026)

Do mapeamento de gráficos e tabelas (48 no painel), saíram três repetições, todas na aba Categorias:
- **"Preço mês a mês (R$/kg)"** retirado: repetia "Evolução do preço ponderado por marca". A linha "FRIBOI (total)" passou para esse
  gráfico (some quando o filtro tem uma marca só). A régua de preço passa a ocupar a largura toda.
- **Promoção**: saiu o botão Marca / Fabricante; em Categorias fica só por marca. Por fabricante continua na aba Concorrência.
  Link antigo com `cpg=fab` abre por marca.
- **"<Categoria>: Brasil e regiões"**: saiu a coluna "Preço (R$/kg)", que repetia "Preço da categoria" da tabela "Preço por região".
- Mantido por decisão do John: DN e DP por marca continuam em Regionais e em Categorias.

## 0a-36. Revisão de navegação e leitura, web e celular (16/12/2026)

Varredura das 6 abas em 1366, 1024, 768 e 390 px, mais um roteiro de navegação (login, filtros, cliques que levam a outra aba, exportar, sair).
Correções feitas:
- **Canal só vale em Regionais**: ao sair de Regionais o filtro Canal é zerado (antes seguia no endereço e ia junto em "Visão por SKUs",
  sem efeito na tela). Voltar pelo navegador devolve a Regionais com o canal escolhido. Link de outra aba com `canal=` ignora o canal.
- **Lista dos filtros** (Categoria, Fabricante / Marca, Canal, Embalagem): quando não cabe à direita do campo, desloca para a esquerda até
  caber na tela; largura máxima = largura da tela menos 24 px; no celular o texto das opções quebra linha.
- **"Mercado Total"** (barras de variação): a folga dos rótulos passa a depender da largura do gráfico; no celular o nome da linha e o
  percentual não se sobrepõem mais.
- **Tabelas de itens no celular**: o título do grupo de colunas ("Vendas, share, preço e promoção", "Distribuição") fica à esquerda e
  acompanha a rolagem lateral (antes a faixa aparecia vazia).
- **Itens no desktop**: etiqueta da coluna "Leitura" em fonte menor para caber inteira sem rolagem lateral em 1366; margem direita do
  gráfico de contribuição para o maior percentual não cortar.
- **Toque**: "Mais filtros", "Limpar filtros", "ver em tabela" e o × das fichas do comparador ganharam área de toque maior em tela de toque.

Sabido e mantido: filtro não entra no histórico do navegador (Voltar só desfaz a troca de aba feita por clique em dado); tabelas largas
rolam de lado no celular; abas e filtros não ficam fixos no topo.

## 0a-37. Usabilidade: abas fixas, filtros recolhidos no celular, primeira coluna fixa (16/12/2026)

Três melhorias escolhidas pelo John depois da revisão do §0a-36:
- **Abas fixas no topo.** A faixa de abas acompanha a rolagem em qualquer largura (o título e os filtros rolam com a página).
  Clicar numa aba abre a aba nova do começo. Custo: cerca de 50 px de altura a menos para o conteúdo (41 px no celular).
- **Filtros recolhidos no celular (até 700 px).** No lugar dos campos aparece uma linha com o botão "Filtros", que mostra o recorte em uso
  (mês · período · quantos filtros ligados, ex.: "nov/26 · YTD · 1 filtro"), e o botão Exportar. O toque abre os campos; continuam abertos
  enquanto o usuário escolhe e fecham com outro toque. A faixa de regionais segue sempre à vista. O conteúdo passa a começar em 229 px
  (antes 451 px). O estado aberto/fechado não vai para o endereço. No desktop nada muda.
- **Primeira coluna fixa** em toda tabela que rola de lado (o nome da linha não some): vale no celular e também no tablet/desktop quando a
  tabela não cabe. `site/js/tabelas.js` marca a caixa `.tabela-wrap` com `.rola` (só quando há rolagem lateral) e o estilo fixa a coluna.
  Tabela que cabe na tela fica como era. Nas tabelas de itens, no celular, o nome do item quebra em até duas ou três linhas numa coluna
  de 146 px, para sobrar espaço para os números. Vale também para a tabela do "ver em tabela".

## 0a-38. Tela de login só com o título (16/12/2026)

A pedido do John: na tela "Acesso restrito" aparece só a faixa do título do painel. A faixa de abas e o rodapé "Fonte: NielsenIQ…"
ficam ocultos até o painel abrir (vale também para "Carregando…" e para a mensagem de dados não encontrados). O `<body>` nasce com a
classe `fora`, que o `app.js` retira quando os dados abrem; "Sair" recarrega a página e a classe volta.

## 0a-39. Visão geral — mercado total no desenho do check; variação % vai para a aba Marketing (17/12/2026)

A pedido do John, com a imagem do Check Nielsen como referência.
- **Saem da Visão geral e vão para a aba oculta Marketing** (no fim da aba, seção "Mercado total — variação por categoria e por região"):
  "Mercado Total | Variação x Categoria" e "Mercado Total | Variação x Região", com os mesmos botões. Na Marketing eles valem para todas
  as categorias do filtro, não só para a categoria do botão do topo da aba.
- **Entram no lugar** (`site/js/telas/visaoMercado.js`, logo abaixo das caixas de share):
  1. **Volume (t) | Mercado total** e **Valor (R$ mi) | Mercado total**: duas barras empilhadas por categoria, período do filtro e mesmo
     período do ano anterior (em YTD, "YTD 25" e "YTD 26"), com o total sob cada barra e a variação % do total em etiqueta.
     Mercado = categoria do recorte (regional, categoria e embalagem do filtro; o filtro de marca não reduz o mercado).
  2. **Mercado x Friboi (t)**: por categoria, variação em toneladas do mercado (cinza) e do foco (cor do foco: Friboi ou a marca filtrada)
     contra o ano anterior; sob o nome da categoria, a variação do share volume do foco em p.p. (verde/vermelho).
  3. **Preço médio (R$/kg) | Categoria × Marca**: preço do mês de corte em destaque e, abaixo, o mês anterior e o mesmo mês do ano anterior.
     Preço = valor ÷ volume do mês (`M.precoSegMarca`), em branco com menos de 1 t. Linha "Total ALP" = todas as categorias do recorte somadas.
     Colunas = as 7 maiores marcas em volume no recorte (as do foco primeiro; marca filtrada sempre entra), nunca lista fixa.
     É sempre do mês: o filtro de Período não muda a tabela.
- **Cores das categorias** (`COR_SEG` em `site/js/cores.js`): escala de um tom só (petróleo, do escuro ao claro), para não repetir as cores
  fixas de marca. O check usa vermelho, rosa, roxo, laranja e marinho nas categorias, que aqui são Kitut, Carioca, Frisa, Oderich e Anglo.
- Diferenças para o deck: a regra de preço em branco com menos de 1 t vale também aqui (o deck mostra o preço mesmo com volume mínimo);
  os destaques tracejados do deck são manuais e não entram.
- Conferido contra a imagem do check (Brasil, YTD nov/26): volume e valor de Fiambre e de Carne, variação do mercado, variação de
  Carne no mercado e em Friboi, preço de Anglo Almôndegas em três meses e Total ALP de Kitut. Todos iguais.
- Exportar: barras empilhadas em valor absoluto levam `_exp.livre` (o PowerPoint não trava o eixo em 100).

## 0a-40. Ocultar colunas em qualquer tabela; Regionais aceita qualquer marca do mercado (17/12/2026)

A pedido do John.

- **Controle "Colunas"** (`site/js/tabelas.js`, o mesmo módulo da primeira coluna fixa): toda tabela dentro de `.tabela-wrap` na área das abas
  ganha o link "Colunas" acima dela, à direita. Abre a lista das colunas com caixa de marcar; desmarcar oculta a coluna, "Mostrar todas" devolve.
  - A primeira coluna (o nome da linha) nunca entra na lista. Em cabeçalho de dois andares, a lista traz as colunas de baixo
    ("Grupo: rótulo" quando o rótulo se repete) e o cabeçalho de cima encolhe junto; ocultar todas as de um grupo esconde o grupo.
  - A escolha vale por tabela e fica guardada neste navegador até fechar a aba do navegador (`sessionStorage`, chave = aba + título da
    tabela sem a parte que muda com o filtro). Sobrevive a troca de aba, de filtro e de regional. **Não vai no link**: quem recebe o link
    vê a tabela inteira.
  - Coluna oculta fica de fora do Exportar (PowerPoint e PDF) e do "Copiar tabela" do Detalhado. O "ver em tabela" dos gráficos não tem o controle.
  - Tabela nova: usar `.tabela-wrap` e o controle entra sozinho.
- **Regionais — marca da página**: o seletor "Marca" e a tabela "Marcas em <regional>" passam a trazer todas as marcas com venda no recorte,
  em dois grupos: as do foco (como antes) e "Outras marcas do mercado", por volume. Escolher uma marca de fora do foco (por clique na linha
  ou pelo seletor) faz a página inteira ler essa marca: caixas do topo, share, preço, Abertura da regional e Categorias.
  - Nos gráficos de DN e DP a marca escolhida vem em linha cheia e as 3 maiores marcas dos outros fabricantes em tracejado; os botões de
    categoria mostram só as categorias em que a marca escolhida tem distribuição na base (sem nenhuma, o gráfico mostra as demais com aviso).
  - Share, preço e variação seguem as regras de sempre (share = marca ÷ categoria na regional; preço = valor ÷ volume, em branco com menos de 1 t).
- Conferido (Nordeste, YTD nov/26): share volume de Friboi, Oderich (com variação de volume e preço) e Frisa; Oderich no Sul. Todos
  iguais ao cálculo independente. Ocultar coluna testado nas 21 tabelas das 6 abas, em 1366 e 390 px.

## 0a-41. Região e categoria em destaque no título dos gráficos e tabelas (17/12/2026)

A pedido do John: com um filtro de região ou de categoria aplicado, o título do bloco mostra o recorte no fim, em destaque
(pílula azul-claro): "Volume (t) | Mercado total" vira "Volume (t) | Mercado total | Nordeste"; com os dois, "… | Nordeste | Fiambre".

- **Regra**: o título leva só o recorte que o bloco **de fato usa**. Sem filtro (Brasil, todas as categorias), nada entra.
  - Bloco que mostra todas as regiões lado a lado não recebe a região, só a categoria: matriz Região × Categoria, Detalhado agrupado
    por Região, "Variação x Região", "Brasil e regiões", "Preço por região", "Onde avançam — por região", "Maiores avanços" em Brasil,
    "Desempenho regional contra o Brasil" e "Share valor e distribuição ponderada" na visão por regional.
  - Abas que leem **uma categoria por vez** (Categorias e Marketing) mostram sempre a categoria escolhida nos botões da aba, mesmo sem
    filtro de Categoria no topo. O bloco "Mercado total" da Marketing segue o filtro do topo, não o botão da aba.
  - A aba **Regionais** mostra sempre a regional (ela não tem Brasil); com o filtro Canal, "Nordeste · Cash & carry". DN, DP e a
    Abertura da regional não têm canal: levam só a regional. DN e DP levam a categoria do botão do próprio gráfico.
  - Bloco com botão próprio de categoria (promoção por fabricante, na Concorrência) leva a categoria do botão.
  - Mais de uma categoria no filtro: "Fiambre + Salsicha" até 3; acima disso, "4 categorias".
- **Títulos que já traziam o recorte no texto** passaram para o mesmo formato, sem repetir: "Marcas em Nordeste" → "Marcas | Nordeste";
  "Categorias — Friboi em Nordeste" → "Categorias — Friboi | Nordeste"; "Share mensal em Nordeste (%)" → "Share mensal (%) | Nordeste";
  "Preço — Fiambre" → "Preço | Fiambre"; "Fiambre: Brasil e regiões" → "Brasil e regiões | Fiambre"; os da Marketing ("… — Fiambre") idem.
- **Como fazer em bloco novo** (`site/js/ui.js`): `recorteDe(B, est.f)` devolve `{ reg, seg }` do filtro do topo e `rec(...)` monta o destaque;
  o título fica `h("h2", {}, "Texto", rec(R.reg, R.seg))` ou `cartao(["Texto", rec(...)], sub, ...)`. Passar nulo no que o bloco não usa.
- **Exportar e "ver em tabela"**: o recorte vai no fim do título do slide ("Share por Fabricante (%) — Share volume · YTD | Nordeste | Fiambre").
  A chave das colunas ocultas (§0a-40) ignora o recorte: a coluna continua oculta ao trocar de região ou de categoria.
- Caixas de número (topo das abas) e subtítulos não mudaram: o subtítulo continua trazendo região e período.
- Conferido nas 6 abas em 4 cenários (sem filtro, Nordeste, Fiambre, Nordeste + Fiambre e Salsicha), em 1366 e 390 px.

## 0a-42. Revisão geral de código, telas e dados (17/12/2026)

A pedido do John: revisão completa em busca de erro ou inconsistência. Método: recálculo independente em pandas a partir de
`build/*.json` comparado com o que a tela mostra nas 6 abas; `build/` recalculado do zero a partir dos `.xlsx`; os 5 `.enc`
publicados decifrados e comparados com `build/`; varredura de 174 cenários de filtro (modos, cortes antigos, valores inválidos no link).
**Resultado: nenhum número errado na tela.** O que foi corrigido:

- **Marketing, "Desempenho regional contra o Brasil"**: o link "Colunas" (§0a-40) entrava como célula da grade do cartão e empurrava a
  tabela para a coluna estreita (última coluna cortada, gráfico pela metade). Em cartão de grade ou de linha, `site/js/tabelas.js`
  agora embrulha tabela + link numa caixa `.cols-cx`. Só essa tabela era afetada.
- **Marketing, "Qualidade da distribuição"**: DN e DP abaixo de 10 pontos passam a ter 1 casa (antes "1" com DP÷DN em branco).
- **Regionais, nota da Abertura por UF**: dizia "PR está dentro de PR interior" (invertido no Sul e em MG). Agora "PR interior está
  dentro de PR" e "BA está dentro de BA + SE".
- **Rotina mensal** (sem efeito nos números publicados; `fatos`, `distrib` e `abertura` saem idênticos):
  - `preparar_dados.py` quebrava no Python 3.11 (aspas iguais dentro de f-string só valem do 3.12 em diante).
  - Export faltando no mês deixava o `distrib.json` / `abertura.json` do mês anterior em `build/`, e o `cifrar.py` o publicaria como
    se fosse do corte novo. Agora o arquivo não gerado é apagado.
  - `site/data/*.json` não estava no `.gitignore` e o hook de pré-commit deixava passar `.json` nessa pasta, contra a regra "nada em
    claro no Git". Corrigidos os dois; `scripts/servir_local.py` não copia mais dado em claro para `site/data/`.
  - `validar_dados.py` reforçado (doc 03 §6).
  - `meta.exclusoes.kg` somava T.BR com regionais (volume contado duas vezes); agora é só o T.BR. Não aparece em nenhuma tela.
  - `sinais.py`: "queda de X compensada por Y" saía mesmo quando a perda de uma marca era bem maior que o ganho da
    outra e o fabricante perdia share. A frase agora só descreve os dois movimentos e o share do fabricante. Vale a partir da próxima atualização.

- **Números NIQ reais em `docs/`**: os registros de conferência das seções anteriores traziam os valores (share, volume, preço).
  Como o Pages serve a raiz do repositório, `docs/` fica aberto na internet sem senha. Os valores saíram do texto e, com a confirmação do John,
  o histórico foi reescrito no mesmo dia (`git filter-repo`, push forçado no `main` e no ramo de trabalho): saíram de todos os commits
  esses números, os `site/data/*.json` publicados abertos de 04 a 15/12 e o `scripts/ancoras.json`. Os 91 commits, autores, datas e
  mensagens foram mantidos; o conteúdo atual não mudou e os `.enc` são os mesmos (ninguém precisa entrar de novo). Limite: o GitHub
  ainda responde pelos commits antigos por hash até a limpeza interna dele (só o suporte do GitHub força isso), e cópia feita antes não
  volta. Regra nova no `CLAUDE.md`: conferência cita o que foi
  conferido, sem o valor.
- **Exibição em recortes raros** (apontados por dois revisores independentes de JS; nenhum erro de cálculo):
  - Marketing, "Share ÷ DP": a coluna Δ mostrava o próprio nível, em verde, quando faltava o mês do ano anterior. Agora "—".
    Subtítulo "undefined" quando nenhuma marca tem 1 t no recorte: agora diz isso.
  - Marketing, "Contribuição ao crescimento": o subtítulo (período, volume ou valor) não ia para o "ver em tabela" nem para o slide.
  - Concorrência, promoção por fabricante: subtítulo dizia "todas as categorias" com filtro de Categoria ligado.
  - Regionais com filtro Item: a tabela Marcas misturava o foco filtrado com as outras marcas sem filtro. Agora o filtro vale para todas
    (o denominador do share continua sendo a categoria).
  - Regionais, "Evolução do mercado total e das categorias": categoria pequena aparecia "0 t" (sem casa decimal acima de 2 t no pico).
    Agora 1 casa abaixo de 100 t, como no resto do painel. Caixa "Preço ponderado" com menos de 1 t diz "menos de 1 t no recorte".
  - Visão geral, "Share por Fabricante / Marca": ficavam em branco com período incompleto (12 meses móveis ou 3 meses em mês antigo);
    agora somam os meses que existem, como as caixas do topo. "Valor | Mercado total" em recorte abaixo de R$ 100 mil sai em R$ mil
    (antes "0,0 mi"); volume abaixo de 100 kg, em kg.
  - Categorias: dica solta " que PAMPEANO…" quando o foco tem menos de 1 t; "Régua de preço" sem nenhuma marca mostra mensagem.
  - Itens: colunas ocultas (§0a-40) valem para a tabela nas três visões e com filtro de marca (chave fixa `data-cols` no `.tabela-wrap`);
    dois SKUs que só diferem por " LATA" não ficam mais com o mesmo nome no comparador.
  - Exportar: casas decimais dos rótulos do gráfico no PowerPoint saíam só do primeiro valor ("+3" em vez de "+3,4"); agora o maior
    número de casas entre os valores.
  - Filtros: texto digitado em Item não "volta" depois de Limpar filtros ou de trocar de regional em menos de 300 ms.
  - Link montado à mão com `det=` ou `de=` inválido não quebra mais a tela.
- `validar_dados.py` passa a falhar com categoria nova no export (a ordem das categorias é fixa no site e alguns blocos a ignorariam).

Ficam para decisão do John (não alterados): na Visão geral, o Detalhado por Segmento e por Item chama de "Share volume" o peso sobre o
total de todas as categorias (coluna "%" do Power BI), enquanto as caixas do topo usam a categoria como denominador; a aba Regionais
fica inteira indisponível sem ano anterior (qualquer mês de 2024 em YTD); item `PAMPEANO CARNE BOVINO ENLATADA 198G 24UN` com preço por kg muito abaixo da
categoria no último mês do T.BR, sem leitura regional (as âncoras do check só fecham com ele dentro); eixo da "Régua de preço por marca" começando em 85% do menor valor; rótulo
"GO interior" para o mercado `Interno AS GO` (confirmar com a NIQ se é o estado inteiro).

## 0a-43. Números maiores onde há espaço (17/12/2026)

A pedido do John: revisão de todos os gráficos e tabelas para aumentar a fonte dos números onde cabe. Medido em 1366 px (fonte e
folga de cada bloco); aumentado só onde não gera sobreposição, quebra de linha nem rolagem lateral no desktop.

- **Caixas de número da aba Regionais**: 26 → 30 px no desktop, iguais às das outras abas.
- **Gráficos de barra com poucos pontos**, rótulo 12,5 → 14: Volume e Valor do Mercado total (e o total sob a coluna), Share YTD 3 anos,
  Volume em promoção (Categorias e Concorrência), YTD dos concorrentes, Contribuição ao crescimento, Variação x Categoria e x Região,
  Régua de preço. Mercado x Friboi e Desempenho regional contra o Brasil: 13,5.
- **Linhas em largura total**, 12,5 → 13,5: Preço ponderado (Regionais), Share por Fabricante mensal, Comparar SKUs.
- **Tabelas largas com folga**, 13,5 → 14,5 (classe `maior` na `<table>`): Detalhado, Preço por região, Maiores avanços, Índice de preço,
  De onde vem a variação de valor, Qualidade da distribuição, Gap de preço. Matriz região × categoria: valor 14,5 → 15,5.
  Preço médio Categoria × Marca: valor 15,5 e meses de apoio 13.
- **Não mudou, de propósito**: linhas de 13 meses em meia largura (4 a 6 séries × 13 rótulos), Share por Marca em barras de 3 anos,
  Série longa e as tabelas sem folga (Marcas e Categorias da Regionais, Onde avançam, Crescimento e inflação, Todos os itens,
  Brasil e regiões). Fonte maior ali sobrepõe números ou cria rolagem.
- **Como usar em bloco novo**: `linhas()` e `agrupadas()` aceitam `fonte` nas opções (padrão 12,5); tabela larga recebe a classe `maior`.
- No celular nada mudou de comportamento: as tabelas que já rolavam de lado continuam rolando, com a primeira coluna fixa.
- **Celular, botão "Filtros"** (17/12/2026, a pedido do John): a seta que abre e fecha os filtros passou de um caractere de 13 px para um
  círculo marinho de 26 px com a seta branca; gira ao abrir.
- **Celular, "Share volume de Friboi em cada categoria"** (17/12/2026, a pedido do John): as 5 caixas ficavam em 3 linhas, com a última sozinha.
  Agora são 2 linhas (3 + 2; com 4 categorias, 2 + 2), com número em 19 px e apoio em 11 px. Em tela de 320 px a variação "em valor" desce para a linha de baixo.
- **Visão geral, limpeza de 17/12/2026** (a pedido do John): "Mercado x Friboi (t)" virou "Variação volume | Mercado x Friboi", sem a linha de
  Δ share sob cada categoria; a tabela de Preço médio perdeu a nota de rodapé ("Preço = valor ÷ volume…"); as caixas de
  "Share volume de Friboi em cada categoria" não mostram mais a linha "em valor". Isto substitui o que 0a-39 descreve nesses três pontos.
- **Celular, botões de alternância** (17/12/2026, a pedido do John): grupo de 3 ou mais botões quebrava deixando um botão solto numa linha.
  Agora vira grade de largura total com colunas iguais (3 = uma linha; 4 = 2 + 2; 5 = 3 + 2; 6 = 3 + 3) e o texto longo quebra dentro do botão.
  Vale para todo `.botoes` (regra única no fim de `site/css/style.css`); no desktop nada muda.
- **Regionais, caixas e share** (17/12/2026, a pedido do John): as caixas de variação de volume e de valor deixam de mostrar a linha do mercado na região, e a de preço ponderado deixa de mostrar o preço da categoria.
  O cartão de share passa a ocupar a largura toda, com o mês a mês à esquerda e, à direita, barras do acumulado YTD (jan até o corte, ano atual contra o anterior; mesmos nomes e mesma medida dos botões Fabricantes/Marcas e Volume/Valor).
  "Evolução do mercado total e das categorias" desce e divide a linha com "Evolução do preço ponderado".
- **Categorias, caixa de preço** (17/12/2026, a pedido do John): a caixa passa a mostrar o preço ponderado do foco (Friboi ou a marca do filtro), com a variação sobre o ano anterior, e embaixo o preço ponderado da categoria e o índice (categoria = 100).
- **Itens, bloco Distribuição** (18/12/2026, a pedido do John): a coluna "kg / ponto DP" sai e entra **DN** (valor do mês de corte e variação em pontos sobre o mesmo mês do ano anterior), como no comparador de SKUs.
  Item com mais de um código de barras leva "≈" também no DN (tendência, não nível exato). A leitura automática continua usando só o DP.
- **Regionais, share acumulado em barra empilhada** (21/12/2026, a pedido do John): no cartão de share, o acumulado YTD vem primeiro (à esquerda; no celular, em cima) e o mês a mês depois.
  O acumulado vira barra empilhada, uma por ano, com cada pedaço na cor do fabricante ou da marca e "Outros" fechando 100%; rótulo só em pedaço de 3% ou mais. Título: "Share acumulado YTD e mensal (%)".
- **Regionais, cartão de share sem textos de apoio** (21/12/2026, a pedido do John): saíram a linha "share … sobre a categoria na região" e o rótulo "Acumulado YTD · jan–mês de cada ano"; os dois gráficos ficam alinhados pela base.
- **Visão geral, crescimento da categoria** (21/12/2026, a pedido do John): os cartões "Volume | Mercado total" e "Valor | Mercado total" (barras empilhadas por categoria) passam para a aba Marketing, na seção "Mercado total".
  O gráfico "Variação volume | Mercado x Friboi" vira "Crescimento da categoria (%)" em duas versões lado a lado, Volume e Valor: variação % do período sobre o ano anterior, mercado × foco, com a linha "Mercado total" (soma das categorias do recorte) no topo quando há mais de uma categoria. Sem base no ano anterior, a barra fica em branco.
- **Visão geral, representatividade das categorias** (21/12/2026, a pedido do John): volta a barra empilhada por categoria, agora em % (cada barra fecha em 100%), período contra o ano anterior, com botão Volume / Valor (`ui.vmx`) e as cores de categoria de `COR_SEG`.
  Fica na mesma linha dos dois gráficos de crescimento (três colunas no desktop). Rótulo só em pedaço de 4,5% ou mais. As pilhas em toneladas e R$ continuam na aba Marketing.
- **Categorias** (21/12/2026, a pedido do John): a caixa "Variação do Mercado Total" vira "Variação Volume Mercado Total"; ela e a de variação do foco mostram, embaixo do %, a diferença em toneladas sobre o ano anterior (antes: toneladas de agora e de antes). A caixa de preço perde o índice.
  O cartão de share YTD vem antes do mensal e vira barra empilhada: uma barra por ano, cada pedaço na cor da marca, "Outros" fechando 100%.
- **Ordem das abas** (21/12/2026): Visão geral, Regionais, Categorias, Concorrência, Itens.
- **Concorrência** (21/12/2026, a pedido do John): caixas sem a linha de vendas e do outro share; "Share … dos concorrentes (%)" com a Visão YTD antes da Visão Mensal, cada uma com título próprio; seta das matrizes "Onde avançam" em botão redondo marinho; "Maiores avanços" sem a coluna Volume (t).
  **Filtro Canal ativo na aba**, com uma regional escolhida (em Brasil o campo pede a regional): todos os blocos passam a vir do export de abertura (marca × categoria; fabricante pelo de-para da marca); a matriz por região some e a de categoria não abre por região; "ver SKUs" abre a regional inteira.
  **Índice de preço**: sem barra de fundo. Cada célula traz o índice e, embaixo, a distância para Friboi em %; fundo em tom neutro (quente = mais caro por kg, frio = mais barato), mais forte quanto maior a distância. Sem verde/vermelho, porque preço mais alto ou mais baixo não é melhor nem pior por si só.
- **Itens (21/12/2026, 2ª rodada)**: a coluna "Leitura" saiu da tabela; no lugar entrou **Giro**, terceira coluna do bloco verde "Distribuição" (DP | DN | Giro), com o valor do mês de corte e a variação em % contra o mesmo mês do ano anterior. Giro = "Taxa de Vendas (KG)" do export NIQ (definição no doc 03 §4). Item com mais de um código de barras leva "≈" (giro pelo maior DP: tendência). A leitura automática também saiu da busca e da dica do gráfico de contribuição.
  "Comparar SKUs do mercado" subiu para logo abaixo da tabela, antes do gráfico de contribuição; ganhou a coluna Giro e a métrica Giro no mês a mês.
  **Filtro Canal ativo na aba**, inclusive em Brasil (autosserviço, cash & carry e formatos): tabela, comparador e gráfico passam a ler `canal_itens` (item × submercado × mês), que só é baixado na primeira vez que o filtro é usado na aba. Share = item ÷ categoria no mesmo recorte. Com mais de um recorte marcado, volume, share, preço e promoção somam; DP, DN e giro ficam em branco (distribuição não se soma). Aviso no topo da aba diz o recorte em uso.
- **Visão geral (22/12/2026)**: nos dois gráficos "Crescimento da categoria (%)" a linha de soma chama "Todas as categorias" (antes "Mercado total"). Caixas "Share volume" e "Share valor" sem a linha "era …". Caixas de share por categoria menores. Nova caixa **"Crescimento em volume (%)"** na mesma linha, com Mercado total, foco (Friboi ou a marca filtrada) e Concorrência (mercado menos o foco), no período do filtro contra o mesmo período do ano anterior; embaixo de cada número, a mesma variação em valor. Segue os filtros de regional, categoria e embalagem.
- **Auditoria completa (21/12/2026)**: números de todas as abas conferidos contra os exports NIQ brutos por um cálculo independente (6 abas no recorte padrão + 28 recortes
  com regional, período, categoria, marca, embalagem e canal); as diferenças que havia eram de última casa decimal, por arredondamento duplo, e saíram com a
  regra de casas do doc 03. Filtros: cada campo acionado pela interface em cada aba (regional, mês, período, categoria, marca, canal, embalagem, item e os botões
  internos dos cartões), sem erro de tela.
  - Gráfico sem nenhum ponto (ex.: preço de um canal com menos de 1 t em todos os meses) mostra "Sem dado para mostrar neste recorte" em vez de ficar em branco (`grafico()`).
  - Busca por item (filtro "buscar item"): todos os termos precisam aparecer no nome, em qualquer ordem; antes só achava o trecho exato.
  - Regionais: a definição de DN e DP fica na linha de apoio dos gráficos de distribuição.
  - Campo Período: rótulo "Acumulado (YTD)" (o anterior saía cortado).
  - Celular: a barra do Exportar cabe em duas linhas (instrução "Toque nos gráficos e tabelas que quer levar" + contagem; botões Todos, Limpar, PowerPoint, PDF lado a lado;
    Cancelar vira ✕ no canto); botões de alternância e o "×" do comparador com área de toque maior; notas pequenas com no mínimo 12 px.
  - Limpeza: regras de CSS de 20 classes que nenhuma tela usa mais, importações e funções sem uso, a chave `cpg` do endereço e o download de `sinais` (nenhuma tela usava).
- **Visão geral (22/12/2026, 2ª rodada, a pedido do John)** — ordem da aba: 5 indicadores, 5 categorias, representatividade + crescimento (volume e valor), share por fabricante, share por marca, matriz e preço.
  - **Linha 1, cinco cards do foco**: Share volume e Share valor (variação em p.p. e "era … em <período anterior>"); Crescimento volume (com Mercado e Concorrência na mesma caixa);
    Preço ponderado (variação vs. ano anterior e preço anterior); Índice de preço (preço do foco ÷ preço do mercado × 100; "Mercado = 100"; com várias categorias somadas o índice também reflete o mix). Sem cards de oportunidade, ameaça ou recomendação.
  - **Linha 2, share por categoria**: cinco cards com share atual, chip ▲▼ em p.p., resultado anterior na dica (tooltip) e clique que abre Categorias na categoria. Nome da categoria = o da base.
  - **Representatividade das categorias**: barras horizontais ano anterior × período atual (cores de ano), variação em p.p. à direita, ordem da maior para a menor participação atual.
    Seletores Métrica (Volume | Valor, `vmx`) e Universo (Mercado | foco, `vmu`); o título diz "Composição do mercado" ou "Portfólio <foco>".
  - **Crescimento da categoria (volume e valor)**: mesmas barras divergentes, lado a lado e com a mesma estrutura; a folga do eixo passa a ser calculada pela largura do rótulo
    (queda grande não encosta mais no nome da categoria); dica com a variação e os valores dos dois períodos de mercado e foco. Sem classificação automática de desempenho.
  - **Share por fabricante e por marca**: botões Todos | Só Friboi | Só concorrentes (`shfv`, `shmv`) e lista "Escolher fabricantes/marcas" (`shfs`, `shms`, até 8; qualquer um que vende no recorte,
    inclusive quem está em Outros). O share continua sobre a categoria inteira: fora de "Todos" as barras não somam 100% e a escala se ajusta ao que ficou. Na linha mensal só a maior série
    (ou as destacadas, ou todas quando há até 2) leva rótulo em todos os meses; as demais, só no primeiro e no último. "Outros = …" segue listado.
  - **Matriz Região × Categoria**: linha Brasil no fim, coluna Peso (regional ÷ soma das 7 regionais), share + p.p. na célula, célula sem leitura hachurada (e na legenda),
    dica com share atual, anterior e variação, clique abre Itens. Saiu a leitura "Δ volume em toneladas"; ficam Share e Δ preço.
  - **Preço ponderado Categoria × Marca**: preço do período escolhido (não só o mês de corte) e três leituras (`pcm`): Preço (R$/kg), Variação (%) e Índice (categoria = 100, fundo azul/laranja moderado).
    Variação vs. mesmo período do ano anterior e, com "Só o mês", vs. mês anterior. Histórico na dica. Faixa "Marcas Friboi" | "Concorrentes" com divisória; "< 1 t" = volume insuficiente, "—" = sem venda.
  - **Detalhado** saiu da Visão geral e foi para o fim da aba Marketing (`site/js/telas/detalhado.js`).
- **Regionais, nova ordem e novos controles (23/12/2026, a pedido do John)** — só tela (JS/CSS); dado e regras de cálculo iguais, sem nova publicação de dados.
  - **Ordem da página**: indicadores → share acumulado e mensal → desempenho por canal e área → categorias → marcas → evolução do mercado → preço ponderado → distribuição (resumo, DN e DP). Blocos em largura total; DN e DP lado a lado.
  - **Indicadores**: cinco cards no estilo da Visão geral — share volume e share valor (com "era …" e o share no Brasil no mesmo recorte de filtros, só como referência), crescimento de volume (com o crescimento do
    mercado regional e o peso da regional na soma das 7 regionais — nunca sobre o Brasil), preço ponderado e índice de preço (mercado regional = 100). A variação em toneladas saiu dos cards. O botão "Visão por SKUs" continua.
    Com Canal escolhido, a referência Brasil é o mesmo canal no Brasil (quando a base tem) e o peso passa a ser o do recorte dentro da regional.
  - **Share acumulado YTD e mensal**: além de Fabricantes | Marcas e Volume | Valor, as visões Todos | Só Friboi | Só concorrentes (`rsv`) e a lista "Escolher…" (`rss`, até 8), como na Visão geral. Fora de "Todos" não há "Outros" e as barras não somam 100%
    (o share continua sobre a categoria inteira). Caixa "Referência: share no Brasil" (`rsb`): linha tracejada no mês a mês e texto sob as barras do acumulado. Só a série em destaque leva rótulo em todos os meses; as demais, nas pontas
    (`rotulosDe` em `linhas()`). Cada gráfico diz o período que usa (o acumulado é sempre jan até o corte, qualquer que seja o filtro de Período).
  - **Desempenho por canal e área** (antiga "Abertura da regional"): subiu para logo depois do share. Colunas: peso no mercado regional, share, var. share, crescimento do foco, crescimento do mercado, preço ponderado, índice de preço
    (preço do foco ÷ preço de todas as marcas no mesmo recorte) e share no Brasil no mesmo recorte. Vendas e variação em toneladas viraram colunas complementares (ocultas de início, no link "Colunas"). Cabeçalho ordenável (`rao`, `rad`).
    Faixa acima da tabela diz se a abertura é do mercado inteiro (canal) ou só do autosserviço (formato, UF ou área, região metropolitana), em destaque no segundo caso.
  - **Categorias da regional**: peso da categoria, crescimento do mercado e do foco, share volume e valor com variações, preço, índice e volume em promoção; Vendas (t) e Var. preço como complementares. Clique na linha abre a aba Categorias com a regional mantida.
  - **Marcas da regional**: share volume, var. share, share valor, crescimento de volume, preço, var. preço (cor neutra) e índice; Vendas (t) e Var. share valor como complementares. Dois blocos — "Marcas próprias (Friboi)" (fundo azul-claro, negrito)
    e "Marcas concorrentes" —, cada marca com o ponto da sua cor. Clique na linha (ou o seletor) continua definindo a marca que a página mostra (`rmarca`).
  - **Evolução do mercado e das categorias**: dois modos (`rem`) — vendas no varejo monitorado ou crescimento % contra o mesmo mês do ano anterior (tira o efeito do tamanho de cada categoria; a dica mostra o valor absoluto do mês e o do ano anterior).
    Caixas de marcar para a linha do mercado (`rel`) e para cada categoria (`rcs`); Volume | Valor (`rev`). A escala e a unidade seguem o que está marcado.
  - **Preço ponderado**: Fabricantes | Marcas, visões e lista manual (`rpv`, `rps`), categoria (`rpc`), gramatura (`rpe`, só as com venda no recorte; não existe com Canal) e R$/kg | Índice de preço (`rpi`, categoria = 100). Linha tracejada de referência da categoria
    (ou a linha 100 no índice). Alerta em destaque quando o recorte mistura categorias ou gramaturas; quem não tem 1 t em nenhum mês é citado em nota, não some em silêncio.
  - **Distribuição**: cartão-resumo antes dos gráficos, com DN e DP do mês de corte, do mesmo mês do ano anterior e a variação em p.p. (verde/vermelho). A categoria (`rdc`) e as marcas (`rds`) escolhidas no resumo valem para a tabela e para os dois gráficos
    (as chaves `rdn`/`rdp` saíram). Sob os títulos: "DN — Em quantas lojas estamos presentes?" e "DP — Qual é o peso das lojas em que estamos presentes nas vendas da categoria?". Sem leitura por canal: a base só tem DN/DP por marca na regional inteira, e a tela diz isso.
    Nenhum texto automático de causa ou de oportunidade.
  - **Comum**: `site/js/tabelas.js` aceita `data-ocultar="Rótulo|Rótulo"` no `.tabela-wrap` para a tabela nascer com colunas complementares ocultas (vale até o usuário mexer em "Colunas"); `linhas()` aceita `dica` (dica própria) e `rotulosDe`.
- **Indicadores em faixa (23/12/2026, layout enviado pelo John)** — só tela. Os cards do topo viraram uma faixa única (um cartão, células separadas por linha fina, a primeira em destaque em azul-marinho com texto branco):
  rótulo, número grande com a unidade ao lado ("/kg", "Mercado = 100") e, embaixo, a variação (verde/vermelho; azul neutro em preço e índice) e o valor do ano anterior ("2025 …" no acumulado; o intervalo nos outros períodos).
  - **Visão geral**: linha de título "<foco> / Alimentos preparados" com o período e a fonte à direita; faixa com share em volume, share em valor, variação de volume (mercado e concorrência embaixo), preço ponderado e índice de preço;
    abaixo, cartão "Share em volume por categoria" com as cinco categorias (número e variação na mesma linha, seta no canto, clique abre Categorias). O período saiu de dentro de cada card e foi para a linha de título.
  - **Regionais**: mesma faixa, com a linha "<foco ou marca> / <regional>"; o share Brasil, o mercado regional e o peso da regional ficam na terceira linha da célula; o botão "Visão por SKUs" fica no fim da faixa.
  - **Categorias e Concorrência** (e as caixas do bloco de preço): mesma faixa por CSS, sem mudar os números. Em Concorrência o total dos concorrentes passou a ser a primeira célula (a em destaque), seguido dos três maiores.
  - Itens e Marketing não têm cards de indicadores. Estilo no bloco "Indicadores em faixa" de `site/css/style.css`; células novas por `celKpi()` / `cabFaixa()` de `site/js/telas/shareTopo.js`. `.tiles.sem-destaque` desliga a primeira célula em destaque.
- **Visão geral, ajustes de 23/12/2026 (a pedido do John)** — só tela.
  - Saiu o título "<foco> / Alimentos preparados" acima da faixa de indicadores; fica só a linha discreta com o recorte, o período e a fonte, à direita (o período tinha saído de dentro dos cards).
  - **Representatividade das categorias** voltou a ser barra empilhada (uma barra por período, fechando em 100%), com a lista de categorias e a variação em p.p. ao lado (verde/vermelho). Volume | Valor e Mercado | foco continuam.
    Cor de categoria (`COR_SEG`) passou a uma família de verdes com tons alternados (escuro, médio, claro, verde-azulado, verde-limão) para vizinhos na pilha não se confundirem; vale também nas pilhas da aba Marketing.
  - **Share por Fabricante / por Marca**, linha mensal: rótulo em todas as linhas desenhadas e em todos os meses (antes só a maior série tinha todos os meses e valores abaixo de 1% ficavam sem rótulo). Séries próximas podem se sobrepor.
- **Visão geral, títulos e limpeza de textos (23/12/2026, a pedido do John)** — só tela.
  - Cards: título com a medida e de quem é o número — "Share Volume Friboi", "Share Valor Friboi", "Variação Volume Friboi", "Preço Ponderado Friboi", "Índice de Preço Friboi" (o nome muda com o filtro de marca);
    o que é do mercado leva "Mercado Total" (rótulos da representatividade, do crescimento e do índice). Regionais usa os mesmos títulos, com a marca escolhida na página.
  - Textos de apoio retirados ou encurtados: "região · participação na categoria" nos blocos de share, "13 meses" e "linha mensal: N maiores" (este virou dica do título), "variação em p.p. vs. …" no share por categoria,
    a região repetida nos subtítulos de representatividade e crescimento, "ao lado, variação em p.p." (virou dica), a nota longa da matriz e a nota da tabela de preço.
  - **Preço ponderado Categoria × Marca**: os botões Variação e Índice saíram; no lugar, "YTD" e "Último mês" (`pcm` = `ytd` | `mes`). O cartão não segue o filtro de Período: YTD = jan até o mês de corte; último mês = o mês de corte.
    Cada célula traz o preço e a variação vs. o mesmo período do ano anterior (no último mês, também vs. o mês anterior). O índice continua na dica da célula.

- **Categorias — revisão dos blocos (21/12/2026, a pedido do John)**:
  - **Indicadores**: faixa de seis células (`.tiles.tiles6`): Variação Volume Mercado Total (em destaque, com o peso da categoria no mercado de enlatados do mesmo recorte como linha de apoio), Variação Volume do foco
    (com a concorrência embaixo), Share Volume, Share Valor, Preço Ponderado e Índice de Preço vs. o principal concorrente (o maior de outro fabricante no recorte, ou o escolhido em "Concorrente de referência").
    Ganho e perda em toneladas saíram das caixas.
  - **Share por marca em 3 anos**: continua em barras empilhadas de 100%, com fatias separadas por fio branco, rótulo a partir de 3% (menor que isso fica na legenda, na dica e na tabela) e a nota "Outros = …" com as marcas agrupadas.
    "Ver em tabela" abre Marca | Share anterior | Share atual | Var. share (p.p.), com o total do foco em linha destacada (`_exp.tabela` em `exportar.js`: tabela própria do gráfico). Sem leitura de migração entre marcas.
  - **Share em 13 meses**: Principais | Só marcas Friboi | Só concorrentes (`csv`), escolha manual (`css`), caixa para ocultar o total Friboi (`cst`), marca em destaque (`csd`), rótulo só no primeiro e no último mês
    e dica com a variação vs. o mês anterior e vs. o mesmo mês do ano anterior.
  - **Preço por marca em 13 meses**: escolha manual (`cps`; padrão = as 4 maiores em volume), R$/kg ou índice com categoria = 100 (`cpi`), total Friboi opcional (`cpt`), filtro de gramatura (`cge`) e nota listando os meses
    com menos de 1 t (sem preço). A gramatura escolhida vale para os três blocos de preço da aba (evolução, cards e régua, e preço por região).
  - **Promoção por marca**: barras agrupadas dos dois períodos, identificados pelo intervalo de meses; escolha de marcas (`cms`); ao lado, a variação da participação promocional em p.p. (cor neutra). Sem leitura de eficiência ou retorno.
  - **DN e DP**: mesmo desenho de Regionais — tabela-resumo (mês de corte vs. mesmo mês do ano anterior, variação em p.p.) antes dos dois gráficos, com as perguntas de leitura. Comparação entre marcas na região do filtro (`cds`)
    ou entre regionais para uma marca (`cdv` = `r`, `cdb`). Sempre o valor do mês: nada de soma nem de média para períodos acumulados.
  - **Preço e concorrente de referência**: os quatro cards continuam (preço do foco, preço da categoria, índice vs. categoria, índice vs. concorrente escolhido), agora com a diferença absoluta (R$/kg) e a percentual.
    Índice = preço do foco ÷ preço da referência × 100; diferença percentual = (preço do foco ÷ preço da referência − 1) × 100; diferença absoluta = preço do foco − preço da referência.
  - **Régua de preço**: gráfico de pontos (dot plot), marcas da mais cara para a mais barata, linha tracejada no preço ponderado da categoria, rótulo "R$ x (índice)", share volume na dica, cor da marca. No PowerPoint sai como barras a partir de zero.
  - **Preço por região**: Regional, preço do foco, variação do preço do foco, preço da categoria, índice (categoria = 100), preço do concorrente e índice (concorrente = 100); concorrente escolhido no próprio cartão (`crv`).
    Célula sem preço diz o motivo ("< 1 t" ou "sem venda"); índice com fundo neutro leve (alaranjado = mais caro por kg, azulado = mais barato).
  - **Série longa** saiu de Categorias e foi para a aba Marketing (seção "Evolução", mesma categoria do botão da aba).
  - **Brasil e regiões**: além das três maiores marcas de cada regional, traz o peso da regional (sobre a soma das 7), o crescimento do mercado regional da categoria, o share total do foco e a variação desse share em p.p.
  - Os componentes de escolha de marcas (`escolher`, `alternar`, `marcarCx`) passaram para `site/js/telas/escolha.js`, usados por Regionais e Categorias.

- **Concorrência — revisão dos blocos (21/12/2026, a pedido do John)**. A aba é descritiva: sem ranking de ameaça, sem ganho em toneladas, sem classificação de impacto ou prioridade e sem recomendação.
  - **Indicadores**: concorrência consolidada (em destaque) e os três maiores fabricantes concorrentes do recorte, cada um com share volume, variação em p.p., resultado anterior e crescimento percentual do volume.
    Laranja = o concorrente ganhou participação; perda em tom neutro. O laranja aqui é cor de leitura (C2570C), não cor de marca.
  - **Desempenho dos concorrentes por regional e categoria** (substitui "Maiores avanços"): Fabricante | Regional | Categoria | Share anterior | Share atual | Var. share | Crescimento (%), com todas as combinações que têm venda
    em um dos dois períodos. Filtros por concorrente (`nvf`), categoria (`nvc`) e regional (`nvr`; começa na regional do filtro do topo, "todas" em Brasil), botão ganhos/perdas de share (`nvg`),
    ordenação pelo título da coluna (`nvo`, `nvd`; começa pelo share atual) e clique na linha para abrir os SKUs.
  - **Share acumulado e mensal**: mesma estrutura (YTD de 3 anos + 13 meses), agora com o mesmo eixo nos dois gráficos (a partir de zero, mesmo teto), rótulo só nas pontas das linhas, variação em p.p. só na barra do último ano,
    escolha de concorrentes (`nss`, até 6; padrão = os 3 maiores), botão Volume / Valor (`cnm`), variação vs. mesmo mês do ano anterior na dica e a lista das marcas de cada fabricante abaixo dos gráficos.
  - **Matrizes** renomeadas para "Share dos concorrentes por categoria" e "Share dos concorrentes por regional": continuam abrindo categoria → regional, regional → categoria e fabricante ↔ marca; célula com share atual e variação em p.p.,
    share anterior na dica; mesmo botão Volume / Valor. Fundo laranja = ganhou share, cinza = perdeu (não há destaque de "mais ameaçador").
  - **Índice de preço por fabricante**: perspectiva padronizada com as outras abas — índice = preço Friboi ÷ preço do concorrente × 100 (antes: concorrente ÷ Friboi). A tabela traz o preço Friboi, e em cada célula o índice,
    o preço do concorrente e a diferença percentual; a diferença em R$/kg fica na dica. Botão alterna para "Categoria = 100" (`nib` = `cat`: preço do fabricante ÷ preço da categoria × 100). A referência em uso fica escrita acima da tabela.
  - **Promoção por fabricante**: gráfico mantido, com as séries identificadas pelo intervalo de meses, escolha de fabricantes (`nps`), filtro de categoria (`cpc`) e a variação em p.p. ao lado. Sem leitura de eficiência.
  - **De onde vem a variação de valor** saiu de Concorrência e foi para a aba Marketing (`cartaoDecomposicao()` em `concorrencia.js`).

- **Itens — revisão (21/12/2026, a pedido do John)**. Visão comercial: saíram giro e variação de giro, variação de volume em toneladas e o ranking de contribuição.
  - **Tabela principal**: Produto (com a categoria e a gramatura abaixo do nome) | Share na categoria | Var. share (p.p.) | Cresc. volume (%) | Preço (R$/kg) | Var. preço (%) | Índice de preço (categoria do item = 100) |
    DN | Var. DN | DP | Var. DP. Colunas complementares, ocultas de início e abertas pelo link "Colunas": volume em promoção (%), variação da participação promocional (p.p.), preço equivalente por embalagem e volume monitorado (t).
    Continuam: Itens Friboi / Itens da concorrência, busca e os filtros do topo (categoria, marca, embalagem). Ordenação inicial pelo share; a legenda acima da tabela diz qual categoria é o denominador.
  - **Ordenação**: botões Maior participação, Maior crescimento percentual, Maior retração percentual e Maior distribuição ponderada; o título de cada coluna também ordena (`ito` = coluna, `itd` = sentido). Vazio vai sempre para o fim.
    Crescimento percentual não é calculado com base anterior zero: o item recebe o selo "novo" (e a contagem de novos aparece ao lado da busca). Base anterior menor que 1 t é marcada com * e explicada na dica.
  - **Distribuição estimada**: o símbolo ≈ continua, agora com a dica no próprio valor e a legenda visível acima da tabela: "Indicador estimado a partir do principal código de barras do item. Pode não representar integralmente
    a distribuição do SKU consolidado." Não é apresentado como valor consolidado da NIQ.
  - **Comparar SKUs do mercado**: até 3 SKUs. Colunas: Produto, share na categoria, var. share, crescimento em volume, preço (R$/kg), preço por embalagem, índice de preço, volume em promoção, DN e DP.
    Com dois produtos, aparece a diferença de preço entre eles em R$/kg, em % e em R$ por embalagem (só quando a gramatura é a mesma). Aviso quando os produtos diferem em categoria, gramatura, formato ou composição
    (formato e composição são lidos do nome do item: a base não tem esses campos). Sugestão inicial: o maior SKU de Friboi e o maior concorrente da mesma categoria (de preferência, mesma gramatura). Sem recomendação de preço nem diagnóstico.
  - **Comparação mensal**: share na categoria (inicial), preço (R$/kg), preço por embalagem, DN, DP, volume em promoção e crescimento % vs. mesmo mês do ano anterior (`cmm`). Séries ocultáveis pela legenda; valores em "ver em tabela". Giro saiu.
  - **Preço por embalagem** = R$/kg × gramatura do item (dimensão Embalagem). É um equivalente calculado, não preço de etiqueta; a tela diz isso.
  - **SKUs que mais contribuíram para a variação de volume** saiu de Itens e foi para a aba Marketing (`rankingSkus()` em `itens.js`, opção `mro`).

- **Cabeçalho, filtros e indicadores — layout novo (21/12/2026, imagem enviada pelo John)**, em todas as abas.
  - **Cabeçalho**: uma faixa só, em degradê azul → marinho, com o logotipo, o título ("Painel Nielsen" e, abaixo, "Enlatados ALP MI"), as abas na mesma linha (sem caixa alta; a ativa em negrito com sublinhado branco) e "Sair" à direita.
    A faixa fica presa no topo ao rolar. Abaixo de 860 px as abas descem para uma segunda linha (rolam de lado) e só essa linha fica presa. A tela de login mostra só o logotipo e o título.
  - **Filtros**: caixas brancas numa linha, com o rótulo em cinza e o valor em negrito: Regional, Mês, Período, Categoria, Fabricante / marca e, nas abas em que vale, Canal; depois "Mais filtros" (Embalagem, Item e, onde não vale, o Canal inativo),
    "Limpar" (só aparece quando há algo fora do padrão) e "Exportar" em azul, à direita. **A regional deixou de ser uma faixa de botões e virou o primeiro campo**; na aba Regionais a opção Brasil fica desativada.
    No celular continua o botão "Filtros" com o recorte em uso (agora com a regional) e o Exportar ao lado.
  - **Indicadores**: o mesmo cartão único de células, agora sem a primeira célula escura: rótulo leve, número forte (o primeiro em azul), variação colorida e o ano anterior como "· valor em 2025".
  - **Visão geral**: título "Desempenho <foco>" à esquerda e, à direita, regional / período · fonte. Rótulos curtos nas células (Share em volume, Share em valor, Variação de volume, Preço ponderado, Índice de preço).
    "Share em volume por categoria" virou uma linha de caixas azul-claras ao lado do título; o clique continua abrindo a categoria.


## 0a-44. Revisão geral aplicada a todas as abas (21/12/2026)

Pedido do John em dez frentes (cálculo, nomes, filtros, períodos, cores, gráficos e tabelas, consistência numérica, testes funcionais, regressão e celular).
Os valores de referência do teste de regressão não ficam neste documento nem no código: o registro diz só o que foi conferido.

- **Nomes padronizados** em telas, tabelas, dicas e exportação: "Mercado total"; "vs. ano anterior" (no lugar de "vs. AA"); "Var. share (p.p.)", "Var. volume (%)",
  "Var. preço (%)" (no lugar de "Δ"); "Volume em promoção (%)"; "Share na categoria (%)"; "Volume vendido (t)". Categoria "Carne" passa a "Carne em conserva" e o canal
  "Cash & carry" passa a "Atacarejo (C&C)" — os dois nomes saem de `scripts/regras.py` (a tela só mostra o que vem do tratamento). "Preço ponderado" só onde o número é valor ÷ volume.
  Formatos: % com 1 casa, variação de share em p.p., preço com 2 casas, índice sem casas, vírgula decimal, "+" na variação positiva, travessão com explicação na dica quando não há leitura.
- **Regional entre abas** (substitui §0a-32): trocar de aba **não volta mais para Brasil**; a regional escolhida segue junto com mês, período, categoria, marca e, onde vale, canal.
  Regionais continua sem leitura de Brasil: com o filtro em Brasil ela mostra a última regional vista e o quadro "Como os filtros valem aqui" diz isso (o filtro segue em Brasil nas outras abas).
- **Regional padrão** (substitui a lembrança automática): no campo Regional há "Salvar <regional> como minha regional padrão" e "Tirar a regional padrão". Fica só neste navegador
  (`localStorage`, chave `painel.regiaoPadrao`); o painel abre nela quando o link vem sem recorte e a opção salva leva "★". Link com recorte é respeitado.
- **Voltar do navegador**: cada troca de aba entra no histórico; "voltar" retorna aba por aba com o recorte que estava na tela.
- **Filtros presos**: a faixa de filtros fica presa abaixo do cabeçalho ao rolar, em versão compacta. No celular fica preso só o botão "Filtros" (com o recorte em uso) e o Exportar;
  abrir os filtros com a página rolada leva até os campos. Filtro fora do padrão fica com contorno e rótulo em azul. "Limpar filtros" está sempre visível (apagado quando não há o que limpar).
- **Período de cada bloco**: bloco que não segue o filtro Período leva um selo discreto no título ("Período fixo · 13 meses", "Acumulado anual · YTD", "Distribuição · último mês selecionado"),
  por `seloPer()` de `site/js/ui.js`. O selo some quando o filtro já é igual ao período do bloco.
- **Legenda clicável**: clicar no nome de uma série oculta ou mostra a linha, também nas legendas feitas em HTML (`legendaHtml()` de `ui.js`; pares de gráficos com a mesma legenda ficam espelhados).
- **Tabelas**: clique no título de coluna ordena (seta ▲▼) em toda tabela simples — linhas de total e Brasil ficam no lugar; tabela alta ganha "Expandir tabela · N linhas" / "Recolher tabela";
  cabeçalho preso na rolagem interna e primeira coluna presa na rolagem lateral. Ficam sem ordenação, de propósito: matrizes (região × categoria, concorrente × categoria/regional),
  "Marcas da regional" (tem grupos) e o comparador de SKUs (ordem de escolha). Tudo em `site/js/tabelas.js`: tabela nova em `.tabela-wrap` entra sozinha.
- **Linhas mensais** quase retas (suavização mínima), para não sugerir valor entre os meses. Barras continuam com eixo em zero.
- **Cores**: texto secundário mais escuro (contraste); variação de preço e de promoção em cor neutra (alta de preço ou de promoção não é, por si, melhora); laranja só para avanço de concorrente;
  variação nula na tabela de concorrentes fica sem cor (antes saía como "recuo").
- **"Demais marcas"** no lugar de "Concorrência" no indicador de variação de volume quando o foco é uma marca ou item filtrado (o resto do mercado inclui outras marcas da Friboi).
- **Avisos de vazio** dizem o motivo: "Sem venda de <foco> no recorte", "Sem venda de <categoria> · só <embalagem>", "Sem leitura no recorte (sem venda ou base insuficiente)".
- **Celular**: caixas de seleção do filtro de marcas alinhadas; barra de representatividade das categorias empilhada (gráfico em cima, lista embaixo) para o rótulo caber;
  botões "Expandir tabela" e itens de legenda com área de toque maior.
- **Conferido**: fórmulas de share, crescimento, preço ponderado, índice, DN/DP, representatividade e participação promocional recalculadas a partir do export por dois caminhos
  independentes; soma de participações, marca × fabricante, Brasil × 7 regionais, abertura e itens por canal × fatos; os 15 indicadores de referência do corte de nov/26 (na base e na tela);
  varredura de todos os filtros nas cinco abas (regionais, categorias, marcas próprias e concorrentes, canais, gramaturas, quatro períodos e combinações); navegação, voltar, exportação
  e recortes sem dado; 1366, 1024, 768 e 390 px; entrada com o acesso extra (mesmas abas e mesmos dados do acesso principal — não há perfil com visão reduzida).
- **Categorias, dois acertos (21/12/2026, mesma revisão)**: o indicador de variação de volume mostra "Demais marcas" no lugar de "Concorrência" quando há marca filtrada
  (igual à Visão geral); e a nota "Outros" do gráfico de share por marca em anos passa a usar o mesmo período das barras (acumulado do ano até o mês de corte), com
  a lista de marcas e o percentual iguais ao pedaço "Outros" da última barra, qualquer que seja o filtro Período.
- **Abertura depois de uma publicação (21/12/2026)**: se o navegador receber arquivos de duas versões misturados (logo após publicar), o código não abre. Antes a tela ficava
  só com o título, sem login e sem aviso. Agora `site/index.html` busca tudo de novo sem usar o que está guardado e recarrega uma vez; se ainda falhar, mostra um aviso
  pedindo para aguardar alguns minutos e recarregar.
- **Painel que não abre nunca fica em branco (22/12/2026)**: `site/index.html` mostra "Carregando…" desde o primeiro instante e, se o código não iniciar (erro, arquivo que não chega,
  navegador sem suporte ou rede sem resposta em 25 s), troca por um aviso com o detalhe técnico (mensagem do erro, endereço e navegador) e o botão "Recarregar".
  A verificação de versão antes de abrir espera no máximo 8 s (rede lenta não segura mais a tela vazia) e a recarga automática acontece uma vez só, mesmo sem armazenamento no navegador.
  Conferido em 22/12/2026: os 45 arquivos publicados são iguais aos do repositório.
- **Abertura à prova de erro de fora (22/12/2026)**: no iPhone (Safari) o aviso mostrou um erro que não é de nenhuma linha do painel (script do próprio navegador ou de extensão).
  Erro cuja pilha não passa por arquivo do site deixa de derrubar a abertura: fica anotado e só aparece se a abertura parar por 20 s. O aviso agora traz o rastro dos passos
  (verificação de versão, código, chave, login) com o tempo de cada um, e a origem do erro. A verificação de versão espera no máximo 5 s. No celular o campo Login não recebe
  mais foco automático (não abre o teclado e só aciona o preenchimento automático do navegador). Passos de montagem antes do login (endereço, abas, rodapé) não impedem mais o login se falharem.
- **Abertura: só a parada de verdade vira aviso (22/12/2026, 3ª rodada)**: no iPhone o aviso continuou aparecendo no lugar do login. Erro solto (do navegador, de extensão ou do painel) agora só fica
  anotado; o aviso sai em três casos: o código não carrega, a abertura fica parada 12 s, ou o login foi montado mas o navegador não o mostra. O detalhe traz a versão da página, os passos com o tempo,
  a situação de cada arquivo do código (respondeu, falhou, pendente) e a sondagem módulo a módulo. A verificação de versão espera no máximo 3 s; pedido de dados que não começa a responder em 15 s é
  refeito uma vez. Conferido no WebKit (motor do Safari; WebKitGTK instalado só no ambiente de teste): login, entrada e as cinco abas abrem, também com um erro de fora antes do login.
  Conferido também que nenhuma regra genérica das listas EasyList, EasyPrivacy e AdGuard bloqueia arquivo ou oculta elemento do painel.
- **Abertura refeita (22/12/2026, 4ª rodada)**: no iPhone a tela ficava parada em "Carregando…" e a causa não foi reproduzida (Chromium e WebKit abrem). Para tirar do caminho tudo o que
  era incomum, o código agora entra por uma etiqueta de módulo comum em `site/index.html`, sem nada antes dela. A checagem de versão, que rodava ANTES de abrir (e podia segurar a tela),
  passou a rodar DEPOIS, em segundo plano: compara cada arquivo de código guardado no navegador com o do servidor e, se algum mudou, recarrega a página uma vez (só nos primeiros 25 s).
  Embaixo de "Carregando…" aparece, em letra pequena, o passo em que a abertura está e a versão da página: se o navegador travar num passo, é esse texto que fica na tela.
  O login é montado depois de o passo "montando o login" ser pintado. A recuperação de arquivos de duas versões misturados continua (recarga única; depois, aviso com o detalhe).
  Confirmado pelo John em 22/12/2026: com a abertura refeita o login voltou a aparecer no iPhone. Qual parte da checagem antiga travava lá não foi isolada.
- **Cabeçalho, filtros e indicadores (22/12/2026, layout enviado pelo John; substitui o de 21/12/2026)**: um bloco só em degradê azul → marinho, com duas linhas.
  Linha 1: logotipo e título à esquerda, **abas em pílula no centro** (a ativa em branco com o texto em azul) e, à direita, **Exportar** (pílula com contorno) e **Sair**.
  Linha 2: **filtros em pílulas translúcidas** com o valor em branco — Regional (com ícone), Mês ("Nov 2026"), Período, Categoria ("Todas as categorias"), "Fabricante / marca · Todos",
  Canal onde vale, "Mais filtros" e "Limpar filtros" — e, à direita, **o período em leitura e a fonte** ("Jan–nov 2026 vs. jan–nov 2025 · NielsenIQ", escrito por `textoPeriodo()` de `site/js/app.js`).
  Filtro fora do padrão vira pílula branca com texto azul. Rótulo ao lado do valor só onde o valor sozinho não diz o que é (marca, canal, embalagem, item); no celular todos levam rótulo.
  Ao rolar, a linha de filtros continua presa, mais baixa; no notebook mostra só o período em leitura. Onde a linha não cabe (aba com Canal em 1366), o período desce para uma segunda linha.
  Celular: título e Sair numa linha, abas em pílula que rolam de lado, botão "Filtros" e Exportar em pílulas translúcidas e o período logo abaixo.
  **Visão geral**: saiu a linha de título acima dos indicadores ("Desempenho Friboi"); o nome do foco vai no rótulo de cada indicador ("Share em volume da Friboi", "… da KITUT" com marca filtrada)
  e o share por categoria ganhou o título "Share da Friboi em volume por categoria" em cima, com uma pílula azul-clara por categoria numa linha só (nome, share, variação e seta; o clique abre a categoria).
  As outras abas mantêm a linha de título própria e os rótulos pedidos em cada uma; a faixa de indicadores usa o mesmo componente (variação em peso médio).
- **Rótulo dos indicadores igual em todas as abas (22/12/2026, confirmado pelo John)**: o nome do foco vai no rótulo no mesmo formato da Visão geral — "Share em volume da Friboi", "Share em valor da …",
  "Variação de volume da …", "Preço ponderado da …", "Índice de preço da …" — em Regionais, Categorias ("Variação de volume do mercado total", "Índice de preço vs. <concorrente>") e Concorrência
  ("Share em volume da concorrência", "… da Oderich"). Substitui a redação anterior em iniciais maiúsculas ("Share Volume Friboi"). O trecho "da <foco>" sai de `deFoco()` de `site/js/telas/shareTopo.js`
  (com várias marcas escolhidas: "da seleção"). Quando um rótulo quebra em duas linhas, rótulo, número, variação e apoio ficam na mesma altura em toda a faixa.
- **Cabeçalho, filtros, cartões e fonte (22/12/2026, 2ª rodada, layout enviado pelo John)**: ajusta o layout da rodada anterior do mesmo dia.
  **Cabeçalho**: faixa em degradê com logotipo e título, as abas no centro dentro de um grupo translúcido (a ativa em pílula branca) e só o Sair à direita.
  **Filtros**: voltam para uma faixa branca; no desktop os campos não têm caixa e são separados por um fio vertical (rótulo cinza, valor em negrito: "Regional Brasil", "Mês nov/26",
  "Período Acumulado (YTD)", "Categoria Todas", "Fabricante / marca Todos"), depois "Mais filtros", "Limpar filtros" e o **Exportar em pílula azul à direita**. Filtro fora do padrão: fundo azul-claro e valor em azul.
  O recuo à esquerda passou para dentro do próprio campo: a lista de opções do navegador (Regional, Mês, Período) repete esse recuo e os nomes deixam de encostar na borda.
  **Período em leitura**: saiu do cabeçalho e foi para o **rodapé**, antes da fonte ("Jan–nov 2026 vs. jan–nov 2025 · Fonte: NielsenIQ RMS, AS Mod + C&C · corte … · uso interno JBS — confidencial"); muda com os filtros.
  **Visão geral**: um cartão por categoria abaixo dos indicadores, sem título em cima — à esquerda "Share <foco> Vol." e o nome da categoria, à direita o share e a variação embaixo, com a seta que abre a categoria.
  **Fonte**: DM Sans em todo o painel (texto e gráficos), com o arquivo copiado para `site/vendor/dm-sans-latin.woff2` (sem CDN; licença OFL ao lado). A página não espera pela fonte: enquanto ela chega vale a fonte do sistema,
  e os gráficos são redesenhados uma vez quando ela chega. A DM Sans não tem algarismos de largura fixa (ver o item seguinte, sobre os números das tabelas).
  A exportação em PowerPoint continua em Calibri (fonte presente em qualquer máquina).
- **Números das tabelas em fonte de largura fixa (22/12/2026, escolha do John)**: como a DM Sans não tem algarismos de largura fixa, a célula de número das tabelas usa a fonte do sistema
  (Segoe UI no Windows, a do aparelho no celular) com algarismos tabulares, para os dígitos ficarem em coluna. Títulos de coluna e células de texto (classe `txt`, nome de marca, links "ver SKUs")
  seguem em DM Sans, assim como indicadores, cartões e gráficos. Regra única no fim de `site/css/style.css` (`--fonte-num`). Conferido em todas as abas: toda célula numérica com dígitos de mesma largura.
- **Cartões de categoria da Visão geral: degradê mais suave (22/12/2026, a pedido do John)**: o fundo passa a ir entre dois tons vizinhos de bege-claro (F7F5F1 → F2EFE9), sem o salto do branco para o bege; borda um tom mais clara. Só cor: conteúdo e clique não mudam.
- **Barra de filtros em pílulas azul-claras (22/12/2026, 3ª rodada, imagem enviada pelo John)**: cada campo da faixa branca virou uma pílula azul-clara com contorno fino
  (rótulo cinza, valor em azul-escuro e negrito, seta azul); "Mais filtros" em azul e negrito, "Limpar filtros" em cinza e Exportar em pílula azul à direita. Substitui os campos sem caixa separados por fio.
  Filtro fora do padrão: contorno azul e fundo um tom acima. No celular, os campos atrás do botão "Filtros" usam as mesmas pílulas.
  Três degraus de folga para a linha caber inteira: até 1440 px (notebook 1366), até 1760 px (inclui 1920 com zoom de 125%) e acima disso; os mesmos degraus valem na medição dos campos em `site/js/app.js`.
  Medido em 1366, 1536, 1601 e 1920: uma linha só em todas as abas, inclusive com o filtro Canal; em 1366, com nomes longos em vários campos ao mesmo tempo, o Exportar desce para a linha de baixo.
- **Visão geral: crescimento num cartão só e duas colunas iguais (22/12/2026, a pedido do John)**: os dois gráficos "Crescimento da categoria (%)" (Volume e Valor) viraram um cartão com o botão
  Volume | Valor (escolha guardada no link, `crx`; padrão Volume). No desktop, "Representatividade das categorias (%)" e "Crescimento da categoria (%)" dividem a linha em duas colunas iguais
  (antes eram três), com a mesma altura de gráfico; nos dois cartões os botões ficam numa linha própria abaixo do título, para título, botões, período e gráfico começarem na mesma altura.
  Abaixo de 900 px os cartões empilham. Cálculo e rótulos não mudam.
- **Visão geral, "Share por Fabricante" e "Share por Marca": cabeçalho distribuído no desktop (22/12/2026, a pedido do John)**: título, Volume | Valor, as visões e a legenda ficavam empilhados
  no canto esquerdo. A partir de 1200 px: título à esquerda; à direita, quem aparece (Todos | Só Friboi | Só concorrentes + "Escolher") e, depois de um fio, Volume | Valor, todos na mesma altura
  (o Volume | Valor ficou do tamanho dos outros botões); embaixo, a legenda à esquerda e as notas ("Outros = …") à direita. A lista "Escolher" abre alinhada pela direita.
  Abaixo de 1200 px o cabeçalho continua em linhas. Só estilo (`site/css/style.css`, último bloco); nenhum cálculo mudou.
- **Visão geral, mapa regional (22/12/2026, a pedido do John)**: a tabela Região × Categoria passa a se chamar "Mapa regional: onde a <foco> perde ou ganha share | Share Vol. <foco> e Variação do Share"
  ("Share Valor" quando o filtro está em valor; antes "Share volume <foco> e variação em p.p. | Região × Categoria"). Na leitura de preço: "Mapa regional: onde o preço da <foco> sobe ou cai | Variação do preço <foco> (R$/kg)".
  As colunas de categoria e o Total têm a mesma largura (classe `iguais` em `table.matriz`): Região e Peso com largura fixa, o resto divide o espaço por igual e o nome comprido quebra em duas linhas.
  No celular a tabela mantém largura mínima e rola de lado, com a região fixa. Números e clique não mudam.
- **"Preço médio" no lugar de "Preço ponderado" (22/12/2026, a pedido do John)**: trocado em todas as abas, nos rótulos de indicador, títulos de cartão e de gráfico, cabeçalhos de tabela,
  notas e dicas (e, por consequência, no "ver em tabela" e na exportação). As menções a "Preço ponderado" nos itens acima deste documento valem como "Preço médio".
  O cálculo é o mesmo: valor ÷ volume do recorte, nunca média de preços; a dica do indicador continua mostrando a fórmula. "Distribuição ponderada" (DP), termo da NIQ, não mudou.
- **Limpeza dos textos explicativos (22/12/2026, a pedido do John)** — Regionais, Categorias, Concorrência, Itens e Visão geral. Critério, que vale para bloco novo:
  - **Sai**: fórmula por extenso ("Índice = preço … ÷ … × 100", "Peso = …"), instrução de uso ("clique na categoria…", "clique no título para ordenar", "passe o mouse…"),
    lembrete do link "Colunas", período repetido em frase quando o selo de período ou o subtítulo já dizem ("Acumulado: … e o mesmo intervalo do ano anterior", "Mês a mês: … (13 meses)"),
    "todas as marcas · vendas no varejo monitorado", "· NielsenIQ" no título da aba (a fonte está no rodapé) e "padrão: os N maiores" ao lado dos seletores.
  - **Fica**: legenda de cor e de símbolo (laranja/cinza, alaranjado/azulado, "≈", "novo", "*", "< 1 t", linha tracejada), base do índice ("Referência: concorrente = 100"),
    nota que muda com o dado (quem compõe "Outros", marcas sem leitura de preço, meses com menos de 1 t), aviso de limite do dado (aberturas só no autosserviço, recortes que se sobrepõem,
    item fora das vendas na distribuição, DN/DP estimada pelo principal código de barras), o aviso de mistura de categorias no preço e a linha final de Regionais sobre causa.
  - Regionais: os dois gráficos de "Share acumulado e mensal" ficam só com o selo de período; "Evolução do mercado" mostra só a unidade ("t por mês"); a definição de DN e de DP virou dica da pergunta
    de cada gráfico; a nota de que canal, embalagem e item não valem na distribuição só aparece quando um desses filtros está em uso. Categorias: a nota de volume insuficiente some quando não há caso.
  - A fórmula de cada coluna continua na dica do título da coluna, onde já existia. A aba Marketing (oculta) não entrou nesta limpeza.
- **Nove ajustes (22/12/2026, a pedido do John)**:
  - Celular, Visão geral: o indicador "Share em volume" fica sozinho na primeira linha; os outros quatro vêm em duas colunas.
  - Celular, Regionais: o botão "Visão por SKUs" ocupa a célula inteira, do tamanho do card do índice ao lado.
  - Regionais, "Marcas da regional": saem as linhas de grupo "Marcas próprias (Friboi)" e "Marcas concorrentes" (a ordem e o fundo das linhas continuam; a lista do seletor segue agrupada).
    Sai também a linha final "Preço, promoção e distribuição são sinais associados ao volume…". A regra de texto não muda: nenhum bloco afirma causa.
  - Concorrência: o subtítulo de "Desempenho dos concorrentes" perde a contagem de linhas; "Share dos concorrentes por regional" perde a linha "Fora das 7 regionais" e a explicação dela.
  - Itens: sai a contagem "N itens · N novos" (na busca continua "n de N itens"); sai a legenda de "novo" e de "*", e as duas marcas saem da tabela — item sem venda no ano anterior
    mostra "novo" em texto simples na coluna de crescimento, com o motivo na dica; base menor que 1 t fica só na dica da célula. O aviso do "≈" (DN/DP estimada pelo principal código de barras)
    desce para baixo da tabela e sai de "Comparar SKUs", onde fica só a nota do preço por embalagem.
  - Celular, grupo de 7 botões (métricas de "Comparar SKUs"): 3 + 2 + 2, sem botão sozinho na última linha; vale para qualquer grupo de 7, na mesma regra geral de 21/12/2026.
- **Regionais: evolução do mercado e do preço lado a lado só em tela larga (22/12/2026, a pedido do John)**: a partir de 1600 px de largura útil, "Evolução do mercado e das categorias" e
  "Evolução do preço médio (R$/kg)" dividem a linha em duas colunas iguais, com a mesma altura de cartão (classe `meia-tela` no bloco). Abaixo de 1600 px continuam um embaixo do outro:
  em meia largura de notebook os controles do preço quebram em várias linhas e os rótulos mês a mês se sobrepõem. Conferido em 1920, 1600, 1599 e 1366.
- **Visão geral, indicadores (22/12/2026, a pedido do John)**: os cards de share em volume, share em valor e índice de preço mostram só o número e a variação; o valor do ano anterior
  saiu do card e continua na dica. O texto complementar fica só em "Preço médio" (valor do ano anterior) e em "Variação de volume" (mercado e concorrência). As outras abas não mudaram.
- **Três ajustes (22/12/2026, a pedido do John)**:
  - Cards de share e de índice de preço sem o valor do ano anterior também em Regionais, Categorias e Concorrência (só número e variação). O valor do ano anterior fica só no card de preço médio.
  - Filtro em uso: a pílula fora do padrão fica em azul médio (A9C4F7), com contorno 1D4FC4 e texto em azul-escuro — bem mais escura que as pílulas claras ao lado. O texto continua escuro porque a lista do navegador herda a cor do campo.
  - Título de gráfico e de tabela em 17 px (antes 16) em todas as abas. Conferido: nenhum título passa de duas linhas no notebook de 1366.
- **Cards de share (22/12/2026, a pedido do John; substitui o rótulo "Share em volume da Friboi" da mesma data)**: em todas as abas o card de share é "Share Volume <dono>" e "Share Valor <dono>"
  ("Share Volume Friboi", "Share Volume KITUT", "Share Volume Concorrência"), por `soFoco()` de `site/js/telas/shareTopo.js`. Os outros cards seguem com `deFoco()` ("Preço médio da Friboi").
  Regionais: sai a linha do peso da regional do card de variação de volume (o peso continua na coluna "Peso" do mapa regional). Concorrência: sai a linha de variação de volume dos cards de share.
- **Filtro Mês com vários meses (23/12/2026, a pedido do John)**: o campo Mês é uma lista com caixas de marcar (`multiMes()` em `site/js/app.js`).
  - Um mês marcado = corte, como antes, e o campo Período continua valendo (acumulado, só o mês, 3 ou 12 meses).
  - Dois ou mais meses = soma dos meses marcados, comparada com os mesmos meses do ano anterior; o campo Período mostra "Meses escolhidos" (`modo=Meses` e `meses=` no endereço).
    Escolher outro Período desfaz a seleção e fica o último mês. A lista nunca fica vazia: sem nenhum mês, volta o último da base.
  - Meses com buraco aparecem por trechos: "jul + out–nov/26" (`periodo()` e `periodoLongo()` de `site/js/formato.js`).
  - O que não muda: gráficos de 13 meses, de três anos (YTD) e distribuição (DN/DP) seguem o **último mês marcado**, com o selo de período de sempre. DN/DP continua leitura do mês, nunca somada.
  - Conferido: as seis abas em notebook e celular com meses seguidos, com buraco e atravessando o ano; endereço com mês inexistente ou com um mês só cai no mês único.
- **Categorias, share por marca em 13 meses (23/12/2026, a pedido do John)**: a marca escolhida em "Destacar" (ou a marca do filtro) leva rótulo em todos os meses; as outras, só nas pontas.
  No celular o gráfico é estreito e a linha em destaque também fica só com as pontas (regra de largura mínima por mês de `linhas()`).
