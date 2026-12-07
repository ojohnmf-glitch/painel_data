// Topo da Visão geral: caixas de share do foco e o bloco único de share (por fabricante ou por marca, em volume ou valor):
// barras horizontais com a participação no período escolhido + linha mensal de 13 meses.
// Denominador = categoria no recorte de região e categoria; o bloco ignora o filtro de marca.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corFab, corMarca, COR } from "../cores.js";
import { h, div, grafico, botoes } from "../ui.js";
import { janela13 } from "./categorias.js";

const FABS = ["FRIBOI", "ODERICH", "MARFRIG", "FRISA"];
const OUTROS = "OUTROS";
const VISOES = { fab: "Fabricante", marca: "Marca" }, MEDIDAS = { kg: "Volume", val: "Valor" };
const textoSobre = hex => { // texto escuro em cor clara (ex.: amarelo da Bordon)
  const n = parseInt(hex.slice(1), 16), l = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return l > 165 ? "#1D2433" : "#fff";
};

export function blocoShare(B, c, est, setUI) {
  const visao = VISOES[est.ui.shv] ? est.ui.shv : "fab";
  const campo = MEDIDAS[est.ui.shm] ? est.ui.shm : c.campo; // sem escolha no bloco, segue o filtro Medida
  const rotMed = campo === "val" ? "valor" : "volume", rotVis = visao === "fab" ? "fabricante" : "marca";
  const G = { ...c.cat }; // categoria: sem filtro de marca, embalagem e item
  const per = fmt.rotPeriodo(est.f.modo, c.meses), perLY = fmt.periodo(c.mesesLY);
  const meses = janela13(B, c.corte), porMes = r => B.dims.periodo[B.periodo[r]];
  const chave = visao === "fab" ? (r, i) => B.dims.fab[B.itemFab[i]] : (r, i) => B.dims.marca[B.itemMarca[i]];
  const cor = k => (k === OUTROS ? COR.neutro : visao === "fab" ? corFab(k) : corMarca(k));
  const bruto = M.agregar(B, G, chave);
  const nomes = visao === "fab" ? FABS.filter(f => bruto.has(f)) : [...bruto].sort((a, b) => b[1][campo] - a[1][campo]).slice(0, 7).map(x => x[0]);
  const grupo = (r, i) => { const k = chave(r, i); return nomes.includes(k) ? k : OUTROS; };
  const a1 = M.agregar(B, G, grupo), t1 = M.total(M.agregar(B, G));
  const a0 = c.temLY ? M.agregar(B, { ...G, meses: c.mesesLY }, grupo) : null, t0 = c.temLY ? M.total(M.agregar(B, { ...G, meses: c.mesesLY })) : null;
  const linhas = [...nomes, OUTROS].filter(k => a1.get(k)?.[campo] > 0).map(k => {
    const s1 = M.razao(a1.get(k)[campo], t1[campo]), s0 = a0 && t0?.[campo] > 0 ? M.razao(a0.get(k)?.[campo] ?? 0, t0[campo]) : null;
    return { k, s1, d: s0 == null ? null : s1 - s0, v: a1.get(k)[campo] };
  }).sort((x, y) => (x.k === OUTROS) - (y.k === OUTROS) || y.s1 - x.s1);
  const nLinhas = visao === "fab" ? 4 : 5;
  const series = linhas.filter((l, i) => l.k === OUTROS || i < nLinhas).map(l => l.k);
  const mesG = M.agregar(B, { ...G, meses }, (r, i) => `${porMes(r)}|${grupo(r, i)}`), totMes = M.agregar(B, { ...G, meses }, porMes);

  const gBar = div("grafico", `height:${Math.max(220, 40 + linhas.length * 34)}px`), gLin = div("grafico", "height:340px");
  const el = h("section", { class: "cartao bloco share-uni" },
    h("header", {}, h("h2", {}, `Share ${rotMed} por ${rotVis}`), h("span", { class: "sub" }, `${fmt.regiao(c.mercado)} · % da categoria`),
      h("div", { class: "controles" }, botoes(VISOES, visao, v => setUI({ shv: v })), botoes(MEDIDAS, campo, v => setUI({ shm: v })))),
    h("div", { class: "share-uni-grade" },
      h("div", {}, h("h3", {}, `Participação em ${rotMed} — ${per}`), h("div", { class: "sub" }, c.temLY ? `variação em p.p. vs. ${perLY}` : "sem base do ano anterior"), gBar),
      h("div", {}, h("h3", {}, `Trajetória mensal do share ${rotMed} — ${meses.length ? fmt.mes(meses[0]) + " a " + fmt.mes(meses.at(-1)) : ""}`),
        h("div", { class: "sub" }, `% da categoria em cada mês${series.length < linhas.length ? ` · ${nLinhas} maiores e Outros` : ""}`), gLin)),
    visao === "marca" ? h("p", { class: "nota" }, "Marcas de todos os fabricantes; as 7 maiores do recorte, as demais em Outros.") : null);

  const desenhar = () => {
    grafico(gBar, {
      grid: { left: 8, right: 118, top: 4, bottom: 4, containLabel: true },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, formatter: ps => { const l = linhas[ps[0].dataIndex];
        return `<b>${l.k}</b><br>Share ${rotMed}: ${fmt.pct(l.s1)}${l.d == null ? "" : `<br>Variação: ${fmt.ppt(l.d)} vs. ${perLY}`}<br>Vendas: ${fmt.medida(campo, l.v)}`; } },
      xAxis: { type: "value", show: false, min: 0, max: Math.max(...linhas.map(l => l.s1), 1) },
      yAxis: { type: "category", inverse: true, data: linhas.map(l => l.k), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { fontSize: 12.5, color: "#1D2433" } },
      series: [{ type: "bar", barMaxWidth: 22, data: linhas.map(l => ({ value: l.s1, itemStyle: { color: cor(l.k), borderRadius: [0, 5, 5, 0] } })),
        label: { show: true, position: "right", fontSize: 12.5, formatter: p => { const l = linhas[p.dataIndex]; return `{v|${fmt.pct(l.s1)}}${l.d == null ? "" : `  {${fmt.classeVar(l.d) || "n"}|${fmt.ppt(l.d)}}`}`; },
          rich: { v: { fontWeight: 700, fontSize: 12.5, color: "#1D2433" }, sobe: { color: COR.sobe, fontSize: 12 }, desce: { color: COR.desce, fontSize: 12 }, n: { color: "#7B8598", fontSize: 12 } } } }],
    });
    const largo = gLin.clientWidth >= 560;
    const ch = grafico(gLin, {
      grid: { left: 18, right: largo ? 96 : 22, top: 14, bottom: 24 },
      legend: largo ? undefined : { top: 0, type: "scroll", textStyle: { fontSize: 12 } },
      tooltip: { trigger: "axis", valueFormatter: v => (v == null ? "—" : fmt.pct(v)) },
      xAxis: { type: "category", data: meses.map(fmt.mes), boundaryGap: false, axisLabel: { fontSize: 11.5 } },
      yAxis: { type: "value", show: false, scale: true },
      series: series.map(k => ({
        name: k, type: "line", smooth: false, symbolSize: 4, lineStyle: { width: 2.5, color: cor(k) }, itemStyle: { color: cor(k) },
        data: meses.map(p => { const a = mesG.get(`${p}|${k}`), t = M.total(totMes, p)[campo]; return t > 0 ? M.razao(a?.[campo] ?? 0, t) : null; }),
        label: { show: true, position: "inside", fontSize: 11.5, fontWeight: 600, color: textoSobre(cor(k)), backgroundColor: cor(k), padding: [2, 3], borderRadius: 3, formatter: p => fmt.num(p.value, 1) },
        labelLayout: { hideOverlap: true },
      })),
    });
    // nome da série no fim da linha, afastando os que cairiam um sobre o outro
    if (!largo) return;
    const ult = meses.length - 1, opt = ch.getOption();
    const pts = opt.series.map(sr => ({ k: sr.name, v: sr.data[ult] })).filter(p => p.v != null)
      .map(p => ({ ...p, y: ch.convertToPixel({ yAxisIndex: 0 }, p.v) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < pts.length; i++) if (pts[i].y - pts[i - 1].y < 15) pts[i].y = pts[i - 1].y + 15;
    const x = ch.convertToPixel({ xAxisIndex: 0 }, ult) + 22;
    ch.setOption({ graphic: pts.map(p => ({ type: "text", x, y: p.y - 6, silent: true,
      style: { text: p.k, fill: cor(p.k) === "#FFC000" ? "#8a6a00" : cor(p.k), font: "700 12px Inter, Segoe UI, system-ui, sans-serif" } })) });
  };
  return { els: [el], desenhar };
}

/** Caixas no topo da Visão geral: share volume e share valor do foco (nível e variação em p.p.) e share dentro de cada categoria. */
export function caixasShare(B, c, ordemSeg, modo) {
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const tot = G => M.total(M.agregar(B, G));
  const per = fmt.rotPeriodo(modo, c.meses), perLY = fmt.periodo(c.mesesLY);
  const f1 = tot(c.foco), k1 = tot(c.cat);
  const f0 = c.temLY ? tot({ ...c.foco, meses: c.mesesLY }) : null, k0 = c.temLY ? tot({ ...c.cat, meses: c.mesesLY }) : null;
  const sh = (a, b, campo) => (a && b ? M.razao(a[campo], b[campo]) : null);
  const dif = (x, y) => (x != null && y != null ? x - y : null);
  const chip = d => (d == null ? h("span", { class: "chip" }, "sem base do ano anterior")
    : h("span", { class: "chip " + fmt.classeVar(d) }, `${fmt.ppt(d)} vs. ${perLY}`));

  const grande = (rot, campo) => {
    const s1 = sh(f1, k1, campo), d = dif(s1, sh(f0, k0, campo));
    return h("div", { class: "tile" }, h("div", { class: "tile-rot" }, `${rot} ${c.focoNome}`, h("small", {}, ` · ${per}`)),
      h("div", { class: "tile-linha" }, h("div", { class: "tile-num" }, fmt.pct(s1)), chip(d)));
  };

  // share dentro de cada categoria
  const porSeg = (r, i) => B.dims.seg[B.itemSeg[i]];
  const a = { f1: M.agregar(B, c.foco, porSeg), k1: M.agregar(B, c.cat, porSeg),
    f0: c.temLY ? M.agregar(B, { ...c.foco, meses: c.mesesLY }, porSeg) : new Map(), k0: c.temLY ? M.agregar(B, { ...c.cat, meses: c.mesesLY }, porSeg) : new Map() };
  const z = { kg: 0, val: 0 };
  const cats = ordemSeg.filter(s => (a.k1.get(s)?.kg ?? 0) > 0).map(s => {
    const vol = sh(a.f1.get(s) ?? z, a.k1.get(s), "kg"), val = sh(a.f1.get(s) ?? z, a.k1.get(s), "val");
    const dvol = c.temLY && a.k0.get(s) ? dif(vol, sh(a.f0.get(s) ?? z, a.k0.get(s), "kg")) : null, dval = c.temLY && a.k0.get(s) ? dif(val, sh(a.f0.get(s) ?? z, a.k0.get(s), "val")) : null;
    return h("div", { class: "tile menor", title: `Variação do share dentro da categoria: mudança da participação de ${c.focoNome} em ${nomeSeg(s)}, em p.p. Não é a contribuição para o share total (essa está no bloco de decomposição).` },
      h("div", { class: "tile-rot" }, nomeSeg(s)), h("div", { class: "tile-num" }, fmt.pct(vol)),
      dvol == null ? h("span", { class: "chip" }, "sem base") : h("span", { class: "chip " + fmt.classeVar(dvol) }, fmt.ppt(dvol)),
      h("div", { class: "tile-dica" }, "em valor ", h("b", {}, fmt.pct(val)), dval == null ? null : h("span", { class: fmt.classeVar(dval) }, ` ${fmt.ppt(dval)}`)));
  });
  return h("div", { class: "caixas-share" },
    h("div", { class: "pilha" }, grande("Share volume", "kg"), grande("Share valor", "val")),
    h("div", { class: "cats" }, h("div", { class: "cats-rot" }, h("b", {}, "Variação do share dentro da categoria"), ` · share volume de ${c.focoNome} em cada categoria · ${per}${c.temLY ? ` vs. ${perLY}` : ""}`),
      h("div", { class: "cats-grade" }, ...cats)));
}
