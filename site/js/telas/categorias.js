// Aba 2 — Categorias (doc 02 §2): visões das abas de categoria do check.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corMarca, COR } from "../cores.js";
import { h, botoes, cartao, div, grafico, rec, recorteDe } from "../ui.js";
import { linhas, agrupadas, destacar } from "../graficos.js";
import { blocoEvolutivo } from "./evolutivos.js";
import { blocoPreco } from "./preco.js";
import { textoSobre } from "./shareTopo.js";

export const ORDEM_SEG = M.ORDEM_SEG;
const COR_ANOS = ["#BFBFBF", COR.anoAnt, COR.anoAtual];

export const mesesAno = (ano, mm) => Array.from({ length: mm }, (_, k) => `${ano}-${String(k + 1).padStart(2, "0")}`);
export const janela13 = (B, corte) => Array.from({ length: 13 }, (_, k) => M.deslocar(corte, k - 12)).filter(p => B.idx.periodo.has(p));

export function renderCategorias(raiz, B, est, setUI, setF) {
  // com Categoria no filtro do topo, a aba mostra só as categorias filtradas
  const segs = ORDEM_SEG.filter(s => B.dims.seg.includes(s) && (!est.f.seg.length || est.f.seg.includes(s)));
  const cat = segs.includes(est.ui.cat) ? est.ui.cat : segs[0];
  const nome = s => B.meta.segmentos?.[s] ?? s;
  const c = M.contexto(B, { ...est.f, seg: [cat], item: "" });
  const per = fmt.rotPeriodo(est.f.modo, c.meses);
  const campo = est.ui.csm === "val" ? "val" : "kg", rotMed = campo === "val" ? "valor" : "volume"; // botão Volume / Valor dos gráficos de share
  const ano = +c.corte.slice(0, 4), mm = +c.corte.slice(5);
  const anos = [ano - 2, ano - 1, ano].filter(a => M.temTodos(B, mesesAno(a, mm)));
  const G = c.cat, porMarca = (meses) => M.agregar(B, { ...G, meses }, (r, i) => B.dims.marca[B.itemMarca[i]]);
  const t1 = M.total(M.agregar(B, G)), t0 = c.temLY ? M.total(M.agregar(B, { ...G, meses: c.mesesLY })) : null;
  if (t1.kg <= 0) { raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem venda no recorte.")); return; }
  const f1 = M.total(M.agregar(B, c.foco)), f0 = c.temLY ? M.total(M.agregar(B, { ...c.foco, meses: c.mesesLY })) : null;
  const var_ = (a, b) => (b > 0 ? (a / b - 1) * 100 : null);

  // marcas relevantes: share >= 1% no YTD, ordenadas por volume
  const mAtual = porMarca(c.meses);
  const marcas = [...mAtual].filter(([, a]) => a[campo] / t1[campo] >= 0.01).sort((a, b) => b[1][campo] - a[1][campo]).map(x => x[0]);
  // marca escolhida no filtro: fica em destaque nos gráficos; o denominador do share continua sendo a categoria inteira
  const sel = est.f.marca.filter(m => (mAtual.get(m)?.[campo] ?? 0) > 0);
  const comSel = n => [...new Set([...marcas.slice(0, n), ...sel])];
  const fora = [...mAtual].filter(([m, a]) => !comSel(8).includes(m) && a[campo] > 0).sort((a, b) => b[1][campo] - a[1][campo]);
  const shFora = M.razao(fora.reduce((s, [, a]) => s + a[campo], 0), t1[campo]);
  const irItens = h("button", { type: "button", class: "btn-sec" }, `Ver SKUs de ${nome(cat)} →`);
  irItens.addEventListener("click", () => setF({ aba: "itens", de: "categorias", seg: [cat] }));

  const kpi = (rot, v, d, unidD) => h("div", { class: "tile" }, h("div", { class: "tile-rot" }, rot), h("div", { class: "tile-num" }, v),
    h("span", { class: "chip " + (unidD === "neutro" ? "neutro-var" : fmt.classeVar(d)) }, d == null ? "—" : `${unidD === "pp" ? fmt.pp(d) : fmt.varPct(d)} vs ano passado`));
  // caixa de variação: o número grande é a variação % de volume; embaixo, a diferença em toneladas sobre o ano anterior (21/12/2026)
  const kvar = (rot, a, b, dica) => { const d = b > 0 ? var_(a, b) : null;
    return h("div", { class: "tile" }, h("div", { class: "tile-rot" }, rot), h("div", { class: "tile-num " + fmt.classeVar(d) }, d == null ? "—" : fmt.varPct(d)),
      h("span", { class: "chip " + fmt.classeVar(d) }, b > 0 ? `${fmt.deltaMedida("kg", a - b)} vs ano passado` : fmt.t(a)), h("div", { class: "tile-dica" }, dica)); };
  // preço do foco (Friboi ou a marca do filtro) contra o da categoria (17/12/2026): os dois em R$/kg
  const kpreco = () => { const pf = M.precoKg(f1), pf0 = f0 ? M.precoKg(f0) : null, pc = M.precoKg(t1), d = M.varP(pf, pf0);
    return h("div", { class: "tile" }, h("div", { class: "tile-rot" }, `Preço Ponderado ${c.focoNome} (R$/kg)`), h("div", { class: "tile-num" }, pf == null ? "—" : "R$ " + fmt.num(pf, 2)),
      h("span", { class: "chip neutro-var" }, pf == null ? "menos de 1 t no recorte" : d == null ? "—" : `${fmt.varPct(d)} vs ano passado`),
      h("div", { class: "tile-dica" }, pc == null ? "categoria: —" : ["categoria: ", h("b", {}, "R$ " + fmt.num(pc, 2))])); };
  const sh1 = M.razao(f1[campo], t1[campo]), sh0 = f0 ? M.razao(f0[campo], t0[campo]) : null;

  const gShare = div("grafico"), gAnos = div("grafico"), gPreco = div("grafico"), gDP = div("grafico g-reg"), gDN = div("grafico g-reg"), gPromo = div("grafico");
  const prc = blocoPreco(B, est.f, cat, est.ui, setUI);
  // evolução: Friboi (total) ou uma marca com venda na categoria e na região
  const marcasEvo = [...mAtual].filter(([, a]) => a.kg > 0).sort((a, b) => b[1].kg - a[1].kg).map(x => x[0]);
  const evb = marcasEvo.includes(est.ui.evb) ? est.ui.evb : "";
  const evo = blocoEvolutivo(B, { ...est.f, seg: [cat], marca: evb ? [evb] : est.f.marca, item: "" }, est.ui, setUI, nome(cat), { "": est.f.marca.length ? `${c.focoNome} (filtro)` : "Friboi (total)", ...Object.fromEntries(marcasEvo.map(m => [m, m])) }, evb);
  const notaDist = () => { const t = M.notaExcluidos(B, comSel(6), cat); return t ? h("p", { class: "nota" }, t) : null; };
  const VV = { kg: "Volume", val: "Valor" }, btMed = () => botoes(VV, campo, v => setUI({ csm: v }));
  const comBotao = (sec, bt) => { sec.querySelector("header").append(bt); return sec; };
  const R = recorteDe(B, est.f), tag = () => rec(R.reg, nome(cat)); // a aba lê uma categoria por vez: ela vai sempre no título, com a região do filtro
  raiz.replaceChildren(
    h("div", { class: "barra-topo" }, botoes(Object.fromEntries(segs.map(s => [s, nome(s)])), cat, v => setUI({ cat: v })),
      h("span", { class: "sub" }, `${fmt.regiao(c.mercado)} · ${per} · uma categoria por vez${sel.length ? ` · em destaque: ${sel.join(", ")} (share sobre a categoria inteira)` : ""}`), irItens),
    h("div", { class: "tiles" },
      kvar("Variação Volume Mercado Total", t1.kg, t0?.kg, `${nome(cat)} · todas as marcas · volume`),
      kvar(`Variação Volume ${c.focoNome}`, f1.kg, f0?.kg, `${nome(cat)} · ${per}`),
      kpi(`Share ${rotMed[0].toUpperCase() + rotMed.slice(1)} ${c.focoNome}`, fmt.pct(sh1), sh1 != null && sh0 != null ? sh1 - sh0 : null, "pp"),
      kpreco()),
    h("div", { class: "grade2" },
      comBotao(cartao([`Share ${rotMed} YTD por marca (%)${anos.length > 1 ? ` — ${anos.length} anos` : ""}`, tag()], mm > 1 ? `jan–${fmt.mes(c.corte).slice(0, 3)} de cada ano` : `${fmt.mes(c.corte).slice(0, 3)} de cada ano`, gAnos), btMed()),
      comBotao(cartao([`Share ${rotMed} por marca (%) — ${janela13(B, c.corte).length} meses`, tag()], `${est.f.marca.length ? "marca do filtro em destaque" : "Friboi total em linha grossa"} · % da categoria`, gShare,
        fora.length ? h("p", { class: "nota", title: fora.map(x => x[0]).join(", ") }, `Outros (${fmt.pct(shFora)} no período, ${per}): ${fora.slice(0, 8).map(x => x[0]).join(", ")}${fora.length > 8 ? ` e mais ${fora.length - 8}` : ""}.`) : null), btMed()),
      cartao(["Evolução do preço ponderado por marca (R$/kg)", tag()], `${janela13(B, c.corte).length} meses · mês com menos de 1 t fica em branco`, gPreco),
      cartao(["Volume em promoção por marca (% do volume)", tag()], `${per} vs ano passado`, gPromo),
      cartao(["Evolução da distribuição numérica (DN) por marca", tag()], `${fmt.regiao(c.mercado)} · pontos · ${janela13(B, c.corte).length} meses`, gDN, notaDist()),
      cartao(["Evolução da distribuição ponderada (DP) por marca", tag()], `${fmt.regiao(c.mercado)} · pontos · ${janela13(B, c.corte).length} meses`, gDP, notaDist())),
    ...prc.els,
    h("div", { class: "titulo-secao" }, h("h2", {}, "Evolução", tag())),
    evo.secao,
    tabelaRegioes(B, c, cat, nome(cat), per),
  );
  prc.desenhar();
  evo.desenhar();

  // share 13 meses
  const meses13 = janela13(B, c.corte);
  const porMesMarca = M.agregar(B, { ...G, meses: meses13 }, (r, i) => `${B.dims.periodo[B.periodo[r]]}|${B.dims.marca[B.itemMarca[i]]}`);
  const totMes = M.agregar(B, { ...G, meses: meses13 }, r => B.dims.periodo[B.periodo[r]]);
  const focMes = M.agregar(B, { ...c.foco, meses: meses13 }, r => B.dims.periodo[B.periodo[r]]);
  const sh = (a, p) => M.razao(a?.[campo] ?? 0, M.total(totMes, p)[campo]);
  linhas(gShare, meses13.map(fmt.mes), [
    ...(est.f.marca.length === 1 ? [] : [{ nome: est.f.marca.length ? `${c.focoNome.toUpperCase()} (filtro)` : "FRIBOI (total)", cor: c.corFoco, largura: 4, rotulos: !sel.length, area: !sel.length, dados: meses13.map(p => sh(focMes.get(p), p)), opacidade: sel.length ? 0.45 : 1 }]),
    ...comSel(8).map(m => ({ nome: m, cor: corMarca(m), dados: meses13.map(p => sh(porMesMarca.get(`${p}|${m}`), p)),
      largura: sel.includes(m) ? 4.5 : 2, opacidade: sel.length && !sel.includes(m) ? 0.3 : 1 })),
  ], v => fmt.num(v, 1), { un: "%", unEixo: "%" });

  // share YTD 3 anos e preço 3 anos
  const porAno = anos.map(a => ({ a, m: porMarca(mesesAno(a, mm)), t: M.total(M.agregar(B, { ...G, meses: mesesAno(a, mm) })) }));
  const top8 = comSel(8);
  // barras empilhadas (21/12/2026): uma barra por ano, cada pedaço na cor da marca; o que não está na lista vira "Outros" e a barra fecha em 100%
  {
    const v = (x, m) => M.razao(x.m.get(m)?.[campo] ?? 0, x.t[campo]) ?? 0, resto = x => Math.max(0, 100 - top8.reduce((a, m) => a + v(x, m), 0));
    const nomesY = [...top8, ...(porAno.some(x => resto(x) > 0.05) ? ["OUTROS"] : [])], corY = k => (k === "OUTROS" ? COR.neutro : corMarca(k));
    grafico(gAnos, {
      grid: { left: 4, right: 4, top: 34, bottom: 24 },
      legend: { top: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 12.5 } },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: x => fmt.pct(x) },
      xAxis: { type: "category", data: porAno.map(x => `YTD ${String(x.a).slice(2)}`), axisTick: { show: false }, axisLabel: { fontSize: 13.5, fontWeight: 600, interval: 0 } },
      yAxis: { type: "value", show: false, max: 100 },
      series: nomesY.map(k => ({
        name: k, type: "bar", stack: "s", barWidth: "66%", itemStyle: { color: corY(k), borderRadius: 0 },
        data: porAno.map(x => { const p = k === "OUTROS" ? resto(x) : v(x, k); return { value: +p.toFixed(2), label: { fontSize: p < 6 ? 11 : 14 } }; }),
        label: { show: true, fontWeight: 600, color: textoSobre(corY(k)), formatter: p => (p.value >= 3 ? fmt.pct(p.value) : "") },
      })),
    });
  }
  // preço mês a mês por marca (as 6 maiores e a categoria)
  const top6p = comSel(6);
  linhas(gPreco, meses13.map(fmt.mes), [
    // linha do foco (Friboi total), como no gráfico de share; com uma marca só no filtro ela já é a própria linha da marca
    ...(est.f.marca.length === 1 ? [] : [{ nome: est.f.marca.length ? `${c.focoNome.toUpperCase()} (filtro)` : "FRIBOI (total)", cor: c.corFoco, largura: 3.5, dados: meses13.map(p => M.precoKg(focMes.get(p))), opacidade: sel.length ? 0.45 : 1 }]),
    ...destacar(top6p.map(m => ({ nome: m, cor: corMarca(m), dados: meses13.map(p => M.precoKg(porMesMarca.get(`${p}|${m}`))),
      largura: sel.includes(m) ? 4 : 2.2, opacidade: sel.length && !sel.includes(m) ? 0.3 : 1 })), m => (sel.length ? sel.includes(m) : c.focoMarcas.has(m))),
    { nome: "Categoria (todas as marcas)", cor: COR.mercado, tracejado: true, semPontos: true, dados: meses13.map(p => M.precoKg(totMes.get(p))) },
  ], v => fmt.num(v, 2), { un: " R$/kg" });

  // promo por marca (por fabricante fica na aba Concorrência)
  const mAnt = c.temLY ? porMarca(c.mesesLY) : new Map();
  const pctPromo = a => (a?.kg ? (a.kgp / a.kg) * 100 : null);
  const nomesP = top8, atualP = mAtual, antP = mAnt;
  agrupadas(gPromo, nomesP, [
    ...(c.temLY ? [{ nome: "Ano passado", cor: COR.anoAnt, dados: nomesP.map(m => pctPromo(antP.get(m))) }] : []),
    { nome: "Ano atual", cor: COR.anoAtual, dados: nomesP.map(m => pctPromo(atualP.get(m))) },
  ], v => fmt.num(v, 1), { rotacao: nomesP.length > 5 ? 30 : 0, un: "%", unEixo: "%", fonte: 14 });

  // DP e DN
  const top6 = comSel(6);
  for (const [el, k] of [[gDP, "dp"], [gDN, "dn"]]) {
    linhas(el, meses13.map(fmt.mes), destacar(top6.map(m => ({ nome: m, cor: corMarca(m), dados: meses13.map(p => M.distMarca(B, c.mercado, p, m, cat)?.[k] ?? null),
      largura: sel.includes(m) ? 4 : 2, opacidade: sel.length && !sel.includes(m) ? 0.3 : 1 }))
      .filter(s => s.dados.some(v => v != null)).map(s => ({ ...s })), m => (sel.length ? sel.includes(m) : c.focoMarcas.has(m))), v => fmt.num(v, 0), { zero: true, un: " pts" });
  }
}

/** Categoria em Brasil e nas 7 regionais: peso da região e as 3 maiores marcas com share volume e variação em p.p. */
function tabelaRegioes(B, c, cat, nomeCat, per) {
  const regs = M.REGIOES.filter(r => B.idx.mercado.has(r)), todos = ["T.BR", ...regs];
  const G = { ...c.cat, mercados: todos }, porReg = r => B.dims.mercado[B.mercado[r]], chRM = (r, i) => `${porReg(r)}|${B.dims.marca[B.itemMarca[i]]}`;
  const t1 = M.agregar(B, G, porReg), m1 = M.agregar(B, G, chRM);
  const t0 = c.temLY ? M.agregar(B, { ...G, meses: c.mesesLY }, porReg) : new Map(), m0 = c.temLY ? M.agregar(B, { ...G, meses: c.mesesLY }, chRM) : new Map();
  const soma7 = regs.reduce((a, r) => a + (t1.get(r)?.kg ?? 0), 0); // peso da região: sobre a soma das 7 regionais, nunca sobre o Brasil (que inclui o Norte)
  // texto na cor da marca; cor clara (amarelo da Bordon) é escurecida para dar leitura sobre branco
  const corTexto = m => { const n = parseInt(corMarca(m).slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, l = 0.299 * r + 0.587 * g + 0.114 * b, k = l > 165 ? 0.72 : 1;
    return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`; };
  const linha = reg => {
    const tot = t1.get(reg), tot0 = t0.get(reg);
    if (!tot || tot.kg <= 0) return null;
    const marcas = [...m1].filter(([k, a]) => k.startsWith(reg + "|") && a.kg > 0).map(([k, a]) => ({ m: k.slice(reg.length + 1), a })).sort((x, y) => y.a.kg - x.a.kg).slice(0, 3);
    const cels = [0, 1, 2].flatMap(i => {
      const x = marcas[i];
      if (!x) return [h("td", { class: "marca" }, "—"), h("td", {}, ""), h("td", {}, "")];
      const s1 = M.razao(x.a.kg, tot.kg), a0 = m0.get(`${reg}|${x.m}`), s0 = tot0?.kg > 0 ? M.razao(a0?.kg ?? 0, tot0.kg) : null, d = s0 == null ? null : s1 - s0;
      return [h("td", { class: "marca", style: `color:${corTexto(x.m)}` }, x.m), h("td", {}, fmt.pct(s1)), h("td", { class: "var " + fmt.classeVar(d) }, d == null ? "—" : fmt.pp(d))];
    });
    return h("tr", { class: reg === "T.BR" ? "brasil" : reg === c.mercado ? "sel" : null }, h("th", { scope: "row" }, reg === "T.BR" ? "Total Brasil" : fmt.regiao(reg)),
      h("td", {}, reg === "T.BR" ? "—" : fmt.pct(M.razao(tot.kg, soma7))), ...cels);
  };
  const cab = ["Região", "Peso", ...[1, 2, 3].flatMap(i => [`Marca ${i}`, "Share", "Var. p.p."])];
  return h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "Brasil e regiões", rec(nomeCat)), h("span", { class: "sub" }, `${per}${c.temLY ? ` vs ${fmt.periodo(c.mesesLY)}` : ""} · share volume`)),
    h("div", { class: "tabela-wrap alta" }, h("table", { class: "cat-reg" },
      h("thead", {}, h("tr", {}, ...cab.map(t => h("th", {}, t)))),
      h("tbody", {}, ...todos.map(linha).filter(Boolean)))),
    h("p", { class: "nota" }, "Peso = participação da região no volume da categoria, sobre a soma das 7 regionais. Marcas 1 a 3 = as três maiores em volume em cada região."));
}
