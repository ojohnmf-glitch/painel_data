// Aba "Regionais" (doc 02 §3): matriz região × categoria e detalhamento da regional em análise (share, preço, DN e DP).
// Pesos sempre sobre a soma das 7 regionais (Norte não é lido por região). Só descreve; não explica causa.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { COR } from "../cores.js";
import { h, cartao, botoes, seletor, div } from "../ui.js";
import { linhas } from "../graficos.js";
import { ORDEM_SEG, janela13 } from "./categorias.js";

const chip = (txt, d) => h("span", { class: "chip " + fmt.classeVar(d) }, txt);
const cab = (rots, txt = [0]) => h("thead", {}, h("tr", {}, ...rots.map((t, i) => h("th", { class: txt.includes(i) ? "txt" : null }, t))));
const dif = (x, y) => (x != null && y != null ? x - y : null);

/** Soma por região × categoria do foco e da categoria, período atual e ano anterior. */
function base(B, c, mercados) {
  const chave = (r, i) => `${B.dims.mercado[B.mercado[r]]}|${B.dims.seg[B.itemSeg[i]]}`;
  const Gcat = { ...c.cat, mercados }, Gfoco = { ...c.foco, mercados };
  const a = { c1: M.agregar(B, Gcat, chave), c0: M.agregar(B, { ...Gcat, meses: c.mesesLY }, chave),
    f1: M.agregar(B, Gfoco, chave), f0: M.agregar(B, { ...Gfoco, meses: c.mesesLY }, chave) };
  const soma = (mapa, reg, segs) => segs.reduce((s, sg) => s + (mapa.get(`${reg}|${sg}`)?.[c.campo] ?? 0), 0);
  return (reg, segs) => {
    const c1 = soma(a.c1, reg, segs), c0 = soma(a.c0, reg, segs), f1 = soma(a.f1, reg, segs), f0 = soma(a.f0, reg, segs);
    return { c1, c0, f1, f0, e: M.efeitos(f1, f0, c1, c0) };
  };
}
const catsDe = (B, c) => ORDEM_SEG.filter(s => B.dims.seg.includes(s) && (!c.segs || c.segs.has(s)));

const LEITURAS = { share: "Share e Δ share (p.p.)", vol: "Δ Friboi" };

/** Matriz região × categoria com duas leituras: share atual + Δ share (p.p.) ou Δ do foco em t (ou R$ mi).
 *  A cor é sempre a variação, com zero como referência. Clique na célula abre Itens já filtrado. */
function cartaoMatriz(B, c, est, setUI, setF, sel) {
  if (!c.temLY) return null;
  const nome = s => B.meta.segmentos?.[s] ?? s, val = c.campo === "val", rotMed = val ? "valor" : "volume", un = val ? "R$ mi" : "t";
  const leitura = est.ui.mx === "vol" ? "vol" : "share";
  const regioes = M.REGIOES.filter(r => B.idx.mercado.has(r)), cats = catsDe(B, c), celula = base(B, c, regioes);
  const colunas = [...cats.map(s => ({ rot: nome(s), segs: [s], seg: s })), ...(cats.length > 1 ? [{ rot: "Total", segs: cats }] : [])];
  const dados = regioes.map(reg => colunas.map(k => celula(reg, k.segs)));
  // escala de cor: p.p. satura em ±5; em volume satura no maior movimento de uma célula de categoria (Total fica de fora da régua)
  const maxVol = Math.max(1, ...dados.flatMap(l => l.filter((x, j) => colunas[j].seg || colunas.length === 1).map(x => Math.abs(x.f1 - x.f0))));
  const teto = leitura === "vol" ? maxVol : 5;
  const corDe = d => { if (d == null || d === 0) return "transparent"; const a = Math.min(Math.abs(d) / teto, 1) * 0.6 + 0.06; return d > 0 ? `rgba(46,139,87,${a})` : `rgba(192,57,43,${a})`; };
  const per = fmt.rotPeriodo(est.f.modo, c.meses), perLY = fmt.periodo(c.mesesLY);
  const matriz = h("table", { class: "matriz clicavel" },
    h("thead", {}, h("tr", {}, h("th", {}, "Região"), ...colunas.map(k => h("th", {}, k.rot)))),
    h("tbody", {}, ...regioes.map((reg, i) => h("tr", { class: reg === sel ? "sel" : null }, h("th", { scope: "row" }, reg), ...colunas.map((k, j) => {
      const x = dados[i][j], e = x.e, dv = x.f1 - x.f0, tem = x.f1 > 0 || x.f0 > 0;
      const td = !tem ? h("td", {}, "—") : leitura === "vol"
        ? h("td", {}, h("b", {}, fmt.deltaMedida(c.campo, dv)), h("small", {}, `hoje ${fmt.medida(c.campo, x.f1)}`))
        : h("td", {}, e ? h("b", {}, fmt.pct(e.share)) : "—", e ? h("small", {}, fmt.ppt(e.dshare)) : null);
      td.style.background = corDe(!tem ? null : leitura === "vol" ? dv : e?.dshare);
      if (tem) {
        const ir = () => setF({ aba: "itens", de: "regional", mercado: reg, ...(k.seg ? { seg: [k.seg] } : {}) });
        td.tabIndex = 0; td.setAttribute("role", "button");
        td.title = `${reg} · ${k.rot}: share ${rotMed} ${e ? fmt.pct(e.share) : "—"} (${e ? fmt.ppt(e.dshare) : "—"}) · ${c.focoNome} ${fmt.deltaMedida(c.campo, dv)} · clique para ver os itens`;
        td.addEventListener("click", ir); td.addEventListener("keydown", ev => { if (ev.key === "Enter") ir(); });
      }
      return td;
    })))));
  const fmtTeto = leitura === "vol" ? fmt.deltaMedida(c.campo, teto).replace(/^[+−±]/, "") : `${fmt.num(teto, 0)} p.p.`;
  const legenda = h("div", { class: "mx-leg" }, h("span", {}, `−${fmtTeto}${leitura === "vol" ? "" : " ou menos"}`), h("i", {}), h("span", { class: "zero" }, "0"), h("i", { class: "pos" }), h("span", {}, `+${fmtTeto}${leitura === "vol" ? "" : " ou mais"}`),
    h("span", { class: "mx-leg-txt" }, leitura === "vol" ? `cor = variação de ${rotMed} de ${c.focoNome} (${un})` : "cor = variação do share em p.p."));
  const titulo = leitura === "vol" ? `Δ ${rotMed} ${c.focoNome} (${un}) por região × categoria` : `Share ${rotMed} ${c.focoNome} e Δ share (p.p.) por região × categoria`;
  return h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, titulo), h("span", { class: "sub" }, `${per} vs. ${perLY}`),
      botoes({ share: LEITURAS.share, vol: `Δ ${rotMed} ${c.focoNome} (${un})` }, leitura, v => setUI({ mx: v }))),
    h("div", { class: "tabela-wrap alta" }, matriz), legenda,
    h("p", { class: "nota" }, (leitura === "vol"
      ? `Cada célula: variação de ${rotMed} de ${c.focoNome} contra ${perLY} e, embaixo, o ${rotMed} atual. Use junto com a leitura de share: uma queda grande de share numa categoria pequena pesa pouco aqui. `
      : `Cada célula: share ${rotMed} atual e, embaixo, a variação em p.p. contra ${perLY}. `) +
      "Clique numa célula para abrir os itens daquela região e categoria. Norte não é lido por região."));
}

export function renderRegional(raiz, B, est, setUI, setF) {
  const c = M.contexto(B, est.f);
  const nome = s => B.meta.segmentos?.[s] ?? s;
  const regioes = M.REGIOES.filter(r => B.idx.mercado.has(r));
  const cats = catsDe(B, c);
  if (!c.temLY) { raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem base do ano anterior para o período escolhido.")); return; }
  const celula = base(B, c, regioes);

  // regional do detalhamento: a do filtro de Região (os botões da aba mudam esse mesmo filtro); com Brasil, a que mais perde share
  const porReg = regioes.map(reg => ({ reg, e: celula(reg, cats).e })).filter(l => l.e).sort((x, y) => x.e.porShare - y.e.porShare);
  if (!porReg.length) { raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem venda no recorte. Ajuste ou limpe os filtros.")); return; }
  const deBrasil = !regioes.includes(est.f.mercado);
  const sel = deBrasil ? porReg[0].reg : est.f.mercado;

  // ---------- detalhamento da regional ----------
  const porMarca = (r, i) => B.dims.marca[B.itemMarca[i]], porSeg = (r, i) => B.dims.seg[B.itemSeg[i]], porMes = r => B.dims.periodo[B.periodo[r]];
  const Gc = { ...c.cat, mercados: [sel] }, Gf = { ...c.foco, mercados: [sel] };
  const LYde = G => ({ ...G, meses: c.mesesLY });
  const m1 = M.agregar(B, Gf, porMarca), m0 = M.agregar(B, LYde(Gf), porMarca);
  const marcasFoco = [...m1].filter(([, a]) => a.kg > 0).sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
  const marca = marcasFoco.includes(est.ui.rmarca) ? est.ui.rmarca : "";
  const nomeSel = marca || c.focoNome;
  const Gs = marca ? { ...Gf, marcas: new Set([marca]) } : Gf;
  const tot = G => M.total(M.agregar(B, G));
  const s1 = tot(Gs), s0 = tot(LYde(Gs)), k1 = tot(Gc), k0 = tot(LYde(Gc));
  const sh = (a, b, k) => (a && b ? M.razao(a[k], b[k]) : null);
  const per = fmt.rotPeriodo(est.f.modo, c.meses);

  const tile = (rot, v, d, txt, dica) => h("div", { class: "tile" }, h("div", { class: "tile-rot" }, rot), h("div", { class: "tile-num" }, v),
    d == null ? h("span", { class: "chip" }, "sem base do ano anterior") : chip(txt, d), dica ? h("div", { class: "tile-dica" }, dica) : null);
  const dShV = dif(sh(s1, k1, "kg"), sh(s0, k0, "kg")), dShR = dif(sh(s1, k1, "val"), sh(s0, k0, "val"));
  const p1 = M.precoKg(s1), p0 = M.precoKg(s0), pk = M.precoKg(k1);
  const tiles = h("div", { class: "tiles" },
    tile(`Share volume ${nomeSel}`, fmt.pct(sh(s1, k1, "kg")), dShV, `${fmt.pp(dShV)} vs ano passado`),
    tile(`Share valor ${nomeSel}`, fmt.pct(sh(s1, k1, "val")), dShR, `${fmt.pp(dShR)} vs ano passado`),
    tile(`Vendas ${nomeSel}`, fmt.t(s1.kg), M.varP(s1.kg, s0.kg), `${fmt.varPct(M.varP(s1.kg, s0.kg))} vs ano passado`, fmt.mi(s1.val)),
    // preço: variação em cor neutra — alta de preço, por si só, não é melhora de desempenho
    h("div", { class: "tile" }, h("div", { class: "tile-rot" }, `Preço ponderado ${nomeSel} (R$/kg)`), h("div", { class: "tile-num" }, p1 == null ? "—" : "R$ " + fmt.num(p1, 2)),
      M.varP(p1, p0) == null ? h("span", { class: "chip" }, "sem base do ano anterior") : h("span", { class: "chip neutro-var" }, `${fmt.varPct(M.varP(p1, p0))} vs ano passado`),
      h("div", { class: "tile-dica" }, `valor ÷ volume${pk == null ? "" : ` · categoria na região: R$ ${fmt.num(pk, 2)}/kg`}`)));

  // por marca (clique filtra)
  const tabMarca = h("table", { class: "det simples resumo" },
    cab(["Marca", "Vendas", "Share volume", "vs AA", "Share valor", "vs AA", "Preço R$/kg"]),
    h("tbody", {}, ...["", ...marcasFoco].map(m => {
      const a1 = m ? m1.get(m) : tot(Gf), a0 = m ? m0.get(m) : tot(LYde(Gf));
      const dv = dif(sh(a1, k1, "kg"), sh(a0 ?? { kg: 0, val: 0 }, k0, "kg")), dr = dif(sh(a1, k1, "val"), sh(a0 ?? { kg: 0, val: 0 }, k0, "val"));
      const tr = h("tr", { class: "clicavel" + (m === marca ? " sel" : "") + (m ? "" : " total"), tabindex: "0", title: m ? `Ver só ${m}` : "Ver o total" },
        h("td", { class: "txt" }, m || `${c.focoNome} (total)`), h("td", {}, fmt.t(a1.kg)),
        h("td", {}, fmt.pct(sh(a1, k1, "kg"))), h("td", {}, dv == null ? "—" : chip(fmt.pp(dv), dv)),
        h("td", {}, fmt.pct(sh(a1, k1, "val"))), h("td", {}, dr == null ? "—" : chip(fmt.pp(dr), dr)),
        h("td", {}, fmt.preco(a1.val, a1.kg).replace("R$ ", "")));
      const ir = () => setUI({ rmarca: m });
      tr.addEventListener("click", ir);
      tr.addEventListener("keydown", ev => { if (ev.key === "Enter") ir(); });
      return tr;
    })));

  // por categoria: share e preço médio
  const cs1 = M.agregar(B, Gs, porSeg), cs0 = M.agregar(B, LYde(Gs), porSeg), ck1 = M.agregar(B, Gc, porSeg), ck0 = M.agregar(B, LYde(Gc), porSeg);
  const z = { kg: 0, val: 0, kgp: 0 };
  const tabCat = h("table", { class: "det simples resumo" },
    cab(["Categoria", "Vendas", "Share volume", "vs AA", "Share valor", "vs AA", `Preço ponderado ${nomeSel}`, "vs AA", "Preço da categoria", "Índice (categoria = 100)", "% em promoção"]),
    h("tbody", {}, ...cats.filter(s => ck1.get(s)?.kg > 0).map(s => {
      const a1 = cs1.get(s) ?? z, a0 = cs0.get(s) ?? z, b1 = ck1.get(s), b0 = ck0.get(s);
      const dv = b0 ? dif(sh(a1, b1, "kg"), sh(a0, b0, "kg")) : null, dr = b0 ? dif(sh(a1, b1, "val"), sh(a0, b0, "val")) : null;
      const pa = M.precoKg(a1), pa0 = M.precoKg(a0), pb = M.precoKg(b1), dp = M.varP(pa, pa0), ix = M.indice(pa, pb);
      return h("tr", {}, h("td", { class: "txt" }, nome(s)), h("td", {}, fmt.t(a1.kg)),
        h("td", {}, fmt.pct(sh(a1, b1, "kg"))), h("td", {}, dv == null ? "—" : chip(fmt.pp(dv), dv)),
        h("td", {}, fmt.pct(sh(a1, b1, "val"))), h("td", {}, dr == null ? "—" : chip(fmt.pp(dr), dr)),
        h("td", {}, pa == null ? "" : h("b", {}, "R$ " + fmt.num(pa, 2))), h("td", {}, pa == null || dp == null ? "" : fmt.varPct(dp)),
        h("td", {}, pb == null ? "" : "R$ " + fmt.num(pb, 2)), h("td", {}, ix == null ? "" : fmt.num(ix, 0)),
        h("td", {}, a1.kg > 0 ? fmt.pct((a1.kgp / a1.kg) * 100) : "—"));
    })));

  // distribuição numérica e ponderada: marca × categoria (nunca somada entre marcas nem entre categorias)
  const todas = M.agregar(B, Gc, porMarca);
  const rivais = [...todas].filter(([m, a]) => !c.focoMarcas.has(m) && a.kg >= 1000).sort((x, y) => y[1].kg - x[1].kg).slice(0, 3).map(x => x[0]);
  const linhasDist = [...(marca ? [marca] : marcasFoco).map(m => ({ m })), ...rivais.map(m => ({ m, rival: true }))];
  const tabDist = k => h("table", { class: "det simples resumo dist" },
    cab(["Marca", ...cats.map(nome)]),
    h("tbody", {}, ...linhasDist.map(l => h("tr", { class: l.rival ? "rival" : null },
      h("td", { class: "txt" }, l.m, l.rival ? h("small", {}, " concorrente") : null),
      ...cats.map(s => {
        const d1 = M.distMarca(B, sel, c.corte, l.m, s)?.[k], d0 = M.distMarca(B, sel, M.anoAnt(c.corte), l.m, s)?.[k];
        const td = h("td", {}, d1 == null ? "—" : fmt.num(d1, 0), d1 != null && d0 != null ? h("small", { class: fmt.classeVar(d1 - d0, 0) }, ` ${fmt.sinal(d1 - d0, 0)}`) : null);
        if (d1 != null) td.style.setProperty("--barra", `${Math.min(d1, 100)}%`);
        return td;
      })))));

  const gShare = div("grafico");
  const marcasOp = { "": `${c.focoNome} (total)`, ...Object.fromEntries(marcasFoco.map(m => [m, m])) };
  raiz.replaceChildren(
    cartaoMatriz(B, c, est, setUI, setF, sel) ?? "",
    h("section", { class: "cartao bloco" }, h("header", {}, h("h2", {}, `Performance Regionais | Detalhamento — ${sel}`), h("span", { class: "sub" }, `${nomeSel} · ${per}`)),
      deBrasil ? h("p", { class: "aviso" }, h("b", {}, "O filtro Região está em Brasil. "), `Este bloco analisa uma regional por vez e abriu em ${sel}, a que mais perde share no recorte. Ao escolher outra abaixo, o filtro Região do topo muda junto.`) : null,
      h("div", { class: "controles" }, h("span", { class: "rot" }, "Regional em análise"), botoes(Object.fromEntries(regioes.map(r => [r, r])), sel, v => setF({ mercado: v })),
        h("span", { class: "rot" }, "Marca"), seletor(marcasOp, marca, v => setUI({ rmarca: v }), "Marca"))),
    tiles,
    h("div", { class: "grade2" },
      cartao(`Share mensal de ${nomeSel} em ${sel}`, "volume e valor · 13 meses", gShare),
      cartao(`Marcas em ${sel}`, "clique na marca para ver só ela", h("div", { class: "tabela-wrap alta" }, tabMarca)),
      h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, `Share e preço ponderado por categoria — ${nomeSel} em ${sel}`), h("span", { class: "sub" }, `${per} vs ano passado`)),
        h("div", { class: "tabela-wrap alta" }, tabCat),
        h("p", { class: "nota" }, "Preço ponderado = valor ÷ volume (R$/kg) do recorte; em branco se < 1 t. Variação de preço em cor neutra: alta de preço, por si só, não indica melhora de desempenho. Índice acima de 100 = mais caro que a média da categoria na região.")),
      cartao(`Distribuição numérica (DN) em ${sel}`, `${fmt.mes(c.corte)} · variação em pontos vs ${fmt.mes(M.anoAnt(c.corte))}`, h("div", { class: "tabela-wrap alta" }, tabDist("dn"))),
      cartao(`Distribuição ponderada (DP) em ${sel}`, `${fmt.mes(c.corte)} · variação em pontos vs ${fmt.mes(M.anoAnt(c.corte))}`, h("div", { class: "tabela-wrap alta" }, tabDist("dp")))),
    h("p", { class: "nota legenda" }, "DN e DP por marca × categoria (export Marca × Segmento): não se somam entre marcas nem entre categorias. Preço, promoção e distribuição são sinais associados ao volume; o dado não prova causa. Qualquer causa = [hipótese a validar com comercial/supply]."),
  );

  const meses = janela13(B, c.corte);
  const fm = M.agregar(B, { ...Gs, meses }, porMes), km = M.agregar(B, { ...Gc, meses }, porMes);
  linhas(gShare, meses.map(fmt.mes), [
    { nome: "Share volume", cor: "#2F6FED", largura: 3, dados: meses.map(p => sh(fm.get(p), km.get(p), "kg")) },
    { nome: "Share valor", cor: COR.anoAtual, largura: 2, tracejado: true, dados: meses.map(p => sh(fm.get(p), km.get(p), "val")) },
  ], v => fmt.num(v, 1));
}
