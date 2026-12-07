// Aba "Preço": o preço está bom? Diferença para a concorrência e para a média da categoria.
// Uma categoria por vez (R$/kg entre categorias mistura mix). Preço sempre valor ÷ kg do agregado; em branco se < 1 t.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corMarca, COR } from "../cores.js";
import { h, cartao, div, grafico, botoes } from "../ui.js";
import { linhas } from "../graficos.js";
import { ORDEM_SEG, janela13 } from "./categorias.js";

const ACENTO = "#2F6FED";

export function renderPreco(raiz, B, est, setUI) {
  const segs = ORDEM_SEG.filter(s => B.dims.seg.includes(s));
  const fixa = est.f.seg.length === 1 && segs.includes(est.f.seg[0]);
  const cat = fixa ? est.f.seg[0] : segs.includes(est.ui.cat) ? est.ui.cat : segs[0];
  const nome = s => B.meta.segmentos?.[s] ?? s;
  const c = M.contexto(B, { ...est.f, seg: [cat], item: "" });
  const G = { ...c.base, marcas: null, itens: null }; // categoria no recorte de região, período e embalagem
  const Gf = { ...G, marcas: c.focoMarcas };
  const porMarca = (r, i) => B.dims.marca[B.itemMarca[i]];
  const tot = (Gx, meses) => M.total(M.agregar(B, { ...Gx, meses }));
  const t1 = tot(G, c.meses), f1 = tot(Gf, c.meses);
  const barra = h("div", { class: "barra-topo" }, fixa ? null : botoes(Object.fromEntries(segs.map(s => [s, nome(s)])), cat, v => setUI({ cat: v })),
    h("span", { class: "sub" }, `${c.mercado === "T.BR" ? "Brasil" : c.mercado} · ${est.f.modo} ${c.meses.length > 1 ? fmt.mes(c.meses[0]) + "–" : ""}${fmt.mes(c.corte)}${c.embs ? " · embalagem: " + [...c.embs].join(", ") : ""} · uma categoria por vez`));
  if (t1.kg <= 0 || f1.kg <= 0) { raiz.replaceChildren(barra, h("div", { class: "cartao vazio" }, "Sem venda no recorte. Ajuste ou limpe os filtros.")); return; }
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
  const pos = i => (i == null ? "" : Math.abs(i - 100) < 0.5 ? "igual" : i > 100 ? `${fmt.num(i - 100, 0)}% mais caro` : `${fmt.num(100 - i, 0)}% mais barato`);

  const tile = (rot, v, d, txt, dica) => h("div", { class: "tile" }, h("div", { class: "tile-rot" }, rot), h("div", { class: "tile-num" }, v),
    d == null ? h("span", { class: "chip" }, "sem base do ano anterior") : h("span", { class: "chip neutro-var" }, txt), dica ? h("div", { class: "tile-dica" }, dica) : null);
  const tiles = h("div", { class: "tiles" },
    tile(`Preço ${c.focoNome}`, reais(pf), M.varP(pf, pf0), `${fmt.varPct(M.varP(pf, pf0))} vs ano passado`, "R$/kg · valor ÷ volume"),
    tile(`Preço da categoria`, reais(pc), M.varP(pc, pc0), `${fmt.varPct(M.varP(pc, pc0))} vs ano passado`, `${nome(cat)} · todas as marcas`),
    tile("Contra a categoria", iCat == null ? "—" : pos(iCat), dif(iCat, iCat0), `índice ${fmt.num(iCat, 0)} · ${fmt.sinal(dif(iCat, iCat0), 0)} vs ano passado`, "100 = preço médio da categoria"),
    tile(rival ? `Contra ${rival}` : "Contra o concorrente", iRiv == null ? "—" : pos(iRiv), dif(iRiv, iRiv0), `índice ${fmt.num(iRiv, 0)} · ${fmt.sinal(dif(iRiv, iRiv0), 0)} vs ano passado`,
      rival ? `${rival}: ${reais(pr)}/kg · maior concorrente no recorte` : "sem concorrente com 1 t ou mais"));

  // ---------- por embalagem (mesma gramatura = comparação justa) ----------
  const porEmb = (r, i) => B.dims.emb[B.itemEmb[i]];
  const Gr = { ...G, marcas: new Set(B.dims.marca.filter(m => !c.focoMarcas.has(m))) };
  const e = { c: M.agregar(B, G, porEmb), f: M.agregar(B, Gf, porEmb), r: M.agregar(B, Gr, porEmb),
    f0: LY ? M.agregar(B, { ...Gf, meses: c.mesesLY }, porEmb) : new Map(), r0: LY ? M.agregar(B, { ...Gr, meses: c.mesesLY }, porEmb) : new Map() };
  const embs = [...e.c].filter(([, a]) => a.kg >= 1000).map(([k]) => k).sort((x, y) => parseFloat(x) - parseFloat(y));
  const cab = (rots, txt = [0]) => h("thead", {}, h("tr", {}, ...rots.map((t, i) => h("th", { class: txt.includes(i) ? "txt" : null }, t))));
  const celIdx = (i, i0) => h("td", {}, i == null ? "" : h("b", {}, fmt.num(i, 0)), i != null && i0 != null ? h("small", { class: "" }, ` ${fmt.sinal(i - i0, 0)}`) : null);
  const tabEmb = h("table", { class: "det simples resumo" },
    cab(["Embalagem", `Volume ${c.focoNome}`, "Volume outros", `Preço ${c.focoNome}`, "Preço outros", "Índice"]),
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
    cab(["Região", `Preço ${c.focoNome}`, "Preço da categoria", "Índice (categoria = 100)", rival ? `Preço ${rival}` : "Concorrente", rival ? `Índice (${rival} = 100)` : "Índice"]),
    h("tbody", {}, ...regs.map(reg => {
      const a = rg.f.get(reg), k = rg.c.get(reg), b = rg.r.get(reg);
      return h("tr", { class: reg === c.mercado ? "sel" : null }, h("td", { class: "txt" }, reg === "T.BR" ? "Brasil" : reg), h("td", {}, fmt.preco(a?.val, a?.kg)), h("td", {}, fmt.preco(k?.val, k?.kg)),
        celIdx(M.indice(M.precoKg(a), M.precoKg(k)), M.indice(M.precoKg(rg.f0.get(reg)), M.precoKg(rg.c0.get(reg)))),
        h("td", {}, fmt.preco(b?.val, b?.kg)), celIdx(M.indice(M.precoKg(a), M.precoKg(b)), null));
    })));

  const gRegua = div("grafico g-alta"), gEvo = div("grafico g-alta"), gGap = div("grafico");
  raiz.replaceChildren(barra, tiles,
    h("div", { class: "grade2" },
      cartao(`Régua de preço — ${nome(cat)}`, "R$/kg por marca · linha tracejada = média da categoria", gRegua,
        h("p", { class: "nota" }, "Marcas com 1 t ou mais no recorte. O número entre parênteses é o índice contra a categoria (100 = média).")),
      cartao("Preço mês a mês", "R$/kg · 13 meses", gEvo),
      cartao(rival ? `Diferença de preço para ${rival} × share ${c.focoNome}` : "Diferença de preço × share", "13 meses · sinais associados, não causa", gGap,
        h("p", { class: "nota" }, "Barras = quanto o preço do foco está acima (+) ou abaixo (−) do concorrente, em %. Linha = share volume. Se as duas andam juntas é um sinal a investigar, não prova: [hipótese a validar com comercial/supply].")),
      cartao("Mesma embalagem, preço lado a lado", "compara dentro da mesma gramatura para não misturar mix", h("div", { class: "tabela-wrap" }, tabEmb),
        h("p", { class: "nota" }, "Outros = todas as marcas fora do foco, somadas (= 100 no índice). Índice acima de 100 = foco mais caro por kg. Número pequeno = variação do índice vs ano passado. Em branco se < 1 t.")),
      h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, "Preço por região"), h("span", { class: "sub" }, `${nome(cat)} · mesmo período`)),
        h("div", { class: "tabela-wrap alta" }, tabReg),
        h("p", { class: "nota" }, "A base mostra posição e tendência de preço ao shopper (valor ÷ volume vendido). Não traz margem, custo nem política comercial: se o preço está \"bom\" é decisão do time. Norte não é lido por região."))));

  // régua
  const marcas = [...m1].filter(([, a]) => a.kg >= 1000).map(([m, a]) => ({ m, p: a.val / a.kg, cor: corMarca(m) }));
  if (c.focoMarcas.size > 1 && pf != null) marcas.push({ m: `${c.focoNome.toUpperCase()} (total)`, p: pf, cor: ACENTO });
  marcas.sort((x, y) => y.p - x.p);
  grafico(gRegua, {
    grid: { left: 8, right: 96, top: 24, bottom: 24, containLabel: true },
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => "R$ " + fmt.num(v, 2) + "/kg" },
    xAxis: { type: "value", scale: true, min: v => Math.floor(v.min * 0.85), axisLabel: { fontSize: 12, formatter: v => fmt.num(v, 0) } },
    yAxis: { type: "category", inverse: true, data: marcas.map(x => x.m), axisLabel: { fontSize: 12.5 } },
    series: [{ type: "bar", barMaxWidth: 16, data: marcas.map(x => ({ value: x.p, itemStyle: { color: x.cor, borderRadius: [0, 5, 5, 0] } })),
      label: { show: true, position: "right", fontSize: 12.5, formatter: p => `R$ ${fmt.num(p.value, 2)} (${fmt.num((p.value / pc) * 100, 0)})` },
      markLine: pc ? { silent: true, symbol: "none", lineStyle: { color: COR.anoAnt, type: "dashed" }, label: { formatter: "categoria", position: "start", fontSize: 12, color: COR.anoAnt }, data: [{ xAxis: pc }] } : undefined }],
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
    { nome: "Categoria", cor: COR.anoAnt, tracejado: true, semPontos: true, dados: serieP(sCat) },
  ], v => fmt.num(v, 2));

  if (!rival) { gGap.replaceChildren(h("p", { class: "vazio" }, "Sem concorrente com 1 t ou mais no recorte.")); return; }
  const gap = meses.map(p => { const a = M.precoKg(sFoco.get(p)), b = M.precoKg(sMarca.get(`${p}|${rival}`)); return a && b ? (a / b - 1) * 100 : null; });
  const share = meses.map(p => M.razao(sFoco.get(p)?.kg ?? 0, sCat.get(p)?.kg ?? 0));
  grafico(gGap, {
    grid: { left: 44, right: 44, top: 34, bottom: 24 },
    legend: { top: 0, textStyle: { fontSize: 12.5 } },
    tooltip: { trigger: "axis" },
    xAxis: { type: "category", data: meses.map(fmt.mes), axisLabel: { fontSize: 12 } },
    yAxis: [{ type: "value", axisLabel: { fontSize: 12, formatter: v => fmt.num(v, 0) + "%" } },
      { type: "value", scale: true, splitLine: { show: false }, axisLabel: { fontSize: 12, formatter: v => fmt.num(v, 0) } }],
    series: [
      { name: `Preço vs ${rival} (%)`, type: "bar", barMaxWidth: 22, data: gap, itemStyle: { color: "#A9C3F7" }, tooltip: { valueFormatter: v => (v == null ? "—" : fmt.varPct(v)) },
        label: { show: true, position: "top", fontSize: 11.5, formatter: p => (p.value == null ? "" : fmt.sinal(p.value, 0)) } },
      { name: `Share ${c.focoNome} (%)`, type: "line", yAxisIndex: 1, data: share, lineStyle: { color: COR.anoAtual, width: 2.5 }, itemStyle: { color: COR.anoAtual }, symbolSize: 5, tooltip: { valueFormatter: v => (v == null ? "—" : fmt.pct(v)) } },
    ],
  });
}
