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

## 0b. Resumo (aba inicial, para o comercial) — incluída em 04/12/2026 a pedido do John
Objetivo: responder em 10 segundos "como estamos vendendo, onde e contra quem", sem jargão.
- Frase de abertura gerada dos números (vendas do foco, variação vs ano passado, share "de cada 100 kg", mercado). Só descreve.
- 4 números: vendas do foco (t), share, preço médio, mercado total — cada um com ▲▼ vs ano passado.
- Listas com semáforo (verde = ganhou ≥ 1 pp de share; vermelho = perdeu ≥ 1 pp; cinza = estável; mesmo limiar do check):
  por categoria e por região (clicar na linha aplica o filtro), marcas do foco, concorrentes (5 maiores).
- Vendas mês a mês (13 meses) com a linha do ano passado; itens que mais cresceram e mais caíram em toneladas vs ano passado.
- Destaques do mês: 1 sinal por categoria (ou até 4 se houver uma categoria filtrada), do `sinais.json`.
- Barra de filtros simplificada: Região, Mês, Período e Categoria; Fabricante/Marca, Embalagem, Item e Medida ficam em "Mais filtros".
- A antiga Overview passou a se chamar "Visão geral".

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
- Friboi × Oderich × Marfrig × Frisa: share volume e valor YTD (3 anos), Δpp.
- **Índice de preço** vs Friboi = 100, por categoria (tabela + barras). Convenção única: Friboi = 100.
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
