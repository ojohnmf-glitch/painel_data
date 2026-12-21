// Aba "Regionais" (doc 02 §3): detalhamento de uma regional por vez (share, preço, DN e DP). A matriz região × categoria é exportada para a Visão geral.
// Pesos sempre sobre a soma das 7 regionais (Norte não é lido por região). Só descreve; não explica causa.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { COR, corFab, corMarca } from "../cores.js";
import { h, botoes, seletor, div, grafico, rec, recorteDe } from "../ui.js";
import { linhas, destacar } from "../graficos.js";
import { ORDEM_SEG, janela13 } from "./categorias.js";
import { textoSobre } from "./shareTopo.js";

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
    // preço do foco (valor ÷ kg do agregado; em branco com menos de 1 t), independente da medida escolhida
    const pk = mapa => M.precoKg({ kg: segs.reduce((s, sg) => s + (mapa.get(`${reg}|${sg}`)?.kg ?? 0), 0), val: segs.reduce((s, sg) => s + (mapa.get(`${reg}|${sg}`)?.val ?? 0), 0) });
    const p1 = pk(a.f1), p0 = pk(a.f0);
    return { c1, c0, f1, f0, p1, p0, dp: p1 != null && p0 != null ? M.varP(p1, p0) : null, e: M.efeitos(f1, f0, c1, c0) };
  };
}
const catsDe = (B, c) => ORDEM_SEG.filter(s => B.dims.seg.includes(s) && (!c.segs || c.segs.has(s)));

const LEITURAS = { share: "Share e Δ share (p.p.)" };

/** Matriz região × categoria (mapa de calor): share atual + Δ share (p.p.) na mesma célula, ou Δ % do preço do foco (R$/kg).
 *  Linha Brasil no fim, coluna com o peso de cada regional (sobre a soma das 7 regionais, nunca sobre o Brasil) e célula sem leitura marcada.
 *  A cor é sempre a variação, com zero como referência e a mesma intensidade para alta e queda. Clique na célula abre Itens já filtrado. */
export function cartaoMatriz(B, c, est, setUI, setF, sel) {
  if (!c.temLY) return null;
  const nome = s => B.meta.segmentos?.[s] ?? s, val = c.campo === "val", rotMed = val ? "valor" : "volume";
  const leitura = est.ui.mx === "preco" ? "preco" : "share";
  const regioes = M.REGIOES.filter(r => B.idx.mercado.has(r)), cats = catsDe(B, c), temBR = B.idx.mercado.has("T.BR"), celula = base(B, c, [...regioes, ...(temBR ? ["T.BR"] : [])]);
  const colunas = [...cats.map(s => ({ rot: nome(s), segs: [s], seg: s })), ...(cats.length > 1 ? [{ rot: "Total", segs: cats }] : [])];
  const linhas = [...regioes.map(reg => ({ reg, rot: fmt.regiao(reg) })), ...(temBR ? [{ reg: "T.BR", rot: "Brasil", brasil: true }] : [])];
  // peso = tamanho da categoria (todas as marcas) na regional ÷ soma das 7 regionais
  const tam = reg => celula(reg, cats).c1, somaReg = regioes.reduce((t, r) => t + tam(r), 0);
  const teto = leitura === "preco" ? 20 : 5; // p.p. satura em ±5; preço em ±20%
  // preço não é bom nem ruim por si: azul para alta e laranja para queda (verde/vermelho ficam para o share)
  const corDe = d => { if (d == null || d === 0) return "transparent"; const a = Math.min(Math.abs(d) / teto, 1) * 0.6 + 0.06; if (leitura === "preco") return d > 0 ? `rgba(47,111,237,${a})` : `rgba(230,126,34,${a})`; return d > 0 ? `rgba(46,139,87,${a})` : `rgba(192,57,43,${a})`; };
  const per = fmt.rotPeriodo(est.f.modo, c.meses), perLY = fmt.periodo(c.mesesLY);
  const matriz = h("table", { class: "matriz clicavel maior com-peso" },
    h("thead", {}, h("tr", {}, h("th", {}, "Região"), h("th", { class: "peso", title: "Tamanho da regional: volume da categoria (todas as marcas) na regional ÷ soma das 7 regionais. O Brasil inclui o Norte, que não é lido por região." }, "Peso"), ...colunas.map(k => h("th", {}, k.rot)))),
    h("tbody", {}, ...linhas.map(l => h("tr", { class: [l.reg === sel ? "sel" : null, l.brasil ? "brasil" : null].filter(Boolean).join(" ") || null }, h("th", { scope: "row" }, l.rot),
      h("td", { class: "peso" }, l.brasil ? "—" : fmt.pct(M.razao(tam(l.reg), somaReg))),
      ...colunas.map(k => {
        const x = celula(l.reg, k.segs), e = x.e, tem = x.f1 > 0 || x.f0 > 0, lugar = `${l.rot} · ${k.rot}`;
        if (!tem) return h("td", { class: "sem", title: `${lugar}: sem leitura (${c.focoNome} sem venda nos dois períodos).` }, "sem leitura");
        const sh0 = e ? e.share - e.dshare : null;
        const td = leitura === "preco"
          ? h("td", {}, h("b", {}, x.dp == null ? "—" : fmt.varPct(x.dp)), x.p1 == null ? h("small", {}, "< 1 t") : h("small", {}, `R$ ${fmt.num(x.p1, 2)}/kg`))
          : h("td", {}, e ? h("b", {}, fmt.pct(e.share)) : "—", e ? h("small", {}, fmt.ppt(e.dshare)) : null);
        td.style.background = corDe(leitura === "preco" ? x.dp : e?.dshare);
        const ir = () => setF({ aba: "itens", de: est.aba, mercado: l.reg, ...(k.seg ? { seg: [k.seg] } : {}) });
        td.tabIndex = 0; td.setAttribute("role", "button");
        td.title = [lugar, `Share ${rotMed} em ${fmt.periodo(c.meses)}: ${e ? fmt.pct(e.share) : "—"}`, `Share em ${perLY}: ${sh0 == null ? "—" : fmt.pct(sh0)}`, `Variação: ${e ? fmt.ppt(e.dshare) : "—"}`,
          x.p1 == null ? null : `Preço ${c.focoNome}: R$ ${fmt.num(x.p1, 2)}/kg${x.p0 == null ? "" : ` (era R$ ${fmt.num(x.p0, 2)})`}`, "Clique para ver os itens."].filter(Boolean).join("\n");
        td.addEventListener("click", ir); td.addEventListener("keydown", ev => { if (ev.key === "Enter") ir(); });
        return td;
      })))));
  const fmtTeto = leitura === "preco" ? `${teto}%` : `${fmt.num(teto, 0)} p.p.`;
  const legenda = h("div", { class: "mx-leg" }, h("span", { class: "mx-leg-txt" }, leitura === "preco" ? `cor = variação do preço de ${c.focoNome} (R$/kg) · em branco com menos de 1 t` : "cor = variação do share em p.p."), h("span", {}, `−${fmtTeto} ou menos`), h("i", {}), h("span", { class: "zero" }, "0"), h("i", { class: "pos" }), h("span", {}, `+${fmtTeto} ou mais`),
    h("span", { class: "mx-sem" }, h("em", {}), "sem leitura"));
  if (leitura === "preco") { const [neg, pos] = legenda.querySelectorAll("i"); neg.style.background = "linear-gradient(90deg, rgba(230,126,34,.66), rgba(230,126,34,.06))"; pos.style.background = "linear-gradient(90deg, rgba(47,111,237,.06), rgba(47,111,237,.66))"; }
  const titulo = leitura === "preco" ? `Variação do preço ${c.focoNome} (R$/kg) | Região × Categoria` : `Share ${rotMed} ${c.focoNome} e variação em p.p. | Região × Categoria`;
  return h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, titulo, rec(recorteDe(B, est.f).seg)), h("span", { class: "sub" }, `${per} vs. ${perLY}`), // todas as regiões: só a categoria
      botoes({ share: LEITURAS.share, preco: "Δ preço (%)" }, leitura, v => setUI({ mx: v }))),
    legenda, h("div", { class: "tabela-wrap alta" }, matriz),
    h("p", { class: "nota" }, "Clique numa célula para abrir os itens da região e categoria. Peso = tamanho da regional na soma das 7 regionais; o Brasil inclui o Norte, que não é lido por região."));
}

/** Bloco "Abertura da regional": canal, formato, UF e região metropolitana da regional em análise (exports detalhados da NIQ).
 *  Agregado por marca × segmento: segue Região, Período, Categoria, Medida e marca; não segue Embalagem nem Item. */
function cartaoAbertura(B, c, est, sel, marcasSel, nomeSel, setUI) {
  const A = B.ab;
  if (!A || !Object.values(A.mercados).some(m => m.pai === sel)) return null;
  const campo = c.campo, rotMed = campo === "val" ? "valor" : "volume";
  const LIM = 5000; // kg da categoria no submercado: abaixo disso a variação é pouco confiável
  const ag = (pai, meses, marcas) => M.abertura(B, pai, { meses, segs: c.segs, marcas });
  const f1 = ag(sel, c.meses, marcasSel), k1 = ag(sel, c.meses, null);
  const f0 = c.temLY ? ag(sel, c.mesesLY, marcasSel) : new Map(), k0 = c.temLY ? ag(sel, c.mesesLY, null) : new Map();
  const bf = ag("T.BR", c.meses, marcasSel), bk = ag("T.BR", c.meses, null);
  const brasil = new Map(Object.entries(A.mercados).filter(([, m]) => m.pai === "T.BR").map(([n, m]) => [`${m.grupo}|${m.rot}`, n]));
  const z = { kg: 0, val: 0, kgp: 0 }, sh = (a, b) => (b && b[campo] > 0 ? M.razao((a ?? z)[campo], b[campo]) : null);
  const totCanal = Object.entries(A.mercados).filter(([, m]) => m.pai === sel && m.grupo === "canal").reduce((s, [n]) => s + (k1.get(n)?.[campo] ?? 0), 0);
  const asNome = Object.entries(A.mercados).find(([, m]) => m.pai === sel && m.grupo === "canal" && m.rot === "Autosserviço")?.[0];
  const totAS = k1.get(asNome)?.[campo] ?? 0;
  const grupos = Object.entries(A.grupos).map(([g, rotG]) => {
    const linhas = Object.entries(A.mercados).filter(([, m]) => m.pai === sel && m.grupo === g).map(([n, m]) => {
      const a1 = f1.get(n) ?? z, b1 = k1.get(n), a0 = f0.get(n) ?? z, b0 = k0.get(n);
      const s1 = sh(a1, b1), s0 = c.temLY ? sh(a0, b0) : null, nb = brasil.get(`${g}|${m.rot}`);
      return { rot: m.rot, b1, a1, a0, b0, s1, d: s1 != null && s0 != null ? s1 - s0 : null, peso: M.razao(b1?.[campo] ?? 0, g === "canal" ? totCanal : totAS),
        vm: b0 ? M.varP(b1?.[campo] ?? 0, b0[campo]) : null, preco: M.precoKg(a1), br: nb ? sh(bf.get(nb), bk.get(nb)) : null, fraco: (b1?.kg ?? 0) < LIM };
    }).filter(l => l.b1 && l.b1[campo] > 0).sort((x, y) => y.b1[campo] - x.b1[campo]);
    return { g, rotG, linhas };
  }).filter(x => x.linhas.length);
  if (!grupos.length) return null;
  // um recorte por vez (canal, formato, UF, região metropolitana), com barras dentro das células
  const atual = grupos.find(x => x.g === est.ui.rab) ?? grupos[0];
  const { g, linhas } = atual;
  const temBR = linhas.some(l => l.br != null);
  const barra = (pct, cor, txt) => { const d = h("div", { class: "ab-barra" }, h("i", {}), h("b", {}, txt)); d.firstChild.style.cssText = `width:${Math.max(0, Math.min(pct ?? 0, 100))}%;background:${cor}`; return d; };
  const corpo = linhas.map(l => h("tr", { class: l.fraco ? "fraco" : null, title: l.fraco ? "Base pequena (menos de 5 t da categoria no período): leia a variação com cuidado." : null },
    h("td", { class: "txt" }, h("b", {}, l.rot), l.fraco ? h("small", {}, " · base pequena") : null),
    h("td", {}, barra(l.peso, "#C9CED8", fmt.pct(l.peso))),
    h("td", {}, barra(l.s1, marcasSel?.size === 1 ? corMarca([...marcasSel][0]) : c.corFoco, fmt.pct(l.s1))),
    h("td", {}, l.d == null ? "—" : chip(fmt.ppt(l.d), l.d)),
    h("td", {}, fmt.medida(campo, l.a1[campo])),
    h("td", {}, c.temLY && (l.a0[campo] > 0 || l.a1[campo] > 0) ? h("span", { class: fmt.classeVar(l.a1[campo] - l.a0[campo]) }, fmt.deltaMedida(campo, l.a1[campo] - l.a0[campo])) : "—"),
    h("td", {}, l.vm == null ? "—" : h("span", { class: fmt.classeVar(l.vm) }, fmt.varPct(l.vm))),
    h("td", {}, l.preco == null ? "" : "R$ " + fmt.num(l.preco, 2)),
    temBR ? h("td", {}, l.br == null ? "" : fmt.pct(l.br)) : null));
  const per = fmt.rotPeriodo(est.f.modo, c.meses), perLY = fmt.periodo(c.mesesLY);
  const pesoDe = g === "canal" ? "% do mercado da regional" : "% do autosserviço da regional";
  return h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, `Abertura da regional — ${nomeSel}`, rec(fmt.regiao(sel), recorteDe(B, est.f).seg)), h("span", { class: "sub" }, `${per}${c.temLY ? ` vs. ${perLY}` : ""}`),
      botoes(Object.fromEntries(grupos.map(x => [x.g, x.rotG])), g, v => setUI({ rab: v }))),
    h("div", { class: "tabela-wrap livre" }, h("table", { class: "det simples resumo ab" },
      cab([atual.rotG, `Peso (${pesoDe})`, `Share ${rotMed} ${nomeSel}`, "Δ share", `Vendas ${nomeSel}`, `Δ ${rotMed}`, "Mercado (Δ %)", "Preço (R$/kg)", ...(temBR ? ["Share no Brasil"] : [])]),
      h("tbody", {}, ...corpo))),
    g === "canal" ? null : h("p", { class: "nota" }, (() => {
      // os recortes de autosserviço não são uma partição da regional: podem se sobrepor ou deixar parte dela de fora
      const rots = linhas.map(l => l.rot), dentro = rots.find(a => rots.some(b => b !== a && b.startsWith(a + " "))), soma = linhas.reduce((s, l) => s + (l.peso ?? 0), 0);
      // "BA" está dentro de "BA + SE"; já "PR interior" é que está dentro de "PR"
      const maior = dentro && rots.find(b => b !== dentro && b.startsWith(dentro + " ")), soma2 = maior && maior.startsWith(dentro + " + ");
      return dentro ? `Os recortes se sobrepõem (${soma2 ? dentro : maior} está dentro de ${soma2 ? maior : dentro}): não some as linhas.`
        : soma < 97 ? `Os recortes lidos somam ${fmt.pct(soma)} do autosserviço da regional: o restante não tem abertura neste nível, então as linhas não fecham com o total.`
        : "Recortes do autosserviço da regional (não incluem cash & carry).";
    })()));
}

export function renderRegional(raiz, B, est, setUI, setF) {
  const c = M.contexto(B, est.f);
  const nome = s => B.meta.segmentos?.[s] ?? s;
  const regioes = M.REGIOES.filter(r => B.idx.mercado.has(r));
  const cats = catsDe(B, c);
  if (!c.temLY) { raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem base do ano anterior para o período escolhido.")); return; }
  const celula = base(B, c, regioes);

  if (!regioes.some(reg => celula(reg, cats).e)) { raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem venda no recorte. Ajuste ou limpe os filtros.")); return; }
  // a aba não tem leitura de Brasil: com Brasil no filtro vale a última regional usada (est.regAba, mantida pelo app) e o botão Brasil fica desativado
  const sel = regioes.includes(est.f.mercado) ? est.f.mercado : regioes.includes(est.regAba) ? est.regAba : regioes[0];

  // ---------- detalhamento da regional ----------
  const porMarca = (r, i) => B.dims.marca[B.itemMarca[i]], porSeg = (r, i) => B.dims.seg[B.itemSeg[i]], porMes = r => B.dims.periodo[B.periodo[r]];
  const Gc = { ...c.cat, mercados: [sel] }, Gf = { ...c.foco, mercados: [sel] };
  // filtro Canal: com canal, formato, UF ou RM escolhidos, os números vêm do export de abertura (marca × categoria; sem item, embalagem nem distribuição)
  const canal = (est.f.canal ?? []).filter(n => B.ab?.mercados[n]?.pai === sel), emCanal = canal.length > 0;
  const K = { marca: { n: porMarca, a: m => m }, seg: { n: porSeg, a: (m, s) => s }, mes: { n: porMes, a: (m, s, p) => p }, fab: { n: (r, i) => B.dims.fab[B.itemFab[i]], a: m => B.marcaFab.get(m) ?? "OUTROS" } };
  const agr = (G, k) => (emCanal ? M.agregarAb(B, canal, G, k?.a) : M.agregar(B, G, k?.n));
  const LYde = G => ({ ...G, meses: c.mesesLY });
  const m1 = agr(Gf, K.marca), m0 = agr(LYde(Gf), K.marca);
  const marcasFoco = [...m1].filter(([, a]) => a.kg > 0).sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
  // todas as marcas com venda no recorte (17/12/2026): a página pode mostrar qualquer uma, não só as do foco
  // com filtro de Item, as outras marcas também só contam os itens filtrados (o denominador do share continua sendo a categoria)
  const Gt = { ...Gc, itens: c.itens }, todas = agr(Gt, K.marca), todas0 = agr(LYde(Gt), K.marca);
  const outrasMarcas = [...todas].filter(([m, a]) => a.kg > 0 && !marcasFoco.includes(m)).sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
  const marca = marcasFoco.includes(est.ui.rmarca) || outrasMarcas.includes(est.ui.rmarca) ? est.ui.rmarca : "";
  const nomeSel = marca || c.focoNome;
  const Gs = marca ? { ...Gf, marcas: new Set([marca]) } : Gf;
  const tot = G => M.total(agr(G));
  const s1 = tot(Gs), s0 = tot(LYde(Gs)), k1 = tot(Gc), k0 = tot(LYde(Gc));
  const sh = (a, b, k) => (a && b ? M.razao(a[k], b[k]) : null);
  const per = fmt.rotPeriodo(est.f.modo, c.meses);

  const perLY = fmt.periodo(c.mesesLY);
  const tile = (rot, v, chipEl, dica) => h("div", { class: "tile" }, h("div", { class: "tile-rot" }, rot, h("small", {}, per)), h("div", { class: "tile-num" }, v), chipEl, dica ? h("div", { class: "tile-dica" }, dica) : null);
  const semBase = () => h("span", { class: "chip" }, "sem base do ano anterior");
  const shV = sh(s1, k1, "kg"), shR = sh(s1, k1, "val"), shV0 = sh(s0, k0, "kg"), shR0 = sh(s0, k0, "val");
  const dShV = dif(shV, shV0), dShR = dif(shR, shR0);
  const dVol = M.varP(s1.kg, s0.kg), dVal = M.varP(s1.val, s0.val);
  const p1 = M.precoKg(s1), p0 = M.precoKg(s0);
  const numVar = d => h("span", { class: fmt.classeVar(d) }, d == null ? "—" : fmt.varPct(d));
  const tiles = h("div", { class: "tiles tiles5 com-ir" },
    tile(`Share volume ${nomeSel}`, fmt.pct(shV), dShV == null ? semBase() : chip(fmt.pp(dShV), dShV), shV0 == null ? null : `era ${fmt.pct(shV0)} em ${perLY}`),
    tile(`Share valor ${nomeSel}`, fmt.pct(shR), dShR == null ? semBase() : chip(fmt.pp(dShR), dShR), shR0 == null ? null : `era ${fmt.pct(shR0)} em ${perLY}`),
    tile(`Variação volume ${nomeSel}`, numVar(dVol), h("span", { class: "chip" }, `${fmt.t(s1.kg)} · era ${fmt.t(s0.kg)}`)),
    tile(`Variação valor ${nomeSel}`, numVar(dVal), h("span", { class: "chip" }, `${fmt.mi(s1.val)} · era ${fmt.mi(s0.val)}`)),
    // preço: variação em cor neutra — alta de preço, por si só, não é melhora de desempenho
    tile(`Preço ponderado ${nomeSel} (R$/kg)`, p1 == null ? "—" : "R$ " + fmt.num(p1, 2),
      p1 == null ? h("span", { class: "chip" }, "menos de 1 t no recorte") : M.varP(p1, p0) == null ? semBase() : h("span", { class: "chip neutro-var" }, `${fmt.varPct(M.varP(p1, p0))} vs. ${perLY}`)));

  // por marca (clique filtra)
  const tabMarca = h("table", { class: "det simples resumo compacta" },
    cab(["Marca", "Vendas", "Share vol.", "vs AA", "Share valor", "vs AA", "Preço R$/kg"]),
    h("tbody", {}, ...["", ...marcasFoco, ...(outrasMarcas.length ? [null, ...outrasMarcas] : [])].map(m => {
      if (m === null) return h("tr", { class: "grupo" }, h("td", { colspan: "7" }, "Outras marcas do mercado"));
      const a1 = m ? m1.get(m) ?? todas.get(m) : tot(Gf), a0 = m ? m0.get(m) ?? todas0.get(m) : tot(LYde(Gf));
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
  const cs1 = agr(Gs, K.seg), cs0 = agr(LYde(Gs), K.seg), ck1 = agr(Gc, K.seg), ck0 = agr(LYde(Gc), K.seg);
  const z = { kg: 0, val: 0, kgp: 0 };
  const tabCat = h("table", { class: "det simples resumo compacta" },
    cab(["Categoria", "Vendas", "Share vol.", "vs AA", "Share valor", "vs AA", "Preço R$/kg", "Índice", "% promo"]),
    h("tbody", {}, ...cats.filter(s => ck1.get(s)?.kg > 0).map(s => {
      const a1 = cs1.get(s) ?? z, a0 = cs0.get(s) ?? z, b1 = ck1.get(s), b0 = ck0.get(s);
      const dv = b0 ? dif(sh(a1, b1, "kg"), sh(a0, b0, "kg")) : null, dr = b0 ? dif(sh(a1, b1, "val"), sh(a0, b0, "val")) : null;
      const pa = M.precoKg(a1), pa0 = M.precoKg(a0), pb = M.precoKg(b1), dp = M.varP(pa, pa0), ix = M.indice(pa, pb);
      return h("tr", {}, h("td", { class: "txt" }, nome(s)), h("td", {}, fmt.t(a1.kg)),
        h("td", {}, fmt.pct(sh(a1, b1, "kg"))), h("td", {}, dv == null ? "—" : chip(fmt.pp(dv), dv)),
        h("td", {}, fmt.pct(sh(a1, b1, "val"))), h("td", {}, dr == null ? "—" : chip(fmt.pp(dr), dr)),
        h("td", { title: pa == null ? null : `Preço ponderado ${nomeSel}${dp == null ? "" : ` (${fmt.varPct(dp)} vs ano passado)`} · categoria ${emCanal ? "no recorte" : "na região"}: ${pb == null ? "—" : "R$ " + fmt.num(pb, 2)}` }, pa == null ? "" : fmt.num(pa, 2)),
        h("td", {}, ix == null ? "" : fmt.num(ix, 0)),
        h("td", {}, a1.kg > 0 ? fmt.pct((a1.kgp / a1.kg) * 100) : "—"));
    })));

  const rotCanal = canal.map(n => B.ab.mercados[n].rot).join(" + ");
  const nSel = fmt.regiao(sel) + (emCanal ? ` · ${rotCanal}` : ""), nReg = fmt.regiao(sel);
  // concorrente = marca de outro fabricante (com filtro numa marca Friboi, as outras marcas Friboi não viram "concorrentes");
  // com uma marca de fora do foco escolhida na página, a referência passa a ser o fabricante dela
  const fabsFoco = marca && !c.focoMarcas.has(marca) ? new Set([B.marcaFab.get(marca)]) : new Set([...c.focoMarcas].map(m => B.marcaFab.get(m)));
  const ehSel = m => (marca ? m === marca : c.focoMarcas.has(m));
  const rivais = [...todas].filter(([m, a]) => !fabsFoco.has(B.marcaFab.get(m)) && a.kg >= 1000).sort((x, y) => y[1].kg - x[1].kg).slice(0, 3).map(x => x[0]);
  const meses = janela13(B, c.corte), xs = meses.map(fmt.mes);
  const mesE = k => agr({ ...Gc, meses }, { n: (r, i) => `${porMes(r)}|${k.n(r, i)}`, a: (m, s, p) => `${p}|${k.a(m, s, p)}` });
  const km = agr({ ...Gc, meses }, K.mes);
  const ui = est.ui, bt = (ops, v, k) => botoes(ops, v, x => setUI({ [k]: x }));
  const VV = { kg: "Volume", val: "Valor" }, FM = { fab: "Fabricantes", marca: "Marcas" };
  const R = recorteDe(B, est.f), tag = () => rec(nSel, R.seg); // regional (com o canal, se houver) e categoria do filtro, em destaque no título

  // 1) evolução do mercado total e das categorias
  const evM = ui.rev === "val" ? "val" : "kg";
  const gEvo = div("grafico g-reg");
  const cEvo = h("section", { class: "cartao bloco" }, h("header", {}, h("h2", {}, "Evolução do mercado total e das categorias", tag()), bt(VV, evM, "rev")),
    h("div", { class: "sub solta" }, `${nSel} · todas as marcas · ${evM === "val" ? "R$ mi" : "toneladas"} por mês · 13 meses`), gEvo);

  // 2) share mensal: fabricantes ou marcas, volume ou valor
  const shG = ui.rsg === "marca" ? "marca" : "fab", shM = ui.rsm === "val" ? "val" : "kg";
  // ao lado do mês a mês, o acumulado do ano (jan até o corte) contra o mesmo intervalo do ano anterior (17/12/2026)
  const gShare = div("grafico g-reg"), gShareYtd = div("grafico g-reg");
  const nMesYtd = +c.corte.slice(5);
  const cShare = h("section", { class: "cartao bloco" }, h("header", {}, h("h2", {}, "Share acumulado YTD e mensal (%)", tag()), bt(FM, shG, "rsg"), bt(VV, shM, "rsm")),
    h("div", { class: "par-graf inv" },
      h("div", {}, gShareYtd),
      h("div", {}, h("div", { class: "sub solta" }, `Mês a mês · ${meses.length} meses`), gShare)));

  // 3) preço ponderado: fabricante ou marca
  const prG = ui.rpg === "marca" ? "marca" : "fab";
  const gPreco = div("grafico g-reg");
  const cPreco = h("section", { class: "cartao bloco" }, h("header", {}, h("h2", {}, "Evolução do preço ponderado (R$/kg)", tag()), bt({ fab: "Fabricante", marca: "Marca" }, prG, "rpg")),
    h("div", { class: "sub solta" }, `${meses.length} meses · mês com menos de 1 t fica em branco${cats.length > 1 ? " · mistura categorias: filtre uma para comparar" : ""}`), gPreco);

  // 4) distribuição por marca, uma categoria por vez (DN e DP nunca se somam entre marcas nem entre categorias)
  const marcasDist = [...new Set([...(marca ? [marca] : marcasFoco), ...rivais])]; // a marca escolhida na página (ou as do foco) e os 3 maiores concorrentes
  const catsTodas = cats.filter(s => todas.size && marcasDist.some(m => M.distMarca(B, sel, c.corte, m, s)));
  // com uma marca escolhida, só as categorias em que ela tem distribuição (senão o gráfico abriria sem a própria marca)
  const catsDaMarca = marca ? catsTodas.filter(s => meses.some(p => M.distMarca(B, sel, p, marca, s))) : catsTodas;
  const catsDist = catsDaMarca.length ? catsDaMarca : catsTodas;
  const semDist = marca && catsTodas.length && !catsDaMarca.length ? `${marca} não tem distribuição por marca em ${nReg} na base; o gráfico mostra as demais marcas.` : null;
  const catDe = v => (catsDist.includes(v) ? v : catsDist[0]);
  const opsCat = Object.fromEntries(catsDist.map(s => [s, nome(s)]));
  const dist = [["dn", "numérica (DN)", "rdn", "DN = % das lojas que têm a marca."], ["dp", "ponderada (DP)", "rdp", "DP = % das vendas da categoria feitas pelas lojas que têm a marca."]].map(([k, rot, uiK, nota]) => {
    const cat = catDe(ui[uiK]), g = div("grafico g-reg");
    const el = h("section", { class: "cartao bloco" }, h("header", {}, h("h2", {}, `Evolução da distribuição ${rot} por marca`, rec(nReg, cat ? nome(cat) : R.seg))),
      catsDist.length ? h("div", { class: "controles solta" }, bt(opsCat, cat, uiK)) : null,
      h("div", { class: "sub solta" }, `${nota} ${nReg}${emCanal ? " inteira (não há distribuição por canal)" : ""} · pontos · ${meses.length} meses`), g,
      semDist ? h("p", { class: "nota" }, semDist) : null,
      (() => { const t = cat && M.notaExcluidos(B, marcasDist, cat); return t ? h("p", { class: "nota" }, t) : null; })());
    return { k, cat, g, el };
  });

  const irItens = h("button", { type: "button", class: "ir-skus", title: `Abrir a aba Itens filtrada em ${nReg}` }, h("b", {}, "Visão por SKUs"), h("span", {}, nReg), h("i", {}, "→"));
  irItens.addEventListener("click", () => setF({ aba: "itens", de: "regional", mercado: sel }));
  const grupoOp = ms => Object.fromEntries(ms.map(m => [m, m]));
  const marcasOp = { "": `${c.focoNome} (total)`, ...(outrasMarcas.length ? { [`Marcas de ${c.focoNome}`]: grupoOp(marcasFoco), "Outras marcas do mercado": grupoOp(outrasMarcas) } : grupoOp(marcasFoco)) };
  const cMarcas = h("section", { class: "cartao bloco" }, h("header", {}, h("h2", {}, "Marcas", tag()), h("span", { class: "sub" }, `${per} vs. ${perLY}`)),
    h("div", { class: "controles solta" }, h("span", { class: "rot" }, "Página mostrando"), seletor(marcasOp, marca, v => setUI({ rmarca: v }), "Marca"), h("span", { class: "rot" }, "· clique na marca para ver só ela")),
    h("div", { class: "tabela-wrap alta" }, tabMarca));
  const cCats = h("section", { class: "cartao bloco" }, h("header", {}, h("h2", {}, `Categorias — ${nomeSel}`, tag()), h("span", { class: "sub" }, `${per} vs. ${perLY}`)),
    h("div", { class: "tabela-wrap alta" }, tabCat),
    h("p", { class: "nota" }, `Índice: preço de ${nomeSel} sobre o preço da categoria ${emCanal ? "no recorte" : "na região"} (= 100).`));

  tiles.append(irItens);
  const aviso = emCanal ? h("p", { class: "aviso" }, h("b", {}, `Recorte de canal: ${rotCanal}. `), "Caixas, gráficos de mercado, share e preço e as tabelas mostram só esse recorte. Distribuição (DN/DP) e a aba Itens continuam na regional inteira; Embalagem e Item não se aplicam aqui.") : null;
  const abert = cartaoAbertura(B, c, est, sel, Gs.marcas, nomeSel, setUI);
  raiz.replaceChildren(aviso ?? "", tiles,
    h("div", { class: "grade2" }, h("div", { class: "larga" }, cShare), cEvo, cPreco, abert ? h("div", { class: "larga" }, abert) : null, ...dist.map(d => d.el), h("div", { class: "larga par-tabelas" }, cMarcas, cCats)),
    h("p", { class: "nota legenda" }, "Preço, promoção e distribuição são sinais associados ao volume; o dado não prova causa. Qualquer causa = [hipótese a validar com comercial/supply]."));

  // ---------- gráficos ----------
  const CORES_CAT = ["#4E79A7", "#F28E2B", "#59A14F", "#B07AA1", "#76B7B2", "#9C755F"];
  const segMes = mesE(K.seg);
  // unidade pelo tamanho do recorte: R$ mi ou R$ mil; t ou kg
  const picoEvo = Math.max(0, ...meses.map(p => km.get(p)?.[evM] ?? 0));
  const [esc, unEvo, casas] = evM === "val" ? (picoEvo >= 2e6 ? [1e6, "R$ mi", 1] : [1e3, "R$ mil", 0]) : (picoEvo >= 100 ? [1000, "t", 1] : [1, "kg", 0]);
  // casas pela grandeza de cada ponto, como no resto do painel: 1 casa abaixo de 100 t (categoria pequena não vira "0 t")
  const fEvo = v => (unEvo === "t" ? fmt.num(v, fmt.casasT(v)) : unEvo === "R$ mi" && v > 0 && v < 0.1 ? fmt.num(v, 2) : fmt.num(v, casas));
  cEvo.querySelector(".sub").textContent = `${nSel} · todas as marcas · ${unEvo} por mês · ${meses.length} meses`;
  const catsEvo = cats.filter(s => ck1.get(s)?.kg > 0);
  linhas(gEvo, xs, [
    ...(catsEvo.length > 1 ? [{ nome: "Mercado total", cor: COR.anoAtual, largura: 4, rotulos: true, dados: meses.map(p => (km.get(p)?.[evM] ?? 0) / esc) }] : []),
    ...catsEvo.map(s => ({ nome: nome(s), cor: CORES_CAT[ORDEM_SEG.indexOf(s) % CORES_CAT.length], largura: 2.2, dados: meses.map(p => (segMes.get(`${p}|${s}`)?.[evM] ?? 0) / esc) })),
  ], fEvo, { un: evM === "val" ? unEvo.replace("R$", "") : " " + unEvo, zero: true });

  // séries por fabricante ou por marca: os maiores do período na região; o resto vira "Outros" só no share
  // os maiores em volume no recorte (5 fabricantes ou 6 marcas), mais o que estiver no filtro de marca: a lista não é fixa, porque o 2º fabricante muda de regional para regional
  const maiores = (mapa, n, sempre) => { const ord = [...mapa].filter(([k, a]) => a.kg > 0 && k !== "OUTROS").sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
    return [...new Set([...ord.slice(0, n), ...sempre.filter(k => ord.includes(k))])]; };
  const marcasVista = marca ? [marca] : c.marcas ? [...c.marcas] : [];
  const nomesDe = g => (g === "fab" ? maiores(agr(Gc, K.fab), 5, [...new Set(marcasVista.map(m => B.marcaFab.get(m)))]) : maiores(todas, 6, marcasVista));
  const ehFoco = g => (g === "fab" ? k => fabsFoco.has(k) : k => (marca ? k === marca : c.focoMarcas.has(k)));
  const comDado = s => s.dados.some(v => v != null); // série sem nenhum ponto (ex.: menos de 1 t em todos os meses) não entra
  const corDe = g => (g === "fab" ? corFab : corMarca);
  {
    const nomes = nomesDe(shG), mm = mesE(shG === "fab" ? K.fab : K.marca), cor = corDe(shG);
    const v = (p, k) => { const a = mm.get(`${p}|${k}`), t = km.get(p); return a && t ? M.razao(a[shM], t[shM]) : t ? 0 : null; };
    const outros = meses.map(p => { const t = km.get(p); return t ? Math.max(0, 100 - nomes.reduce((s, k) => s + (v(p, k) ?? 0), 0)) : null; });
    linhas(gShare, xs, [...destacar(nomes.map(k => ({ nome: k, cor: cor(k), largura: ehFoco(shG)(k) ? 3 : 2, dados: meses.map(p => v(p, k)) })), ehFoco(shG)),
      ...(outros.some(x => x > 0.05) ? [{ nome: "OUTROS", cor: COR.neutro, largura: 2, tracejado: true, dados: outros }] : [])], x => fmt.num(x, 1), { un: "%", unEixo: "%", zero: true, _exp: { titulo: "Mês a mês" } });
    // acumulado YTD: mesmos nomes e mesma medida do mês a mês; ano sem venda no recorte não entra
    const ano = +c.corte.slice(0, 4), mesesAno = a => Array.from({ length: nMesYtd }, (_, i) => `${a}-${String(i + 1).padStart(2, "0")}`);
    const kk = shG === "fab" ? K.fab : K.marca;
    const anos = [ano - 1, ano].map(a => { const Ga = { ...Gc, meses: mesesAno(a) }; return { a, completo: emCanal || M.temTodos(B, mesesAno(a)), n: agr(Ga, kk), t: tot(Ga) }; }).filter(x => x.completo && x.t[shM] > 0);
    const sy = (x, k) => M.razao(x.n.get(k)?.[shM] ?? 0, x.t[shM]);
    const temOutros = outros.some(x => x > 0.05), cats2 = [...nomes, ...(temOutros ? ["OUTROS"] : [])];
    // barras empilhadas (21/12/2026): uma barra por ano, cada pedaço na cor do fabricante ou da marca; o que não está na lista vira "Outros" e a barra fecha em 100%
    const vy = (x, k) => (k === "OUTROS" ? Math.max(0, 100 - nomes.reduce((s, n) => s + (sy(x, n) ?? 0), 0)) : sy(x, k) ?? 0);
    const corY = k => (k === "OUTROS" ? COR.neutro : cor(k));
    if (!anos.length) gShareYtd.replaceChildren(h("p", { class: "vazio" }, "Sem venda no acumulado do ano neste recorte."));
    else grafico(gShareYtd, {
      _exp: { titulo: "Acumulado YTD" },
      grid: { left: 4, right: 4, top: 8, bottom: 24 },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: x => fmt.pct(x) },
      xAxis: { type: "category", data: anos.map(x => `YTD ${String(x.a).slice(2)}`), axisTick: { show: false }, axisLabel: { fontSize: 13.5, fontWeight: 600, interval: 0 } },
      yAxis: { type: "value", show: false, max: 100 },
      series: cats2.map(k => ({
        name: k, type: "bar", stack: "s", barWidth: "70%", itemStyle: { color: corY(k), borderRadius: 0 },
        data: anos.map(x => { const v = vy(x, k); return { value: v, label: { fontSize: v < 6 ? 11 : 13.5 } }; }),
        label: { show: true, fontWeight: 600, color: textoSobre(corY(k)), formatter: p => (p.value >= 3 ? fmt.pct(p.value) : "") },
      })),
    });
  }
  {
    const nomes = nomesDe(prG), mm = mesE(prG === "fab" ? K.fab : K.marca), cor = corDe(prG);
    linhas(gPreco, xs, [...destacar(nomes.map(k => ({ nome: k, cor: cor(k), largura: ehFoco(prG)(k) ? 3 : 2, dados: meses.map(p => M.precoKg(mm.get(`${p}|${k}`))) })).filter(comDado), ehFoco(prG)),
      { nome: "Categoria (todas as marcas)", cor: COR.mercado, largura: 2, tracejado: true, dados: meses.map(p => M.precoKg(km.get(p))) }], x => fmt.num(x, 2), { un: " R$/kg", fonte: 13.5 });
  }
  for (const d of dist) {
    if (!d.cat) { d.g.replaceChildren(h("p", { class: "vazio" }, "Sem distribuição por marca neste recorte.")); continue; }
    const marcas = marcasDist.filter(m => meses.some(p => M.distMarca(B, sel, p, m, d.cat)?.[d.k] != null));
    linhas(d.g, xs, destacar(marcas.map(m => ({ nome: m, cor: corMarca(m), largura: ehSel(m) ? 3 : 2, tracejado: !ehSel(m),
      dados: meses.map(p => M.distMarca(B, sel, p, m, d.cat)?.[d.k] ?? null) })), ehSel), x => fmt.num(x, 0), { un: " pts", zero: true });
  }
}
