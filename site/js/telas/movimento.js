// Bloco "Quem ganha e quem perde" da Visão geral: variação por fabricante, categoria e região (mercado × foco)
// e o que explica a variação de share (por marca e por categoria). Só descreve; não afirma causa.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { COR } from "../cores.js";
import { h, div, grafico } from "../ui.js";
import { ORDEM_SEG } from "./categorias.js";

const FABS = ["FRIBOI", "ODERICH", "MARFRIG", "FRISA"];
const COR_MERC = "#A6A6A6";
const nomeFab = f => f[0] + f.slice(1).toLowerCase();

/** Devolve { els, desenhar } ou null se não houver base do ano anterior. */
export function blocoMovimento(B, c) {
  if (!c.temLY) return null;
  const campo = c.campo, un = campo === "val" ? "R$ mi" : "t", rotMed = campo === "val" ? "valor" : "volume";
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const LY = G => ({ ...G, meses: c.mesesLY });
  const v = (mapa, k) => mapa.get(k)?.[campo] ?? 0;
  const tot = G => M.total(M.agregar(B, G))[campo];
  const porFab = (r, i) => B.dims.fab[B.itemFab[i]], porSeg = (r, i) => B.dims.seg[B.itemSeg[i]], porReg = r => B.dims.mercado[B.mercado[r]], porMarca = (r, i) => B.dims.marca[B.itemMarca[i]];
  const c1 = tot(c.cat), c0 = tot(LY(c.cat)), f1 = tot(c.foco), f0 = tot(LY(c.foco));
  if (c1 <= 0 || c0 <= 0) return null;
  const esc = campo === "val" ? 1e6 : 1000;
  const casas = lista => (campo === "val" ? 1 : Math.max(...lista.map(x => Math.abs(x)), 0) / esc < 20 ? 1 : 0);
  const per = `${c.meses.length > 1 ? fmt.mes(c.meses[0]) + "–" : ""}${fmt.mes(c.corte)}`;

  // 1) fabricantes
  const Gt = { ...c.base, marcas: null };
  const a1 = M.agregar(B, Gt, porFab), a0 = M.agregar(B, LY(Gt), porFab);
  const fabsFoco = new Set([...c.focoMarcas].map(m => B.marcaFab.get(m)));
  const linFab = [{ nome: "Mercado", d: c1 - c0, merc: true }, { nome: c.focoNome, d: f1 - f0, foco: true },
    ...FABS.filter(f => !fabsFoco.has(f) && (a1.has(f) || a0.has(f))).map(f => ({ nome: nomeFab(f), d: v(a1, f) - v(a0, f) }))];

  // 2) categorias e 3) regiões: mercado × foco
  const par = (chave, Gc, Gf) => {
    const k1 = M.agregar(B, Gc, chave), k0 = M.agregar(B, LY(Gc), chave), x1 = M.agregar(B, Gf, chave), x0 = M.agregar(B, LY(Gf), chave);
    return k => ({ k, c1: v(k1, k), c0: v(k0, k), f1: v(x1, k), f0: v(x0, k), dsh: (() => { const s1 = M.razao(v(x1, k), v(k1, k)), s0 = M.razao(v(x0, k), v(k0, k)); return s1 != null && s0 != null ? s1 - s0 : null; })() });
  };
  const cats = ORDEM_SEG.filter(s => B.dims.seg.includes(s) && (!c.segs || c.segs.has(s)));
  const deCat = par(porSeg, c.cat, c.foco);
  const linCat = cats.map(deCat).filter(l => l.c1 > 0 || l.c0 > 0).map(l => ({ ...l, rot: `${nomeSeg(l.k)} · share ${l.dsh == null ? "—" : fmt.pp(l.dsh)}` }));
  const regioes = M.REGIOES.filter(r => B.idx.mercado.has(r));
  const deReg = par(porReg, { ...c.cat, mercados: regioes }, { ...c.foco, mercados: regioes });
  const regs = regioes.map(deReg).filter(l => l.c1 > 0 || l.c0 > 0), somaReg = regs.reduce((s, l) => s + l.c1, 0);
  const linReg = regs.sort((x, y) => y.c1 - x.c1).map(l => ({ ...l, rot: `${l.k} (${fmt.num(M.razao(l.c1, somaReg), 0)}%) · ${l.dsh == null ? "—" : fmt.pp(l.dsh)}` }));

  // 4) o que explica a variação de share
  const sh1 = M.razao(f1, c1), sh0 = M.razao(f0, c0), dsh = sh1 - sh0;
  const m1 = M.agregar(B, c.foco, porMarca), m0 = M.agregar(B, LY(c.foco), porMarca);
  let pMarca = [...new Set([...m1.keys(), ...m0.keys()])].map(k => ({ nome: k, d: M.razao(v(m1, k), c1) - M.razao(v(m0, k), c0) })).sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
  if (pMarca.length > 6) pMarca = [...pMarca.slice(0, 6), { nome: "Outras", d: pMarca.slice(6).reduce((s, x) => s + x.d, 0) }];
  const ponte = linCat.length > 1 ? M.ponteCategorias(linCat.map(l => ({ k: l.k, f1: l.f1, f0: l.f0, c1: l.c1, c0: l.c0 }))) : null;
  const pCat = ponte ? [...ponte.perf.map(x => ({ nome: nomeSeg(x.k), d: x.v })), { nome: "Mix entre categorias", d: ponte.mix }] : null;

  const painel = (titulo, sub, g, nota) => h("div", { class: "mov-painel" }, h("h3", {}, titulo), h("div", { class: "sub" }, sub), g, nota ? h("p", { class: "nota" }, nota) : null);
  const alt = n => `height:${Math.max(150, 34 + n * 30)}px`;
  const gFab = div("grafico", alt(linFab.length)), gCat = div("grafico", alt(linCat.length * 1.5)), gReg = div("grafico", alt(linReg.length * 1.5));
  const gPM = div("grafico", alt(pMarca.length + 1)), gPC = pCat ? div("grafico", alt(pCat.length + 1)) : null;
  const leg = h("span", { class: "mov-leg" }, h("i", { style: `background:${COR_MERC}` }), "Mercado", h("i", { style: `background:${COR.anoAtual}` }), c.focoNome);
  const s1 = h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, "Quem ganha e quem perde"), h("span", { class: "sub" }, `variação de ${rotMed} · ${fmt.regiao(c.mercado)} · ${per} vs ano passado · ${un}`)),
    h("div", { class: "mov" },
      painel("Fabricantes", `Δ ${rotMed} por fabricante (${un})`, gFab),
      painel("Categorias", [`Δ ${rotMed}, mercado × ${c.focoNome} (${un}) · Δ share em pp `, leg.cloneNode(true)], gCat),
      painel("Regiões", [`Δ ${rotMed} (${un}) · peso nas 7 regiões (%) · Δ share em pp `, leg], gReg, "Sempre as 7 regionais; o Norte não é lido por região.")));
  const s2 = h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, `O que explica a variação de share de ${c.focoNome}`), h("span", { class: "sub" }, `share ${rotMed} ${fmt.pct(sh0)} → ${fmt.pct(sh1)} (${fmt.pp(dsh)}) · pontos de share`)),
    h("div", { class: "mov dois" },
      painel("Por marca", "pontos de share que cada marca ganhou ou perdeu · soma = variação total", gPM),
      gPC ? painel("Por categoria", "desempenho dentro de cada categoria + efeito do mix · soma = variação total", gPC,
        "Mix = as categorias mudaram de peso no mercado (ganha quando cresce a categoria em que o share é maior).") : null),
    h("p", { class: "nota" }, "O dado mostra o que aconteceu, não o porquê. Qualquer causa = [hipótese a validar com comercial/supply]."));

  // folga para o rótulo do valor caber fora da barra sem invadir o nome da linha
  const folga = x => Math.max(Math.abs(x.min), Math.abs(x.max)) * 0.42;
  const eixos = (rots, largura) => ({
    grid: { left: 8, right: 12, top: 6, bottom: 6, containLabel: true },
    xAxis: { type: "value", show: false, min: x => (x.min < 0 ? x.min - folga(x) : 0), max: x => (x.max > 0 ? x.max + folga(x) : 0) },
    yAxis: { type: "category", inverse: true, data: rots, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { fontSize: 12.5, color: "#1D2433", width: largura, overflow: "truncate" } },
  });
  const rotulo = fmtV => ({ show: true, fontSize: 12, color: "#1D2433", position: "right", formatter: p => fmtV(p.value) });
  const lado = d => ({ value: d, label: { position: d < 0 ? "left" : "right" } });
  const zero = { silent: true, symbol: "none", lineStyle: { color: "#7B8598", width: 1 }, label: { show: false }, data: [{ xAxis: 0 }] };
  const simples = (el, linhas, fmtV, cor) => grafico(el, {
    ...eixos(linhas.map(l => l.nome), 130),
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: fmtV },
    series: [{ type: "bar", barMaxWidth: 20, data: linhas.map(l => ({ ...lado(l.d), itemStyle: { color: cor(l), borderRadius: 3 } })), label: rotulo(fmtV), markLine: zero }],
  });
  const duplo = (el, linhas, fmtV, larg = 170) => grafico(el, {
    ...eixos(linhas.map(l => l.rot), larg),
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: fmtV },
    series: [["Mercado", COR_MERC, l => l.c1 - l.c0], [c.focoNome, COR.anoAtual, l => l.f1 - l.f0]].map(([nome, cor, d], n) => ({
      name: nome, type: "bar", barMaxWidth: 13, barGap: "10%", itemStyle: { color: cor, borderRadius: 2 }, data: linhas.map(l => lado(d(l))), label: rotulo(fmtV), markLine: n ? undefined : zero })),
  });
  const trivial = pMarca.length < 2 && !pCat; // uma marca numa categoria só: não há o que decompor
  const desenhar = () => {
    const fmtD = lista => { const k = casas(lista); return x => fmt.sinal(x / esc, k); };
    simples(gFab, linFab, fmtD(linFab.map(l => l.d)), l => (l.merc ? COR_MERC : l.d < 0 ? COR.desce : COR.sobe));
    duplo(gCat, linCat, fmtD(linCat.flatMap(l => [l.c1 - l.c0, l.f1 - l.f0])));
    duplo(gReg, linReg, fmtD(linReg.flatMap(l => [l.c1 - l.c0, l.f1 - l.f0])), 215);
    const fpp = x => fmt.sinal(x, 1), corPP = l => (Number(l.d.toFixed(1)) < 0 ? COR.desce : Number(l.d.toFixed(1)) > 0 ? COR.sobe : COR.neutro);
    const comTotal = p => [{ nome: "Variação total", d: dsh, merc: true }, ...p];
    if (trivial) return;
    simples(gPM, comTotal(pMarca), fpp, l => (l.merc ? COR.anoAtual : corPP(l)));
    if (gPC) simples(gPC, comTotal(pCat), fpp, l => (l.merc ? COR.anoAtual : corPP(l)));
  };
  return { els: trivial ? [s1] : [s1, s2], desenhar };
}
