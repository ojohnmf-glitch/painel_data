// Aba "Itens": qual SKU não está performando. Respeita todos os filtros; sem filtro de marca, o foco é Friboi.
// DP de item = máximo entre UPCs (≈ tendência, não nível exato). Giro = taxa de vendas em kg da NIQ, já calculada no Python.
// Filtro Canal (21/12/2026): com canal, formato, UF ou RM escolhidos, a aba inteira lê a base de itens por submercado (carregada só nessa hora).
import { carregarCanalItens } from "../dados.js";
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corMarca } from "../cores.js";
import { h, div, grafico, botoes, rec, recorteDe } from "../ui.js";
import { linhas } from "../graficos.js";
import { janela13 } from "./categorias.js";

const ORDENS = { impacto: "Altas e quedas", alta: "Maiores altas", queda: "Maiores quedas", volume: "Maior volume" };
const VISOES = { f: "Itens Friboi", c: "Itens da concorrência" };
const MET_CMP = { kg: "Volume (t)", share: "Share na categoria (%)", preco: "Preço (R$/kg)", dp: "DP (pontos)", giro: "Giro" };
const MAX_CMP = 6;
const REGRA_APROX = "≈ = item com mais de um código de barras: o DP mostrado é o maior entre os códigos. Indica tendência; não é a distribuição consolidada do item.";
const REGRA_GIRO = "Giro (velocity) = Taxa de Vendas em kg da NIQ: volume do mês ÷ DP do item, por semana e ajustado ao tamanho do mercado. Compara o ritmo de venda onde o item está presente; vale para comparar itens no mesmo mercado e o mesmo item no tempo.";
const VARIOS = "Com mais de um recorte de canal marcado, DP, DN e giro não podem ser somados: marque um só para ver a distribuição.";
/** DN, DP e giro do item no mês. Só existe para um mercado (ou um submercado) por vez: distribuição não se soma. */
const distDe = (B, mercs, p, i) => (mercs.length === 1 ? M.distItem(B, mercs[0], p, i) : null);
/** Base e mercados em uso: a principal na regional do filtro ou, com o filtro Canal, a de itens por submercado. */
function fonteItens(B, est) {
  const canal = (est.f.canal ?? []).filter(n => B.ab?.mercados[n]?.pai === est.f.mercado);
  if (!canal.length || !B.porCanal) return { Bx: B, mercs: [est.f.mercado], canal: [], rot: "" };
  return { Bx: B.porCanal, mercs: canal, canal, rot: canal.map(n => B.ab.mercados[n].rot).join(" + ") };
}
/** Contexto do recorte na base em uso (no modo canal, os mercados passam a ser os submercados escolhidos). */
function contextoEm(F, f) {
  const c = M.contexto(F.Bx, f);
  if (F.canal.length) {
    for (const G of [c.base, c.cat, c.foco]) G.mercados = F.mercs;
    c.temLY = M.temTodos(F.Bx, c.mesesLY);
  }
  return c;
}

/** Itens do foco no recorte, com variação, share, preço, DP, DN e giro.
 *  Devolve null sem base do ano anterior ou sem venda. */
export function listaItens(B, c, Gf = c.foco, mercs = [c.mercado]) {
  if (!c.temLY) return null;
  const porItem = (r, i) => i, porSeg = (r, i) => B.itemSeg[i];
  const it1 = M.agregar(B, Gf, porItem), it0 = M.agregar(B, { ...Gf, meses: c.mesesLY }, porItem);
  const seg1 = M.agregar(B, c.cat, porSeg), seg0 = M.agregar(B, { ...c.cat, meses: c.mesesLY }, porSeg);
  const totFoco = [...it1.values()].reduce((s, a) => s + a.kg, 0);
  if (totFoco <= 0) return null;
  return [...new Set([...it1.keys(), ...it0.keys()])].map(i => {
    const a1 = it1.get(i), a0 = it0.get(i), kg1 = a1?.kg ?? 0, kg0 = a0?.kg ?? 0, s = B.itemSeg[i];
    const d1 = distDe(B, mercs, c.corte, i), d0 = distDe(B, mercs, M.anoAnt(c.corte), i);
    const dp1 = d1?.dp ?? null, dp0 = d0?.dp ?? null, ddp = dp1 != null && dp0 != null ? dp1 - dp0 : null;
    const g1 = d1?.giro ?? null, g0 = d0?.giro ?? null;
    const dn1 = d1?.dn ?? null, dn0 = d0?.dn ?? null;
    const sh1 = M.razao(kg1, seg1.get(s)?.kg ?? 0), sh0 = M.razao(kg0, seg0.get(s)?.kg ?? 0);
    const pr1 = kg1 > 0 ? ((a1.kgp || 0) / kg1) * 100 : null, pr0 = kg0 > 0 ? ((a0.kgp || 0) / kg0) * 100 : null;
    return { i, nome: B.dims.item[i], seg: B.dims.seg[s], marca: B.dims.marca[B.itemMarca[i]], promo: pr1, dpromo: pr1 != null && pr0 != null ? pr1 - pr0 : null, kg1, kg0, d: kg1 - kg0, dv: M.varP(kg1, kg0),
      sh1, dsh: sh1 != null && sh0 != null ? sh1 - sh0 : null, preco: M.precoKg(a1), idx: M.indice(M.precoKg(a1), M.precoKg(seg1.get(s))),
      dp: dp1, dp0, ddp, aprox: !!B.itemMulti[i], dn: dn1, ddn: dn1 != null && dn0 != null ? dn1 - dn0 : null, giro: g1, dgiro: M.varP(g1, g0) };
  });
}
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);

export function renderItens(raiz, B, est, setUI, setF) {
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  // duas visões separadas: itens de Friboi e itens da concorrência. O filtro Fabricante / Marca restringe dentro da visão;
  // se ele só tiver marcas do outro lado (ex.: link vindo de Concorrência), a visão acompanha o filtro.
  const ehFriboi = m => B.marcaFab.get(m) === M.FOCO_PADRAO, todas = [...B.marcaFab.keys()];
  const filtroF = est.f.marca.filter(ehFriboi), filtroC = est.f.marca.filter(m => !ehFriboi(m));
  let visao = est.ui.itv === "c" ? "c" : est.ui.itv === "f" ? "f" : filtroC.length && !filtroF.length ? "c" : "f";
  if (est.f.marca.length && !(visao === "c" ? filtroC : filtroF).length) visao = visao === "c" ? "f" : "c";
  const doFiltro = visao === "c" ? filtroC : filtroF;
  const marcasVisao = doFiltro.length ? doFiltro : todas.filter(m => (visao === "c" ? !ehFriboi(m) : ehFriboi(m)));
  // filtro Canal: a base por submercado é grande e só é baixada na primeira vez que o filtro é usado aqui
  const pedeCanal = (est.f.canal ?? []).some(n => B.ab?.mercados[n]?.pai === est.f.mercado);
  if (pedeCanal && B.porCanal === undefined) {
    raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Abrindo os itens por canal…"));
    carregarCanalItens(B).then(() => { if (raiz.isConnected) setUI({}); });
    return;
  }
  const F = fonteItens(B, est), Bx = F.Bx, emCanal = F.canal.length > 0;
  const avisoCanal = pedeCanal && !emCanal ? h("p", { class: "aviso" }, "Não foi possível abrir os itens por canal. A aba mostra a regional inteira.")
    : emCanal ? h("p", { class: "aviso" }, `Recorte de canal: ${F.rot}. Volume, share, preço, promoção, DP, DN e giro dos itens são deste recorte (share sobre a categoria no mesmo recorte).${F.mercs.length > 1 ? " " + VARIOS : ""}`) : null;
  const c = contextoEm(F, { ...est.f, marca: marcasVisao });
  if (!doFiltro.length) c.focoNome = visao === "c" ? "concorrência" : "Friboi";
  const deQuem = visao === "c" && !doFiltro.length ? "da concorrência" : `da ${c.focoNome}`;
  const btVisao = h("div", { class: "barra-topo visao-itens" }, botoes(VISOES, visao,
    // filtro de marca só com marcas do outro lado: trocar de visão limpa o filtro (senão o botão não faria nada)
    v => ((v === "c" ? filtroC : filtroF).length || !est.f.marca.length ? setUI({ itv: v }) : setF({ marca: [], ui: { itv: v } }))));
  if (!c.temLY) { raiz.replaceChildren(avisoCanal ?? "", btVisao, h("div", { class: "cartao vazio" }, "Sem base do ano anterior para o período escolhido.")); return; }
  const itens = listaItens(Bx, c, c.foco, F.mercs);
  if (!itens) { raiz.replaceChildren(avisoCanal ?? "", btVisao, h("div", { class: "cartao vazio" }, "Sem venda no recorte. Ajuste ou limpe os filtros.")); return; }

  const ordem = ORDENS[est.ui.ito] ? est.ui.ito : "impacto";
  itens.sort(ordem === "queda" ? (x, y) => x.d - y.d : ordem === "alta" ? (x, y) => y.d - x.d : ordem === "volume" ? (x, y) => y.kg1 - x.kg1 : (x, y) => Math.abs(y.d) - Math.abs(x.d));

  const perA = fmt.periodo(c.meses), perL = fmt.periodo(c.mesesLY), mesA = fmt.mes(c.corte), mesL = fmt.mes(M.anoAnt(c.corte));
  const local = fmt.regiao(c.mercado) + (emCanal ? ` · ${F.rot}` : "");
  const dPct = x => (x.dv == null ? "sem base" : fmt.varPct(x.dv));
  const somaD = l => l.reduce((s, x) => s + x.d, 0);

  // ---------- ranking de contribuição em toneladas: altas em cima, quedas embaixo ----------
  const estreito = window.innerWidth < 700;
  const perdas = itens.filter(x => x.d < 0).sort((x, y) => x.d - y.d), ganhos = itens.filter(x => x.d > 0).sort((x, y) => y.d - x.d);
  const nDuplo = estreito ? 6 : 8, nUm = estreito ? 10 : 15;
  const rank = ordem === "queda" ? perdas.slice(0, nUm) : ordem === "alta" ? ganhos.slice(0, nUm) : [...ganhos.slice(0, nDuplo), ...perdas.slice(0, nDuplo).reverse()];
  const gRank = div("grafico");
  gRank.style.height = `${Math.max(rank.length, 3) * (estreito ? 36 : 27) + 46}px`;
  const cobre = (l, tot) => (tot.length ? `${l.length} de ${tot.length} (${fmt.pct((somaD(l) / somaD(tot)) * 100)} das toneladas)` : null);
  const mostrados = sinal => rank.filter(x => (sinal < 0 ? x.d < 0 : x.d > 0));
  const resumoRank = [ganhos.length && mostrados(1).length ? `Altas mostradas: ${cobre(mostrados(1), ganhos)}, soma ${fmt.deltaMedida("kg", somaD(mostrados(1)))}` : null,
    perdas.length && mostrados(-1).length ? `Quedas mostradas: ${cobre(mostrados(-1), perdas)}, soma ${fmt.deltaMedida("kg", somaD(mostrados(-1)))}` : null].filter(Boolean).join(" · ");

  // ---------- tabela: dois blocos com fundo e cabeçalho próprios (vendas, share, preço e promoção | distribuição) ----------
  const chip = (txt, d) => h("span", { class: "chip " + fmt.classeVar(d) }, txt);
  const delta = (d, casas = 0) => (d == null ? null : h("small", { class: fmt.classeVar(d, casas) }, ` ${fmt.sinal(d, casas)}`));
  const COLS = [["Vendas", `Volume em ${perA}`], ["Δ volume (t)", `${perA} menos ${perL}, em toneladas`], ["Δ volume (%)", `Sobre o volume de ${perL}. "sem base" = sem venda no período anterior`],
    ["Share categ.", `Volume do item ÷ volume da categoria dele em ${perA}; ao lado, variação em p.p. vs. ${perL}`], ["Preço R$/kg", `Valor ÷ kg em ${perA}. Em branco se o item vendeu menos de 1 t`],
    ["Índice preço", "Categoria = 100: preço do item ÷ preço ponderado da categoria dele no mesmo período × 100"],
    ["% promo", `Parte do volume do item vendida em promoção em ${perA}; ao lado, variação em p.p. vs. ${perL}`],
    ["DP", `DP do item em ${mesA}; ao lado, variação em pontos vs. ${mesL}. ${REGRA_APROX}`], ["DN", `DN do item em ${mesA} (% das lojas que têm o item); ao lado, variação em pontos vs. ${mesL}. ${REGRA_APROX.replaceAll("DP", "DN")}`],
    ["Giro", `${REGRA_GIRO} Mês de ${mesA}; ao lado, variação em % vs. ${mesL}. Em item com mais de um código de barras (≈) é calculado com o maior DP: tendência.`]];
  const semDist = F.mercs.length > 1 ? VARIOS : null;
  const N1 = 7; // colunas do primeiro bloco
  const tabela = h("table", { class: "det simples itens" },
    h("thead", {},
      h("tr", { class: "grupos" }, h("th", { class: "txt" }, ""),
        h("th", { colspan: String(N1), class: "grp" }, h("b", {}, "Vendas, share, preço e promoção"), h("span", {}, `${perA} vs. ${perL}`)),
        h("th", { colspan: "3", class: "grp grp2" }, h("b", {}, "Distribuição"), h("span", {}, `${mesA} vs. ${mesL}`))),
      h("tr", {}, h("th", { class: "txt" }, "Item"), ...COLS.map(([t, dica], k) => h("th", { title: dica, class: k === N1 ? "ini dist" : k > N1 ? "dist" : null }, t)))),
    h("tbody", {}, ...itens.map(x => h("tr", { "data-nome": `${x.nome} ${x.marca} ${nomeSeg(x.seg)}`.toUpperCase() },
      h("td", { class: "txt", title: `${x.nome} · ${nomeSeg(x.seg)}` }, h("span", { class: "ponto", style: `background:${corMarca(x.marca)}` }), x.nome),
      h("td", {}, fmt.t(x.kg1)),
      h("td", {}, chip(fmt.deltaMedida("kg", x.d), x.d)),
      h("td", { class: x.dv == null ? "sem-base" : fmt.classeVar(x.dv), title: x.dv == null ? "Sem volume no período anterior: não há base para calcular a variação em %" : null }, dPct(x)),
      h("td", {}, x.sh1 == null ? "—" : fmt.pct(x.sh1), delta(x.dsh, 1)),
      h("td", {}, x.preco == null ? "" : fmt.num(x.preco, 2)),
      h("td", {}, x.idx == null ? "" : fmt.num(x.idx, 0)),
      h("td", {}, x.promo == null ? "—" : fmt.pct(x.promo), delta(x.dpromo, 1)),
      h("td", { class: "ini dist" + (x.dp == null ? " sem-base" : ""), title: semDist ?? (x.dp == null ? `Sem registro de DP do item em ${mesA} neste mercado` : x.aprox ? REGRA_APROX : x.dp0 == null ? `Sem DP em ${mesL}: variação não disponível` : null) },
        x.dp == null ? (semDist ? "—" : "sem DP") : (x.aprox ? "≈ " : "") + fmt.num(x.dp, 0), x.dp == null ? null : delta(x.ddp, 0)),
      h("td", { class: "dist" + (x.dn == null ? " sem-base" : "") }, x.dn == null ? "—" : (x.aprox ? "≈ " : "") + fmt.num(x.dn, 0), x.dn == null ? null : delta(x.ddn, 0)),
      h("td", { class: "dist" + (x.giro == null ? " sem-base" : ""), title: semDist ?? (x.giro == null ? `Sem giro: o item não tem DP registrado em ${mesA} neste mercado` : null) },
        x.giro == null ? "—" : (x.aprox ? "≈ " : "") + fmt.num(x.giro, 2), x.giro == null || x.dgiro == null ? null : h("small", { class: fmt.classeVar(x.dgiro, 1) }, ` ${fmt.varPct(x.dgiro)}`))))));

  // busca na tabela: filtra as linhas na hora, sem redesenhar a aba (aceita mais de uma palavra, em qualquer ordem)
  const busca = h("input", { type: "search", class: "busca", placeholder: "Buscar item, marca ou categoria", "aria-label": "Buscar item na tabela" });
  const contagem = h("span", { class: "sub" }, `${itens.length} itens`);
  busca.addEventListener("input", () => {
    const termos = busca.value.toUpperCase().split(/\s+/).filter(Boolean);
    let n = 0;
    for (const tr of tabela.tBodies[0].rows) {
      const ok = termos.every(t => tr.dataset.nome.includes(t));
      tr.hidden = !ok;
      if (ok) n++;
    }
    tabela.dataset.filtro = busca.value.trim(); // a exportação leva só as linhas visíveis e diz isso no título
    contagem.textContent = termos.length ? `${n} de ${itens.length} itens` : `${itens.length} itens`;
  });

  const per = `${local} · ${perA} vs. ${perL}`;
  const ORIGENS = { overview: ["Visão geral", "recorte vindo da Visão geral"], regional: ["Regionais", "recorte vindo da matriz de Regionais"], concorrencia: ["Concorrência", "recorte vindo de Maiores avanços, em Concorrência"], categorias: ["Categorias", "recorte vindo de Categorias"] }, ORIGEM = Object.hasOwn(ORIGENS, est.ui.de) ? ORIGENS[est.ui.de] : null; // hasOwn: "de=constructor" no link não é origem
  const voltar = ORIGEM ? h("button", { type: "button", class: "btn-sec voltar" }, `← Voltar para ${ORIGEM[0]}`) : null;
  // link aberto direto (sem histórico dentro do painel): volta para a aba de origem em vez de sair do site
  voltar?.addEventListener("click", () => (est.podeVoltar ? history.back() : setF({ aba: est.ui.de })));
  const ordenar = () => botoes(ORDENS, ordem, v => setUI({ ito: v }));
  const tituloRank = ordem === "queda" ? "maiores quedas" : ordem === "alta" ? "maiores altas" : "maiores altas e maiores quedas";
  const cmp = comparador(B, est, setUI, nomeSeg, F);
  const R = recorteDe(B, est.f), tag = () => rec(emCanal ? local : R.reg, R.seg);
  raiz.replaceChildren(
    avisoCanal ?? "",
    voltar ? h("div", { class: "barra-voltar" }, voltar, h("span", { class: "sub" }, `Itens ${deQuem} · ${local}${c.segs ? " · " + [...c.segs].map(nomeSeg).join(", ") : ""} — ${ORIGEM[1]}`)) : "",
    btVisao,
    h("div", { class: "grade2" },
      h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, `Todos os itens ${deQuem}`, tag()), h("span", { class: "sub" }, per)),
        h("div", { class: "barra-topo" }, ordenar(), busca, contagem),
        h("div", { class: "tabela-wrap longa", "data-cols": "itens" }, tabela), // chave fixa das colunas ocultas: o título muda com a visão e com a marca
        h("p", { class: "nota" }, "≈ = DP, DN e giro pelo maior código de barras do item (tendência) · Giro = Taxa de Vendas em kg da NIQ: volume do mês ÷ DP, por semana e ajustado ao tamanho do mercado (compare itens dentro do mesmo mercado ou canal) · Índice preço: categoria do item = 100. Qualquer causa = [hipótese a validar com comercial/supply].")),
      cmp.el,
      h("section", { class: "cartao bloco larga" },
        h("header", {}, h("h2", {}, `SKUs ${deQuem} que mais contribuíram para a variação de volume no varejo monitorado`, tag()),
          h("span", { class: "sub" }, `${per} · ${tituloRank}, em toneladas (Δ% ao lado)`)),
        h("div", { class: "barra-topo" }, ordenar()),
        rank.length ? gRank : h("p", { class: "nota" }, "Nenhum item com variação de volume nesse critério."),
        resumoRank ? h("p", { class: "nota" }, resumoRank + ".") : null)));
  cmp.desenhar();

  if (rank.length) {
    const lim = Math.max(...rank.map(x => Math.abs(x.d)), 1), temNeg = rank.some(x => x.d < 0), temPos = rank.some(x => x.d > 0);
    grafico(gRank, {
      _exp: { serie: "Δ volume (t)", escala: 0.001, fmt: v => fmt.deltaMedida("kg", v * 1000), eixo: "SKU" },
      grid: { left: 6, right: 16, top: 6, bottom: 4, containLabel: true },
      tooltip: { trigger: "item", formatter: p => { const x = rank[p.dataIndex];
        return `<b>${esc(x.nome)}</b><br>${esc(nomeSeg(x.seg))}<br>Vendas ${perA}: ${fmt.t(x.kg1)}<br>Vendas ${perL}: ${fmt.t(x.kg0)}<br>Δ volume: ${fmt.deltaMedida("kg", x.d)} (${dPct(x)})`; } },
      xAxis: { type: "value", min: temNeg ? (temPos ? -lim : undefined) : 0, max: temPos ? (temNeg ? lim : undefined) : 0, splitNumber: estreito ? 2 : 4, axisLabel: { fontSize: 12.5, formatter: v => (v === 0 ? "0" : fmt.t(v)) } },
      yAxis: [
        { type: "category", inverse: true, data: rank.map(x => (estreito ? x.nome.replace(/ LATA/, "") : x.nome)), axisTick: { show: false }, axisLine: { show: false },
          axisLabel: { fontSize: estreito ? 11 : 12.5, color: "#3A4254", width: estreito ? 128 : 330, overflow: estreito ? "break" : "truncate", lineHeight: 13 } },
        { type: "category", inverse: true, position: "right", data: rank.map((x, k) => String(k)), axisTick: { show: false }, axisLine: { show: false },
          axisLabel: { fontSize: estreito ? 11 : 12.5, formatter: v => { const x = rank[+v]; return `{${x.d < 0 ? "n" : "p"}|${fmt.deltaMedida("kg", x.d)}}${estreito ? "\n" : "  "}{s|${dPct(x)}}`; },
            rich: { n: { color: "#C0392B", fontWeight: 600 }, p: { color: "#2E8B57", fontWeight: 600 }, s: { color: "#6B7385", fontSize: 12.5 } } } },
      ],
      series: [{ type: "bar", barMaxWidth: 15, data: rank.map(x => ({ value: x.d, itemStyle: { color: x.d < 0 ? "#C0392B" : "#2E8B57", borderRadius: x.d < 0 ? [6, 0, 0, 6] : [0, 6, 6, 0] } })),
        markLine: { silent: true, symbol: "none", lineStyle: { color: "#3A4254", width: 1 }, label: { show: false }, data: [{ xAxis: 0 }] } }],
    });
  }
}

/** Comparador de SKUs: dois ou mais itens de qualquer marca do mercado, lado a lado (volume, share, preço, promoção e distribuição)
 *  e mês a mês na métrica escolhida. Segue Regional, Mês, Período e Categoria; não segue Fabricante / Marca, Embalagem nem Item. */
function comparador(B0, est, setUI, nomeSeg, F) {
  const B = F.Bx, c = contextoEm(F, { ...est.f, marca: [], emb: [], item: "" });
  // nome sem " LATA", a não ser que isso deixe dois SKUs com o mesmo nome
  const semLata = n => n.replace(/ LATA/, ""), repete = new Set(B.dims.item.map(semLata).filter((n, i, a) => a.indexOf(n) !== i));
  const curto = n => (repete.has(semLata(n)) ? n : semLata(n));
  const porItem = (r, i) => i;
  const Gm = c.cat, vend = M.agregar(B, Gm, porItem), vend0 = c.temLY ? M.agregar(B, { ...Gm, meses: c.mesesLY }, porItem) : new Map();
  const disp = [...new Set([...vend.keys(), ...vend0.keys()])].sort((a, b) => (vend.get(b)?.kg ?? 0) - (vend.get(a)?.kg ?? 0));
  const marcaDe = i => B.dims.marca[B.itemMarca[i]], ehFriboi = i => B.marcaFab.get(marcaDe(i)) === M.FOCO_PADRAO;
  // sem escolha ainda: sugere o maior SKU de Friboi e o maior da concorrência no recorte
  const sugestao = [disp.find(ehFriboi), disp.find(i => !ehFriboi(i))].filter(i => i != null);
  // a escolha vai para a URL pelo nome do SKU (o número interno muda a cada atualização mensal); link antigo, com números, ainda abre
  const bruto = est.ui.cmp ?? "", antigo = /^\d+(\.\d+)*$/.test(bruto);
  const pedidos = bruto === "" ? sugestao : bruto === "-" ? [] : antigo ? bruto.split(".").map(Number) : bruto.split("|").map(n => B.dims.item.indexOf(n));
  const sel = [...new Set(pedidos)].filter(i => disp.includes(i)).slice(0, MAX_CMP);
  const gravar = l => setUI({ cmp: l.length ? l.map(i => B.dims.item[i]).join("|") : "-" });
  const met = MET_CMP[est.ui.cmm] ? est.ui.cmm : "kg";

  const marcas = [...new Set(disp.map(marcaDe))].sort((a, b) => (B.marcaFab.get(a) === M.FOCO_PADRAO ? 0 : 1) - (B.marcaFab.get(b) === M.FOCO_PADRAO ? 0 : 1) || a.localeCompare(b));
  // seletor com busca (a lista de SKUs é longa): botão que abre uma caixa com campo de pesquisa e os SKUs agrupados por marca
  const cheio = sel.length >= MAX_CMP, semAcento = t => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const bAdd = h("button", { type: "button", class: "cmp-add-btn", "aria-haspopup": "listbox", "aria-expanded": "false" }, cheio ? `Máximo de ${MAX_CMP} SKUs` : "+ Adicionar SKU…");
  bAdd.disabled = cheio;
  const busca = h("input", { type: "search", placeholder: "Pesquisar SKU ou marca…", "aria-label": "Pesquisar SKU", autocomplete: "off" });
  const semRes = h("p", { class: "cmp-vazio", hidden: "" }, "Nenhum SKU encontrado.");
  const grupos = marcas.map(m => {
    const ops = disp.filter(i => marcaDe(i) === m && !sel.includes(i)).map(i => {
      const o = h("button", { type: "button", role: "option", class: "cmp-op" }, h("span", {}, B.dims.item[i]), h("small", {}, fmt.t(vend.get(i)?.kg ?? 0)));
      o.dataset.txt = semAcento(`${m} ${B.dims.item[i]}`);
      o.addEventListener("click", () => { fechar(); gravar([...sel, i]); });
      return o;
    });
    return ops.length ? { cab: h("div", { class: "cmp-grp" }, m), ops } : null;
  }).filter(Boolean);
  const pop = h("div", { class: "cmp-pop", hidden: "" }, busca, h("div", { class: "cmp-lista", role: "listbox" }, ...grupos.flatMap(g => [g.cab, ...g.ops]), semRes));
  const escolher = h("div", { class: "cmp-add" }, bAdd, pop);
  const filtrar = () => {
    const termos = semAcento(busca.value).split(/\s+/).filter(Boolean);
    let n = 0;
    for (const g of grupos) { let v = 0; for (const o of g.ops) { const ok = termos.every(t => o.dataset.txt.includes(t)); o.hidden = !ok; if (ok) v++; } g.cab.hidden = !v; n += v; }
    semRes.hidden = n > 0;
  };
  const fora = e => { if (!escolher.contains(e.target)) fechar(); };
  function fechar() { pop.hidden = true; bAdd.setAttribute("aria-expanded", "false"); document.removeEventListener("mousedown", fora); }
  bAdd.addEventListener("click", () => {
    if (!pop.hidden) return fechar();
    pop.hidden = false; bAdd.setAttribute("aria-expanded", "true"); busca.value = ""; filtrar(); busca.focus();
    document.addEventListener("mousedown", fora);
  });
  busca.addEventListener("input", filtrar);
  escolher.addEventListener("keydown", e => {
    if (e.key === "Escape") { fechar(); bAdd.focus(); }
    else if (e.key === "Enter" && e.target === busca) { e.preventDefault(); pop.querySelector(".cmp-op:not([hidden])")?.click(); }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const vis = [...pop.querySelectorAll(".cmp-op:not([hidden])")], k = vis.indexOf(document.activeElement);
      e.preventDefault(); (e.key === "ArrowDown" ? vis[k + 1] ?? vis[0] : vis[k - 1] ?? busca)?.focus();
    }
  });
  // dois SKUs da mesma marca: mesma cor, o segundo em tracejado
  const vistos = new Map(), estilo = sel.map(i => { const m = marcaDe(i), n = vistos.get(m) ?? 0; vistos.set(m, n + 1); return { cor: corMarca(m), tracejado: n > 0 }; });
  const fichas = h("div", { class: "cmp-fichas" }, ...sel.map((i, k) => {
    const x = h("button", { type: "button", title: "Tirar da comparação", "aria-label": `Tirar ${B.dims.item[i]}` }, "×");
    x.addEventListener("click", () => gravar(sel.filter(j => j !== i)));
    return h("span", { class: "cmp-ficha" }, h("i", { style: `background:${estilo[k].cor}`, class: estilo[k].tracejado ? "trac" : null }), curto(B.dims.item[i]), x);
  }), escolher);

  const perA = fmt.periodo(c.meses), perL = fmt.periodo(c.mesesLY), mesA = fmt.mes(c.corte), mesL = fmt.mes(M.anoAnt(c.corte));
  const linhasT = sel.length && c.temLY ? listaItens(B, c, { ...Gm, itens: new Set(sel) }, F.mercs) ?? [] : [];
  const deItem = new Map(linhasT.map(x => [x.i, x]));
  const delta = (d, casas = 1) => (d == null ? null : h("small", { class: fmt.classeVar(d, casas) }, ` ${fmt.sinal(d, casas)}`));
  const tabela = h("table", { class: "det simples itens cmp" },
    h("thead", {},
      h("tr", { class: "grupos" }, h("th", { class: "txt" }, ""), h("th", { colspan: "6", class: "grp" }, h("b", {}, "Vendas, share, preço e promoção"), h("span", {}, `${perA} vs. ${perL}`)),
        h("th", { colspan: "3", class: "grp grp2" }, h("b", {}, "Distribuição"), h("span", {}, `${mesA} vs. ${mesL}`))),
      h("tr", {}, h("th", { class: "txt" }, "SKU"), ...["Vendas", "Δ volume (%)", "Share na categoria", "Preço (R$/kg)", "Índice de preço", "% em promoção"].map(t => h("th", {}, t)), h("th", { class: "ini dist" }, "DP"), h("th", { class: "dist" }, "DN"), h("th", { class: "dist", title: REGRA_GIRO }, "Giro"))),
    h("tbody", {}, ...sel.map((i, k) => {
      const x = deItem.get(i), d1 = distDe(B, F.mercs, c.corte, i), d0 = distDe(B, F.mercs, M.anoAnt(c.corte), i), dg = M.varP(d1?.giro ?? null, d0?.giro ?? null);
      return h("tr", {}, h("td", { class: "txt", title: `${B.dims.item[i]} · ${nomeSeg(B.dims.seg[B.itemSeg[i]])}` }, h("span", { class: "ponto", style: `background:${estilo[k].cor}` }), B.dims.item[i]),
        h("td", {}, x ? fmt.t(x.kg1) : "—"), h("td", { class: x?.dv == null ? "sem-base" : fmt.classeVar(x.dv) }, !x ? "—" : x.dv == null ? "sem base" : fmt.varPct(x.dv)),
        h("td", {}, x?.sh1 == null ? "—" : fmt.pct(x.sh1), delta(x?.dsh)), h("td", {}, x?.preco == null ? "" : fmt.num(x.preco, 2)), h("td", {}, x?.idx == null ? "" : fmt.num(x.idx, 0)),
        h("td", {}, x?.promo == null ? "—" : fmt.pct(x.promo), delta(x?.dpromo)),
        h("td", { class: "ini dist" + (d1 ? "" : " sem-base") }, d1 ? (d1.aprox ? "≈ " : "") + fmt.num(d1.dp, 0) : "sem DP", d1 && d0 ? delta(d1.dp - d0.dp, 0) : null),
        h("td", { class: "dist" + (d1 ? "" : " sem-base") }, d1 ? (d1.aprox ? "≈ " : "") + fmt.num(d1.dn, 0) : "—", d1 && d0 ? delta(d1.dn - d0.dn, 0) : null),
        h("td", { class: "dist" + (d1?.giro != null ? "" : " sem-base") }, d1?.giro != null ? (d1.aprox ? "≈ " : "") + fmt.num(d1.giro, 2) : "—", dg == null ? null : h("small", { class: fmt.classeVar(dg, 1) }, ` ${fmt.varPct(dg)}`)));
    })));

  const g = div("grafico g-reg");
  const el = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "Comparar SKUs do mercado", rec(F.canal.length ? `${fmt.regiao(c.mercado)} · ${F.rot}` : recorteDe(B0, est.f).reg, recorteDe(B0, est.f).seg)), h("span", { class: "sub" }, `${fmt.regiao(c.mercado)}${F.canal.length ? " · " + F.rot : ""} · qualquer marca · até ${MAX_CMP} SKUs${est.f.emb.length || est.f.marca.length || est.f.item.trim() ? " · não segue os filtros de marca, embalagem e item (share sobre a categoria inteira)" : ""}`)),
    fichas,
    sel.length < 2 ? h("p", { class: "dica-abre" }, bruto === "" && sel.length ? "Sugestão inicial. Adicione ou troque os SKUs para comparar." : "Escolha dois ou mais SKUs para comparar.") : bruto === "" ? h("p", { class: "dica-abre" }, "Sugestão inicial: o maior SKU de Friboi e o maior da concorrência. Troque ou adicione outros.") : null,
    sel.length ? h("div", { class: "tabela-wrap alta" }, tabela) : null,
    sel.length ? h("div", { class: "controles solta cmp-met" }, h("span", { class: "rot" }, `Mês a mês · ${janela13(B, c.corte).length} meses`), botoes(MET_CMP, met, v => setUI({ cmm: v }))) : null,
    sel.length ? g : null);
  const desenhar = () => {
    if (!sel.length) return;
    const meses = janela13(B, c.corte), G13 = { ...Gm, meses };
    const pi = M.agregar(B, { ...G13, itens: new Set(sel) }, (r, i) => `${B.dims.periodo[B.periodo[r]]}|${i}`);
    const ps = M.agregar(B, G13, (r, i) => `${B.dims.periodo[B.periodo[r]]}|${B.itemSeg[i]}`);
    const valor = (p, i) => {
      if (met === "dp" || met === "giro") return distDe(B, F.mercs, p, i)?.[met] ?? null;
      const a = pi.get(`${p}|${i}`);
      if (!a || a.kg <= 0) return null;
      return met === "share" ? M.razao(a.kg, ps.get(`${p}|${B.itemSeg[i]}`)?.kg ?? 0) : met === "preco" ? M.precoKg(a) : a.kg / 1000;
    };
    linhas(g, meses.map(fmt.mes), sel.map((i, k) => ({ nome: curto(B.dims.item[i]), cor: estilo[k].cor, tracejado: estilo[k].tracejado, largura: 2.5, dados: meses.map(p => valor(p, i)) })),
      v => fmt.num(v, met === "preco" || met === "giro" ? 2 : met === "dp" ? 0 : 1), { un: met === "share" ? "%" : met === "kg" ? " t" : "", unEixo: met === "share" ? "%" : "", zero: met !== "preco", fonte: 13.5, _exp: { titulo: `${MET_CMP[met]}, mês a mês` } });
  };
  return { el, desenhar };
}
