// Aba 4 — Concorrência (doc 02 §4). Índice de preço: Friboi = 100, sempre.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corFab, COR } from "../cores.js";
import { h, cartao, div } from "../ui.js";
import { agrupadas, cascata } from "../graficos.js";
import { ORDEM_SEG } from "./categorias.js";

const FABS = ["FRIBOI", "ODERICH", "MARFRIG", "FRISA"];
const COR_ANOS = ["#BFBFBF", COR.anoAnt, COR.anoAtual];

/** Decomposição do Δ valor (doc 03 §4): volume = (Σkg1 − Σkg0) × p0 total; preço = Σs (p1s − p0s) × kg1s; mix = resto. */
export function decompor(seg1, seg0) {
  const tot = m => [...m.values()].reduce((s, a) => ({ kg: s.kg + a.kg, val: s.val + a.val }), { kg: 0, val: 0 });
  const t1 = tot(seg1), t0 = tot(seg0);
  if (t0.kg <= 0 || t1.kg <= 0) return null;
  const volume = (t1.kg - t0.kg) * (t0.val / t0.kg);
  let preco = 0;
  for (const [s, a1] of seg1) { const a0 = seg0.get(s); if (a0?.kg > 0 && a1.kg > 0) preco += (a1.val / a1.kg - a0.val / a0.kg) * a1.kg; }
  return { v0: t0.val, v1: t1.val, volume, preco, mix: t1.val - t0.val - volume - preco };
}

export function renderConcorrencia(raiz, B, est) {
  const c = M.contexto(B, { ...est.f, marca: [], item: "" });
  const nome = s => B.meta.segmentos?.[s] ?? s;
  const fabs = FABS.filter(f => B.dims.fab.includes(f));
  const cats = ORDEM_SEG.filter(s => B.dims.seg.includes(s) && (!c.segs || c.segs.has(s)));
  const porFab = (r, i) => B.dims.fab[B.itemFab[i]], porSeg = (r, i) => B.dims.seg[B.itemSeg[i]];
  const per = `${fmt.regiao(c.mercado)} · ${est.f.modo} ${c.meses.length > 1 ? fmt.mes(c.meses[0]) + "–" : ""}${fmt.mes(c.corte)}`;
  const G = { ...c.base, marcas: null };
  const anos = [-24, -12, 0].map(k => c.meses.map(p => M.deslocar(p, k))).filter(ms => M.temTodos(B, ms));
  const rotAno = ms => `${est.f.modo === "YTD" ? "YTD " : ms.length > 1 ? "até " : ""}${fmt.mes(ms.at(-1))}`;

  const gVol = div("grafico"), gVal = div("grafico"), gPromo = div("grafico"), gCasM = div("grafico"), gCasF = div("grafico");
  // share 3 anos
  const dadosAno = anos.map(ms => ({ ms, fab: M.agregar(B, { ...G, meses: ms }, porFab), tot: M.total(M.agregar(B, { ...c.cat, meses: ms })) }));
  // índice de preço por categoria
  const fabSeg = M.agregar(B, G, (r, i) => `${porFab(r, i)}|${porSeg(r, i)}`);
  const fabTot = dadosAno.at(-1).fab;
  const preco = a => (a && a.kg >= 1000 ? a.val / a.kg : null);
  const indice = (f, s) => { const pf = preco(s ? fabSeg.get(`${f}|${s}`) : fabTot.get(f)), p0 = preco(s ? fabSeg.get(`FRIBOI|${s}`) : fabTot.get("FRIBOI")); return pf && p0 ? (pf / p0) * 100 : null; };
  const linhasIdx = [...cats.map(s => ({ rot: nome(s), s })), ...(cats.length > 1 ? [{ rot: "Total", s: null }] : [])];
  const tabIdx = h("table", { class: "det simples" },
    h("thead", {}, h("tr", {}, h("th", { class: "txt" }, "Categoria"), ...fabs.map(f => h("th", {}, f)))),
    h("tbody", {}, ...linhasIdx.map(l => h("tr", { class: l.s ? null : "total" }, h("td", { class: "txt" }, l.rot), ...fabs.map(f => {
      const v = indice(f, l.s);
      const td = h("td", {}, v == null ? "" : fmt.num(v, 0));
      if (v != null) td.style.setProperty("--barra", `${Math.min(v / 1.5, 100)}%`);
      return td;
    })))));
  // DP das marcas líderes de cada fabricante
  const porMarca = M.agregar(B, G, (r, i) => B.dims.marca[B.itemMarca[i]]);
  const lideres = fabs.map(f => [...porMarca].filter(([m]) => B.marcaFab.get(m) === f).sort((a, b) => b[1].kg - a[1].kg)[0]?.[0]).filter(Boolean);
  const tabDP = h("table", { class: "det simples" },
    h("thead", {}, h("tr", {}, h("th", { class: "txt" }, "Marca líder (fabricante)"), ...cats.map(s => h("th", {}, nome(s))))),
    h("tbody", {}, ...lideres.map(m => h("tr", {}, h("td", { class: "txt" }, `${m} (${B.marcaFab.get(m)})`), ...cats.map(s => {
      const d = M.distMarca(B, c.mercado, c.corte, m, s)?.dp, a = M.distMarca(B, c.mercado, M.anoAnt(c.corte), m, s)?.dp;
      const td = h("td", {}, d == null ? "—" : fmt.num(d, 1), d != null && a != null ? h("small", { class: fmt.classeVar(d - a) }, ` ${fmt.sinal(d - a)}`) : null);
      if (d != null) td.style.setProperty("--barra", `${d}%`);
      return td;
    })))));

  raiz.replaceChildren(h("div", { class: "grade2" },
    cartao("Share volume por fabricante", `${per} · 3 anos`, gVol),
    cartao("Share valor por fabricante", `${per} · 3 anos`, gVal),
    cartao("Índice de preço (Friboi = 100)", per, h("div", { class: "tabela-wrap" }, tabIdx),
      h("p", { class: "nota" }, "Preço = valor ÷ kg do recorte. Acima de 100 = mais caro que Friboi. Em branco se < 1 t.")),
    cartao("% do volume em promoção por fabricante", `${per} vs ano passado`, gPromo),
    cartao("Decomposição do Δ valor — mercado", `${per} vs ano passado · R$ mi`, gCasM),
    cartao(`Decomposição do Δ valor — Friboi`, `${per} vs ano passado · R$ mi`, gCasF),
    h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, "DP das marcas líderes de cada fabricante"), h("span", { class: "sub" }, `${fmt.regiao(c.mercado)} · ${fmt.mes(c.corte)} · variação em pontos vs ${fmt.mes(M.anoAnt(c.corte))}`)),
      h("div", { class: "tabela-wrap" }, tabDP),
      h("p", { class: "nota" }, "DP por marca × segmento (export Marca × Segmento). DP não se soma entre marcas nem entre segmentos."))));

  for (const [el, k] of [[gVol, "kg"], [gVal, "val"]]) {
    agrupadas(el, fabs, dadosAno.map((x, i) => ({ nome: rotAno(x.ms), cor: COR_ANOS[i + 3 - dadosAno.length], dados: fabs.map(f => M.razao(x.fab.get(f)?.[k] ?? 0, x.tot[k])) })), v => fmt.num(v, 1));
  }
  const promo = x => fabs.map(f => { const a = x?.fab.get(f); return a?.kg ? (a.kgp / a.kg) * 100 : null; });
  agrupadas(gPromo, fabs, [
    ...(dadosAno.length > 1 ? [{ nome: "Ano passado", cor: COR.anoAnt, dados: promo(dadosAno.at(-2)) }] : []),
    { nome: "Ano atual", cor: COR.anoAtual, dados: promo(dadosAno.at(-1)) }], v => fmt.num(v, 1));

  const fmtMi = (v, delta) => (delta ? fmt.sinal(v / 1e6, 1) : fmt.num(v / 1e6, 1));
  for (const [el, Gx] of [[gCasM, c.cat], [gCasF, { ...c.base, marcas: new Set([...B.marcaFab].filter(([, f]) => f === "FRIBOI").map(([m]) => m)) }]]) {
    const d = c.temLY ? decompor(M.agregar(B, Gx, porSeg), M.agregar(B, { ...Gx, meses: c.mesesLY }, porSeg)) : null;
    if (!d) { el.replaceChildren(h("p", { class: "vazio" }, "Sem base do ano anterior.")); continue; }
    cascata(el, { nome: "Ano passado", v: d.v0 }, [{ nome: "Volume", v: d.volume }, { nome: "Preço", v: d.preco }, { nome: "Mix", v: d.mix }], { nome: "Ano atual", v: d.v1 }, fmtMi);
  }
}
