// Aba oculta "Marketing" (doc 02 §0a-28): só abre pelo link (#aba=marketing), sem botão na faixa de abas.
// Leituras complementares do glossário de métricas NIQ que a base atual permite: share × distribuição, qualidade da
// distribuição (DP ÷ DN), venda por ponto de DP, contribuição ao crescimento e inflação, desempenho regional vs. Brasil e gap de preço.
// Uma categoria por vez (DN e DP nunca se somam entre categorias). Só descreve; não explica causa.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corMarca, COR } from "../cores.js";
import { h, botoes, seletor, cartao, div, grafico, rec, recorteDe } from "../ui.js";
import { linhas, destacar } from "../graficos.js";
import { ORDEM_SEG, janela13 } from "./categorias.js";
import { blocoMercado } from "./mercadoTotal.js";
import { visoesNovas } from "./marketingNovas.js";

const VV = { kg: "Volume", val: "Valor" };
const cab = rots => h("thead", {}, h("tr", {}, ...rots.map((t, i) => h("th", { class: i ? null : "txt", title: Array.isArray(t) ? t[1] : null }, Array.isArray(t) ? t[0] : t))));
const cel = (txt, d, casas = 1) => h("td", { class: d === undefined ? null : fmt.classeVar(d, casas) }, txt);
const dif = (a, b) => (a != null && b != null ? a - b : null);
const somaM = mapa => [...mapa.values()].reduce((s, a) => ({ kg: s.kg + a.kg, val: s.val + a.val }), { kg: 0, val: 0 });
const semUn = txt => txt.replace(" p.p.", ""); // coluna com a unidade no cabeçalho

export function renderMarketing(raiz, B, est, setUI) {
  const nome = s => B.meta.segmentos?.[s] ?? s;
  const segs = ORDEM_SEG.filter(s => B.dims.seg.includes(s) && (!est.f.seg.length || est.f.seg.includes(s)));
  const cat = segs.includes(est.ui.mkc) ? est.ui.mkc : segs[0];
  const c = M.contexto(B, { ...est.f, seg: [cat], item: "" });
  const G = c.cat, onde = fmt.regiao(c.mercado), per = fmt.rotPeriodo(est.f.modo, c.meses), perLY = fmt.periodo(c.mesesLY);
  const mes1 = c.corte, mes0 = M.anoAnt(c.corte), rMes = `${fmt.mes(mes1)} vs. ${fmt.mes(mes0)}`, temMes0 = B.idx.periodo.has(mes0);
  const md = est.ui.mkv === "val" ? "val" : "kg", rotMd = md === "val" ? "valor" : "volume";
  const porMarca = (r, i) => B.dims.marca[B.itemMarca[i]], porMes = r => B.dims.periodo[B.periodo[r]], porReg = r => B.dims.mercado[B.mercado[r]];
  const tot = Gx => M.total(M.agregar(B, Gx));
  const R = recorteDe(B, est.f), tag = () => rec(R.reg, nome(cat)); // uma categoria por vez: ela vai sempre no título, com a região do filtro
  const topo = h("div", { class: "barra-topo" }, botoes(Object.fromEntries(segs.map(s => [s, nome(s)])), cat, v => setUI({ mkc: v })),
    h("span", { class: "sub" }, `Marketing · ${onde} · uma categoria por vez · aba aberta só pelo link`));
  const m1 = M.agregar(B, G, porMarca), t1 = tot(G);
  if (t1.kg <= 0) { raiz.replaceChildren(topo, h("div", { class: "cartao vazio" }, "Sem venda no recorte. Ajuste ou limpe os filtros.")); return; }
  const m0 = c.temLY ? M.agregar(B, { ...G, meses: c.mesesLY }, porMarca) : new Map(), t0 = c.temLY ? tot({ ...G, meses: c.mesesLY }) : null;

  // marcas da categoria no recorte: as 8 maiores em volume com 1 t ou mais, mais as do filtro de marca
  const ord = [...m1].filter(([, a]) => a.kg >= 1000).sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
  const marcas = [...new Set([...ord.slice(0, 8), ...(c.marcas ? [...c.marcas].filter(m => ord.includes(m)) : [])])];
  const ehFoco = m => c.focoMarcas.has(m);
  const fabsFoco = new Set([...c.focoMarcas].map(m => B.marcaFab.get(m)));
  const rival = ord.find(m => !fabsFoco.has(B.marcaFab.get(m))) ?? null;
  const ponto = m => h("span", { class: "ponto", style: `background:${corMarca(m)}` });
  const tdMarca = m => h("td", { class: "txt" }, ponto(m), m);

  // ---------- 1) share valor × distribuição ponderada (mês de corte vs. mesmo mês do ano anterior) ----------
  // DP é fato mensal e ponderado por valor: a conta usa o share VALOR do mês. Só entra quem tem DP de 1 ponto ou mais nos dois meses.
  const mesMarca = (reg, p) => M.agregar(B, { ...G, mercados: [reg], meses: [p] }, porMarca);
  const linhaSD = (reg, m, a1, a0, k1, k0) => {
    const d1 = M.distMarca(B, reg, mes1, m, cat), d0 = M.distMarca(B, reg, mes0, m, cat);
    const s1 = M.razao(a1.get(m)?.val ?? 0, k1.val), s0 = temMes0 ? M.razao(a0.get(m)?.val ?? 0, k0.val) : null;
    return { s1, s0, dp1: d1?.dp ?? null, dp0: d0?.dp ?? null, dn1: d1?.dn ?? null, dn0: d0?.dn ?? null, kg1: a1.get(m)?.kg ?? 0, kg0: a0.get(m)?.kg ?? 0,
      ef: M.shareDP(s1, d1?.dp, s0, d0?.dp) };
  };
  const visao = est.ui.mkd === "reg" ? "reg" : "marca";
  const marcaReg = marcas.includes(est.ui.mkm) ? est.ui.mkm : marcas.find(ehFoco) ?? marcas[0];
  const regs = ["T.BR", ...M.REGIOES.filter(r => B.idx.mercado.has(r))];
  const linhasSD = visao === "reg"
    ? regs.map(reg => { const a1 = mesMarca(reg, mes1), a0 = mesMarca(reg, mes0), k1 = somaM(a1), k0 = somaM(a0); return { rot: fmt.regiao(reg), sel: reg === c.mercado, ...linhaSD(reg, marcaReg, a1, a0, k1, k0) }; })
    : (() => { const a1 = mesMarca(c.mercado, mes1), a0 = mesMarca(c.mercado, mes0), k1 = somaM(a1), k0 = somaM(a0); return marcas.map(m => ({ rot: m, marca: m, ...linhaSD(c.mercado, m, a1, a0, k1, k0) })); })();
  const n1 = (v, casas = 1) => (v == null ? "—" : fmt.num(v, casas));
  const tabSD = h("table", { class: "det simples resumo" },
    cab([visao === "reg" ? "Regional" : "Marca", ["Share valor", `Share valor em ${fmt.mes(mes1)}, sobre a categoria`], "Δ share (p.p.)", ["DP", `Distribuição ponderada em ${fmt.mes(mes1)}`], "Δ DP (pts)",
      ["Share ÷ DP", "Share valor ÷ DP × 100. Não é o fato NIQ \"Share nas lojas vendedoras\": pode passar de 100"], "Δ",
      ["Efeito DP (p.p.)", "Parte da variação do share que acompanha a variação da DP"], ["Efeito share ÷ DP (p.p.)", "Parte da variação do share que acompanha a variação da relação share ÷ DP"]]),
    h("tbody", {}, ...linhasSD.filter(l => l.s1 != null && (l.s1 > 0 || l.s0 > 0)).map(l => {
      const ds = dif(l.s1, l.s0), ddp = dif(l.dp1, l.dp0), e = l.ef;
      return h("tr", { class: l.sel ? "sel" : null }, l.marca ? tdMarca(l.marca) : h("td", { class: "txt" }, l.rot),
        cel(fmt.pct(l.s1)), cel(ds == null ? "—" : semUn(fmt.pp(ds)), ds), cel(n1(l.dp1, l.dp1 < 10 ? 1 : 0)), cel(ddp == null ? "—" : fmt.sinal(ddp, 0), ddp, 0),
        cel(e ? fmt.num(e.r1, 0) : "—"), cel(e && e.r0 != null ? fmt.sinal(e.r1 - e.r0, 0) : "—", e && e.r0 != null ? e.r1 - e.r0 : null, 0), // sem o mês do ano anterior não há variação: o nível não pode aparecer como Δ
        cel(e && e.porDP != null ? semUn(fmt.pp(e.porDP)) : "—", e?.porDP), cel(e && e.porRel != null ? semUn(fmt.pp(e.porRel)) : "—", e?.porRel));
    })));
  const cSD = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "Share valor e distribuição ponderada", visao === "reg" ? rec(nome(cat)) : tag()), h("span", { class: "sub" }, `${visao === "reg" ? (marcaReg ?? "nenhuma marca com 1 t no recorte") + " · Brasil e regionais" : onde} · ${rMes}`),
      botoes({ marca: "Por marca", reg: "Por regional" }, visao, v => setUI({ mkd: v })),
      visao === "reg" ? seletor(Object.fromEntries(marcas.map(m => [m, m])), marcaReg, v => setUI({ mkm: v }), "Marca") : null),
    temMes0 ? null : h("p", { class: "nota" }, `Sem ${fmt.mes(mes0)} na base: a tabela mostra só o nível de ${fmt.mes(mes1)}.`),
    h("div", { class: "tabela-wrap alta" }, tabSD),
    h("p", { class: "nota" }, "Efeito DP + efeito share ÷ DP = variação do share. Em branco quando a marca tem menos de 1 ponto de DP em um dos meses. ",
      "A DP do export é média semanal e ponderada pela base da NIQ, por isso share ÷ DP não é o fato \"Share nas lojas vendedoras\" e pode passar de 100: leia a direção, não o nível. ",
      "Em base scanner a DP também cai quando o item não vende. Qualquer causa = [hipótese a validar com comercial/supply]."));

  // ---------- 2 e 3) qualidade da distribuição (DP ÷ DN) e venda por ponto de DP ----------
  const meses = janela13(B, c.corte), xs = meses.map(fmt.mes);
  const kgMes = M.agregar(B, { ...G, meses }, (r, i) => `${porMes(r)}|${porMarca(r, i)}`);
  const gQual = div("grafico g-reg"), gGiro = div("grafico g-reg");
  const a1m = mesMarca(c.mercado, mes1), a0m = mesMarca(c.mercado, mes0);
  const tabDist = h("table", { class: "det simples resumo maior" },
    cab(["Marca", ["DN", `Distribuição numérica em ${fmt.mes(mes1)}`], ["DP", `Distribuição ponderada em ${fmt.mes(mes1)}`], ["DP ÷ DN", "Acima de 1: as lojas onde a marca vende pesam mais na categoria do que em número"], "Δ",
      ["Vendas no mês", `Volume em ${fmt.mes(mes1)}`], ["kg por ponto de DP", `Volume de ${fmt.mes(mes1)} ÷ DP de ${fmt.mes(mes1)}`], "Δ %"]),
    h("tbody", {}, ...marcas.map(m => {
      const d1 = M.distMarca(B, c.mercado, mes1, m, cat), d0 = M.distMarca(B, c.mercado, mes0, m, cat);
      const q1 = M.qualidadeDist(d1), q0 = M.qualidadeDist(d0), g1 = M.vendaPorDP(a1m.get(m)?.kg, d1), g0 = M.vendaPorDP(a0m.get(m)?.kg, d0), dg = M.varP(g1, g0);
      return h("tr", {}, tdMarca(m), cel(n1(d1?.dn, d1?.dn < 10 ? 1 : 0)), cel(n1(d1?.dp, d1?.dp < 10 ? 1 : 0)), cel(n1(q1, 1)), cel(dif(q1, q0) == null ? "—" : fmt.sinal(q1 - q0, 1), dif(q1, q0)),
        cel(fmt.t(a1m.get(m)?.kg ?? 0)), cel(g1 == null ? "—" : fmt.num(g1, 0) + " kg"), cel(dg == null ? "—" : fmt.varPct(dg), dg));
    })));
  const notaExc = M.notaExcluidos(B, marcas, cat);
  const cDist = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "Qualidade da distribuição e venda por ponto de DP", tag()), h("span", { class: "sub" }, `${onde} · ${rMes}`)),
    h("div", { class: "tabela-wrap alta" }, tabDist),
    h("p", { class: "nota" }, "DP ÷ DN em branco com menos de 1 ponto de DN; kg por ponto de DP em branco com menos de 1 ponto de DP. Venda do mês inteiro (mês de 5 semanas soma mais que mês de 4). ", notaExc ?? ""));

  // ---------- 4) contribuição ao crescimento e inflação ----------
  const gContrib = div("grafico");
  const linhasC = c.temLY ? [...new Set([...marcas, ...[...m0].filter(([, a]) => a.kg >= 1000).map(x => x[0])])].map(m => {
    const a1 = m1.get(m) ?? { kg: 0, val: 0 }, a0 = m0.get(m) ?? { kg: 0, val: 0 };
    return { m, a1, a0, cKg: M.contribuicao(a1.kg, a0.kg, t0.kg), cVal: M.contribuicao(a1.val, a0.val, t0.val), dKg: M.varP(a1.kg, a0.kg), dVal: M.varP(a1.val, a0.val) };
  }).sort((x, y) => y[md === "val" ? "cVal" : "cKg"] - x[md === "val" ? "cVal" : "cKg"]) : [];
  const infl = (dv, dk) => (dv != null && dk != null ? dv - dk : null);
  const catKg = c.temLY ? M.varP(t1.kg, t0.kg) : null, catVal = c.temLY ? M.varP(t1.val, t0.val) : null;
  const somaC = k => linhasC.reduce((s, l) => s + (l[k] ?? 0), 0);
  const linhaInfl = (rot, dKg, dVal, cKg, cVal, cls, m) => h("tr", { class: cls }, m ? tdMarca(m) : h("td", { class: "txt" }, rot),
    cel(dKg == null ? "—" : fmt.varPct(dKg), dKg), cel(dVal == null ? "—" : fmt.varPct(dVal), dVal), h("td", {}, infl(dVal, dKg) == null ? "—" : semUn(fmt.pp(infl(dVal, dKg)))),
    cel(cKg == null ? "—" : semUn(fmt.pp(cKg)), cKg), cel(cVal == null ? "—" : semUn(fmt.pp(cVal)), cVal));
  const tabInfl = h("table", { class: "det simples resumo" },
    cab(["Marca", "Δ vol.", "Δ valor", ["Inflação", "% de variação do valor menos % de variação do volume: quanto da variação em R$ veio de preço e mix"],
      ["Contrib. vol.", "Variação absoluta da marca ÷ volume da categoria no ano anterior × 100"], ["Contrib. valor", "Variação absoluta da marca ÷ valor da categoria no ano anterior × 100"]]),
    h("tbody", {}, ...linhasC.map(l => linhaInfl(l.m, l.dKg, l.dVal, l.cKg, l.cVal, null, l.m)),
      c.temLY ? linhaInfl("Outras marcas", null, null, catKg - somaC("cKg"), catVal - somaC("cVal")) : null,
      c.temLY ? linhaInfl(`${nome(cat)} (categoria)`, catKg, catVal, catKg, catVal, "total") : null));
  const cContrib = h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, "Contribuição ao crescimento da categoria (p.p.)", tag()), botoes(VV, md, v => setUI({ mkv: v }))),
    h("div", { class: "sub solta" }, `${onde} · ${per} vs. ${perLY} · ${rotMd} · as barras somam a variação da categoria`), // exportar.js lê este subtítulo solto
    c.temLY ? gContrib : h("p", { class: "vazio" }, "Sem base do ano anterior."));
  const cInfl = h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, "Crescimento, inflação e contribuição por marca", tag()), h("span", { class: "sub" }, `${onde} · ${per} vs. ${perLY}`)),
    c.temLY ? h("div", { class: "tabela-wrap alta" }, tabInfl) : h("p", { class: "vazio" }, "Sem base do ano anterior."),
    h("p", { class: "nota" }, "Inflação e contribuição em p.p. Inflação = Δ valor menos Δ volume; inclui efeito de mix de embalagem e de canal, não só reajuste de preço."));

  // ---------- 5) desempenho regional vs. Brasil ----------
  const gOut = div("grafico");
  const rg = { k1: M.agregar(B, { ...G, mercados: regs }, porReg), f1: M.agregar(B, { ...c.foco, mercados: regs }, porReg),
    k0: c.temLY ? M.agregar(B, { ...G, mercados: regs, meses: c.mesesLY }, porReg) : new Map(), f0: c.temLY ? M.agregar(B, { ...c.foco, mercados: regs, meses: c.mesesLY }, porReg) : new Map() };
  const cresc = (mapa1, mapa0, reg) => M.varP(mapa1.get(reg)?.[md] ?? 0, mapa0.get(reg)?.[md] ?? 0);
  const brK = cresc(rg.k1, rg.k0, "T.BR"), brF = cresc(rg.f1, rg.f0, "T.BR");
  const linhasOut = regs.filter(r => r !== "T.BR").map(reg => {
    const dk = cresc(rg.k1, rg.k0, reg), df = cresc(rg.f1, rg.f0, reg), ok = dif(dk, brK), of = dif(df, brF);
    return { reg, dk, df, ok, of, opK: M.oportunidade(rg.k0.get(reg)?.[md], ok), opF: M.oportunidade(rg.f0.get(reg)?.[md], of) };
  });
  // cobertura: quanto do volume do Brasil as 7 regionais explicam nesta categoria (no total do painel ≈ 83%; em Carne fica bem abaixo)
  const brKg = rg.k1.get("T.BR")?.kg ?? 0, r7Kg = regs.filter(r => r !== "T.BR").reduce((s, r) => s + (rg.k1.get(r)?.kg ?? 0), 0);
  const cobertura = brKg > 0 ? (r7Kg / brKg) * 100 : null;
  const notaCobertura = cobertura == null ? "" : cobertura < 60
    ? h("b", {}, `Em ${nome(cat)}, as 7 regionais somam só ${fmt.pct(cobertura)} do volume do Brasil no período: o resto está fora das regionais lidas (o Brasil inclui o Norte, que não é lido por região) e o crescimento do Brasil reflete sobretudo esse resto [a validar com a NIQ].`)
    : `Em ${nome(cat)}, as 7 regionais somam ${fmt.pct(cobertura)} do volume do Brasil no período.`;
  const thG = (t, n) => h("th", { colspan: String(n), class: "grp-mk" }, t), thS = (t, dica) => h("th", { title: dica }, t);
  const tabOut = h("table", { class: "det simples resumo" },
    h("thead", {}, h("tr", {}, h("th", { class: "txt" }, ""), thG("Mercado", 3), thG(c.focoNome, 3)),
      h("tr", {}, h("th", { class: "txt" }, "Regional"), ...[0, 1].flatMap(() => [thS("Δ %", `Variação de ${rotMd} contra o ano anterior`), thS("vs. Brasil", "Crescimento na regional menos o crescimento no Brasil"),
        thS("Diferença", "Venda do ano anterior × diferença de crescimento contra o Brasil")]))),
    h("tbody", {}, ...linhasOut.map(l => h("tr", { class: l.reg === c.mercado ? "sel" : null }, h("td", { class: "txt" }, fmt.regiao(l.reg)),
      cel(l.dk == null ? "—" : fmt.varPct(l.dk), l.dk), cel(l.ok == null ? "—" : semUn(fmt.pp(l.ok)), l.ok), cel(l.opK == null ? "—" : fmt.deltaMedida(md, l.opK), l.opK),
      cel(l.df == null ? "—" : fmt.varPct(l.df), l.df), cel(l.of == null ? "—" : semUn(fmt.pp(l.of)), l.of), cel(l.opF == null ? "—" : fmt.deltaMedida(md, l.opF), l.opF))),
      h("tr", { class: "total" }, h("td", { class: "txt" }, "Brasil (referência)"), cel(brK == null ? "—" : fmt.varPct(brK), brK), h("td", {}, "—"), h("td", {}, "—"),
        cel(brF == null ? "—" : fmt.varPct(brF), brF), h("td", {}, "—"), h("td", {}, "—"))));
  const cOut = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "Desempenho regional contra o Brasil", rec(nome(cat))), h("span", { class: "sub" }, `${per} vs. ${perLY} · ${rotMd}`), botoes(VV, md, v => setUI({ mkv: v }))),
    c.temLY ? h("div", { class: "mk-par" }, h("div", {}, h("div", { class: "sub solta" }, `Crescimento da regional menos o do Brasil, em p.p. · mercado e ${c.focoNome}`), gOut), h("div", { class: "tabela-wrap alta" }, tabOut))
      : h("p", { class: "vazio" }, "Sem base do ano anterior."),
    h("p", { class: "nota" }, "vs. Brasil em p.p. Diferença = venda do ano anterior na regional × (crescimento da regional − crescimento do Brasil): quanto a regional vendeu a mais ou a menos por crescer diferente do Brasil. O Brasil inclui o Norte, que não é lido por região. ",
      notaCobertura));

  // ---------- 6) gap de preço em R$/kg ----------
  const pc = M.precoKg(t1), pr = rival ? M.precoKg(m1.get(rival)) : null, f1 = tot(c.foco), f0 = c.temLY ? tot({ ...c.foco, meses: c.mesesLY }) : null;
  const reais = (v, sinal) => (v == null ? "—" : sinal ? (v > 0 ? "+" : v < 0 ? "−" : "±") + "R$ " + fmt.num(Math.abs(v), 2) : "R$ " + fmt.num(v, 2));
  const linhaGap = (rot, a1, a0, cls, m) => {
    const p = M.precoKg(a1), p0 = M.precoKg(a0), dp = M.varP(p, p0), ix = M.indice(p, pc);
    return h("tr", { class: cls }, m ? tdMarca(m) : h("td", { class: "txt" }, rot), h("td", {}, reais(p)), h("td", {}, dp == null ? "—" : fmt.varPct(dp)),
      h("td", {}, a1 === t1 ? "—" : reais(dif(p, pc), true)), h("td", {}, ix == null ? "—" : fmt.num(ix, 0)), h("td", {}, m === rival ? "—" : reais(dif(p, pr), true)), h("td", {}, m === rival ? "—" : n1(M.indice(p, pr), 0)));
  };
  const tabGap = h("table", { class: "det simples resumo maior" },
    cab(["Marca", "Preço (R$/kg)", "Δ vs. ano anterior", ["Gap vs. categoria (R$/kg)", "Preço da marca menos o preço ponderado da categoria"], "Índice (categoria = 100)",
      rival ? [`Gap vs. ${rival} (R$/kg)`, "Preço da marca menos o preço do maior concorrente no recorte"] : "Gap vs. concorrente", rival ? `Índice (${rival} = 100)` : "Índice"]),
    h("tbody", {}, c.focoMarcas.size > 1 ? linhaGap(`${c.focoNome} (total)`, f1, f0, "total") : null,
      ...marcas.map(m => linhaGap(m, m1.get(m), m0.get(m), null, m)), linhaGap(`${nome(cat)} (categoria)`, t1, t0, "total")));
  const cGap = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "Gap de preço em R$/kg", tag()), h("span", { class: "sub" }, `${onde} · ${per} · valor ÷ volume${rival ? ` · concorrente de referência: ${rival}, o maior no recorte` : ""}`)),
    h("div", { class: "tabela-wrap alta" }, tabGap),
    h("p", { class: "nota" }, "Gap positivo = marca mais cara por kg. Todas as gramaturas somadas: o gap mistura preço e mix de embalagem. Em branco com menos de 1 t no recorte."));

  // variação do mercado total por categoria e por região (veio da Visão geral em 17/12/2026): vale para todas as categorias do filtro, não só a do botão acima
  const cTodas = M.contexto(B, { ...est.f, item: "" });
  const merc = blocoMercado(B, cTodas, est, setUI, ORDEM_SEG);
  // visões novas de 18/12/2026 (doc 02 §0a-44), agrupadas com as antigas por tema
  const nv = visoesNovas(B, est, setUI, { c, cAll: cTodas, G, cat, nome, marcas, m1, m0, t1, t0, tag, onde, per, perLY, mes1, mes0, rMes, ehFoco, porMarca, regs, R });
  const secao = (titulo, ...cartoes) => [h("div", { class: "titulo-secao" }, h("h2", {}, titulo)), h("div", { class: "grade2" }, ...cartoes)];
  raiz.replaceChildren(topo,
    ...secao("Crescimento e share", nv.cTend, cContrib, nv.cShare, cInfl, nv.cPV, nv.cPonte, nv.cMat),
    ...secao("Distribuição e sortimento", cSD,
      cartao(["Qualidade da distribuição (DP ÷ DN)", tag()], `${onde} · ${meses.length} meses`, gQual),
      cartao(["Venda por ponto de DP (kg)", tag()], `${onde} · volume do mês ÷ DP do mês · ${meses.length} meses`, gGiro),
      cDist, nv.cDG, nv.cSortG, nv.cSortTab, nv.cFS),
    ...secao("Preço e promoção", cGap, nv.cU, nv.cPromo),
    ...secao("Portfólio", nv.cEmb, nv.cSku, nv.cQ),
    ...secao("Regiões, canais e sazonalidade", cOut, nv.cD, nv.cCanal, nv.cSaz),
    h("div", { class: "titulo-secao" }, h("h2", {}, "Mercado total — variação por categoria e por região")), ...merc.els,
    h("p", { class: "nota legenda" }, "Preço, promoção e distribuição são sinais associados ao volume; o dado não prova causa. Qualquer causa = [hipótese a validar com comercial/supply]."));

  // ---------- gráficos ----------
  merc.desenhar();
  nv.desenhar();
  const serie = fn => destacar(marcas.slice(0, 6).map(m => ({ nome: m, cor: corMarca(m), largura: ehFoco(m) ? 3 : 2, tracejado: !ehFoco(m),
    dados: meses.map(p => fn(m, p, M.distMarca(B, c.mercado, p, m, cat))) })).filter(s => s.dados.some(v => v != null)), ehFoco);
  linhas(gQual, xs, serie((m, p, d) => M.qualidadeDist(d)), v => fmt.num(v, 1), { un: "" });
  linhas(gGiro, xs, serie((m, p, d) => M.vendaPorDP(kgMes.get(`${p}|${m}`)?.kg, d)), v => fmt.num(v, 0), { un: " kg", zero: true });

  if (c.temLY) {
    const k = md === "val" ? "cVal" : "cKg", catV = md === "val" ? catVal : catKg;
    const barras = [...linhasC.map(l => ({ rot: l.m, v: l[k], cor: corMarca(l.m) })), { rot: "Outras marcas", v: catV - somaC(k), cor: COR.neutro }, { rot: `${nome(cat)} (categoria)`, v: catV, cor: COR.anoAtual }]
      .filter(b => b.v != null && (Math.abs(b.v) >= 0.05 || b.cor === COR.anoAtual));
    gContrib.style.height = `${barras.length * 30 + 30}px`;
    barraH(gContrib, barras, "Contribuição (p.p.)");
    const fortes = [{ nome: "Mercado", cor: COR.mercado, k: "ok" }, { nome: c.focoNome, cor: c.corFoco, k: "of" }];
    gOut.style.height = `${linhasOut.length * 44 + 40}px`;
    grafico(gOut, {
      _exp: { fmt: v => fmt.pp(v), eixo: "Regional" },
      grid: { left: 6, right: 56, top: 26, bottom: 4, containLabel: true },
      legend: { top: 0, itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 12.5 } },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => (v == null ? "—" : fmt.pp(v)) },
      xAxis: { type: "value", show: false, min: v => Math.min(0, v.min) - folga(v), max: v => Math.max(0, v.max) + folga(v) },
      yAxis: { type: "category", inverse: true, data: linhasOut.map(l => fmt.regiao(l.reg)), axisTick: { show: false }, axisLine: { show: false }, axisLabel: { fontSize: 12.5 } },
      series: fortes.map(s => ({ name: s.nome, type: "bar", barMaxWidth: 14, itemStyle: { color: s.cor },
        data: linhasOut.map(l => ({ value: l[s.k] == null ? null : +l[s.k].toFixed(1), itemStyle: { borderRadius: l[s.k] < 0 ? [4, 0, 0, 4] : [0, 4, 4, 0] }, label: { position: l[s.k] < 0 ? "left" : "right" } })),
        label: { show: true, fontSize: 13.5, formatter: p => (p.value == null ? "" : fmt.sinal(p.value)) } })),
    });
  }
}

const lim = x => (Number.isFinite(x) ? x : 0);
const folga = v => Math.max((Math.max(0, lim(v.max)) - Math.min(0, lim(v.min))) * 0.25, 0.5);

/** Barras horizontais com sinal: uma barra por linha, cor própria, rótulo em p.p. */
function barraH(el, barras, serie) {
  grafico(el, {
    _exp: { serie, fmt: v => fmt.pp(v), eixo: "Marca" },
    grid: { left: 6, right: 6, top: 4, bottom: 4, containLabel: true },
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => fmt.pp(v) },
    xAxis: { type: "value", show: false, min: v => Math.min(0, lim(v.min)) - folga(v), max: v => Math.max(0, lim(v.max)) + folga(v) },
    yAxis: { type: "category", inverse: true, data: barras.map(b => b.rot), axisTick: { show: false }, axisLine: { show: false }, axisLabel: { fontSize: 12.5 } },
    series: [{ type: "bar", barMaxWidth: 16,
      data: barras.map(b => ({ value: +b.v.toFixed(2), itemStyle: { color: b.cor, borderRadius: b.v < 0 ? [4, 0, 0, 4] : [0, 4, 4, 0] }, label: { position: b.v < 0 ? "left" : "right" } })),
      label: { show: true, fontSize: 14, fontWeight: 600, formatter: p => fmt.sinal(p.value) },
      markLine: { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "#9AA3B2", type: "solid", width: 1 }, data: [{ xAxis: 0 }] } }],
  });
}
