// Bloco "Preço" da aba Categorias: o preço está bom? Diferença para a concorrência e para a média da categoria.
// Uma categoria por vez (R$/kg entre categorias mistura mix). Preço sempre valor ÷ kg do agregado; em branco se < 1 t.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corMarca, COR } from "../cores.js";
import { h, cartao, div, grafico } from "../ui.js";
import { linhas } from "../graficos.js";
import { janela13 } from "./categorias.js";

const ACENTO = COR.friboi; // cor do foco nos comparativos
const cap = s => s[0] + s.slice(1).toLowerCase();

/** Bloco de preço da aba Categorias: devolve { els, desenhar } para a categoria escolhida (f = filtros já ajustados pela aba). */
export function blocoPreco(B, f, cat) {
  const nome = s => B.meta.segmentos?.[s] ?? s;
  const c = M.contexto(B, { ...f, seg: [cat], item: "" });
  const G = { ...c.base, marcas: null, itens: null }; // categoria no recorte de região e período
  const Gf = { ...G, marcas: c.focoMarcas };
  const porMarca = (r, i) => B.dims.marca[B.itemMarca[i]];
  const tot = (Gx, meses) => M.total(M.agregar(B, { ...Gx, meses }));
  const t1 = tot(G, c.meses), f1 = tot(Gf, c.meses);
  const titulo = h("div", { class: "titulo-secao" }, h("h2", {}, `Preço — ${nome(cat)}`),
    h("span", { class: "sub" }, `${fmt.regiao(c.mercado)} · ${f.modo} ${c.meses.length > 1 ? fmt.mes(c.meses[0]) + "–" : ""}${fmt.mes(c.corte)} · R$/kg = valor ÷ volume · cada índice traz a base (= 100) no título`));
  if (t1.kg <= 0 || f1.kg <= 0) return { els: [titulo, h("div", { class: "cartao vazio" }, "Sem venda no recorte.")], desenhar: () => {} };
  const LY = c.temLY, t0 = LY ? tot(G, c.mesesLY) : null, f0 = LY ? tot(Gf, c.mesesLY) : null;
  const m1 = M.agregar(B, G, porMarca), m0 = LY ? M.agregar(B, { ...G, meses: c.mesesLY }, porMarca) : new Map();

  // principal concorrente = marca fora do foco com mais volume no recorte
  const rivais = [...m1].filter(([m, a]) => !c.focoMarcas.has(m) && a.kg >= 1000).sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
  const rival = rivais[0] ?? null;
  const pf = M.precoKg(f1), pc = M.precoKg(t1), pr = rival ? M.precoKg(m1.get(rival)) : null;
  const pf0 = M.precoKg(f0), pc0 = M.precoKg(t0), pr0 = rival ? M.precoKg(m0.get(rival)) : null;
  const iCat = M.indice(pf, pc), iCat0 = M.indice(pf0, pc0), iRiv = M.indice(pf, pr), iRiv0 = M.indice(pf0, pr0);
  const dif = (x, y) => (x != null && y != null ? x - y : null);
  const reais = p => (p == null ? "—" : "R$ " + fmt.num(p, 2));
  const base = rival ? `${cap(rival)} = 100` : "";
  const pontos = d => (d == null ? "" : `${fmt.sinal(d, 0)} ${Math.abs(Math.round(d)) === 1 ? "ponto" : "pontos"} vs ano passado`);
  const pos = i => (i == null ? "" : Math.abs(i - 100) < 0.5 ? "igual" : i > 100 ? `${fmt.num(i - 100, 0)}% mais caro` : `${fmt.num(100 - i, 0)}% mais barato`);

  const tile = (rot, v, d, txt, dica) => h("div", { class: "tile" }, h("div", { class: "tile-rot" }, rot), h("div", { class: "tile-num" }, v),
    d == null ? h("span", { class: "chip" }, "sem base do ano anterior") : h("span", { class: "chip neutro-var" }, txt), dica ? h("div", { class: "tile-dica" }, dica) : null);
  const tiles = h("div", { class: "tiles" },
    tile(`Preço ${c.focoNome}`, reais(pf), M.varP(pf, pf0), `${fmt.varPct(M.varP(pf, pf0))} vs ano passado`, "R$/kg · valor ÷ volume"),
    tile(`Preço da categoria`, reais(pc), M.varP(pc, pc0), `${fmt.varPct(M.varP(pc, pc0))} vs ano passado`, `${nome(cat)} · todas as marcas`),
    tile(`Índice de preço ${c.focoNome} · Categoria = 100`, iCat == null ? "—" : fmt.num(iCat, 0), dif(iCat, iCat0), pontos(dif(iCat, iCat0)), iCat == null ? "" : `${pos(iCat)} que a média da categoria, por kg`),
    tile(rival ? `Índice de preço ${c.focoNome} · ${base}` : "Índice contra o concorrente", iRiv == null ? "—" : fmt.num(iRiv, 0), dif(iRiv, iRiv0), pontos(dif(iRiv, iRiv0)),
      rival ? `${pos(iRiv)} que ${rival} (${reais(pr)}/kg), maior concorrente no recorte` : "sem concorrente com 1 t ou mais"));

  // ---------- por embalagem (mesma gramatura = comparação justa) ----------
  const porEmb = (r, i) => B.dims.emb[B.itemEmb[i]];
  const Gr = { ...G, marcas: new Set(B.dims.marca.filter(m => !c.focoMarcas.has(m))) };
  const e = { c: M.agregar(B, G, porEmb), f: M.agregar(B, Gf, porEmb), r: M.agregar(B, Gr, porEmb),
    f0: LY ? M.agregar(B, { ...Gf, meses: c.mesesLY }, porEmb) : new Map(), r0: LY ? M.agregar(B, { ...Gr, meses: c.mesesLY }, porEmb) : new Map() };
  const embs = [...e.c].filter(([, a]) => a.kg >= 1000).map(([k]) => k).sort((x, y) => parseFloat(x) - parseFloat(y));
  const cab = (rots, txt = [0]) => h("thead", {}, h("tr", {}, ...rots.map((t, i) => h("th", { class: txt.includes(i) ? "txt" : null }, t))));
  const celIdx = (i, i0) => h("td", {}, i == null ? "" : h("b", {}, fmt.num(i, 0)), i != null && i0 != null ? h("small", { class: "" }, ` ${fmt.sinal(i - i0, 0)}`) : null);
  const tabEmb = h("table", { class: "det simples resumo" },
    cab(["Gramatura", `Volume ${c.focoNome}`, "Volume demais marcas", `Preço ${c.focoNome} (R$/kg)`, "Preço demais marcas (R$/kg)", "Índice (Demais marcas = 100)"]),
    h("tbody", {}, ...embs.map(k => {
      const a = e.f.get(k), b = e.r.get(k);
      return h("tr", {}, h("td", { class: "txt" }, k), h("td", {}, a ? fmt.t(a.kg) : "—"), h("td", {}, b ? fmt.t(b.kg) : "—"),
        h("td", {}, fmt.preco(a?.val, a?.kg)), h("td", {}, fmt.preco(b?.val, b?.kg)),
        celIdx(M.indice(M.precoKg(a), M.precoKg(b)), M.indice(M.precoKg(e.f0.get(k)), M.precoKg(e.r0.get(k)))));
    })));

  // ---------- por região ----------
  const regs = ["T.BR", ...M.REGIOES.filter(r => B.idx.mercado.has(r))];
  const porMerc = r => B.dims.mercado[B.mercado[r]];
  const todos = { ...G, mercados: regs };
  const rg = { c: M.agregar(B, todos, porMerc), f: M.agregar(B, { ...todos, marcas: c.focoMarcas }, porMerc),
    r: rival ? M.agregar(B, { ...todos, marcas: new Set([rival]) }, porMerc) : new Map(),
    c0: LY ? M.agregar(B, { ...todos, meses: c.mesesLY }, porMerc) : new Map(), f0: LY ? M.agregar(B, { ...todos, marcas: c.focoMarcas, meses: c.mesesLY }, porMerc) : new Map() };
  const tabReg = h("table", { class: "det simples resumo" },
    cab(["Região", `Preço ${c.focoNome} (R$/kg)`, "Preço da categoria (R$/kg)", "Índice (Categoria = 100)", rival ? `Preço ${rival} (R$/kg)` : "Concorrente", rival ? `Índice (${base})` : "Índice"]),
    h("tbody", {}, ...regs.map(reg => {
      const a = rg.f.get(reg), k = rg.c.get(reg), b = rg.r.get(reg);
      return h("tr", { class: reg === c.mercado ? "sel" : null }, h("td", { class: "txt" }, fmt.regiao(reg)), h("td", {}, fmt.preco(a?.val, a?.kg)), h("td", {}, fmt.preco(k?.val, k?.kg)),
        celIdx(M.indice(M.precoKg(a), M.precoKg(k)), M.indice(M.precoKg(rg.f0.get(reg)), M.precoKg(rg.c0.get(reg)))),
        h("td", {}, fmt.preco(b?.val, b?.kg)), celIdx(M.indice(M.precoKg(a), M.precoKg(b)), null));
    })));

  const demais = [...m1].filter(([m, x]) => !c.focoMarcas.has(m) && x.kg > 0).sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
  const larga = (...args) => { const s = cartao(...args); s.classList.add("larga"); return s; };
  const gRegua = div("grafico g-alta"), gEvo = div("grafico g-alta"), gGap = div("grafico", "height:430px");
  const grade = h("div", { class: "grade2" },
      larga("Mesma embalagem, preço lado a lado", `${c.focoNome} × demais marcas na mesma gramatura · R$/kg · índice: Demais marcas = 100`, h("div", { class: "tabela-wrap" }, tabEmb),
        h("p", { class: "nota", title: demais.join(", ") }, `Grupos comparados: ${c.focoNome} contra as demais marcas somadas (${demais.slice(0, 6).join(", ")}${demais.length > 6 ? ` e mais ${demais.length - 6}` : ""}). ` +
          "Índice acima de 100 = foco mais caro por kg que as demais marcas naquela gramatura. Número pequeno = variação do índice, em pontos, vs ano passado. Só gramaturas com 1 t ou mais; preço em branco se < 1 t.")),
      cartao(`Régua de preço por marca (R$/kg) — ${nome(cat)}`, "todas as gramaturas somadas · índice entre parênteses: Categoria = 100", gRegua,
        h("p", { class: "nota" }, "Marcas com 1 t ou mais no recorte. Linha tracejada = preço ponderado da categoria (= 100). A régua mistura gramaturas; a comparação dentro da mesma embalagem está ao lado.")),
      cartao("Preço mês a mês (R$/kg)", "13 meses · valor ÷ volume", gEvo),
      larga(rival ? `Diferença de preço para ${rival} e share ${c.focoNome} — mesmos meses` : "Diferença de preço e share", "13 meses · dois gráficos com o mesmo eixo de meses, cada um na sua unidade", gGap,
        h("p", { class: "nota" }, `Em cima: quanto o preço de ${c.focoNome} ficou acima (+) ou abaixo (−) do de ${rival ?? "concorrente"}, em %${rival ? ` (${base})` : ""}. Embaixo: share volume de ${c.focoNome} na categoria, em %. ` +
          "Os gráficos estão alinhados para mostrar coincidências no tempo. O dado não demonstra que a mudança de preço causou a variação de share: [hipótese a validar com comercial/supply].")),
      h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, "Preço por região (R$/kg)"), h("span", { class: "sub" }, `${nome(cat)} · mesmo período`)),
        h("div", { class: "tabela-wrap alta" }, tabReg),
        h("p", { class: "nota" }, "A base mostra posição e tendência de preço ao shopper (valor ÷ volume vendido). Não traz margem, custo nem política comercial: se o preço está \"bom\" é decisão do time. Norte não é lido por região.")));
  const desenhar = () => {

  // régua
  const marcas = [...m1].filter(([, a]) => a.kg >= 1000).map(([m, a]) => ({ m, p: a.val / a.kg, cor: corMarca(m) }));
  if (c.focoMarcas.size > 1 && pf != null) marcas.push({ m: `${c.focoNome.toUpperCase()} (total)`, p: pf, cor: ACENTO });
  marcas.sort((x, y) => y.p - x.p);
  grafico(gRegua, {
    grid: { left: 8, right: 96, top: 24, bottom: 24, containLabel: true },
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => fmt.num(v, 2) + " R$/kg" },
    xAxis: { type: "value", scale: true, min: v => Math.floor(v.min * 0.85), axisLabel: { fontSize: 12, formatter: v => fmt.num(v, 0) } },
    yAxis: { type: "category", inverse: true, data: marcas.map(x => x.m), axisLabel: { fontSize: 12.5 } },
    series: [{ type: "bar", barMaxWidth: 16, data: marcas.map(x => ({ value: x.p, itemStyle: { color: x.cor, borderRadius: [0, 5, 5, 0] } })),
      label: { show: true, position: "right", fontSize: 12.5, formatter: p => `${fmt.num(p.value, 2)} (${fmt.num((p.value / pc) * 100, 0)})` },
      markLine: pc ? { silent: true, symbol: "none", lineStyle: { color: COR.mercado, type: "dashed" }, label: { formatter: "Categoria = 100", position: "start", fontSize: 12, color: "#566074" }, data: [{ xAxis: pc }] } : undefined }],
  });

  // 13 meses
  const meses = janela13(B, c.corte), porMes = r => B.dims.periodo[B.periodo[r]];
  const G13 = { ...G, meses };
  const sFoco = M.agregar(B, { ...G13, marcas: c.focoMarcas }, porMes), sCat = M.agregar(B, G13, porMes);
  const sMarca = M.agregar(B, G13, (r, i) => `${porMes(r)}|${porMarca(r, i)}`);
  const serieP = mapa => meses.map(p => M.precoKg(mapa.get(p)));
  linhas(gEvo, meses.map(fmt.mes), [
    { nome: c.focoNome, cor: ACENTO, largura: 3.5, dados: serieP(sFoco), rotuloFim: true },
    ...rivais.slice(0, 3).map(m => ({ nome: m, cor: corMarca(m), dados: meses.map(p => M.precoKg(sMarca.get(`${p}|${m}`))) })),
    { nome: "Categoria", cor: COR.mercado, tracejado: true, semPontos: true, dados: serieP(sCat) },
  ], v => fmt.num(v, 2), { un: " R$/kg" });

  if (!rival) { gGap.replaceChildren(h("p", { class: "vazio" }, "Sem concorrente com 1 t ou mais no recorte.")); return; }
  const gap = meses.map(p => { const a = M.precoKg(sFoco.get(p)), b = M.precoKg(sMarca.get(`${p}|${rival}`)); return a && b ? (a / b - 1) * 100 : null; });
  const share = meses.map(p => M.razao(sFoco.get(p)?.kg ?? 0, sCat.get(p)?.kg ?? 0));
  const xs = meses.map(fmt.mes), eixoX = (g, rot) => ({ type: "category", gridIndex: g, data: xs, axisTick: { show: false }, axisLabel: { show: rot, fontSize: 12 } });
  const tit = (txt, top) => ({ text: txt, left: 0, top, textStyle: { fontSize: 12.5, fontWeight: 600, color: "#1D2433" } });
  grafico(gGap, {
    title: [tit(`Diferença de preço: ${c.focoNome} vs ${rival} (%) · ${base}`, 0), tit(`Share volume ${c.focoNome} na categoria (%)`, "52%")],
    grid: [{ left: 52, right: 16, top: 34, height: "34%" }, { left: 52, right: 16, top: "62%", bottom: 26 }],
    axisPointer: { link: [{ xAxisIndex: "all" }] },
    tooltip: { trigger: "axis", formatter: ps => `<b>${ps[0].axisValue}</b>` + ps.map(q => `<br>${q.marker}${q.seriesName}: <b>${q.value == null ? "—" : q.seriesIndex ? fmt.pct(q.value) : fmt.varPct(q.value)}</b>`).join("") },
    xAxis: [eixoX(0, false), { ...eixoX(1, true), boundaryGap: true }],
    yAxis: [{ type: "value", gridIndex: 0, splitNumber: 3, axisLabel: { fontSize: 12, formatter: v => fmt.sinal(v, 0) + "%" } },
      { type: "value", gridIndex: 1, scale: true, splitNumber: 3, axisLabel: { fontSize: 12, formatter: v => fmt.num(v, 0) + "%" } }],
    series: [
      { name: `Diferença de preço vs ${rival}`, type: "bar", barMaxWidth: 22, data: gap.map(v => (v == null ? null : { value: v, label: { position: v < 0 ? "bottom" : "top" } })), itemStyle: { color: "#9DB7D5", borderRadius: 3 },
        label: { show: true, fontSize: 11.5, color: "#1D2433", formatter: p => (p.value == null ? "" : fmt.sinal(p.value, 0) + "%") },
        markLine: { silent: true, symbol: "none", lineStyle: { color: "#566074", width: 1 }, label: { show: false }, data: [{ yAxis: 0 }] } },
      { name: `Share volume ${c.focoNome}`, type: "line", xAxisIndex: 1, yAxisIndex: 1, data: share, lineStyle: { color: ACENTO, width: 2.5 }, itemStyle: { color: ACENTO }, symbolSize: 5,
        label: { show: true, position: "top", fontSize: 11.5, color: "#1D2433", formatter: p => (p.value == null ? "" : fmt.num(p.value, 1)) } },
    ],
  });
  };
  return { els: [titulo, tiles, grade], desenhar };
}
