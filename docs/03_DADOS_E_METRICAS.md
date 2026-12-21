# Dados e métricas

## 1. Entradas (pasta `entrada/`, fora do Git)
Os mesmos exports NIQ do Check Nielsen. O script identifica cada tabela pelo cabeçalho (mesma lógica do app/check-code):

| Export | Como reconhecer | Uso no painel | Obrigatório |
|---|---|---|---|
| **UPC** (o "BASE CHECK") | tem UPC e mercado T.BR | Overview, Categorias, Regional, Concorrência, Evolutivos | sim |
| **Marca × Segmento** | tem DN/DP e não tem UPC | DN/DP por marca (Categorias, ranking por DN/DP) | sim |
| **Nordeste detalhado** | tem UPC e não tem T.BR | aba Nordeste | não (fase 3) |
| **Metas** (`metas.xlsx`, do John) | ano, mes, marca, segmento, meta_t, meta_share_pct | aba Metas | não |

Colunas esperadas no export UPC [confirmar na primeira rodada; o script deve listar as colunas que encontrou]:
Markets, Periods, FABRICANTE, MARCA, SEGMENTO, ITEM, UPC, EMBALAGEM (ou EMBALAGEM/FATIADO), Vendas (KG), Vendas Valor,
Vendas (KG) Qualquer Promo, Vendas Valor Qualquer Promo, Distribuição Numerica, Distribuição Ponderada.
O layout novo da NIQ **não traz** "Vendas Valor Sem Promo": preço lista = (Valor − Valor Qualquer Promo) ÷ (KG − KG Qualquer Promo).

Leitura: cabeçalho na linha em que A == "Markets"; dados até a linha em branco antes de "Exportado:".
Mês pelo texto de Periods: primeira palavra (jan, fev, março, abril, maio, junho, julho, agosto, set, out, nov, dez) + ano de 2 dígitos.
Grafia de mês não reconhecida = **abortar** com a linha problemática (não adivinhar).

## 2. Tratamento (`scripts/preparar_dados.py`, regras em `scripts/regras.py`)
1. Ler exports, normalizar texto (strip, maiúsculas em MARCA/FABRICANTE/SEGMENTO).
2. FAB = de-para (JBS e ANGLO → FRIBOI; marcas Friboi da lista do CLAUDE.md → FRIBOI). Marca nova de fabricante JBS fora da lista → aviso.
3. Excluir PL, os 2 itens da lista e KG vazio/≤ 0. Registrar quantas linhas e quantos kg saíram (vai para meta.json).
4. Agregar UPC → item (soma KG, Valor, KG promo, Valor promo; DN/DP = máximo entre UPCs do item, marcado como aproximado).
5. Gravar JSON em `site/data/` (formato colunar abaixo). Sem UPC/EAN no JSON publicado.
6. Rodar `validar_dados.py`; se falhar, não gravar nada (gravar em pasta temporária e mover no fim).

## 3. Saída (`site/data/`)
Formato colunar com dicionários, para ficar pequeno (meta: < 3 MB no total) e rápido de filtrar no navegador:

```json
// fatos.json — grão: mercado × mês × item
{ "dims": { "mercado": ["T.BR", "AS+C&C NE", ...], "periodo": ["2023-09", ...],
            "fab": [...], "marca": [...], "seg": [...], "emb": [...], "item": [...] },
  "item_attr": { "marca": [i...], "fab": [i...], "seg": [i...], "emb": [i...] },   // atributos fixos por item (índices)
  "linhas": { "mercado": [i...], "periodo": [i...], "item": [i...],
              "kg": [...], "val": [...], "kg_promo": [...], "val_promo": [...], "dn": [...], "dp": [...], "giro": [...] } }

// distrib.json — grão: mercado × mês × marca × segmento (do export Marca × Segmento)
{ "dims": {...}, "linhas": { "mercado": [], "periodo": [], "marca": [], "seg": [], "kg": [], "val": [], "dn": [], "dp": [] } }

// meta.json
{ "corte": "2026-11", "atualizado_em": "2026-12-05", "fonte": "NielsenIQ RMS, AS Mod + C&C",
  "exclusoes": { "linhas": 0, "kg": 0 }, "avisos": ["..."], "regioes_lidas": [...], "versao_dados": 12 }

// exclusoes.linhas conta as linhas do export (T.BR + regionais); exclusoes.kg é só o do T.BR (somar T.BR com regional conta duas vezes)

// metas.json (opcional) e ne.json (fase 3) seguem a mesma lógica
```

## 4. Métricas (calcular sempre do agregado do recorte)
| Métrica | Fórmula | Observação |
|---|---|---|
| Volume (t) | Σ kg ÷ 1000 | |
| Valor (R$ mi) | Σ val ÷ 1e6 | |
| Preço R$/kg | Σ val ÷ Σ kg | em branco se Σ kg < 1.000 |
| Preço lista R$/kg | (Σ val − Σ val_promo) ÷ (Σ kg − Σ kg_promo) | |
| % promo | Σ kg_promo ÷ Σ kg | em pp na variação |
| Share volume | Σ kg recorte ÷ Σ kg da categoria (mesmo mercado, período, segmentos filtrados) | o denominador ignora filtro de marca/fabricante/item |
| Share valor | idem com val | |
| Δ share | share atual − share comparável, em pp | |
| Índice de preço | preço Friboi ÷ preço da referência × 100 | Perspectiva única do painel desde 21/12/2026: Friboi no numerador; a referência (concorrente, categoria ou mercado) = 100 e vem sempre escrita na tela |
| DN, DP | valor do export; **nunca somar nem tirar média** | marca × segmento do distrib.json; fabricante só se houver export |
| Decomposição Δ valor | por segmento s: efeito volume = (Σkg1 − Σkg0) × p0 total; efeito preço = Σs (p1s − p0s) × kg1s; mix = Δ valor − volume − preço | **validar contra a decomposição do deck do check** (ago/26 mercado: volume −10,6; preço +11,8; mix −0,7 R$ mi); se não bater, adotar a fórmula do check-code |
| Peso regional | kg região ÷ Σ kg das 7 regionais | nunca ÷ T.BR |

Comparações: mês vs mês anterior; mês vs mesmo mês ano anterior; YTD vs YTD anterior; média 3 meses; 12 meses móveis.

## 5. Sinais do mês (motor de regras, mesmos limiares do check)
Gerar no Python (`scripts/sinais.py`) e gravar em `build/sinais.json`. Desde 21/12/2026 o arquivo não é mais publicado nem baixado pelo navegador: nenhuma tela o usa (o cartão de sinais saiu em rodadas anteriores). Para voltar a usar, incluir "sinais" em `ARQUIVOS` de `scripts/cifrar.py` e em `carregar()` de `site/js/dados.js`.
Limiares: DP ±3 pontos, DN ±2, preço ±8% vs categoria, promo ±5 pp, share mensal ±1,5 pp, share YTD ±1 pp.
Padrões (frases descritivas, nunca causais): "ganha share com expansão de distribuição", "perde share com repasse acima
da categoria", troca interna entre marcas Friboi ("compensada por"), "mercado em alta e Friboi perdendo share",
região pior/melhor, máximo/mínimo da janela. Sempre com o rótulo "sinais associados, não causa".
Se existir o `scripts/leitura.py` do check-code, **portar de lá** em vez de reescrever.

## 6. Validação (`scripts/validar_dados.py`, roda antes de todo push)
Falha = não publica.
- Corte do export = mês informado no comando; todos os exports com o mesmo último período.
- Nenhum mês faltando na janela de 13 meses; nenhuma linha duplicada (mercado × mês × UPC).
- Sem KG/valor negativo; DN e DP entre 0 e 100.
- Soma das 7 regionais entre 75% e 90% do T.BR em cada mês (hoje ≈ 83%); fora disso, aviso.
- KG do export UPC por marca × segmento × mercado × mês = KG do export Marca × Segmento (tolerância 0,5%, por causa dos itens excluídos).
- **Âncora com o check**: share volume Friboi YTD, volume do mercado YTD e preço médio YTD do T.BR iguais aos do deck do
  check do mesmo mês (tolerância 0,05 pp / 0,1%). Os valores de referência ficam em `scripts/ancoras.json`, preenchidos pelo John
  a cada mês (3 números) — é o que prova que o painel e o check contam a mesma história.
- Tamanho total de `site/data/` < 5 MB, sem contar `canal_itens` (só é baixado quando o filtro Canal é usado na aba Itens), que tem limite próprio de 6 MB.
- `canal_itens.json`: mês de corte, sem duplicata, sem negativo, DN/DP entre 0 e 100, todo item existe em `fatos.json` e o volume de cada submercado fecha com `abertura.json` (tolerância de 0,5%).
- Reforço de 17/12/2026 (a revisão mostrou que o validador passava com dado errado): a janela de 13 meses é exigida no T.BR **e em
  cada regional**; o corte do `meta.json` tem de ser o último mês de `fatos.json`; a cobertura regional é recalculada da base (e soma
  das regionais maior que o T.BR é falha); `distrib.json` é conferido em duplicidade (mercado × mês × marca × segmento), DN/DP entre
  0 e 100 e último mês; `abertura.json` e `sinais.json` são abertos e conferidos no corte. YTD do ano anterior incompleto é aviso
  (o painel já esconde a comparação). Testado com sete erros simulados: todos param a publicação.


## Abertura das regionais (incluída em 08/12/2026)
- Arquivos opcionais em `entrada/`: exports UPC com mercados além dos 8 da base check (hoje NORDESTE, REGIOES, SUDESTE).
  O pipeline os reconhece pelos mercados (tipo DETALHE), aplica as mesmas exclusões e agrega por mercado × mês × marca × segmento.
- Só entram os mercados listados em `regras.ABERTURA` (canal, formato, UF/área, região metropolitana e os equivalentes do Brasil).
- Conferências automáticas (viram aviso): os mercados repetidos da base check têm de dar o mesmo volume (tolerância 0,1%) e
  autosserviço + cash & carry tem de fechar com a regional (0,5%). Em nov/26 as duas fecharam sem aviso.
- Share = marca ÷ categoria dentro do próprio submercado. DN/DP não são calculados nesse nível.

## Giro e itens por canal (incluídos em 21/12/2026)
- **Giro (velocity) de item** = coluna "Taxa de Vendas (KG)" do export NIQ por UPC. Conferido na base: em todo mercado × mês, Taxa = KG ÷ (k × DP),
  com k único por mercado × mês (cresce com o tamanho do mercado e com o número de semanas do mês). Ou seja: volume por ponto de DP,
  por semana, ajustado ao tamanho do mercado. Não foi localizado manual da NIQ com a fórmula escrita; a definição acima sai do próprio dado.
- No item (`giro_item()` em `preparar_dados.py`): k = mediana de KG ÷ (Taxa × DP) dos UPCs do mercado × mês; giro = KG do item ÷ (k × DP do item).
  Item de um UPC só = a Taxa da NIQ. Item com vários UPCs usa o maior DP (mesma regra do DP de item): tendência, não nível exato.
  Aviso no tratamento se k variar mais de 2% dentro de um mercado × mês. Giro não se soma nem se tira média entre itens ou mercados,
  e a escala muda de um mercado para outro: comparar itens dentro do mesmo mercado ou canal.
- **`canal_itens.json`** (`tratar_canal_itens()`): item × submercado × mês a partir dos exports de detalhe (por UPC), só para os submercados de
  `regras.ABERTURA`, com as mesmas exclusões e só itens que existem em `fatos.json`. Colunas: kg, valor, kg em promoção (soma), DN e DP (máximo), giro.
  Cifrado como os demais (`canal_itens.enc`) e carregado sob demanda pelo navegador (`carregarCanalItens()` em `site/js/dados.js`).

- **Casas decimais gravadas (auditoria de 21/12/2026)**: o navegador soma e divide o que vem do Python e só arredonda na hora de mostrar; por isso os
  arquivos guardam mais casas do que a tela exibe (kg com 3, valor com 2, DN/DP com 3 ou 4, giro com 5). Com menos casas o número era arredondado duas vezes
  e, em item pequeno ou em recorte de canal, a última casa da tela podia diferir do export NIQ. A coluna de TDP saiu dos arquivos (nenhuma tela usa).
- **Conceitos conferidos nas colunas do próprio export NIQ (21/12/2026)**: preço médio = valor ÷ kg; preço promocionado = valor em promoção ÷ kg em promoção;
  kg em promoção + kg sem promoção = kg; DN e DP entre 0 e 100; taxa de vendas em valor ÷ taxa de vendas em kg = preço; variação de preço da NIQ = preço do mês ÷
  preço de 12 meses antes − 1. Não havia manual/glossário NIQ disponível no projeto: as definições de DN ("% das lojas que têm o item") e DP ("% das vendas da
  categoria feitas pelas lojas que têm o item") são as usuais da NIQ e ficam como [a confirmar com o manual da NIQ].

- **Correções de cálculo da revisão de 21/12/2026** (o tratamento em Python não mudou; os números-âncora seguem iguais):
  - *Arredondamento só na apresentação*: alguns gráficos recebiam o valor já arredondado e o rótulo arredondava de novo, o que em casos de borda dava 0,1 de diferença
    entre o rótulo do gráfico e a tabela do mesmo bloco (representatividade das categorias e share por marca em 3 anos). Agora o gráfico recebe o valor cheio e só o rótulo arredonda.
  - *Peso do recorte de canal na aba Regionais*: com Canal + Embalagem juntos, o numerador vinha do export de abertura (sem embalagem) e o denominador da regional já filtrada
    por embalagem — universos diferentes, podendo passar de 100%. O denominador com Canal ativo passa a ser a regional inteira, sem os filtros de embalagem e item.
  - *"pt/pts"* segue o número já arredondado que aparece na tela.
- **Filtro Embalagem e denominador do share**: com Embalagem escolhida, o mercado do share é o conjunto das mesmas embalagens (share dentro daquelas gramaturas), e a tela avisa
  isso no quadro "Como os filtros valem aqui". Filtro de marca ou fabricante **não** altera o denominador: o mercado continua sendo todas as marcas do recorte.
- **Ausência de dado, quatro casos distintos na tela**: sem venda ("sem venda"), base insuficiente para preço ("< 1 t"), sem base do ano anterior ("sem base do ano anterior")
  e zero de fato (0,0). Travessão isolado em célula de tabela leva explicação na dica.
