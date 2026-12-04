// Aba 3 — Regional (doc 02 §3). Pesos sempre sobre a soma das 7 regionais (Norte não é lido por região).
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { COR } from "../cores.js";
import { h, cartao, div, grafico } from "../ui.js";
import { ORDEM_SEG } from "./categorias.js";

const corDelta = d => {
  if (d == null) return "transparent";
  const a = Math.min(Math.abs(d) / 5, 1) * 0.55 + 0.05;
  return d > 0 ? `rgba(46,139,87,${a})` : d < 0 ? `rgba(192,57,43,${a})` : "transparent";
};

export function renderRegional(raiz, B, est) {
  const c = M.contexto(B, est.f);
  const nome = s => B.meta.segmentos?.[s] ?? s;
  const campo = c.campo, rotMed = campo === "val" ? "valor" : "volume";
  const regioes = M.REGIOES.filter(r => B.idx.mercado.has(r));
  const cats = ORDEM_SEG.filter(s => B.dims.seg.includes(s) && (!c.segs || c.segs.has(s)));
  if (!c.temLY) { raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem base do ano anterior para o período escolhido.")); return; }
  const chave = (r, i) => `${B.dims.mercado[B.mercado[r]]}|${B.dims.seg[B.itemSeg[i]]}`;
  const Gcat = { ...c.cat, mercados: regioes }, Gfoco = { ...c.foco, mercados: regioes };
  const a = { c1: M.agregar(B, Gcat, chave), c0: M.agregar(B, { ...Gcat, meses: c.mesesLY }, chave),
    f1: M.agregar(B, Gfoco, chave), f0: M.agregar(B, { ...Gfoco, meses: c.mesesLY }, chave) };
  const soma = (mapa, reg, segs) => segs.reduce((s, sg) => s + (mapa.get(`${reg}|${sg}`)?.[campo] ?? 0), 0);
  const celula = (reg, segs) => {
    const c1 = soma(a.c1, reg, segs), c0 = soma(a.c0, reg, segs);
    const s1 = M.razao(soma(a.f1, reg, segs), c1), s0 = M.razao(soma(a.f0, reg, segs), c0);
    return { share: s1, d: s1 != null && s0 != null ? s1 - s0 : null, c1, c0 };
  };

  // matriz região × categoria
  const colunas = [...cats.map(s => ({ rot: nome(s), segs: [s] })), ...(cats.length > 1 ? [{ rot: "Total", segs: cats }] : [])];
  const matriz = h("table", { class: "matriz" },
    h("thead", {}, h("tr", {}, h("th", {}, "Região"), ...colunas.map(k => h("th", {}, k.rot)))),
    h("tbody", {}, ...regioes.map(reg => h("tr", {}, h("th", { scope: "row" }, reg), ...colunas.map(k => {
      const x = celula(reg, k.segs);
      const td = h("td", {}, x.share == null ? "—" : h("b", {}, fmt.pct(x.share)), x.share == null ? null : h("small", {}, fmt.pp(x.d)));
      td.style.background = corDelta(x.d);
      return td;
    })))));

  // por região (categorias do filtro)
  const kgReg = M.agregar(B, Gcat, r => B.dims.mercado[B.mercado[r]]);
  const kgTot = regioes.reduce((s, r) => s + M.total(kgReg, r).kg, 0);
  const fabChave = (r, i) => `${B.dims.mercado[B.mercado[r]]}|${B.dims.fab[B.itemFab[i]]}`;
  const fab1 = M.agregar(B, Gcat, fabChave), fab0 = M.agregar(B, { ...Gcat, meses: c.mesesLY }, fabChave);
  const fabsFoco = new Set([...c.focoMarcas].map(m => B.marcaFab.get(m)));
  const linhas = regioes.map(reg => {
    const x = celula(reg, cats);
    let melhor = null;
    for (const f of B.dims.fab) {
      if (fabsFoco.has(f)) continue;
      const s1 = M.razao(fab1.get(`${reg}|${f}`)?.[campo] ?? 0, x.c1), s0 = M.razao(fab0.get(`${reg}|${f}`)?.[campo] ?? 0, x.c0);
      if (s1 != null && s0 != null && (!melhor || s1 - s0 > melhor.d)) melhor = { f, d: s1 - s0 };
    }
    return { reg, peso: M.razao(M.total(kgReg, reg).kg, kgTot), dvol: x.c0 > 0 ? (x.c1 / x.c0 - 1) * 100 : null, share: x.share, d: x.d, melhor };
  });

  const gDisp = div("grafico g-alta");
  const tabela = h("table", { class: "det simples" },
    h("thead", {}, h("tr", {}, ...["Região", "Peso no volume", `Δ ${rotMed} mercado`, `Share ${c.focoNome}`, "Δ share", "Concorrente que mais ganha"].map((t, i) => h("th", { class: i === 0 || i === 5 ? "txt" : null }, t)))),
    h("tbody", {}, ...linhas.map(l => h("tr", {},
      h("td", { class: "txt" }, l.reg), h("td", {}, fmt.pct(l.peso)), h("td", { class: fmt.classeVar(l.dvol) }, fmt.varPct(l.dvol)),
      h("td", {}, fmt.pct(l.share)), h("td", { class: fmt.classeVar(l.d) }, fmt.pp(l.d)),
      h("td", { class: "txt" }, l.melhor && l.melhor.d > 0.05 ? `${l.melhor.f} (${fmt.pp(l.melhor.d)})` : "nenhum ganha share")))));
  const per = `${est.f.modo} ${c.meses.length > 1 ? fmt.mes(c.meses[0]) + "–" : ""}${fmt.mes(c.corte)} vs ano anterior`;
  raiz.replaceChildren(h("div", { class: "grade2" },
    cartao(`Share ${rotMed} ${c.focoNome} por região × categoria`, `${per} · cor = Δ pp`, h("div", { class: "tabela-wrap alta" }, matriz)),
    cartao(`Δ ${rotMed} do mercado × Δ share ${c.focoNome}`, "bolha = peso da região no volume das 7 regionais", gDisp),
    h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, "Por região"), h("span", { class: "sub" }, per)),
      h("div", { class: "tabela-wrap alta" }, tabela),
      h("p", { class: "nota" }, "Norte não é lido por região; pesos sobre a soma das 7 regionais (≈ 83% do T.BR). O filtro de Mercado não se aplica nesta aba."))));

  grafico(gDisp, {
    grid: { left: 48, right: 24, top: 28, bottom: 40 },
    xAxis: { type: "value", min: v => Math.floor(v.min - 4), max: v => Math.ceil(v.max + 4), name: `Δ ${rotMed} do mercado (%)`, nameLocation: "middle", nameGap: 26, nameTextStyle: { fontSize: 10 }, axisLabel: { fontSize: 10, formatter: v => fmt.num(v, 0) }, splitLine: { lineStyle: { color: "#eee" } } },
    yAxis: { type: "value", name: "Δ share (pp)", nameTextStyle: { fontSize: 10 }, axisLabel: { fontSize: 10, formatter: v => fmt.num(v, 1) }, splitLine: { lineStyle: { color: "#eee" } } },
    tooltip: { formatter: p => `${p.data.name}<br>Δ mercado: ${fmt.varPct(p.value[0])}<br>Δ share: ${fmt.pp(p.value[1])}<br>Peso: ${fmt.pct(p.value[2])}` },
    series: [{
      type: "scatter", data: linhas.filter(l => l.dvol != null && l.d != null).map(l => ({ name: l.reg, value: [l.dvol, l.d, l.peso], itemStyle: { color: l.d >= 0 ? COR.sobe : COR.desce, opacity: 0.75 } })),
      symbolSize: v => 14 + Math.sqrt(v[2]) * 9,
      label: { show: true, position: "top", fontSize: 10, color: "#333", formatter: p => p.data.name },
      markLine: { silent: true, symbol: "none", lineStyle: { color: "#999", type: "dashed" }, label: { show: false }, data: [{ xAxis: 0 }, { yAxis: 0 }] },
    }],
  });
}
