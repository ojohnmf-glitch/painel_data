// Topo da Visão geral: share por fabricante e por marca — barras empilhadas de 3 anos + linha mensal de 13 meses
// (mesma visão do slide de share do check). Denominador = categoria no recorte de região e categoria; ignora o filtro de marca.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corFab, corMarca, COR } from "../cores.js";
import { h, div, grafico } from "../ui.js";
import { janela13 } from "./categorias.js";

const FABS = ["FRIBOI", "ODERICH", "MARFRIG", "FRISA"];
const OUTROS = "OUTROS";
const textoSobre = hex => { // texto escuro em cor clara (ex.: amarelo da Bordon)
  const n = parseInt(hex.slice(1), 16), l = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return l > 165 ? "#1D2433" : "#fff";
};

export function blocoShare(B, c, est) {
  const campo = c.campo, rotMed = campo === "val" ? "valor" : "volume";
  const G = { ...c.cat }; // categoria: sem filtro de marca, embalagem e item
  const anos = [-24, -12, 0].map(k => c.meses.map(p => M.deslocar(p, k))).filter(ms => M.temTodos(B, ms));
  const rotAno = ms => (est.f.modo === "YTD" ? `YTD ${ms.at(-1).slice(2, 4)}` : c.meses.length > 1 ? `até ${fmt.mes(ms.at(-1))}` : fmt.mes(ms.at(-1)));
  const meses = janela13(B, c.corte);
  const porMes = r => B.dims.periodo[B.periodo[r]];
  const totMes = M.agregar(B, { ...G, meses }, porMes);

  const montar = (rotulo, chave, nomes, cor, nLinhas) => {
    const grupo = k => (nomes.includes(k) ? k : OUTROS);
    const ano = anos.map(ms => ({ ms, m: M.agregar(B, { ...G, meses: ms }, (r, i) => grupo(chave(r, i))), t: M.total(M.agregar(B, { ...G, meses: ms })) }));
    const mes = M.agregar(B, { ...G, meses }, (r, i) => `${porMes(r)}|${grupo(chave(r, i))}`);
    const series = [...nomes, OUTROS].filter(k => ano.some(x => (x.m.get(k)?.[campo] ?? 0) > 0));
    const gBar = div("grafico g-alta"), gLin = div("grafico g-alta");
    const el = h("section", { class: "cartao share-topo" },
      h("div", { class: "faixa" }, rotulo),
      h("div", { class: "bloco" }, h("header", {}, h("h2", {}, `Share ${rotMed} · ${est.f.modo === "YTD" ? "YTD" : "período"}`), h("span", { class: "sub" }, "3 anos")), gBar),
      h("div", { class: "bloco" }, h("header", {}, h("h2", {}, `Share ${rotMed} mensal (%)`), h("span", { class: "sub" }, "13 meses")), gLin));
    const desenhar = () => {
      grafico(gBar, {
        grid: { left: 8, right: 8, top: 50, bottom: 24 },
        legend: { top: 0, itemGap: 7, textStyle: { fontSize: 12 } },
        tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => fmt.pct(v) },
        xAxis: { type: "category", data: ano.map(x => rotAno(x.ms)), axisLabel: { fontSize: 12.5, fontWeight: 600 } },
        yAxis: { type: "value", show: false, max: 100 },
        series: series.map(k => ({
          name: k, type: "bar", stack: "s", barWidth: "62%", itemStyle: { color: cor(k), borderRadius: 0 },
          data: ano.map(x => { const v = M.razao(x.m.get(k)?.[campo] ?? 0, x.t[campo]); return { value: v, label: { fontSize: v < 6 ? 10.5 : 12.5 } }; }),
          label: { show: true, fontSize: 12, fontWeight: 600, color: textoSobre(cor(k)), formatter: p => (p.value >= 3 ? fmt.pct(p.value) : "") },
        })),
      });
      const linhas = series.filter(k => k === OUTROS || nomes.indexOf(k) < nLinhas);
      grafico(gLin, {
        grid: { left: 18, right: 22, top: 34, bottom: 24 },
        legend: { top: 0, textStyle: { fontSize: 12 } },
        tooltip: { trigger: "axis", valueFormatter: v => (v == null ? "—" : fmt.pct(v)) },
        xAxis: { type: "category", data: meses.map(fmt.mes), boundaryGap: false, axisLabel: { fontSize: 12 } },
        yAxis: { type: "value", show: false, scale: true },
        series: linhas.map(k => ({
          name: k, type: "line", smooth: false, symbolSize: 4, lineStyle: { width: 2.5, color: cor(k) }, itemStyle: { color: cor(k) },
          data: meses.map(p => { const a = mes.get(`${p}|${k}`); return a ? M.razao(a[campo], M.total(totMes, p)[campo]) : null; }),
          label: { show: true, position: "inside", fontSize: 12, fontWeight: 600, color: textoSobre(cor(k)), backgroundColor: cor(k), padding: [2, 4], borderRadius: 3, formatter: p => fmt.num(p.value, 1) },
          labelLayout: { hideOverlap: true },
        })),
      });
    };
    return { el, desenhar };
  };

  const porFab = (r, i) => B.dims.fab[B.itemFab[i]], porMarca = (r, i) => B.dims.marca[B.itemMarca[i]];
  const fabs = FABS.filter(f => B.dims.fab.includes(f));
  const top = [...M.agregar(B, G, porMarca)].sort((a, b) => b[1][campo] - a[1][campo]).slice(0, 7).map(x => x[0]);
  const blocos = [montar("Fabricante", porFab, fabs, k => (k === OUTROS ? COR.neutro : corFab(k)), 4),
    montar("Marca", porMarca, top, k => (k === OUTROS ? COR.neutro : corMarca(k)), 5)];
  return { els: blocos.map(b => b.el), desenhar: () => blocos.forEach(b => b.desenhar()) };
}

/** Caixas no topo da Visão geral: share valor e share volume do foco (com variação e mini-gráfico de 13 meses) e share por categoria. */
export function caixasShare(B, c, ordemSeg) {
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const tot = G => M.total(M.agregar(B, G));
  const f1 = tot(c.foco), k1 = tot(c.cat);
  const f0 = c.temLY ? tot({ ...c.foco, meses: c.mesesLY }) : null, k0 = c.temLY ? tot({ ...c.cat, meses: c.mesesLY }) : null;
  const sh = (a, b, campo) => (a && b ? M.razao(a[campo], b[campo]) : null);
  const dif = (x, y) => (x != null && y != null ? x - y : null);
  const chip = d => (d == null ? h("span", { class: "chip" }, "sem base do ano anterior")
    : h("span", { class: "chip " + fmt.classeVar(d) }, `${fmt.pp(d)} vs ano passado`));
  const verbo = d => (d == null ? "" : fmt.classeVar(d) === "sobe" ? "subiu" : fmt.classeVar(d) === "desce" ? "caiu" : "estável");

  // mini-gráfico: share mês a mês, 13 meses
  const meses = janela13(B, c.corte), porMes = r => B.dims.periodo[B.periodo[r]];
  const fm = M.agregar(B, { ...c.foco, meses }, porMes), km = M.agregar(B, { ...c.cat, meses }, porMes);
  const mini = campo => {
    const v = meses.map(p => sh(fm.get(p), km.get(p), campo)).filter(x => x != null);
    if (v.length < 2) return null;
    const lo = Math.min(...v), hi = Math.max(...v), W = 120, H = 36;
    const pts = v.map((x, i) => `${((i / (v.length - 1)) * W).toFixed(1)},${(H - 3 - ((x - lo) / (hi - lo || 1)) * (H - 6)).toFixed(1)}`).join(" ");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("class", "mini"); svg.setAttribute("aria-hidden", "true");
    const l = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    l.setAttribute("points", pts); l.setAttribute("fill", "none"); l.setAttribute("stroke", "#2F6FED"); l.setAttribute("stroke-width", "2.2");
    l.setAttribute("stroke-linejoin", "round"); l.setAttribute("stroke-linecap", "round");
    svg.append(l);
    return svg;
  };
  const grande = (rot, campo, venda) => {
    const s1 = sh(f1, k1, campo), d = dif(s1, sh(f0, k0, campo));
    return h("div", { class: "tile" }, h("div", { class: "tile-rot" }, `${rot} ${c.focoNome}`),
      h("div", { class: "tile-linha" }, h("div", { class: "tile-num" }, fmt.pct(s1)), mini(campo)),
      chip(d), h("div", { class: "tile-dica" }, `${d == null ? "" : verbo(d) + " · "}vendas ${venda}`));
  };

  // share por categoria
  const porSeg = (r, i) => B.dims.seg[B.itemSeg[i]];
  const a = { f1: M.agregar(B, c.foco, porSeg), k1: M.agregar(B, c.cat, porSeg),
    f0: c.temLY ? M.agregar(B, { ...c.foco, meses: c.mesesLY }, porSeg) : new Map(), k0: c.temLY ? M.agregar(B, { ...c.cat, meses: c.mesesLY }, porSeg) : new Map() };
  const cats = ordemSeg.filter(s => (a.k1.get(s)?.kg ?? 0) > 0).map(s => {
    const vol = sh(a.f1.get(s) ?? { kg: 0, val: 0 }, a.k1.get(s), "kg"), val = sh(a.f1.get(s) ?? { kg: 0, val: 0 }, a.k1.get(s), "val");
    const z = { kg: 0, val: 0 };
    const dvol = c.temLY && a.k0.get(s) ? dif(vol, sh(a.f0.get(s) ?? z, a.k0.get(s), "kg")) : null, dval = c.temLY && a.k0.get(s) ? dif(val, sh(a.f0.get(s) ?? z, a.k0.get(s), "val")) : null;
    return h("div", { class: "tile menor" }, h("div", { class: "tile-rot" }, nomeSeg(s)), h("div", { class: "tile-num" }, fmt.pct(vol)),
      dvol == null ? h("span", { class: "chip" }, "sem base") : h("span", { class: "chip " + fmt.classeVar(dvol) }, fmt.pp(dvol)),
      h("div", { class: "tile-dica" }, "em valor ", h("b", {}, fmt.pct(val)), dval == null ? null : h("span", { class: fmt.classeVar(dval) }, ` ${fmt.pp(dval)}`)));
  });
  return h("div", { class: "caixas-share" },
    grande("Share valor", "val", fmt.mi(f1.val)), grande("Share volume", "kg", fmt.t(f1.kg)),
    h("div", { class: "cats" }, h("div", { class: "cats-rot" }, `Share volume ${c.focoNome} por categoria · variação vs ano passado`), h("div", { class: "cats-grade" }, ...cats)));
}
