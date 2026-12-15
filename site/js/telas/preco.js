// Bloco "Preço" da aba Categorias: o preço está bom? Diferença para a concorrência e para a média da categoria.
// Uma categoria por vez (R$/kg entre categorias mistura mix). Preço sempre valor ÷ kg do agregado; em branco se < 1 t.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corMarca, COR } from "../cores.js";
import { h, cartao, div, grafico, seletor } from "../ui.js";
import { linhas } from "../graficos.js";
import { janela13 } from "./categorias.js";

const ACENTO = COR.friboi; // cor do foco nos comparativos
const cap = s => s[0] + s.slice(1).toLowerCase();

/** Bloco de preço da aba Categorias: devolve { els, desenhar } para a categoria escolhida (f = filtros já ajustados pela aba). */
export function blocoPreco(B, f, cat, ui = {}, setUI = null) {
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
  const fabsFoco = new Set([...c.focoMarcas].map(m => B.marcaFab.get(m))); // marca do mesmo fabricante do foco não é concorrente
  const rivais = [...m1].filter(([m, a]) => !fabsFoco.has(B.marcaFab.get(m)) && a.kg >= 1000).sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
  // concorrente de referência do índice: o maior do recorte, ou o escolhido no seletor (qualquer marca fora do foco com 1 t ou mais)
  const rival = rivais.includes(ui.crv) ? ui.crv : rivais[0] ?? null;
  if (rivais.length > 1 && setUI) titulo.append(h("span", { class: "rot-sel" }, "Concorrente de referência"), seletor(Object.fromEntries(rivais.map(m => [m, m])), rival, v => setUI({ crv: v }), "Concorrente de referência"));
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
      rival ? `${pos(iRiv)} que ${rival} (${reais(pr)}/kg)${rival === rivais[0] ? ", maior concorrente no recorte" : ""}` : "sem concorrente com 1 t ou mais"));

  const cab = (rots, txt = [0]) => h("thead", {}, h("tr", {}, ...rots.map((t, i) => h("th", { class: txt.includes(i) ? "txt" : null }, t))));
  const celIdx = (i, i0) => h("td", {}, i == null ? "" : h("b", {}, fmt.num(i, 0)), i != null && i0 != null ? h("small", { class: "" }, ` ${fmt.sinal(i - i0, 0)}`) : null);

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

  const gRegua = div("grafico g-alta"), gEvo = div("grafico g-alta");
  const grade = h("div", { class: "grade2" },
      cartao(`Régua de preço por marca (R$/kg) — ${nome(cat)}`, `${fmt.regiao(c.mercado)} · todas as gramaturas somadas · índice entre parênteses: Categoria = 100`, gRegua,
        h("p", { class: "nota" }, `Só marcas presentes em ${fmt.regiao(c.mercado)}: 1 t ou mais no período e venda em ${fmt.mes(c.corte)}. Linha tracejada = preço ponderado da categoria (= 100). A régua mistura gramaturas.`)),
      cartao("Preço mês a mês (R$/kg)", `13 meses · valor ÷ volume · ${c.focoNome}, 3 maiores concorrentes e categoria`, gEvo),
      h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, "Preço por região (R$/kg)"), h("span", { class: "sub" }, `${nome(cat)} · mesmo período`)),
        h("div", { class: "tabela-wrap alta" }, tabReg),
        h("p", { class: "nota" }, "A base mostra posição e tendência de preço ao shopper (valor ÷ volume vendido). Não traz margem, custo nem política comercial: se o preço está \"bom\" é decisão do time. Norte não é lido por região.")));
  const desenhar = () => {

  // régua
  // só marcas presentes na região filtrada: 1 t ou mais no período e venda no mês de corte
  const noMes = M.agregar(B, { ...G, meses: [c.corte] }, porMarca);
  const marcas = [...m1].filter(([m, a]) => a.kg >= 1000 && (noMes.get(m)?.kg ?? 0) > 0).map(([m, a]) => ({ m, p: a.val / a.kg, cor: corMarca(m) }));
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

  };
  return { els: [titulo, tiles, grade], desenhar };
}
