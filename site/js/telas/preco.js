// Bloco "Preço" da aba Categorias: o preço está bom? Diferença para a concorrência e para a média da categoria.
// Uma categoria por vez (R$/kg entre categorias mistura mix). Preço sempre valor ÷ kg do agregado; sem leitura se < 1 t.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corMarca, COR } from "../cores.js";
import { h, cartao, div, grafico, seletor, rec, recorteDe } from "../ui.js";
import { celKpi, rotAnterior } from "./shareTopo.js";

const cap = s => s[0] + s.slice(1).toLowerCase();
const porMarca = B => (r, i) => B.dims.marca[B.itemMarca[i]];

/** Gramaturas com venda no recorte G (categoria, região e período), da menor para a maior. */
export function gramaturas(B, G) {
  return [...M.agregar(B, G, (r, i) => B.dims.emb[B.itemEmb[i]])].filter(([e, a]) => e && a.kg > 0).map(x => x[0]).sort((a, b) => parseFloat(a) - parseFloat(b));
}
/** Seletor de gramatura dos blocos de preço da aba Categorias (uma escolha vale para todos eles). Nulo se a categoria só tem uma gramatura no recorte. */
export function seletorGram(lista, atual, setUI) {
  return lista.length > 1 ? [h("span", { class: "rot-sel" }, "Gramatura"), seletor({ "": "Todas", ...Object.fromEntries(lista.map(e => [e, e])) }, atual, v => setUI({ cge: v }), "Gramatura")] : [];
}
/** Concorrentes de referência: marcas de outro fabricante com 1 t ou mais no recorte, da maior para a menor (m1 = volume por marca). */
export function rivaisDe(B, c, m1) {
  const fabsFoco = new Set([...c.focoMarcas].map(m => B.marcaFab.get(m))); // marca do mesmo fabricante do foco não é concorrente
  return [...m1].filter(([m, a]) => !fabsFoco.has(B.marcaFab.get(m)) && a.kg >= 1000).sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
}
// fundo do índice: tom neutro (quente = mais caro por kg, frio = mais barato), mais forte quanto maior a distância de 100; sem verde/vermelho (preço não é bom nem ruim por si só)
const tomIdx = v => { const d = Math.min(Math.abs(v - 100), 40) / 40, a = (0.06 + d * 0.24).toFixed(2); return Math.abs(v - 100) < 0.5 ? "transparent" : v > 100 ? `rgba(230, 145, 56, ${a})` : `rgba(61, 133, 198, ${a})`; };

/** Bloco de preço da aba Categorias: devolve { els, desenhar } para a categoria escolhida (f = filtros já ajustados pela aba). */
export function blocoPreco(B, f, cat, ui = {}, setUI = null) {
  const nome = s => B.meta.segmentos?.[s] ?? s;
  const c = M.contexto(B, { ...f, seg: [cat], item: "" });
  const ACENTO = c.corFoco; // cor do foco nos comparativos
  const G0 = { ...c.base, marcas: null, itens: null }; // categoria no recorte de região e período
  const grams = gramaturas(B, G0), gram = grams.includes(ui.cge) ? ui.cge : "";
  const G = gram ? { ...G0, embs: new Set([gram]) } : G0;
  const Gf = { ...G, marcas: c.focoMarcas };
  const pm = porMarca(B);
  const tot = (Gx, meses) => M.total(M.agregar(B, { ...Gx, meses }));
  const t1 = tot(G, c.meses), f1 = tot(Gf, c.meses);
  const rGram = gram ? ` · só ${gram}` : "";
  const tag = () => rec(recorteDe(B, f).reg, nome(cat) + (gram ? ` ${gram}` : ""));
  const titulo = h("div", { class: "titulo-secao" }, h("h2", {}, "Preço e concorrente de referência", tag()),
    h("span", { class: "sub" }, `${fmt.regiao(c.mercado)} · ${fmt.rotPeriodo(f.modo, c.meses)}`), ...(setUI ? seletorGram(grams, gram, setUI) : []));
  if (t1.kg <= 0 || f1.kg <= 0) return { els: [titulo, h("div", { class: "cartao vazio" }, `Sem venda de ${c.focoNome} no recorte${rGram}.`)], desenhar: () => {} };
  const LY = c.temLY, t0 = LY ? tot(G, c.mesesLY) : null, f0 = LY ? tot(Gf, c.mesesLY) : null;
  const m1 = M.agregar(B, G, pm), m0 = LY ? M.agregar(B, { ...G, meses: c.mesesLY }, pm) : new Map();
  const ant = LY ? rotAnterior(f.modo, c.mesesLY) : "";

  // concorrente de referência do índice: o maior do recorte, ou o escolhido no seletor (qualquer marca de outro fabricante com 1 t ou mais)
  const rivais = rivaisDe(B, c, m1);
  const rival = rivais.includes(ui.crv) ? ui.crv : rivais[0] ?? null;
  const selRival = () => (rivais.length > 1 && setUI ? [h("span", { class: "rot-sel" }, "Concorrente de referência"), seletor(Object.fromEntries(rivais.map(m => [m, m])), rival, v => setUI({ crv: v }), "Concorrente de referência")] : []);
  titulo.append(...selRival());
  const pf = M.precoKg(f1), pc = M.precoKg(t1), pr = rival ? M.precoKg(m1.get(rival)) : null;
  const pf0 = M.precoKg(f0), pc0 = M.precoKg(t0), pr0 = rival ? M.precoKg(m0.get(rival)) : null;
  const iCat = M.indice(pf, pc), iCat0 = M.indice(pf0, pc0), iRiv = M.indice(pf, pr), iRiv0 = M.indice(pf0, pr0);
  const dif = (x, y) => (x != null && y != null ? x - y : null);
  const reais = p => (p == null ? "—" : "R$ " + fmt.num(p, 2));
  const pts = d => (d == null ? null : `${fmt.sinal(d, 0)} ${Math.abs(Math.round(d)) === 1 ? "pt" : "pts"}`);
  // diferença absoluta (R$/kg) = preço do foco − preço da referência; diferença percentual = (preço do foco ÷ preço da referência − 1) × 100
  const difs = (a, b) => (a == null || b == null ? null : [h("b", {}, `${fmt.sinal(a - b, 2).replace(/^([+−±])/, "$1R$ ")}/kg`), " · ", h("b", {}, fmt.varPct((a / b - 1) * 100))]);
  const SEM = "sem base do ano anterior";

  const cxPreco = (rot, p, p0, extra) => celKpi({ rot, num: reais(p), un: p == null ? "menos de 1 t" : "/kg", delta: !LY ? SEM : p == null || p0 == null ? null : fmt.varPct(M.varP(p, p0)), cls: "neutro",
    antes: p0 == null ? null : `${reais(p0)} em ${ant}`, extra, title: "Preço ponderado = valor ÷ volume (R$/kg) no recorte. Sem leitura com menos de 1 t." });
  const cxIdx = (rot, base, i, i0, a, b, semTxt) => celKpi({ rot, num: i == null ? "—" : fmt.num(i, 0), un: base, delta: pts(dif(i, i0)), cls: "neutro", antes: i0 == null ? null : `${fmt.num(i0, 0)} em ${ant}`,
    extra: i == null ? semTxt : ["Diferença: ", ...difs(a, b)], title: "Índice de preço = (preço do foco ÷ preço da referência) × 100. Diferença absoluta = preço do foco − preço da referência; diferença percentual = (preço do foco ÷ preço da referência − 1) × 100." });
  const tiles = h("div", { class: "tiles sem-destaque kpis-preco" },
    cxPreco(`Preço Ponderado ${c.focoNome}`, pf, pf0, null),
    cxPreco("Preço Ponderado da categoria", pc, pc0, `${nome(cat)} · todas as marcas`),
    cxIdx(`Índice ${c.focoNome} vs. categoria`, "Categoria = 100", iCat, iCat0, pf, pc, "menos de 1 t no recorte"),
    cxIdx(rival ? `Índice ${c.focoNome} vs. ${cap(rival)}` : "Índice vs. concorrente", rival ? `${cap(rival)} = 100` : "", iRiv, iRiv0, pf, pr,
      !rival ? "sem concorrente com 1 t ou mais" : `${rival}: ${reais(pr)}/kg${pf == null ? ` · ${c.focoNome} com menos de 1 t` : ""}`));

  // ---------- por região ----------
  const regs = ["T.BR", ...M.REGIOES.filter(r => B.idx.mercado.has(r))];
  const porMerc = r => B.dims.mercado[B.mercado[r]];
  const todos = { ...G, mercados: regs };
  const ag = (extra, meses) => M.agregar(B, { ...todos, ...extra, ...(meses ? { meses } : {}) }, porMerc);
  const vz = new Map(), sR = rival ? { marcas: new Set([rival]) } : null;
  const rg = { c: ag({}), f: ag({ marcas: c.focoMarcas }), r: sR ? ag(sR) : vz,
    c0: LY ? ag({}, c.mesesLY) : vz, f0: LY ? ag({ marcas: c.focoMarcas }, c.mesesLY) : vz, r0: LY && sR ? ag(sR, c.mesesLY) : vz };
  // célula sem preço diz por quê: sem venda no recorte ou menos de 1 t (preço não é calculado)
  const semLeitura = a => h("td", { class: "sem-leitura", title: (a?.kg ?? 0) > 0 ? "Menos de 1 t no recorte: preço não é calculado" : "Sem venda no recorte" }, (a?.kg ?? 0) > 0 ? "< 1 t" : "sem venda");
  const celP = a => (M.precoKg(a) == null ? semLeitura(a) : h("td", {}, "R$ " + fmt.num(M.precoKg(a), 2)));
  const celVar = (a, a0) => { const d = M.varP(M.precoKg(a), M.precoKg(a0)); return h("td", { class: d == null ? "sem-leitura" : "neutro-var", title: d == null ? "Sem preço num dos dois períodos" : null }, d == null ? "—" : fmt.varPct(d)); };
  const celIdx = (i, i0) => { if (i == null) return h("td", { class: "sem-leitura", title: "Sem preço de um dos dois lados (sem venda ou menos de 1 t)" }, "—");
    const td = h("td", { class: "idx" }, h("b", {}, fmt.num(i, 0)), i0 != null ? h("small", {}, ` ${fmt.sinal(i - i0, 0)}`) : null); td.style.background = tomIdx(i); return td; };
  const idx = (a, b) => M.indice(M.precoKg(a), M.precoKg(b));
  const tabReg = h("table", { class: "det simples resumo maior preco-reg" },
    h("thead", {}, h("tr", {}, ...["Regional", `Preço ${c.focoNome} (R$/kg)`, `Var. preço ${c.focoNome}`, "Preço da categoria (R$/kg)", "Índice (categoria = 100)", rival ? `Preço ${rival} (R$/kg)` : "Preço do concorrente", rival ? `Índice (${cap(rival)} = 100)` : "Índice (concorrente = 100)"]
      .map((t, i) => h("th", { class: i ? null : "txt" }, t)))),
    h("tbody", {}, ...regs.map(reg => {
      const a = rg.f.get(reg), k = rg.c.get(reg), b = rg.r.get(reg);
      return h("tr", { class: reg === c.mercado ? "sel" : reg === "T.BR" ? "brasil" : null }, h("td", { class: "txt" }, reg === "T.BR" ? "Total Brasil" : fmt.regiao(reg)), celP(a), celVar(a, rg.f0.get(reg)), celP(k),
        celIdx(idx(a, k), idx(rg.f0.get(reg), rg.c0.get(reg))), rival ? celP(b) : h("td", { class: "sem-leitura" }, "—"), celIdx(rival ? idx(a, b) : null, rival ? idx(rg.f0.get(reg), rg.r0.get(reg)) : null));
    })));

  const gRegua = div("grafico g-alta");
  const larga = sec => { sec.classList.add("larga"); return sec; };
  const comCtl = (sec, els) => { sec.querySelector("header").append(...els); return sec; };
  const grade = h("div", { class: "grade2" },
      larga(comCtl(cartao(["Régua de preço por marca (R$/kg)", tag()], `${fmt.regiao(c.mercado)} · ${gram ? `só ${gram}` : "todas as gramaturas somadas"} · índice entre parênteses: categoria = 100`, gRegua,
        h("p", { class: "nota" }, "Linha tracejada = preço ponderado da categoria (= 100). Só marcas com 1 t ou mais no período e venda no mês de corte. Passe o mouse no ponto para ver o share da marca.")), setUI ? seletorGram(grams, gram, setUI) : [])),
      h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, "Preço por região (R$/kg)", rec(nome(cat) + (gram ? ` ${gram}` : ""))), h("span", { class: "sub" }, `${fmt.rotPeriodo(f.modo, c.meses)}${LY ? ` · variações vs. ${fmt.periodo(c.mesesLY)}` : ""}`), ...selRival()),
        h("div", { class: "tabela-wrap alta" }, tabReg),
        h("p", { class: "nota" }, `Índice = preço ${c.focoNome} ÷ preço da referência × 100; ao lado, a variação em pontos vs. ano anterior. Fundo alaranjado = ${c.focoNome} mais caro por kg; azulado = mais barato; mais forte quanto maior a distância. "< 1 t" = volume insuficiente para calcular preço.`)));
  const desenhar = () => {
    // régua em pontos (dot plot): só marcas presentes no recorte — 1 t ou mais no período e venda no mês de corte —, da mais cara para a mais barata
    const noMes = M.agregar(B, { ...G, meses: [c.corte] }, pm);
    const marcas = [...m1].filter(([m, a]) => a.kg >= 1000 && (noMes.get(m)?.kg ?? 0) > 0).map(([m, a]) => ({ m, p: a.val / a.kg, cor: corMarca(m), sh: M.razao(a.kg, t1.kg) }));
    if (c.focoMarcas.size > 1 && pf != null) marcas.push({ m: `${c.focoNome.toUpperCase()} (total)`, p: pf, cor: ACENTO, sh: M.razao(f1.kg, t1.kg) });
    marcas.sort((x, y) => y.p - x.p);
    if (!marcas.length) { gRegua.replaceChildren(h("p", { class: "vazio" }, "Nenhuma marca com 1 t ou mais no período e venda no mês de corte.")); return; }
    const ix = p => (pc ? ` (${fmt.num((p / pc) * 100, 0)})` : "");
    gRegua.style.height = Math.max(260, 70 + marcas.length * 34) + "px";
    grafico(gRegua, {
      _exp: { barras: true, fmt: v => "R$ " + fmt.num(v, 2), serie: "Preço (R$/kg)" },
      grid: { left: 8, right: 110, top: 24, bottom: 24, containLabel: true },
      tooltip: { trigger: "item", formatter: p => { const x = marcas[p.dataIndex]; return `<b>${x.m}</b><br>Preço: R$ ${fmt.num(x.p, 2)}/kg${pc ? `<br>Índice: ${fmt.num((x.p / pc) * 100, 0)} (categoria = 100)` : ""}<br>Share volume: ${fmt.pct(x.sh)}`; } },
      xAxis: { type: "value", scale: true, axisLabel: { fontSize: 12.5, formatter: v => fmt.num(v, 0) }, splitLine: { show: false } },
      yAxis: { type: "category", inverse: true, data: marcas.map(x => x.m), axisLabel: { fontSize: 12.5 }, axisTick: { show: false }, splitLine: { show: true, lineStyle: { color: "#E3E7EF", type: "dotted" } } },
      series: [{ name: "Preço (R$/kg)", type: "line", lineStyle: { width: 0, opacity: 0 }, symbol: "circle", symbolSize: 15, showSymbol: true, emphasis: { scale: 1.3 },
        data: marcas.map(x => ({ value: +x.p.toFixed(4), itemStyle: { color: x.cor, borderColor: "#fff", borderWidth: 1.5 } })),
        label: { show: true, position: "right", distance: 8, fontSize: 13.5, fontWeight: 600, color: "#1D2433", formatter: p => "R$ " + fmt.num(p.value, 2) + ix(p.value) },
        markLine: pc ? { silent: true, symbol: "none", lineStyle: { color: COR.mercado, type: "dashed", width: 1.5 }, label: { formatter: `Categoria R$ ${fmt.num(pc, 2)}`, position: "start", fontSize: 12.5, color: "#566074" }, data: [{ xAxis: pc }] } : undefined }],
    });
  };
  return { els: [titulo, tiles, grade], desenhar };
}
