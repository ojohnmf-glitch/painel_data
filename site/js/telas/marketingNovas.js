// Aba oculta "Marketing" — visões incluídas em 18/12/2026 (doc 02 §0a-44), todas com a base atual (sem export novo da NIQ):
// variação de share por marca, mapa preço × volume, distribuição × giro, sortimento (TDP), promoção, mix de gramatura,
// portfólio de SKUs, desenvolvimento regional (BDI × CDI), canal e formato, sazonalidade.
// Só descreve: nenhuma leitura afirma causa. Fórmulas em metricas.js (bloco "aba Marketing").
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corMarca, COR } from "../cores.js";
import { h, botoes, cartao, div, grafico, rec } from "../ui.js";
import { linhas, agrupadas, destacar } from "../graficos.js";
import { janela13 } from "./categorias.js";

const VV = { kg: "Volume", val: "Valor" };
const cab = rots => h("thead", {}, h("tr", {}, ...rots.map((t, i) => h("th", { class: i ? null : "txt", title: Array.isArray(t) ? t[1] : null }, Array.isArray(t) ? t[0] : t))));
const cel = (txt, d, casas = 1) => h("td", { class: d === undefined ? null : fmt.classeVar(d, casas) }, txt);
const dif = (a, b) => (a != null && b != null ? a - b : null);
const traco = (v, f) => (v == null ? "—" : f(v));
const reais = v => (v == null ? "—" : "R$ " + fmt.num(v, 2));
const semUn = txt => txt.replace(" p.p.", "");
const ponto = m => h("span", { class: "ponto", style: `background:${corMarca(m)}` });
const tdMarca = m => h("td", { class: "txt" }, ponto(m), m);
const tdTxt = t => h("td", { class: "txt" }, t);
const lim = x => (Number.isFinite(x) ? x : 0);
const folga = v => Math.max((Math.max(0, lim(v.max)) - Math.min(0, lim(v.min))) * 0.25, 0.5);

/** Dispersão com cruz de referência (x0, y0) no centro e o nome de cada quadrante no canto. Eixos simétricos em torno da cruz,
 *  para o canto do gráfico ser sempre o quadrante certo. pts: [{nome, x, y, tam, cor, ref}] (ref = ponto de referência, em losango). */
function dispersao(el, pts, o) {
  pts = pts.filter(p => p.x != null && p.y != null && Number.isFinite(p.x) && Number.isFinite(p.y));
  if (!pts.length) { el.replaceChildren(h("p", { class: "vazio" }, "Sem dado no recorte.")); return; }
  const x0 = o.x0 ?? 0, y0 = o.y0 ?? 0, maxT = Math.max(...pts.map(p => p.tam ?? 0)) || 1;
  const rx = Math.max(...pts.map(p => Math.abs(p.x - x0))) * 1.25 || 1, ry = Math.max(...pts.map(p => Math.abs(p.y - y0))) * 1.25 || 1;
  // nome do quadrante quebra em linhas se não couber na metade da largura (celular)
  const larg = Math.max(70, ((el.clientWidth || el.parentElement?.clientWidth || 600) - 110) / 2);
  const canto = (txt, pos) => ({ type: "text", ...pos, z: 0, style: { text: txt, width: larg, overflow: "break", align: pos.right != null ? "right" : "left", fill: "#8A93A6", fontSize: 11.5, fontWeight: 600, lineHeight: 14 } });
  const [qd, qe, qie, qid] = o.quad;
  const xmin = o.naoNeg ? Math.max(0, x0 - rx) : x0 - rx, ymin = o.naoNeg ? Math.max(0, y0 - ry) : y0 - ry;
  const fx = (x0 - xmin) / (x0 + rx - xmin), fy = (y0 - ymin) / (y0 + ry - ymin); // posição da cruz, 0 a 1
  const esq = fx >= .3, dir = fx <= .7, baixo = fy >= .3, cima = fy <= .7;
  grafico(el, {
    _exp: { disp: true, eixo: o.eixo ?? "Marca", x: o.xNome, y: o.yNome, fx: o.fmtX, fy: o.fmtY, titulo: o.titulo },
    grid: { left: 58, right: 24, top: 26, bottom: 46 },
    tooltip: { trigger: "item", formatter: p => `<b>${p.data.name}</b><br>${o.xNome}: ${o.fmtX(p.data.value[0])}<br>${o.yNome}: ${o.fmtY(p.data.value[1])}${p.data.extra ? "<br>" + p.data.extra : ""}` },
    xAxis: { type: "value", min: +(o.naoNeg ? Math.max(0, x0 - rx) : x0 - rx).toFixed(4), max: +(x0 + rx).toFixed(4), name: o.xNome, nameLocation: "middle", nameGap: 28, nameTextStyle: { fontSize: 12.5, color: "#566074" }, axisLine: { onZero: false },
      axisLabel: { fontSize: 12, showMinLabel: false, showMaxLabel: false, formatter: v => o.eixoX(v) }, splitLine: { show: false } },
    yAxis: { type: "value", min: +(o.naoNeg ? Math.max(0, y0 - ry) : y0 - ry).toFixed(4), max: +(y0 + ry).toFixed(4), name: o.yNome, nameLocation: "middle", nameGap: 44, nameTextStyle: { fontSize: 12.5, color: "#566074" }, axisLine: { onZero: false },
      axisLabel: { fontSize: 12, showMinLabel: false, showMaxLabel: false, formatter: v => o.eixoY(v) }, splitLine: { show: false } },
    // com eixo preso em 0 (naoNeg) a cruz pode ficar perto da borda: quadrante estreito demais não leva nome, para não cobrir os pontos
    graphic: [
      dir && cima && canto(qd, { right: 30, top: 30 }), esq && cima && canto(qe, { left: 66, top: 30 }),
      esq && baixo && canto(qie, { left: 66, bottom: 52 }), dir && baixo && canto(qid, { right: 30, bottom: 52 })].filter(Boolean),
    series: [{ type: "scatter",
      data: pts.map(p => ({ name: p.nome, value: [p.x, p.y], extra: p.extra, symbol: p.ref ? "diamond" : "circle", symbolSize: p.ref ? 16 : 12 + 30 * Math.sqrt(Math.max(p.tam ?? 0, 0) / maxT),
        itemStyle: { color: p.cor, opacity: p.ref ? 1 : 0.82, borderColor: "#fff", borderWidth: 1.5 } })),
      label: { show: !o.semRotulo, position: "right", fontSize: 12.5, fontWeight: 600, color: "#1D2433", textBorderColor: "#fff", textBorderWidth: 3, formatter: p => p.data.name },
      labelLayout: { hideOverlap: true, moveOverlap: "shiftY" },
      markLine: { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "#9AA3B2", type: "dashed", width: 1 }, data: [{ xAxis: x0 }, { yAxis: y0 }] } }],
  });
}

/** Barras horizontais com sinal (uma por linha, cor própria), rótulo formatado. */
function barrasSinal(el, barras, o) {
  if (!barras.length) { el.replaceChildren(h("p", { class: "vazio" }, "Sem dado no recorte.")); return; }
  el.style.height = `${barras.length * 30 + 30}px`;
  grafico(el, {
    _exp: { serie: o.serie, fmt: o.fmt, eixo: o.eixo ?? "Marca" },
    grid: { left: 6, right: 6, top: 4, bottom: 4, containLabel: true },
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => o.fmt(v) },
    xAxis: { type: "value", show: false, min: v => Math.min(0, lim(v.min)) - folga(v), max: v => Math.max(0, lim(v.max)) + folga(v) },
    yAxis: { type: "category", inverse: true, data: barras.map(b => b.rot), axisTick: { show: false }, axisLine: { show: false }, axisLabel: { fontSize: 12.5 } },
    series: [{ type: "bar", barMaxWidth: 16,
      data: barras.map(b => ({ value: +b.v.toFixed(o.casas ?? 2), itemStyle: { color: b.cor, borderRadius: b.v < 0 ? [4, 0, 0, 4] : [0, 4, 4, 0] }, label: { position: b.v < 0 ? "left" : "right" } })),
      label: { show: true, fontSize: 14, fontWeight: 600, formatter: p => o.rot(p.value) },
      markLine: { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "#9AA3B2", type: "solid", width: 1 }, data: [{ xAxis: 0 }] } }],
  });
}

/** Monta as visões novas. x = contexto já calculado pela aba (marketing.js). Devolve os cartões por seção e a função que desenha os gráficos. */
export function visoesNovas(B, est, setUI, x) {
  const { c, cAll, G, cat, nome, marcas, m1, m0, t1, t0, tag, onde, per, perLY, mes1, mes0, rMes, ehFoco, porMarca, regs, R } = x;
  const desenhos = [];
  const temLY = c.temLY;
  const semLY = () => h("p", { class: "vazio" }, "Sem base do ano anterior.");

  // ---------- A) variação de share por marca (ganhos e perdas, p.p.) ----------
  const ms = est.ui.mks === "val" ? "val" : "kg";
  const linhasSh = temLY ? [...new Set([...marcas, ...[...m0].filter(([, a]) => a.kg >= 1000).map(z => z[0])])].map(m => {
    const s1 = M.razao(m1.get(m)?.[ms] ?? 0, t1[ms]), s0 = M.razao(m0.get(m)?.[ms] ?? 0, t0[ms]);
    return { m, s1, s0, d: dif(s1, s0) };
  }).filter(l => l.d != null) : [];
  const outS1 = 100 - linhasSh.reduce((s, l) => s + l.s1, 0), outS0 = 100 - linhasSh.reduce((s, l) => s + l.s0, 0);
  const gShare = div("grafico");
  const cShare = h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, "Ganhos e perdas de share por marca (p.p.)", tag()), botoes(VV, ms, v => setUI({ mks: v }))),
    h("div", { class: "sub solta" }, `${onde} · ${per} vs. ${perLY} · share ${ms === "val" ? "valor" : "volume"} · entre parênteses, o share atual · as barras somam zero`),
    temLY ? gShare : semLY());
  if (temLY) desenhos.push(() => {
    const barras = [...linhasSh.map(l => ({ rot: `${l.m} (${fmt.pct(l.s1)})`, v: l.d, cor: corMarca(l.m) })), { rot: `Outras marcas (${fmt.pct(Math.max(outS1, 0))})`, v: outS1 - outS0, cor: COR.neutro }]
      .filter(b => Math.abs(b.v) >= 0.05).sort((a, b) => b.v - a.v);
    barrasSinal(gShare, barras, { serie: "Δ share (p.p.)", fmt: v => fmt.pp(v), rot: v => fmt.sinal(v), casas: 2 });
  });

  // ---------- B) mapa preço × volume (Δ% contra o ano anterior, referência = a categoria) ----------
  const gPV = div("grafico g-disp");
  const pvCat = temLY ? { x: M.varP(M.precoKg(t1), M.precoKg(t0)), y: M.varP(t1.kg, t0.kg) } : null;
  const ptsPV = temLY ? marcas.map(m => {
    const a1 = m1.get(m), a0 = m0.get(m), p = M.varP(M.precoKg(a1), M.precoKg(a0)), v = M.varP(a1?.kg ?? 0, a0?.kg ?? 0);
    return { nome: m, x: p, y: v, tam: a1?.kg ?? 0, cor: corMarca(m), extra: `Volume: ${fmt.t(a1?.kg ?? 0)} · preço ${reais(M.precoKg(a1))}/kg` };
  }) : [];
  const forasPV = ptsPV.filter(p => p.x == null || p.y == null).map(p => p.nome);
  const cPV = h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, "Mapa preço × volume", tag()), h("span", { class: "sub" }, `${onde} · ${per} vs. ${perLY} · bolha = volume atual`)),
    temLY ? gPV : semLY(),
    h("p", { class: "nota" }, `Cruz tracejada = a categoria (Δ preço ${traco(pvCat?.x, fmt.varPct)}, Δ volume ${traco(pvCat?.y, fmt.varPct)}). `,
      "Preço = valor ÷ volume, todas as gramaturas: mistura preço e mix. Movimentos associados, sem prova de causa.",
      forasPV.length ? ` Fora do mapa por ter menos de 1 t em um dos períodos: ${forasPV.join(", ")}.` : ""));
  if (temLY) desenhos.push(() => dispersao(gPV, [...ptsPV, { nome: `${nome(cat)} (categoria)`, x: pvCat.x, y: pvCat.y, cor: COR.anoAtual, ref: true }], {
    xNome: "Δ preço R$/kg (%)", yNome: "Δ volume (%)", fmtX: fmt.varPct, fmtY: fmt.varPct, eixoX: v => fmt.num(v, 0) + "%", eixoY: v => fmt.num(v, 0) + "%",
    x0: pvCat.x ?? 0, y0: pvCat.y ?? 0,
    quad: ["Preço e volume acima da categoria", "Preço abaixo, volume acima", "Preço e volume abaixo", "Preço acima, volume abaixo"] }));

  // ---------- C) distribuição × giro (quadrante do check): Δ DP × Δ% venda por ponto de DP ----------
  const a1m = M.agregar(B, { ...G, meses: [mes1] }, porMarca), a0m = M.agregar(B, { ...G, meses: [mes0] }, porMarca);
  const gDG = div("grafico g-disp");
  const ptsDG = marcas.map(m => {
    const d1 = M.distMarca(B, c.mercado, mes1, m, cat), d0 = M.distMarca(B, c.mercado, mes0, m, cat);
    const g1 = M.vendaPorDP(a1m.get(m)?.kg, d1), g0 = M.vendaPorDP(a0m.get(m)?.kg, d0);
    return { nome: m, x: d1 && d0 && d1.dp >= 1 && d0.dp >= 1 ? d1.dp - d0.dp : null, y: M.varP(g1, g0), tam: a1m.get(m)?.kg ?? 0, cor: corMarca(m),
      extra: `DP ${traco(d0?.dp, v => fmt.num(v, 0))} → ${traco(d1?.dp, v => fmt.num(v, 0))} · ${traco(g1, v => fmt.num(v, 0))} kg por ponto` };
  });
  const forasDG = ptsDG.filter(p => p.x == null || p.y == null).map(p => p.nome);
  const cDG = h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, "Distribuição × giro", tag()), h("span", { class: "sub" }, `${onde} · ${rMes} · bolha = volume do mês`)),
    gDG,
    h("p", { class: "nota" }, "Eixo x = variação da DP em pontos; eixo y = variação do volume por ponto de DP. Quadrantes do check (distribuição × giro). ",
      "Em base scanner a DP também cai quando o item não vende: leia os dois eixos juntos.",
      forasDG.length ? ` Fora do mapa (menos de 1 ponto de DP em um dos meses): ${forasDG.join(", ")}.` : ""));
  if (!B.idx.periodo.has(mes0)) gDG.replaceChildren(h("p", { class: "vazio" }, `Sem ${fmt.mes(mes0)} na base: não há variação para comparar.`));
  else desenhos.push(() => dispersao(gDG, ptsDG, {
    xNome: "Δ DP (pontos)", yNome: "Δ venda por ponto de DP (%)", fmtX: v => fmt.sinal(v, 1), fmtY: fmt.varPct, eixoX: v => fmt.num(v, 0), eixoY: v => fmt.num(v, 0) + "%",
    quad: ["Ganha DP e giro", "Perde DP, ganha giro", "Perde DP e giro", "Ganha DP, perde giro"] }));

  // ---------- D) sortimento: TDP, itens por loja (TDP ÷ DP) e volume por ponto de TDP ----------
  const meses13 = janela13(B, c.corte), xs = meses13.map(fmt.mes);
  const tdpMes = M.agregar(B, { ...G, meses: meses13 }, (r, i) => `${B.dims.periodo[B.periodo[r]]}|${B.dims.marca[B.itemMarca[i]]}`);
  const skus = (p, m) => { const s = new Set(); const pi = B.idx.periodo.get(p), mi = B.idx.mercado.get(c.mercado), si = B.idx.seg.get(cat), bi = B.idx.marca.get(m);
    for (let r = 0; r < B.n; r++) if (B.periodo[r] === pi && B.mercado[r] === mi && B.kg[r] > 0) { const i = B.item[r]; if (B.itemSeg[i] === si && B.itemMarca[i] === bi) s.add(i); } return s.size; };
  const temTDP = !!B.tdp;
  const linhasSort = marcas.map(m => {
    const a1 = tdpMes.get(`${mes1}|${m}`), a0 = tdpMes.get(`${mes0}|${m}`); // mes0 = 12 meses antes do corte: está na janela de 13
    const d1 = M.distMarca(B, c.mercado, mes1, m, cat), d0 = M.distMarca(B, c.mercado, mes0, m, cat);
    const ip1 = M.itensPorLoja(a1?.tdp, d1), ip0 = M.itensPorLoja(a0?.tdp, d0), v1 = M.vendaPorTDP(a1?.kg, a1?.tdp), v0 = M.vendaPorTDP(a0?.kg, a0?.tdp);
    return { m, n1: skus(mes1, m), n0: B.idx.periodo.has(mes0) ? skus(mes0, m) : null, tdp1: a1?.tdp || null, tdp0: a0?.tdp || null, ip1, ip0, v1, v0 };
  });
  const tabSort = h("table", { class: "det simples resumo maior" },
    cab(["Marca", ["SKUs com venda", `Itens com venda em ${fmt.mes(mes1)} (entre parênteses, em ${fmt.mes(mes0)})`], ["TDP", "Total Distribution Points: soma da DP de todos os itens da marca na categoria"], "Δ TDP",
      ["Itens por loja", "TDP ÷ DP: quantos itens da marca a loja (ponderada) vende, em média. Fato NIQ \"Avg No. Items Sold Wghtd Dist\""], "Δ",
      ["kg por ponto de TDP", "Volume do mês ÷ TDP do mês"], "Δ %"]),
    h("tbody", {}, ...linhasSort.map(l => {
      const dT = dif(l.tdp1, l.tdp0), dI = dif(l.ip1, l.ip0), dV = M.varP(l.v1, l.v0);
      return h("tr", {}, tdMarca(l.m), h("td", {}, String(l.n1), l.n0 == null ? "" : h("small", {}, ` (${l.n0})`)),
        cel(traco(l.tdp1, v => fmt.num(v, v < 10 ? 1 : 0))), cel(traco(dT, v => fmt.sinal(v, Math.abs(v) < 10 ? 1 : 0)), dT, 0),
        cel(traco(l.ip1, v => fmt.num(v, 1))), cel(traco(dI, v => fmt.sinal(v, 1)), dI), cel(traco(l.v1, v => fmt.num(v, 0) + " kg")), cel(traco(dV, fmt.varPct), dV));
    })));
  const gItens = div("grafico g-reg");
  const cSortTab = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "Sortimento na loja: TDP e itens por loja", tag()), h("span", { class: "sub" }, `${onde} · ${rMes}`)),
    temTDP ? h("div", { class: "tabela-wrap alta" }, tabSort) : h("p", { class: "vazio" }, "A base publicada não traz o TDP. Rode preparar_dados.py de novo."),
    h("p", { class: "nota" }, "TDP = soma da DP de cada item (mede alcance e profundidade ao mesmo tempo). Itens por loja = TDP ÷ DP da marca: sobe quando a loja que já vende a marca passa a vender mais itens dela. ",
      "DP de marca do export marca × segmento; TDP somado dos itens. Em branco com menos de 1 ponto. Mês inteiro (mês de 5 semanas soma mais que mês de 4)."));
  const cSortG = cartao(["Itens por loja (TDP ÷ DP)", tag()], `${onde} · ${meses13.length} meses`, gItens);
  if (temTDP) desenhos.push(() => linhas(gItens, xs, destacar(marcas.slice(0, 6).map(m => ({ nome: m, cor: corMarca(m), largura: ehFoco(m) ? 3 : 2, tracejado: !ehFoco(m),
    dados: meses13.map(p => M.itensPorLoja(tdpMes.get(`${p}|${m}`)?.tdp, M.distMarca(B, c.mercado, p, m, cat))) })).filter(s => s.dados.some(v => v != null)), ehFoco), v => fmt.num(v, 1), { un: "" }));
  else gItens.replaceChildren(h("p", { class: "vazio" }, "Sem TDP na base."));

  // ---------- E) promoção: intensidade e preço em promoção vs. fora dela ----------
  const f1 = M.total(M.agregar(B, c.foco)), f0 = temLY ? M.total(M.agregar(B, { ...c.foco, meses: c.mesesLY })) : null;
  const linhaPromo = (rot, a1, a0, cls, m) => {
    const p1 = M.pctPromo(a1), p0 = temLY ? M.pctPromo(a0) : null, pp = M.precoPromo(a1), ps = M.precoSemPromo(a1), ps0 = temLY ? M.precoSemPromo(a0) : null;
    const gap = M.varP(pp, ps), dps = M.varP(ps, ps0), dP = dif(p1, p0);
    // sem verde/vermelho: mais ou menos promoção, preço maior ou menor, não é bom nem ruim por si (igual ao gap de preço)
    return h("tr", { class: cls }, m ? tdMarca(m) : tdTxt(rot), cel(traco(p1, fmt.pct)), cel(traco(dP, v => semUn(fmt.pp(v)))),
      cel(reais(pp)), cel(reais(ps)), h("td", {}, traco(gap, fmt.varPct)), cel(traco(dps, fmt.varPct)));
  };
  const tabPromo = h("table", { class: "det simples resumo maior" },
    cab(["Marca", ["% vol. em promoção", "Volume vendido em qualquer promoção ÷ volume total (fato NIQ \"% EQ Any Promo\", em kg)"], "Δ p.p.",
      ["Preço em promoção", "Valor em promoção ÷ volume em promoção (R$/kg)"], ["Preço fora de promoção", "(Valor − valor em promoção) ÷ (volume − volume em promoção), R$/kg"],
      ["Promoção vs. fora", "Quanto o R$/kg em promoção fica abaixo (ou acima) do R$/kg fora de promoção. Conta do painel, não é fato NIQ"], ["Δ preço fora de promoção", "Variação do R$/kg fora de promoção contra o ano anterior"]]),
    h("tbody", {}, c.focoMarcas.size > 1 ? linhaPromo(`${c.focoNome} (total)`, f1, f0, "total") : null,
      ...marcas.map(m => linhaPromo(m, m1.get(m), m0.get(m), null, m)), linhaPromo(`${nome(cat)} (categoria)`, t1, t0, "total")));
  const gPromo = div("grafico");
  const cPromo = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "Promoção: quanto se vende em promoção e a que preço", tag()), h("span", { class: "sub" }, `${onde} · ${per}${temLY ? ` vs. ${perLY}` : ""}`)),
    h("div", { class: "tabela-wrap alta" }, tabPromo), h("div", { class: "sub solta mk-entre" }, "Preço R$/kg fora de promoção e em promoção, por marca"), gPromo,
    h("p", { class: "nota" }, "Promoção = qualquer tipo registrado pela NIQ (preço reduzido, display, encarte). Preço em branco com menos de 1 t vendida em promoção ou fora dela. ",
      "Todas as gramaturas somadas: a diferença mistura desconto e mix de embalagem."));
  desenhos.push(() => {
    const ms_ = marcas.filter(m => M.precoSemPromo(m1.get(m)) != null || M.precoPromo(m1.get(m)) != null);
    gPromo.style.height = "300px";
    agrupadas(gPromo, ms_, [{ nome: "Fora de promoção", cor: COR.anoAtual, dados: ms_.map(m => M.precoSemPromo(m1.get(m))) },
      { nome: "Em promoção", cor: "#7FA8F5", dados: ms_.map(m => M.precoPromo(m1.get(m))) }], v => fmt.num(v, 2), { un: " R$/kg", vertical: false, _exp: { eixo: "Marca", fmt: v => reais(v), titulo: "Preço fora de promoção × em promoção (R$/kg)" } });
  });

  // ---------- F) mix de gramatura: categoria × foco ----------
  const porEmb = (r, i) => B.dims.emb[B.itemEmb[i]];
  const e1 = M.agregar(B, G, porEmb), e0 = temLY ? M.agregar(B, { ...G, meses: c.mesesLY }, porEmb) : new Map();
  const fe1 = M.agregar(B, c.foco, porEmb), fe0 = temLY ? M.agregar(B, { ...c.foco, meses: c.mesesLY }, porEmb) : new Map();
  const embs = [...e1].filter(([, a]) => a.kg >= 1000).sort((a, b) => b[1].kg - a[1].kg).map(z => z[0]);
  const linhasEmb = embs.map(e => {
    const pc = M.razao(e1.get(e).kg, t1.kg), pf = M.razao(fe1.get(e)?.kg ?? 0, f1.kg), sh1 = M.razao(fe1.get(e)?.kg ?? 0, e1.get(e).kg);
    const sh0 = temLY && (e0.get(e)?.kg ?? 0) > 0 ? M.razao(fe0.get(e)?.kg ?? 0, e0.get(e).kg) : null;
    const prc = M.precoKg(e1.get(e)), prf = M.precoKg(fe1.get(e));
    return { e, pc, pf, ix: f1.kg > 0 && pc > 0 ? (pf / pc) * 100 : null, sh1, ds: dif(sh1, sh0), prc, prf, ixp: M.indice(prf, prc) };
  });
  const fn = c.focoNome;
  const embFora = [...e1].filter(([, a]) => a.kg > 0 && a.kg < 1000).length;
  // preço por kg muito abaixo do da categoria na mesma categoria: em geral unidade diferente no export (caixa contada como unidade)
  const pcCat = M.precoKg(t1), embEstranha = linhasEmb.filter(l => l.prc != null && pcCat && l.prc < pcCat * 0.5).map(l => l.e);
  const tabEmb = h("table", { class: "det simples resumo" },
    cab(["Gramatura", ["Peso na categoria", "Volume da gramatura ÷ volume da categoria"], [`Peso em ${fn}`, `Volume da gramatura ÷ volume de ${fn} na categoria`],
      ["Índice", `Peso em ${fn} ÷ peso na categoria × 100. Acima de 100: ${fn} tem mais da gramatura do que a categoria`], [`Share ${fn}`, `${fn} ÷ categoria, só nesta gramatura (volume)`], "Δ p.p.",
      ["Preço categoria", "R$/kg da gramatura na categoria"], [`Preço ${fn}`, `R$/kg de ${fn} na gramatura`], ["Índice preço", "Categoria = 100, na mesma gramatura"]]),
    h("tbody", {}, ...linhasEmb.map(l => h("tr", {}, tdTxt(l.e), cel(fmt.pct(l.pc)), cel(fmt.pct(l.pf)), cel(traco(l.ix, v => fmt.num(v, 0))), cel(fmt.pct(l.sh1)),
      cel(traco(l.ds, v => semUn(fmt.pp(v))), l.ds), cel(reais(l.prc)), cel(reais(l.prf)), cel(traco(l.ixp, v => fmt.num(v, 0)))))));
  const gEmb = div("grafico");
  const cEmb = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, `Mix de gramatura: categoria × ${fn}`, tag()), h("span", { class: "sub" }, `${onde} · ${per} · volume`)),
    f1.kg > 0 ? [h("div", { class: "tabela-wrap alta" }, tabEmb), h("div", { class: "sub solta mk-entre" }, "Peso de cada gramatura no volume (%)"), gEmb]
      : h("p", { class: "vazio" }, `${fn} sem venda na categoria no recorte.`),
    h("p", { class: "nota" }, "Gramatura = peso da embalagem no export (PESO/VOLUMEN). Preço por gramatura não mistura mix de embalagem; em branco com menos de 1 t.",
      embFora ? ` ${embFora === 1 ? "1 gramatura com" : embFora + " gramaturas com"} menos de 1 t no recorte fica${embFora === 1 ? "" : "m"} fora.` : "",
      embEstranha.length ? h("b", {}, ` Atenção: ${embEstranha.join(", ")} com R$/kg menos da metade do da categoria; provável unidade diferente no export da NIQ [a validar com a NIQ].`) : ""));
  if (f1.kg > 0) desenhos.push(() => {
    gEmb.style.height = `${Math.max(260, embs.length * 34 + 40)}px`;
    grafico(gEmb, {
      _exp: { fmt: v => fmt.pct(v), eixo: "Gramatura", titulo: "Peso de cada gramatura no volume (%)" },
      grid: { left: 6, right: 40, top: 26, bottom: 4, containLabel: true },
      legend: { top: 0, itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 12.5 } },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => fmt.pct(v) },
      xAxis: { type: "value", show: false },
      yAxis: { type: "category", inverse: true, data: embs, axisTick: { show: false }, axisLine: { show: false }, axisLabel: { fontSize: 12.5 } },
      series: [{ n: "Categoria", cor: COR.mercado, k: "pc" }, { n: fn, cor: c.corFoco, k: "pf" }].map(s => ({ name: s.n, type: "bar", barMaxWidth: 12, itemStyle: { color: s.cor, borderRadius: [0, 4, 4, 0] },
        data: linhasEmb.map(l => +l[s.k].toFixed(1)), label: { show: true, position: "right", fontSize: 12.5, formatter: p => fmt.pct(p.value) } })),
    });
  });

  // ---------- G) portfólio de SKUs: SKUs ativos, novos, que saíram, concentração ----------
  const porItem = (r, i) => i;
  const i1 = M.agregar(B, G, porItem), i0 = temLY ? M.agregar(B, { ...G, meses: c.mesesLY }, porItem) : new Map();
  const portf = (rot, filtro, cls, m) => {
    const it1 = [...i1].filter(([i, a]) => filtro(i) && a.kg > 0), it0 = [...i0].filter(([i, a]) => filtro(i) && a.kg > 0);
    const kg = it1.reduce((s, [, a]) => s + a.kg, 0), ant = new Set(it0.map(z => z[0])), atu = new Set(it1.map(z => z[0]));
    const novos = temLY ? it1.filter(([i]) => !ant.has(i)) : [], sairam = temLY ? it0.filter(([i]) => !atu.has(i)) : [];
    const kgN = novos.reduce((s, [, a]) => s + a.kg, 0);
    return h("tr", { class: cls }, m ? tdMarca(m) : tdTxt(rot), h("td", {}, String(it1.length)), h("td", {}, temLY ? String(novos.length) : "—"), h("td", {}, temLY ? String(sairam.length) : "—"),
      h("td", {}, temLY && kg > 0 ? fmt.pct((kgN / kg) * 100) : "—"), h("td", {}, it1.length ? fmt.t(kg / it1.length) : "—"), h("td", {}, traco(M.itensAte(it1.map(([, a]) => a.kg)), String)));
  };
  const ehDe = ms_ => { const ks = new Set(ms_.map(m => B.idx.marca.get(m))); return i => ks.has(B.itemMarca[i]); };
  const tabSku = h("table", { class: "det simples resumo" },
    cab(["Marca", ["SKUs com venda", "Itens com venda no período"], ["Novos", "Com venda no período e sem venda no mesmo período do ano anterior"], ["Saíram", "Com venda no ano anterior e sem venda no período"],
      ["% do volume em novos", "Volume dos itens novos ÷ volume da marca"], ["Volume por SKU", "Volume ÷ SKUs com venda"], ["SKUs p/ 80%", "Quantos itens, dos maiores para os menores, fazem 80% do volume"]]),
    h("tbody", {}, c.focoMarcas.size > 1 ? portf(`${fn} (total)`, ehDe([...c.focoMarcas]), "total") : null,
      ...marcas.map(m => portf(m, ehDe([m]), null, m)), portf(`${nome(cat)} (categoria)`, () => true, "total")));
  const gSku = div("grafico");
  const focoIt = [...i1].filter(([i, a]) => c.focoMarcas.has(B.dims.marca[B.itemMarca[i]]) && a.kg > 0).sort((a, b) => b[1].kg - a[1].kg);
  const cSku = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "Portfólio de SKUs: concentração, novos e saídas", tag()), h("span", { class: "sub" }, `${onde} · ${per}${temLY ? ` vs. ${perLY}` : ""} · volume`)),
    h("div", { class: "tabela-wrap alta" }, tabSku), h("div", { class: "sub solta mk-entre" }, `Os 15 maiores SKUs de ${fn}: % do volume de ${fn} na categoria · % acumulado`), gSku,
    h("p", { class: "nota" }, "Item = descrição do export NIQ. Troca de descrição ou de código pela NIQ aparece como item novo e item que saiu. ",
      "Item novo inclui relançamento e item que voltou a vender. Concentração alta = poucos SKUs carregam a marca."));
  desenhos.push(() => {
    const top = focoIt.slice(0, 15), tot = focoIt.reduce((s, [, a]) => s + a.kg, 0);
    if (!top.length || !(tot > 0)) { gSku.replaceChildren(h("p", { class: "vazio" }, "Sem venda no recorte.")); return; }
    let acc = 0;
    const lin = top.map(([i, a]) => { acc += a.kg; return { rot: B.dims.item[i], v: (a.kg / tot) * 100, acc: (acc / tot) * 100, cor: corMarca(B.dims.marca[B.itemMarca[i]]) }; });
    gSku.style.height = `${lin.length * 28 + 20}px`;
    grafico(gSku, {
      _exp: { serie: `% do volume de ${fn}`, fmt: v => fmt.pct(v), eixo: "SKU", titulo: `15 maiores SKUs de ${fn}` },
      grid: { left: 6, right: 92, top: 4, bottom: 4, containLabel: true },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, formatter: ps => { const l = lin[ps[0].dataIndex]; return `<b>${l.rot}</b><br>${fmt.pct(l.v)} do volume · acumulado ${fmt.pct(l.acc)}`; } },
      xAxis: { type: "value", show: false },
      yAxis: { type: "category", inverse: true, data: lin.map(l => l.rot), axisTick: { show: false }, axisLine: { show: false }, axisLabel: { fontSize: 11.5, width: 230, overflow: "truncate" } },
      series: [{ type: "bar", barMaxWidth: 14, data: lin.map(l => ({ value: +l.v.toFixed(1), itemStyle: { color: l.cor, borderRadius: [0, 4, 4, 0] } })),
        label: { show: true, position: "right", fontSize: 12, formatter: p => `${fmt.pct(p.value)} · ${fmt.num(lin[p.dataIndex].acc, 0)}%` } }],
    });
  });

  // ---------- H) desenvolvimento regional: CDI × BDI ----------
  const r7 = regs.filter(r => r !== "T.BR");
  const porReg = r => B.dims.mercado[B.mercado[r]];
  const base7 = M.agregar(B, { ...cAll.cat, mercados: r7 }, porReg), cat7 = M.agregar(B, { ...G, mercados: r7 }, porReg), foco7 = M.agregar(B, { ...c.foco, mercados: r7 }, porReg);
  const cat70 = temLY ? M.agregar(B, { ...G, mercados: r7, meses: c.mesesLY }, porReg) : new Map(), foco70 = temLY ? M.agregar(B, { ...c.foco, mercados: r7, meses: c.mesesLY }, porReg) : new Map();
  const soma = mp => [...mp.values()].reduce((s, a) => s + a.kg, 0);
  const TB = soma(base7), TC = soma(cat7), TF = soma(foco7), brCat = M.total(M.agregar(B, { ...G, mercados: ["T.BR"] })).kg, cobR7 = brCat > 0 ? (TC / brCat) * 100 : null;
  const linhasD = r7.map(r => {
    const b = base7.get(r)?.kg ?? 0, k = cat7.get(r)?.kg ?? 0, f = foco7.get(r)?.kg ?? 0;
    const sh1 = M.razao(f, k), sh0 = temLY ? M.razao(foco70.get(r)?.kg ?? 0, cat70.get(r)?.kg ?? 0) : null;
    return { r, pb: M.razao(b, TB), pk: M.razao(k, TC), pf: M.razao(f, TF), cdi: M.indiceDesenv(k, TC, b, TB), bdi: M.indiceDesenv(f, TF, b, TB), sh1, ds: dif(sh1, sh0),
      dk: temLY ? M.varP(k, cat70.get(r)?.kg ?? 0) : null, k };
  });
  const segsTxt = R => R ?? "todas as categorias";
  const tabD = h("table", { class: "det simples resumo" },
    cab(["Regional", ["Peso no total", `Peso da regional no volume de ${segsTxt(R.seg)} (soma das 7 regionais)`], [`Peso em ${nome(cat)}`, "Peso da regional no volume da categoria"],
      ["CDI", "Índice de desenvolvimento da categoria = peso na categoria ÷ peso no total × 100"], [`Peso em ${fn}`, `Peso da regional no volume de ${fn} na categoria`],
      ["BDI", `Índice de desenvolvimento da marca = peso em ${fn} ÷ peso no total × 100`], [`Share ${fn}`, "Share volume na categoria, na regional"], "Δ p.p.", ["Δ % categoria", "Crescimento do volume da categoria na regional"]]),
    h("tbody", {}, ...linhasD.map(l => h("tr", { class: l.r === c.mercado ? "sel" : null }, tdTxt(fmt.regiao(l.r)), cel(fmt.pct(l.pb)), cel(fmt.pct(l.pk)), cel(traco(l.cdi, v => fmt.num(v, 0))),
      cel(fmt.pct(l.pf)), cel(traco(l.bdi, v => fmt.num(v, 0))), cel(fmt.pct(l.sh1)), cel(traco(l.ds, v => semUn(fmt.pp(v))), l.ds), cel(traco(l.dk, fmt.varPct), l.dk)))));
  const gD = div("grafico g-disp");
  const cD = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, `Desenvolvimento regional: categoria (CDI) × ${fn} (BDI)`, rec(nome(cat))), h("span", { class: "sub" }, `7 regionais · ${per} · volume`)),
    TF > 0 ? [h("div", { class: "tabela-wrap alta" }, tabD), h("div", { class: "sub solta mk-entre" }, "CDI × BDI (100 = média das 7 regionais) · bolha = volume da categoria"), gD]
      : h("p", { class: "vazio" }, `${fn} sem venda na categoria nas regionais.`),
    h("p", { class: "nota" }, `Sem população na base, o tamanho de referência de cada regional é o volume de ${segsTxt(R.seg)} nela (adaptação do BDI/CDI clássico, que usa venda per capita). `,
      "Pesos sobre a soma das 7 regionais (o Brasil inclui o Norte, que não é lido por região). CDI acima de 100 = a categoria pesa mais na regional do que no total; BDI acima de 100 = a marca pesa mais. ",
      "BDI abaixo do CDI = a marca ocupa menos do que a categoria oferece na regional. Leitura de tamanho, não meta.",
      cobR7 != null && cobR7 < 60 ? h("b", {}, ` Em ${nome(cat)}, as 7 regionais somam só ${fmt.pct(cobR7)} do volume do Brasil: esta leitura cobre uma parte pequena da categoria.`) : ""));
  if (TF > 0) desenhos.push(() => dispersao(gD, linhasD.map(l => ({ nome: fmt.regiao(l.r), x: l.cdi, y: l.bdi, tam: l.k, cor: c.corFoco, extra: `Share ${fn}: ${fmt.pct(l.sh1)}` })), {
    titulo: "CDI × BDI", eixo: "Regional", xNome: "CDI (categoria)", yNome: `BDI (${fn})`, fmtX: v => fmt.num(v, 0), fmtY: v => fmt.num(v, 0), eixoX: v => fmt.num(v, 0), eixoY: v => fmt.num(v, 0), x0: 100, y0: 100, naoNeg: true,
    quad: ["Categoria e marca fortes", "Marca forte, categoria fraca", "Categoria e marca fracas", "Categoria forte, marca abaixo"] }));

  // ---------- I) canal e formato (abertura das regionais): share do foco ----------
  const mn = est.ui.mkn === "val" ? "val" : "kg";
  const AB = B.ab;
  const COLS = ["Autosserviço", "Cash & carry", "Hipermercado", "Supermercado grande", "Supermercado pequeno"];
  let cCanal;
  if (!AB) cCanal = h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, "Share por canal e formato de loja", tag())), h("p", { class: "vazio" }, "A base publicada não traz a abertura das regionais."));
  else {
    const subm = (pai, rot) => Object.entries(AB.mercados).find(([, m]) => m.pai === pai && m.rot === rot && (m.grupo === "canal" || m.grupo === "formato"))?.[0];
    const shareAb = (nomeM, meses) => { const mp = M.agregarAb(B, [nomeM], { meses, segs: [cat], marcas: null }, m => m); let tc = 0, tf = 0;
      for (const [m, a] of mp) { tc += a[mn]; if (c.focoMarcas.has(m)) tf += a[mn]; } return tc > 0 ? { s: (tf / tc) * 100, tc } : null; };
    const shareBase = (reg, meses) => { const k = M.total(M.agregar(B, { ...G, mercados: [reg], meses })), f = M.total(M.agregar(B, { ...c.foco, mercados: [reg], meses })); return k[mn] > 0 ? (f[mn] / k[mn]) * 100 : null; };
    const celS = (s1, s0) => { const d = s1 != null && s0 != null ? s1 - s0 : null;
      return h("td", {}, s1 == null ? "—" : fmt.pct(s1), d == null ? null : h("small", { class: fmt.classeVar(d) }, " " + fmt.sinal(d))); };
    const linhasCn = regs.map(reg => {
      const cels = COLS.map(rot => { const n = subm(reg, rot); if (!n) return { s1: null, s0: null, tc: 0 }; const a = shareAb(n, c.meses), b = temLY ? shareAb(n, c.mesesLY) : null; return { s1: a?.s, s0: b?.s ?? null, tc: a?.tc ?? 0 }; });
      const cc = cels[0].tc + cels[1].tc;
      return { reg, tot1: shareBase(reg, c.meses), tot0: temLY ? shareBase(reg, c.mesesLY) : null, cels, pCC: cc > 0 ? (cels[1].tc / cc) * 100 : null };
    });
    const tabCn = h("table", { class: "det simples resumo" },
      h("thead", {}, h("tr", {}, h("th", { class: "txt" }, ""), h("th", {}, ""), h("th", { colspan: "3", class: "grp-mk" }, "Canal"), h("th", { colspan: "3", class: "grp-mk" }, "Formato (autosserviço)")),
        h("tr", {}, h("th", { class: "txt" }, "Regional"), h("th", { title: `Share de ${fn} na regional inteira (base do painel)` }, "Total"),
          h("th", {}, "Autosserviço"), h("th", {}, "Cash & carry"), h("th", { title: "Cash & carry ÷ (autosserviço + cash & carry), na categoria" }, "Peso C&C"),
          h("th", {}, "Hiper"), h("th", {}, "Super grande"), h("th", {}, "Super pequeno"))),
      h("tbody", {}, ...linhasCn.map(l => h("tr", { class: l.reg === c.mercado ? "sel" : null }, tdTxt(fmt.regiao(l.reg)), celS(l.tot1, l.tot0),
        celS(l.cels[0].s1, l.cels[0].s0), celS(l.cels[1].s1, l.cels[1].s0), h("td", {}, traco(l.pCC, fmt.pct)),
        celS(l.cels[2].s1, l.cels[2].s0), celS(l.cels[3].s1, l.cels[3].s0), celS(l.cels[4].s1, l.cels[4].s0)))));
    cCanal = h("section", { class: "cartao bloco larga" },
      h("header", {}, h("h2", {}, `Share de ${fn} por canal e formato de loja`, rec(nome(cat))), h("span", { class: "sub" }, `Brasil e 7 regionais · ${per}${temLY ? ` vs. ${perLY}` : ""} · share ${mn === "val" ? "valor" : "volume"} · em letra menor, Δ p.p.`),
        botoes(VV, mn, v => setUI({ mkn: v }))),
      h("div", { class: "tabela-wrap alta" }, tabCn),
      h("p", { class: "nota" }, "Abertura das regionais (export NIQ por canal e formato): share = marca ÷ categoria dentro do próprio canal ou formato. Formatos são só do autosserviço; Grande RJ não tem hipermercado no export. ",
        "A abertura não tem item nem embalagem: aqui o filtro de Embalagem não vale."));
  }

  // ---------- J) sazonalidade: índice mensal (mês ÷ média mensal do ano × 100) ----------
  const qz = est.ui.mkz === "f" ? "f" : "c";
  const gSaz = div("grafico");
  const anosB = [...new Set(B.dims.periodo.map(p => p.slice(0, 4)))].filter(a => a <= c.corte.slice(0, 4));
  const GZ = qz === "f" ? c.foco : G;
  const porMesZ = M.agregar(B, { ...GZ, meses: B.dims.periodo }, r => B.dims.periodo[B.periodo[r]]);
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const seriesZ = anosB.map((a, k) => {
    const ps = MESES.map((_, j) => `${a}-${String(j + 1).padStart(2, "0")}`).map(p => (p <= c.corte && B.idx.periodo.has(p) ? porMesZ.get(p)?.kg ?? 0 : null));
    const com = ps.filter(v => v != null), media = com.length ? com.reduce((s, v) => s + v, 0) / com.length : 0;
    return { a, n: com.length, dados: ps.map(v => (v == null || !(media > 0) ? null : (v / media) * 100)) };
  }).filter(s => s.n >= 3);
  const cSaz = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "Sazonalidade: índice mensal do volume", tag()), h("span", { class: "sub" }, `${onde} · 100 = média mensal do ano · não segue o filtro de Período`),
      botoes({ c: "Categoria", f: fn }, qz, v => setUI({ mkz: v }))),
    gSaz,
    h("p", { class: "nota" }, "Índice = volume do mês ÷ média mensal do mesmo ano × 100. Ano incompleto usa a média dos meses que já existem na base (sem o fim do ano, o índice dele fica um pouco mais alto). ",
      "Mês de 5 semanas soma mais que mês de 4: parte do pico é calendário NIQ."));
  desenhos.push(() => {
    const TONS = ["#BFBFBF", COR.anoAnt, COR.anoAtual];
    linhas(gSaz, MESES, seriesZ.map((s, k) => ({ nome: s.n < 12 ? `${s.a} (até ${MESES[s.n - 1]})` : s.a, cor: TONS[Math.max(0, TONS.length - seriesZ.length + k)] ?? COR.anoAnt,
      largura: k === seriesZ.length - 1 ? 3 : 2, tracejado: s.n < 12, dados: s.dados })), v => fmt.num(v, 0), { un: "" });
  });


  // ================= rodada 2 (18/12/2026, doc 02 §0a-45) =================
  const shareJan = (ms, Gc, Gf, k = "kg") => { const a = M.total(M.agregar(B, { ...Gc, meses: ms })), f = M.total(M.agregar(B, { ...Gf, meses: ms })); return ms.every(p => B.idx.periodo.has(p)) && a[k] > 0 ? (f[k] / a[k]) * 100 : null; };

  // ---------- K) tendência recente: share no mês, 3 meses, YTD e 12 meses, cada um contra a mesma janela do ano anterior ----------
  const JAN = [["Mês", "mês"], ["Últimos 3 meses", "3 meses"], ["YTD", "YTD"], ["12 meses móveis", "12 meses"]];
  const linhaTend = (rot, Gf, cls, m) => h("tr", { class: cls }, m ? tdMarca(m) : tdTxt(rot), ...JAN.flatMap(([modo]) => {
    const ms = M.mesesDoModo(c.corte, modo), s1 = shareJan(ms, G, Gf), s0 = shareJan(ms.map(M.anoAnt), G, Gf), d = dif(s1, s0);
    return [cel(traco(s1, fmt.pct)), cel(traco(d, v => semUn(fmt.pp(v))), d)];
  }));
  const tabTend = h("table", { class: "det simples resumo maior" },
    h("thead", {}, h("tr", {}, h("th", { class: "txt" }, ""), ...JAN.map(([modo, r]) => h("th", { colspan: "2", class: "grp-mk" }, `${r} (${fmt.periodo(M.mesesDoModo(c.corte, modo))})`))),
      h("tr", {}, h("th", { class: "txt" }, "Marca"), ...JAN.flatMap(() => [h("th", {}, "Share"), h("th", { title: "Contra a mesma janela do ano anterior" }, "Δ p.p.")]))),
    h("tbody", {}, c.focoMarcas.size > 1 ? linhaTend(`${c.focoNome} (total)`, c.foco, "total") : null, ...marcas.map(m => linhaTend(m, { ...G, marcas: [m] }, null, m))));
  const cTend = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "Tendência recente do share volume", tag()), h("span", { class: "sub" }, `${onde} · corte ${fmt.mes(c.corte)} · não segue o filtro de Período`)),
    h("div", { class: "tabela-wrap alta" }, tabTend),
    h("p", { class: "nota" }, "Mesmo share em quatro janelas que terminam no corte. Se o Δ do mês e dos 3 meses é melhor que o do YTD e o dos 12 meses, a marca está recuperando nos meses recentes; se é pior, perdendo. Janela sem todos os meses na base fica em branco."));

  // ---------- L) ponte do share do foco entre categorias: desempenho dentro de cada categoria + mix de categorias ----------
  const gPonte = div("grafico");
  const segsP = M.ORDEM_SEG.filter(sg => B.dims.seg.includes(sg) && (!cAll.segs || cAll.segs.has(sg)));
  const mf = temLY ? M.mercadoFocoPorSeg(B, cAll) : null;
  const ponte = mf ? M.ponteCategorias(segsP.map(sg => ({ k: sg, f1: mf.foco1.get(sg)?.kg ?? 0, f0: mf.foco0.get(sg)?.kg ?? 0, c1: mf.cat1.get(sg)?.kg ?? 0, c0: mf.cat0.get(sg)?.kg ?? 0 }))) : null;
  const cPonte = h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, `Ponte do share de ${fn}: categorias e mix (p.p.)`, rec(R.reg, R.seg)), h("span", { class: "sub" }, `${onde} · ${per} vs. ${perLY} · volume${ponte ? ` · share ${fmt.pct(ponte.s0)} → ${fmt.pct(ponte.s1)}` : ""}`)),
    ponte ? gPonte : semLY(),
    h("p", { class: "nota" }, "Cada barra de categoria = peso dela no ano anterior × variação do share do foco dentro dela. Mix = efeito de as categorias mudarem de peso no total. ",
      "As barras somam a variação do share total. Vale para as categorias do filtro do topo, não para o botão da aba."));
  if (ponte) desenhos.push(() => barrasSinal(gPonte, [...ponte.perf.map(x => ({ rot: nome(x.k), v: x.v, cor: c.corFoco })), { rot: "Mix de categorias", v: ponte.mix, cor: COR.neutro },
    { rot: "Variação total", v: ponte.s1 - ponte.s0, cor: COR.anoAtual }], { serie: "Contribuição (p.p.)", fmt: v => fmt.pp(v), rot: v => fmt.sinal(v), eixo: "Parte" }));

  // ---------- M) crescimento em 12 meses móveis (MAT): categoria e foco ----------
  const gMat = div("grafico g-reg");
  const kgCat = M.agregar(B, { ...G, meses: B.dims.periodo }, r => B.dims.periodo[B.periodo[r]]), kgFoco = M.agregar(B, { ...c.foco, meses: B.dims.periodo }, r => B.dims.periodo[B.periodo[r]]);
  const mat = (mp, p) => { const ms = Array.from({ length: 12 }, (_, k) => M.deslocar(p, k - 11)); return ms.every(x => B.idx.periodo.has(x)) ? ms.reduce((s, x) => s + (mp.get(x)?.kg ?? 0), 0) : null; };
  const cresMat = (mp, p) => { const a = mat(mp, p), b = mat(mp, M.anoAnt(p)); return a != null && b > 0 ? (a / b - 1) * 100 : null; };
  const serMat = [{ nome: `${nome(cat)} (categoria)`, cor: COR.mercado, dados: meses13.map(p => cresMat(kgCat, p)) }, { nome: fn, cor: c.corFoco, largura: 3, dados: meses13.map(p => cresMat(kgFoco, p)) }];
  const cMat = cartao([`Crescimento em 12 meses móveis (%)`, tag()], `${onde} · volume dos 12 meses até cada mês vs. os 12 anteriores`, gMat,
    h("p", { class: "nota" }, "Tira a sazonalidade e o efeito de mês de 4 ou 5 semanas. Precisa de 24 meses de base: meses sem isso ficam em branco."));
  desenhos.push(() => linhas(gMat, xs, serMat.filter(x => x.dados.some(v => v != null)), v => fmt.sinal(v), { un: "%", unEixo: "%" }));

  // ---------- N) share de distribuição (TDP) × share de volume: quem vende mais (ou menos) do que a presença na loja ----------
  const tdpCat = p => [...tdpMes].filter(([k]) => k.startsWith(p + "|")).reduce((s2, [, a]) => s2 + a.tdp, 0);
  const kgCatM = p => [...tdpMes].filter(([k]) => k.startsWith(p + "|")).reduce((s2, [, a]) => s2 + a.kg, 0);
  const TD1 = tdpCat(mes1), TD0 = tdpCat(mes0), KG1 = kgCatM(mes1), KG0 = kgCatM(mes0);
  const linhasFS = marcas.map(m => {
    const a1 = tdpMes.get(`${mes1}|${m}`), a0 = tdpMes.get(`${mes0}|${m}`);
    const st1 = M.razao(a1?.tdp ?? 0, TD1), st0 = TD0 > 0 ? M.razao(a0?.tdp ?? 0, TD0) : null, sv1 = M.razao(a1?.kg ?? 0, KG1), sv0 = KG0 > 0 ? M.razao(a0?.kg ?? 0, KG0) : null;
    return { m, st1, st0, sv1, sv0, ix1: st1 > 0 ? (sv1 / st1) * 100 : null, ix0: st0 > 0 ? (sv0 / st0) * 100 : null };
  });
  const tabFS = h("table", { class: "det simples resumo maior" },
    cab(["Marca", ["Share de TDP", "TDP da marca ÷ TDP da categoria: fatia dos pontos de distribuição (itens × lojas ponderadas)"], "Δ p.p.", ["Share volume", `Volume em ${fmt.mes(mes1)} ÷ categoria`], "Δ p.p.",
      ["Índice volume ÷ TDP", "Share volume ÷ share de TDP × 100. Acima de 100: vende mais do que a presença na loja faria esperar"], "Δ"]),
    h("tbody", {}, ...linhasFS.map(l => { const d1 = dif(l.st1, l.st0), d2 = dif(l.sv1, l.sv0), d3 = dif(l.ix1, l.ix0);
      return h("tr", {}, tdMarca(l.m), cel(traco(l.st1, fmt.pct)), cel(traco(d1, v => semUn(fmt.pp(v))), d1), cel(traco(l.sv1, fmt.pct)), cel(traco(d2, v => semUn(fmt.pp(v))), d2),
        cel(traco(l.ix1, v => fmt.num(v, 0))), cel(traco(d3, v => fmt.sinal(v, 0)), d3, 0)); })));
  const gFS = div("grafico");
  const cFS = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "Presença na loja (share de TDP) × share de volume", tag()), h("span", { class: "sub" }, `${onde} · ${rMes}`)),
    temTDP ? [h("div", { class: "tabela-wrap alta" }, tabFS), h("div", { class: "sub solta mk-entre" }, "Share de TDP e share de volume, por marca (%)"), gFS] : h("p", { class: "vazio" }, "Sem TDP na base."),
    h("p", { class: "nota" }, "TDP mede presença (quantos itens, em quantas lojas ponderadas); não é share de gôndola medido. Índice acima de 100 = a marca gira mais por ponto de distribuição do que a média da categoria; abaixo de 100, menos. ",
      "Leitura para negociar espaço e sortimento [hipótese a validar com comercial]."));
  if (temTDP) desenhos.push(() => { gFS.style.height = "290px"; agrupadas(gFS, marcas, [{ nome: "Share de TDP", cor: "#9DB7E8", dados: linhasFS.map(l => l.st1) }, { nome: "Share volume", cor: COR.anoAtual, dados: linhasFS.map(l => l.sv1) }],
    v => fmt.num(v, 1), { un: "%", unEixo: "%", vertical: false, _exp: { eixo: "Marca", fmt: v => fmt.pct(v), titulo: "Share de TDP × share volume (%)" } }); });

  // ---------- O) quadrante de SKUs da categoria: DP × giro (kg por ponto de DP), mês de corte ----------
  const iMes = M.agregar(B, { ...G, meses: [mes1] }, porItem);
  const skuPts = [...iMes].filter(([, a]) => a.kg > 0).map(([i, a]) => { const d = M.distItem(B, c.mercado, mes1, i); return { i, kg: a.kg, dp: d?.dp ?? null, aprox: d?.aprox, giro: M.vendaPorDP(a.kg, d) }; })
    .filter(p => p.giro != null);
  const mediana = v => { const o = [...v].sort((a, b) => a - b), k = o.length >> 1; return o.length ? (o.length % 2 ? o[k] : (o[k - 1] + o[k]) / 2) : null; };
  const mDP = mediana(skuPts.map(p => p.dp)), mG = mediana(skuPts.map(p => p.giro));
  const quad = p => (p.dp >= mDP ? (p.giro >= mG ? "DP alta, giro alto" : "DP alta, giro baixo") : p.giro >= mG ? "DP baixa, giro alto" : "DP baixa, giro baixo");
  const focoSku = skuPts.filter(p => c.focoMarcas.has(B.dims.marca[B.itemMarca[p.i]])).sort((a, b) => b.kg - a.kg);
  const tabQ = h("table", { class: "det simples resumo" },
    cab(["Item", ["Volume no mês", fmt.mes(mes1)], ["DP", "Distribuição ponderada do item (≈ = maior código de barras do item)"], ["kg por ponto de DP", "Volume do mês ÷ DP do item"],
      ["Giro vs. mediana", "kg por ponto de DP ÷ mediana dos SKUs da categoria × 100"], ["Quadrante", "Contra a mediana dos SKUs da categoria no recorte"]]),
    h("tbody", {}, ...focoSku.map(p => h("tr", {}, h("td", { class: "txt", title: B.dims.item[p.i] }, ponto(B.dims.marca[B.itemMarca[p.i]]), B.dims.item[p.i]), cel(fmt.t(p.kg)),
      cel((p.aprox ? "≈ " : "") + fmt.num(p.dp, p.dp < 10 ? 1 : 0)), cel(fmt.num(p.giro, 0) + " kg"), cel(mG ? fmt.num((p.giro / mG) * 100, 0) : "—"), h("td", { class: "txt" }, quad(p))))));
  const gQ = div("grafico g-disp");
  const cQ = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "SKUs da categoria: distribuição × giro", tag()), h("span", { class: "sub" }, `${onde} · ${fmt.mes(mes1)} · todos os SKUs da categoria com 1 ponto de DP ou mais · bolha = volume`)),
    skuPts.length ? [gQ, h("div", { class: "sub solta mk-entre" }, `SKUs de ${fn} no quadrante (ordem de volume)`), h("div", { class: "tabela-wrap alta" }, tabQ)] : h("p", { class: "vazio" }, "Sem SKU com DP no recorte."),
    h("p", { class: "nota" }, `Cruz = mediana dos SKUs da categoria (DP ${traco(mDP, v => fmt.num(v, v < 10 ? 1 : 0))} pontos; ${traco(mG, v => fmt.num(v, 0))} kg por ponto). `,
      "Giro alto com DP baixa: SKU que vende bem onde está. DP alta com giro baixo: muita presença para pouca venda. Mês inteiro (mês de 5 semanas soma mais). Leitura de posição, não recomendação de corte."));
  if (skuPts.length) desenhos.push(() => dispersao(gQ, skuPts.map(p => { const m = B.dims.marca[B.itemMarca[p.i]]; return { nome: B.dims.item[p.i], x: p.dp, y: p.giro, tam: p.kg, cor: corMarca(m),
    extra: `${fmt.t(p.kg)} no mês · ${quad(p)}` }; }), { titulo: "DP × kg por ponto de DP", eixo: "SKU", xNome: "DP (pontos)", yNome: "kg por ponto de DP", fmtX: v => fmt.num(v, 1), fmtY: v => fmt.num(v, 0) + " kg",
    eixoX: v => fmt.num(v, 0), eixoY: v => fmt.num(v, 0), x0: mDP, y0: mG, naoNeg: true, semRotulo: true,
    quad: ["DP alta, giro alto", "DP baixa, giro alto", "DP baixa, giro baixo", "DP alta, giro baixo"] }));

  // ---------- P) preço por embalagem (R$ por unidade = R$/kg × gramatura): escada de preço no ponto de venda ----------
  const gramas = e => { const g = parseFloat(String(e).replace(",", ".")); return Number.isFinite(g) && g > 0 ? g : null; };
  const embsP = embs.filter(e => gramas(e)).slice(0, 4);
  const me = M.agregar(B, G, (r, i) => `${B.dims.marca[B.itemMarca[i]]}|${B.dims.emb[B.itemEmb[i]]}`);
  const unid = (a, e) => { const p = M.precoKg(a); return p == null ? null : (p * gramas(e)) / 1000; };
  // R$/kg abaixo da metade do da categoria = provável unidade diferente no export (mesmo critério do mix de gramatura): mostra com ⚠ e fica fora da escada
  const estranho = a => { const p = M.precoKg(a); return p != null && pcCat && p < pcCat * 0.5; };
  let temEstranho = false;
  const celU = (a, e) => { const v = unid(a, e); if (v == null) return cel("—"); if (!estranho(a)) return cel(reais(v)); temEstranho = true;
    return h("td", { title: "R$/kg menos da metade do da categoria: provável unidade diferente no export [a validar com a NIQ]" }, `${reais(v)} ⚠`); };
  const tabU = h("table", { class: "det simples resumo maior" },
    cab(["Marca", ...embsP.map(e => [e, `R$ por unidade de ${e} = R$/kg da marca nessa gramatura × ${e}`])]),
    h("tbody", {}, ...marcas.map(m => h("tr", {}, tdMarca(m), ...embsP.map(e => celU(me.get(`${m}|${e}`), e)))),
      h("tr", { class: "total" }, tdTxt(`${nome(cat)} (categoria)`), ...embsP.map(e => celU(e1.get(e), e)))));
  const gU = div("grafico");
  const e0p = embsP[0];
  const cU = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "Preço por embalagem (R$ por unidade)", tag()), h("span", { class: "sub" }, `${onde} · ${per} · as ${embsP.length} gramaturas de maior volume`)),
    embsP.length ? [h("div", { class: "tabela-wrap alta" }, tabU), h("div", { class: "sub solta mk-entre" }, `Escada de preço da gramatura ${e0p} (R$ por unidade)`), gU] : h("p", { class: "vazio" }, "Sem gramatura com 1 t no recorte."),
    h("p", { class: "nota" }, "Preço médio pago por unidade, estimado = valor ÷ volume × peso da embalagem; média do período, com promoção. Caixa de C&C (ex.: 320 g × 24) entra pelo preço por lata. ",
      "Em branco com menos de 1 t da marca na gramatura. É o número que o shopper vê na gôndola, ao contrário do R$/kg.",
      temEstranho ? h("b", {}, " ⚠ = R$/kg menos da metade do da categoria; provável unidade diferente no export da NIQ [a validar com a NIQ]; fica fora da escada.") : ""));
  if (embsP.length) desenhos.push(() => {
    const bs = [...marcas.map(m => ({ rot: m, a: me.get(`${m}|${e0p}`), cor: corMarca(m) })), { rot: `${nome(cat)} (categoria)`, a: e1.get(e0p), cor: COR.anoAtual }].filter(b => !estranho(b.a)).map(b => ({ ...b, v: unid(b.a, e0p) })).filter(b => b.v != null).sort((a, b) => b.v - a.v);
    gU.style.height = `${bs.length * 30 + 30}px`;
    grafico(gU, { _exp: { serie: `R$ por unidade (${e0p})`, fmt: v => reais(v), eixo: "Marca", titulo: `Escada de preço ${e0p}` },
      grid: { left: 6, right: 70, top: 4, bottom: 4, containLabel: true }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => reais(v) },
      xAxis: { type: "value", show: false }, yAxis: { type: "category", inverse: true, data: bs.map(b => b.rot), axisTick: { show: false }, axisLine: { show: false }, axisLabel: { fontSize: 12.5 } },
      series: [{ type: "bar", barMaxWidth: 16, data: bs.map(b => ({ value: +b.v.toFixed(2), itemStyle: { color: b.cor, borderRadius: [0, 4, 4, 0] } })), label: { show: true, position: "right", fontSize: 13.5, fontWeight: 600, formatter: p => reais(p.value) } }] });
  });

  return { cShare, cPV, cDG, cSortTab, cSortG, cPromo, cEmb, cSku, cD, cCanal, cSaz, cTend, cPonte, cMat, cFS, cQ, cU, desenhar: () => desenhos.forEach(f => f()) };
}
