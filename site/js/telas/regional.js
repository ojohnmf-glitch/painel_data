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

const N_MANUAL = 8; // seleção manual: até 8 séries por gráfico
const aberto = {}; // lista "Escolher…" aberta: continua aberta depois de marcar uma opção (a tela é redesenhada a cada escolha)
/** Lista suspensa para escolher séries à mão (mesmo componente dos blocos de share da Visão geral). grupos = [[título ou nulo, [nomes]]]. */
function escolher(id, rotVazio, grupos, manual, cor, marcar, max = N_MANUAL) {
  const op = k => { const cb = h("input", { type: "checkbox" }); cb.checked = manual.includes(k); cb.disabled = !cb.checked && manual.length >= max; cb.addEventListener("change", () => marcar(k));
    const b = h("i", { class: "ponto" }); b.style.background = cor(k); return h("label", { class: "op" }, cb, b, k); };
  const d = h("details", { class: "cols escolher" }, h("summary", {}, manual.length ? `${manual.length} ${manual.length === 1 ? "escolhido" : "escolhidos"}` : rotVazio),
    h("div", { class: "painel" }, ...grupos.flatMap(([tit, ks]) => (ks.length ? [tit ? h("div", { class: "op rotulo" }, tit) : null, ...ks.map(op)] : [])), h("div", { class: "op rotulo" }, `até ${max} por vez`)));
  d.open = !!aberto[id];
  d.addEventListener("toggle", () => { aberto[id] = d.open; });
  return d;
}
const alternar = (lista, k, max = N_MANUAL) => (lista.includes(k) ? lista.filter(x => x !== k) : [...lista, k].slice(0, max)).join(",");
/** Caixa de marcar solta (liga e desliga uma série ou uma referência do gráfico). */
function marcarCx(rot, ligado, aoMudar, cor) {
  const cb = h("input", { type: "checkbox" }); cb.checked = ligado; cb.addEventListener("change", () => aoMudar(cb.checked));
  const p = cor ? h("i", { class: "ponto" }) : null; if (p) p.style.background = cor;
  return h("label", { class: "marcar" }, cb, p, rot);
}
/** Cabeçalho ordenável: clique ordena pela coluna; clique de novo inverte. */
function cabOrd(cols, ord, dir, aoMudar) {
  return h("thead", {}, h("tr", {}, ...cols.map(col => {
    const ativo = ord === col.k;
    const th = h("th", { scope: "col", class: "ord" + (col.txt ? " txt" : ""), tabindex: "0", title: col.dica ?? null, "aria-sort": ativo ? (dir === "a" ? "ascending" : "descending") : null }, col.rot, ativo ? (dir === "a" ? "\u00a0▲" : "\u00a0▼") : "");
    const ir = () => aoMudar(col.k, ativo ? (dir === "a" ? "d" : "a") : col.txt ? "a" : "d");
    th.addEventListener("click", ir); th.addEventListener("keydown", ev => { if (ev.key === "Enter") ir(); });
    return th;
  })));
}

/** Bloco "Abertura da regional": canal, formato, UF e região metropolitana da regional em análise (exports detalhados da NIQ).
 *  Agregado por marca × segmento: segue Região, Período, Categoria e marca; não segue Embalagem nem Item.
 *  Colunas ordenáveis; a variação em toneladas fica entre as colunas complementares (link "Colunas"). */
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
      const s1 = sh(a1, b1), s0 = c.temLY ? sh(a0, b0) : null, nb = brasil.get(`${g}|${m.rot}`), preco = M.precoKg(a1);
      return { rot: m.rot, b1, a1, a0, s1, d: s1 != null && s0 != null ? s1 - s0 : null, peso: M.razao(b1?.[campo] ?? 0, g === "canal" ? totCanal : totAS),
        cf: c.temLY ? M.varP(a1[campo], a0[campo]) : null, vm: b0 ? M.varP(b1?.[campo] ?? 0, b0[campo]) : null, preco, ix: M.indice(preco, M.precoKg(b1)),
        vendas: a1[campo], dt: c.temLY && (a0[campo] > 0 || a1[campo] > 0) ? a1[campo] - a0[campo] : null,
        br: nb ? sh(bf.get(nb), bk.get(nb)) : null, fraco: (b1?.kg ?? 0) < LIM };
    }).filter(l => l.b1 && l.b1[campo] > 0);
    return { g, rotG, linhas };
  }).filter(x => x.linhas.length);
  if (!grupos.length) return null;
  // um recorte por vez (canal, formato, UF, região metropolitana), com barras dentro das células
  const atual = grupos.find(x => x.g === est.ui.rab) ?? grupos[0];
  const { g, linhas } = atual, soAS = g !== "canal";
  const temBR = linhas.some(l => l.br != null);
  const pesoDe = soAS ? "% do autosserviço da regional" : "% do mercado da regional";
  const cols = [{ k: "rot", rot: atual.rotG, txt: true },
    { k: "peso", rot: "Peso no mercado regional", dica: `Tamanho do recorte (todas as marcas): ${pesoDe}.` },
    { k: "s1", rot: `Share ${rotMed} ${nomeSel}`, dica: `Share ${rotMed} de ${nomeSel} dentro do recorte.` },
    { k: "d", rot: "Var. share (p.p.)" },
    { k: "cf", rot: `Crescimento ${nomeSel} (%)`, dica: `Variação do ${rotMed} de ${nomeSel} contra o mesmo período do ano anterior.` },
    { k: "vm", rot: "Crescimento mercado (%)", dica: `Variação do ${rotMed} de todas as marcas no recorte contra o mesmo período do ano anterior.` },
    { k: "preco", rot: `Preço ponderado ${nomeSel} (R$/kg)`, dica: `Valor ÷ volume de ${nomeSel} no recorte. Em branco com menos de 1 t.` },
    { k: "ix", rot: "Índice de preço", dica: `Preço de ${nomeSel} ÷ preço de todas as marcas no mesmo recorte × 100.` },
    ...(temBR ? [{ k: "br", rot: `Share ${nomeSel} no Brasil (mesmo recorte)`, dica: `Share ${rotMed} de ${nomeSel} no mesmo canal ou formato, no Brasil.` }] : []),
    { k: "vendas", rot: campo === "val" ? "Vendas (R$)" : "Vendas (t)" }, { k: "dt", rot: campo === "val" ? "Var. valor (R$)" : "Var. volume (t)" }];
  const ord = cols.some(x => x.k === est.ui.rao) ? est.ui.rao : "peso", dir = est.ui.rad === "a" ? "a" : "d", sinal = dir === "a" ? 1 : -1;
  // sem valor vai sempre para o fim, em qualquer direção
  linhas.sort((x, y) => (ord === "rot" ? sinal * x.rot.localeCompare(y.rot, "pt-BR") : x[ord] == null ? (y[ord] == null ? 0 : 1) : y[ord] == null ? -1 : sinal * (x[ord] - y[ord])));
  const barra = (pct, cor, txt) => { const d = h("div", { class: "ab-barra" }, h("i", {}), h("b", {}, txt)); d.firstChild.style.cssText = `width:${Math.max(0, Math.min(pct ?? 0, 100))}%;background:${cor}`; return d; };
  const varia = v => (v == null ? "—" : h("span", { class: fmt.classeVar(v) }, fmt.varPct(v)));
  const corpo = linhas.map(l => h("tr", { class: l.fraco ? "fraco" : null, title: l.fraco ? "Base pequena (menos de 5 t da categoria no período): leia a variação com cuidado." : null },
    h("td", { class: "txt" }, h("b", {}, l.rot), l.fraco ? h("small", {}, " · base pequena") : null),
    h("td", {}, barra(l.peso, "#C9CED8", fmt.pct(l.peso))),
    h("td", {}, barra(l.s1, marcasSel?.size === 1 ? corMarca([...marcasSel][0]) : c.corFoco, fmt.pct(l.s1))),
    h("td", {}, l.d == null ? "—" : chip(fmt.ppt(l.d), l.d)),
    h("td", {}, varia(l.cf)), h("td", {}, varia(l.vm)),
    h("td", {}, l.preco == null ? "" : "R$ " + fmt.num(l.preco, 2)),
    h("td", {}, l.ix == null ? "" : fmt.num(l.ix, 0)),
    temBR ? h("td", {}, l.br == null ? "" : fmt.pct(l.br)) : null,
    h("td", {}, fmt.medida(campo, l.vendas)),
    h("td", {}, l.dt == null ? "—" : h("span", { class: fmt.classeVar(l.dt) }, fmt.deltaMedida(campo, l.dt)))));
  const per = fmt.rotPeriodo(est.f.modo, c.meses), perLY = fmt.periodo(c.mesesLY);
  // os recortes de autosserviço não são uma partição da regional: podem se sobrepor ou deixar parte dela de fora
  const notaAS = () => {
    const rots = linhas.map(l => l.rot), dentro = rots.find(a => rots.some(b => b !== a && b.startsWith(a + " "))), soma = linhas.reduce((s, l) => s + (l.peso ?? 0), 0);
    // "BA" está dentro de "BA + SE"; já "PR interior" é que está dentro de "PR"
    const maior = dentro && rots.find(b => b !== dentro && b.startsWith(dentro + " ")), soma2 = maior && maior.startsWith(dentro + " + ");
    return dentro ? `Os recortes se sobrepõem (${soma2 ? dentro : maior} está dentro de ${soma2 ? maior : dentro}): não some as linhas.`
      : soma < 97 ? `Os recortes lidos somam ${fmt.pct(soma)} do autosserviço da regional: o restante não tem abertura neste nível, então as linhas não fecham com o total.`
      : "Os pesos são sobre o autosserviço da regional.";
  };
  const wrap = h("div", { class: "tabela-wrap livre", "data-cols": "Abertura da regional", "data-ocultar": "Vendas (t)|Vendas (R$)|Var. volume (t)|Var. valor (R$)" },
    h("table", { class: "det simples resumo ab" }, cabOrd(cols, ord, dir, (k, d) => setUI({ rao: k, rad: d })), h("tbody", {}, ...corpo)));
  return h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, `Desempenho por canal e área — ${nomeSel}`, rec(fmt.regiao(sel), recorteDe(B, est.f).seg)), h("span", { class: "sub" }, `${per}${c.temLY ? ` vs. ${perLY}` : ""}`),
      botoes(Object.fromEntries(grupos.map(x => [x.g, x.g === "canal" || /autosservi/i.test(x.rotG) ? x.rotG : `${x.rotG} (autosserviço)`])), g, v => setUI({ rab: v, rao: "peso", rad: "d" }))),
    h("p", { class: "selo-as" + (soAS ? " so-as" : "") }, soAS ? h("b", {}, "Só autosserviço: ") : h("b", {}, "Mercado inteiro da regional: "),
      soAS ? `esta abertura (${atual.rotG.replace(/\s*\(autosservi[^)]*\)/i, "").toLowerCase()}) existe apenas para o autosserviço e não inclui o cash & carry. ` : "autosserviço + cash & carry. As aberturas de formato de loja, UF ou área e região metropolitana existem só para o autosserviço. ",
      "Clique no título de uma coluna para ordenar."),
    wrap,
    h("p", { class: "nota" }, soAS ? notaAS() + " " : "", "Índice de preço = preço de ", nomeSel, " ÷ preço de todas as marcas no mesmo recorte × 100. Vendas e variação em toneladas ficam no link “Colunas”."));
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

  // ---------- base da regional ----------
  const porMarca = (r, i) => B.dims.marca[B.itemMarca[i]], porSeg = (r, i) => B.dims.seg[B.itemSeg[i]], porMes = r => B.dims.periodo[B.periodo[r]];
  const Gc = { ...c.cat, mercados: [sel] }, Gf = { ...c.foco, mercados: [sel] };
  // filtro Canal: com canal, formato, UF ou RM escolhidos, os números vêm do export de abertura (marca × categoria; sem item, embalagem nem distribuição)
  const canal = (est.f.canal ?? []).filter(n => B.ab?.mercados[n]?.pai === sel), emCanal = canal.length > 0;
  const K = { marca: { n: porMarca, a: m => m }, seg: { n: porSeg, a: (m, s) => s }, mes: { n: porMes, a: (m, s, p) => p }, fab: { n: (r, i) => B.dims.fab[B.itemFab[i]], a: m => B.marcaFab.get(m) ?? "OUTROS" } };
  const agr = (G, k) => (emCanal ? M.agregarAb(B, canal, G, k?.a) : M.agregar(B, G, k?.n));
  const LYde = G => ({ ...G, meses: c.mesesLY });
  const m1 = agr(Gf, K.marca);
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
  const per = fmt.rotPeriodo(est.f.modo, c.meses), perLY = fmt.periodo(c.mesesLY);
  const rotCanal = canal.map(n => B.ab.mercados[n].rot).join(" + ");
  const nSel = fmt.regiao(sel) + (emCanal ? ` · ${rotCanal}` : ""), nReg = fmt.regiao(sel);
  const ui = est.ui, bt = (ops, v, k) => botoes(ops, v, x => setUI({ [k]: x }));
  const VV = { kg: "Volume", val: "Valor" }, FM = { fab: "Fabricantes", marca: "Marcas" };
  const R = recorteDe(B, est.f), tag = () => rec(nSel, R.seg); // regional (com o canal, se houver) e categoria do filtro, em destaque no título
  const z = { kg: 0, val: 0, kgp: 0 };

  // referência Brasil: o mesmo recorte de filtros no T.BR (com canal escolhido, o mesmo canal no Brasil, quando a base tem)
  const mapBR = new Map(Object.entries(B.ab?.mercados ?? {}).filter(([, m]) => m.pai === "T.BR").map(([n, m]) => [`${m.grupo}|${m.rot}`, n]));
  const canalBR = canal.map(n => mapBR.get(`${B.ab.mercados[n].grupo}|${B.ab.mercados[n].rot}`));
  const temBR = emCanal ? canalBR.every(Boolean) : B.idx.mercado.has("T.BR");
  const agrBR = (G, k) => (emCanal ? M.agregarAb(B, canalBR, G, k?.a) : M.agregar(B, { ...G, mercados: ["T.BR"] }, k?.n));
  const rotBR = emCanal ? `Brasil (${rotCanal})` : "Brasil";

  // ---------- 1) indicadores principais ----------
  const semBase = () => h("span", { class: "chip" }, "sem base do ano anterior");
  const caixa = (rot, num, cls, chipEl, dica, title) => h("div", { class: "tile", title: title ?? null },
    h("div", { class: "tile-rot" }, rot, h("small", {}, per)), h("div", { class: "tile-num " + (cls ?? "") }, num), chipEl, dica ? h("div", { class: "tile-dica" }, dica) : null);
  const linha = (...xs) => h("span", { class: "lin" }, ...xs);
  const b1BR = temBR ? M.total(agrBR(Gs)) : null, k1BR = temBR ? M.total(agrBR(Gc)) : null;
  const cxShare = (rot, campo) => {
    const v1 = sh(s1, k1, campo), v0 = sh(s0, k0, campo), d = dif(v1, v0), br = temBR ? sh(b1BR, k1BR, campo) : null;
    return caixa(`${rot} ${nomeSel}`, fmt.pct(v1), "", d == null ? semBase() : chip(fmt.pp(d), d),
      [v0 == null ? null : linha(`era ${fmt.pct(v0)} em ${perLY}`), br == null ? null : linha(`${rotBR}: `, h("b", {}, fmt.pct(br)))],
      `${rot} de ${nomeSel} em ${nSel}: participação na categoria (todas as marcas) no mesmo recorte.${br == null ? "" : ` ${rotBR} = o mesmo recorte de filtros no Brasil, só como referência.`}`);
  };
  const dVol = M.varP(s1.kg, s0.kg), dMerc = M.varP(k1.kg, k0.kg);
  // peso da regional: categoria (todas as marcas) na regional ÷ soma das 7 regionais — nunca sobre o Brasil, que inclui o Norte
  const totReg = celula(sel, cats).c1, somaReg = regioes.reduce((t, r) => t + celula(r, cats).c1, 0);
  const peso = emCanal ? M.razao(k1[c.campo], totReg) : M.razao(totReg, somaReg);
  const cxCresc = caixa(`Crescimento volume ${nomeSel}`, dVol == null ? "—" : fmt.varPct(dVol), fmt.classeVar(dVol), h("span", { class: "chip" }, `vs. ${perLY}`),
    [linha("Mercado regional ", h("b", { class: fmt.classeVar(dMerc) }, dMerc == null ? "—" : fmt.varPct(dMerc))),
      peso == null ? null : linha(emCanal ? `Recorte = ${fmt.pct(peso)} do mercado da regional` : `Regional = ${fmt.pct(peso)} das 7 regionais`)],
    `Volume de ${per} contra ${perLY}. Mercado regional = todas as marcas em ${nSel}. Peso = tamanho da categoria (todas as marcas) ${emCanal ? "no recorte sobre a regional inteira" : "na regional sobre a soma das 7 regionais lidas (o Norte não é lido por região)"}.`);
  const p1 = M.precoKg(s1), p0 = M.precoKg(s0), dp = M.varP(p1, p0);
  // preço: variação em cor neutra — alta de preço, por si só, não é melhora de desempenho
  const cxPreco = caixa(`Preço ponderado ${nomeSel}`, p1 == null ? "—" : "R$ " + fmt.num(p1, 2), "",
    p1 == null ? h("span", { class: "chip" }, "menos de 1 t no recorte") : dp == null ? semBase() : h("span", { class: "chip neutro" }, `${fmt.varPct(dp)} vs. ano anterior`),
    p0 == null ? "R$/kg" : `R$/kg · era R$ ${fmt.num(p0, 2)} em ${perLY}`, "Preço ponderado = valor ÷ volume (R$/kg) no recorte. Em branco com menos de 1 t.");
  const i1 = M.indice(p1, M.precoKg(k1)), i0 = M.indice(p0, M.precoKg(k0)), di = dif(i1, i0);
  const cxIndice = caixa(`Índice de preço ${nomeSel}`, i1 == null ? "—" : fmt.num(i1, 0), "", h("span", { class: "chip" }, "Mercado regional = 100"),
    i0 == null ? null : `era ${fmt.num(i0, 0)} em ${perLY} (${fmt.sinal(di, 0)} pts)`,
    `Preço de ${nomeSel} ÷ preço de todas as marcas em ${nSel} × 100. Acima de 100 = mais caro por kg que a média do mercado regional. Com várias categorias somadas, o índice também reflete o mix de categorias.`);
  const irItens = h("button", { type: "button", class: "ir-skus", title: `Abrir a aba Itens filtrada em ${nReg}` }, h("b", {}, "Visão por SKUs"), h("span", {}, nReg), h("i", {}, "→"));
  irItens.addEventListener("click", () => setF({ aba: "itens", de: "regional", mercado: sel }));
  const tiles = h("div", { class: "tiles tiles5 kpis-vg com-ir" }, cxShare("Share volume", "kg"), cxShare("Share valor", "val"), cxCresc, cxPreco, cxIndice, irItens);

  // ---------- séries: quem aparece nos gráficos ----------
  // concorrente = marca de outro fabricante (com filtro numa marca Friboi, as outras marcas Friboi não viram "concorrentes");
  // com uma marca de fora do foco escolhida na página, a referência passa a ser o fabricante dela
  const fabsFoco = marca && !c.focoMarcas.has(marca) ? new Set([B.marcaFab.get(marca)]) : new Set([...c.focoMarcas].map(m => B.marcaFab.get(m)));
  const ehSel = m => (marca ? m === marca : c.focoMarcas.has(m));
  const ehFoco = g => (g === "fab" ? k => fabsFoco.has(k) : ehSel);
  const corDe = g => (g === "fab" ? corFab : corMarca);
  const ehFriboi = g => k => (g === "marca" ? B.marcaFab.get(k) : k) === M.FOCO_PADRAO;
  const meses = janela13(B, c.corte), xs = meses.map(fmt.mes), janela = `${fmt.mes(meses[0])} a ${fmt.mes(meses.at(-1))}`;
  const mesE = (k, G = Gc, ms = meses) => agr({ ...G, meses: ms }, { n: (r, i) => `${porMes(r)}|${k.n(r, i)}`, a: (m, s, p) => `${p}|${k.a(m, s, p)}` });
  const km = agr({ ...Gc, meses }, K.mes);
  const marcasVista = marca ? [marca] : c.marcas ? [...c.marcas] : [];
  const ordem = mapa => [...mapa].filter(([k, a]) => a.kg > 0 && k !== "OUTROS").sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
  // lista padrão: os maiores em volume no recorte (5 fabricantes ou 6 marcas), mais o que estiver no filtro de marca — nunca fixa, porque o 2º fabricante muda de regional para regional
  const padrao = (g, todos) => [...new Set([...todos.slice(0, g === "fab" ? 5 : 6), ...(g === "fab" ? [...new Set(marcasVista.map(m => B.marcaFab.get(m)))] : marcasVista).filter(k => todos.includes(k))])];
  /** Quem aparece num gráfico: todos (os maiores), só Friboi, só concorrentes ou seleção manual. O cálculo não muda; muda só o que é mostrado. */
  const quem = (g, mapa, uiV, uiS) => {
    const todos = ordem(mapa), fr = ehFriboi(g), plural = g === "marca" ? "marcas" : "fabricantes";
    const manual = String(ui[uiS] ?? "").split(",").filter(k => todos.includes(k)).slice(0, N_MANUAL);
    const visao = manual.length ? "m" : ["f", "c"].includes(ui[uiV]) ? ui[uiV] : "";
    const nomes = visao === "m" ? todos.filter(k => manual.includes(k)) : visao === "f" ? todos.filter(fr).slice(0, N_MANUAL) : visao === "c" ? todos.filter(k => !fr(k)).slice(0, g === "marca" ? 7 : 5) : padrao(g, todos);
    const controles = [botoes({ "": "Todos", f: g === "marca" ? "Só marcas Friboi" : "Só Friboi", c: g === "marca" ? "Só marcas concorrentes" : "Só concorrentes" }, visao === "m" ? "__" : visao, v => setUI({ [uiV]: v, [uiS]: "" })),
      escolher(uiS, `Escolher ${plural}`, g === "marca" ? [["Marcas Friboi", todos.filter(fr)], ["Concorrentes", todos.filter(k => !fr(k))]] : [[null, todos]], manual, corDe(g), k => setUI({ [uiS]: alternar(manual, k), [uiV]: "" }))];
    return { visao, nomes, controles };
  };
  const comDado = s => s.dados.some(v => v != null); // série sem nenhum ponto (ex.: menos de 1 t em todos os meses) não entra
  // destaque (linha mais grossa e rótulo em todos os meses): a série do foco; sem ela na lista, a maior
  const comDestaque = (series, crit) => { const d = destacar(series, crit); return d.some(s => s.rotulos) || !d.length ? d : [{ ...d[0], rotulos: true }, ...d.slice(1)]; };

  // ---------- 2) share acumulado e mensal ----------
  const shG = ui.rsg === "marca" ? "marca" : "fab", shM = ui.rsm === "val" ? "val" : "kg";
  const qShare = quem(shG, shG === "fab" ? agr(Gc, K.fab) : todas, "rsv", "rss");
  const refBR = temBR && ui.rsb === "1";
  const gShare = div("grafico g-reg"), gShareYtd = div("grafico g-reg"), notaBR = h("p", { class: "nota ref-br" });
  const nMesYtd = +c.corte.slice(5), ano = +c.corte.slice(0, 4);
  const cShare = h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, "Share acumulado YTD e mensal (%)", tag()),
      botoes(FM, shG, v => setUI({ rsg: v, rsv: "", rss: "" })), bt(VV, shM, "rsm")),
    h("div", { class: "controles solta quem" }, ...qShare.controles,
      temBR ? marcarCx(`Referência: share de ${nomeSel} no ${rotBR}`, refBR, v => setUI({ rsb: v ? "1" : "" })) : null),
    qShare.visao ? h("div", { class: "sub solta" }, `Mostrando ${qShare.visao === "m" ? "a seleção" : qShare.visao === "f" ? "só Friboi" : "só concorrentes"} · share sempre sobre a categoria inteira (as barras não somam 100%)`) : null,
    h("div", { class: "par-graf inv" },
      h("div", {}, h("div", { class: "sub solta" }, `Acumulado: ${fmt.periodo([`${ano}-01`, c.corte].slice(nMesYtd === 1 ? 1 : 0))} e o mesmo intervalo do ano anterior`), gShareYtd, notaBR),
      h("div", {}, h("div", { class: "sub solta" }, `Mês a mês: ${janela} (${meses.length} meses) · share ${shM === "val" ? "valor" : "volume"}`), gShare)));

  // ---------- 3) desempenho por canal e área ----------
  const abert = cartaoAbertura(B, c, est, sel, Gs.marcas, nomeSel, setUI);

  // ---------- 4) desempenho por categoria e por marca ----------
  const cs1 = agr(Gs, K.seg), cs0 = agr(LYde(Gs), K.seg), ck1 = agr(Gc, K.seg), ck0 = agr(LYde(Gc), K.seg);
  const varia = v => (v == null ? "—" : h("span", { class: fmt.classeVar(v) }, fmt.varPct(v)));
  const neutra = v => (v == null ? "—" : h("span", { class: "neutro-var" }, fmt.varPct(v)));
  const ppCel = d => (d == null ? "—" : chip(fmt.pp(d), d));
  const ativar = (tr, ir) => { tr.addEventListener("click", ir); tr.addEventListener("keydown", ev => { if (ev.key === "Enter") ir(); }); return tr; };
  const tabCat = h("table", { class: "det simples resumo cats-reg" },
    cab(["Categoria", "Peso na regional", "Crescimento mercado", `Crescimento ${nomeSel}`, "Share volume", "Var. share volume", "Share valor", "Var. share valor", "Preço ponderado (R$/kg)", "Índice de preço", "Volume em promoção", "Vendas (t)", "Var. preço"]),
    h("tbody", {}, ...cats.filter(s => ck1.get(s)?.kg > 0).map(s => {
      const a1 = cs1.get(s) ?? z, a0 = cs0.get(s) ?? z, b1 = ck1.get(s), b0 = ck0.get(s);
      const dv = b0 ? dif(sh(a1, b1, "kg"), sh(a0, b0, "kg")) : null, dr = b0 ? dif(sh(a1, b1, "val"), sh(a0, b0, "val")) : null;
      const pa = M.precoKg(a1), pb = M.precoKg(b1);
      return ativar(h("tr", { class: "clicavel", tabindex: "0", role: "link", title: `Abrir ${nome(s)} na aba Categorias, em ${nReg}` },
        h("td", { class: "txt" }, h("b", {}, nome(s)), h("i", { class: "ir", "aria-hidden": "true" }, " →")),
        h("td", {}, fmt.pct(M.razao(b1.kg, k1.kg))),
        h("td", {}, varia(b0 ? M.varP(b1.kg, b0.kg) : null)), h("td", {}, varia(M.varP(a1.kg, a0.kg))),
        h("td", {}, fmt.pct(sh(a1, b1, "kg"))), h("td", {}, ppCel(dv)),
        h("td", {}, fmt.pct(sh(a1, b1, "val"))), h("td", {}, ppCel(dr)),
        h("td", { title: pb == null ? null : `Categoria (todas as marcas) ${emCanal ? "no recorte" : "na região"}: R$ ${fmt.num(pb, 2)}/kg` }, pa == null ? "" : "R$ " + fmt.num(pa, 2)),
        h("td", {}, M.indice(pa, pb) == null ? "" : fmt.num(M.indice(pa, pb), 0)),
        h("td", {}, a1.kg > 0 ? fmt.pct((a1.kgp / a1.kg) * 100) : "—"),
        h("td", {}, fmt.t(a1.kg)), h("td", {}, neutra(M.varP(pa, M.precoKg(a0))))),
      () => setF({ aba: "categorias", de: "regional", mercado: sel, ui: { cat: s } }));
    })));
  const cCats = h("section", { class: "cartao bloco" }, h("header", {}, h("h2", {}, `Categorias da regional — ${nomeSel}`, tag()), h("span", { class: "sub" }, `${per} vs. ${perLY}`)),
    h("div", { class: "tabela-wrap", "data-cols": "Categorias da regional", "data-ocultar": "Vendas (t)|Var. preço" }, tabCat),
    h("p", { class: "nota" }, `Clique na categoria para abrir a aba Categorias em ${nReg}. Peso = volume da categoria (todas as marcas) sobre o total das categorias ${emCanal ? "no recorte" : "na regional"}. Índice = preço de ${nomeSel} ÷ preço da categoria × 100. Volume em promoção = parte do volume de ${nomeSel} vendida em promoção. Vendas (t) e Var. preço ficam no link “Colunas”.`));

  // marcas: próprias e concorrentes em blocos separados; clique escolhe a marca que os gráficos e as outras tabelas passam a mostrar
  const pk1 = M.precoKg(k1);
  const proprias = [...marcasFoco, ...outrasMarcas].filter(m => B.marcaFab.get(m) === M.FOCO_PADRAO).sort((x, y) => (todas.get(y)?.kg ?? 0) - (todas.get(x)?.kg ?? 0));
  const rivaisTab = [...marcasFoco, ...outrasMarcas].filter(m => B.marcaFab.get(m) !== M.FOCO_PADRAO).sort((x, y) => (todas.get(y)?.kg ?? 0) - (todas.get(x)?.kg ?? 0));
  const N_COLS = 10;
  const linhaMarca = (m, cls) => {
    const a1 = m ? todas.get(m) ?? z : tot(Gf), a0 = m ? todas0.get(m) ?? z : tot(LYde(Gf));
    const pa = M.precoKg(a1), ponto = m ? h("i", { class: "ponto" }) : null;
    if (ponto) ponto.style.background = corMarca(m);
    return ativar(h("tr", { class: `clicavel ${cls}` + (m === marca ? " sel" : ""), tabindex: "0", title: m ? `Ver a página só com ${m}` : `Ver o total de ${c.focoNome}` },
      h("td", { class: "txt" }, ponto, m || `${c.focoNome} (total)`),
      h("td", {}, fmt.pct(sh(a1, k1, "kg"))), h("td", {}, ppCel(dif(sh(a1, k1, "kg"), sh(a0, k0, "kg")))),
      h("td", {}, fmt.pct(sh(a1, k1, "val"))),
      h("td", {}, varia(M.varP(a1.kg, a0.kg))),
      h("td", {}, pa == null ? "" : "R$ " + fmt.num(pa, 2)), h("td", {}, neutra(M.varP(pa, M.precoKg(a0)))),
      h("td", {}, M.indice(pa, pk1) == null ? "" : fmt.num(M.indice(pa, pk1), 0)),
      h("td", {}, fmt.t(a1.kg)), h("td", {}, ppCel(dif(sh(a1, k1, "val"), sh(a0, k0, "val"))))),
    () => setUI({ rmarca: m }));
  };
  const grupoTr = (rot, cls) => h("tr", { class: "grupo " + cls }, h("td", { colspan: String(N_COLS) }, rot));
  const tabMarca = h("table", { class: "det simples resumo maior marcas-reg" },
    cab(["Marca", "Share volume", "Var. share", "Share valor", "Crescimento de volume", "Preço ponderado (R$/kg)", "Var. preço", "Índice de preço", "Vendas (t)", "Var. share valor"]),
    h("tbody", {}, linhaMarca("", "total"),
      ...(proprias.length ? [grupoTr("Marcas próprias (Friboi)", "propria"), ...proprias.map(m => linhaMarca(m, "propria"))] : []),
      ...(rivaisTab.length ? [grupoTr("Marcas concorrentes", "rival"), ...rivaisTab.map(m => linhaMarca(m, "rival"))] : [])));
  const grupoOp = ms => Object.fromEntries(ms.map(m => [m, m]));
  const marcasOp = { "": `${c.focoNome} (total)`, ...(proprias.length ? { "Marcas próprias (Friboi)": grupoOp(proprias) } : {}), ...(rivaisTab.length ? { "Marcas concorrentes": grupoOp(rivaisTab) } : {}) };
  const cMarcas = h("section", { class: "cartao bloco" }, h("header", {}, h("h2", {}, "Marcas da regional", tag()), h("span", { class: "sub" }, `${per} vs. ${perLY}`)),
    h("div", { class: "controles solta" }, h("span", { class: "rot" }, "Página mostrando"), seletor(marcasOp, marca, v => setUI({ rmarca: v }), "Marca"), h("span", { class: "rot" }, "· clique na marca para os cards, gráficos e tabelas mostrarem só ela")),
    h("div", { class: "tabela-wrap alta", "data-cols": "Marcas da regional", "data-ocultar": "Vendas (t)|Var. share valor" }, tabMarca),
    h("p", { class: "nota" }, `Índice = preço da marca ÷ preço de todas as marcas ${emCanal ? "no recorte" : "na regional"} × 100${cats.length > 1 ? " (com várias categorias somadas, reflete também o mix de categorias)" : ""}. Var. preço em cor neutra: alta de preço, por si só, não é melhora de desempenho.`));

  // ---------- 5) evolução do mercado e das categorias ----------
  const evM = ui.rev === "val" ? "val" : "kg", evCresc = ui.rem === "c";
  const catsEvo = cats.filter(s => ck1.get(s)?.kg > 0);
  const catsMarc = String(ui.rcs ?? "").split(",").filter(s => catsEvo.includes(s)), catsVis = catsMarc.length ? catsEvo.filter(s => catsMarc.includes(s)) : catsEvo;
  const comMercado = ui.rel !== "0" && catsEvo.length > 1;
  const CORES_CAT = ["#4E79A7", "#F28E2B", "#59A14F", "#B07AA1", "#76B7B2", "#9C755F"], corCat = s => CORES_CAT[ORDEM_SEG.indexOf(s) % CORES_CAT.length];
  const gEvo = div("grafico g-reg alto"), subEvo = h("div", { class: "sub solta" });
  const alternarCat = s => { const nova = catsVis.includes(s) ? catsVis.filter(x => x !== s) : catsEvo.filter(x => x === s || catsVis.includes(x)); setUI({ rcs: nova.length === catsEvo.length ? "" : nova.length ? nova.join(",") : "-" }); };
  const semCats = ui.rcs === "-";
  const cEvo = h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, "Evolução do mercado e das categorias", tag()),
      bt({ v: "Vendas no varejo monitorado", c: "Crescimento vs. mesmo mês do ano anterior (%)" }, evCresc ? "c" : "v", "rem"), bt(VV, evM, "rev")),
    h("div", { class: "controles solta quem" }, h("span", { class: "rot" }, "Mostrar"),
      catsEvo.length > 1 ? marcarCx("Mercado total", comMercado, v => setUI({ rel: v ? "" : "0" }), COR.anoAtual) : null,
      ...catsEvo.map(s => marcarCx(nome(s), !semCats && catsVis.includes(s), () => alternarCat(s), corCat(s)))),
    subEvo, gEvo);

  // ---------- 6) preço ponderado ----------
  const prG = ui.rpg === "marca" ? "marca" : "fab", prIx = ui.rpi === "ix";
  const catsPr = cats.filter(s => ck1.get(s)?.kg > 0), prCat = catsPr.includes(ui.rpc) ? ui.rpc : "";
  const GpSemEmb = { ...Gc, segs: prCat ? new Set([prCat]) : Gc.segs };
  // gramaturas com venda no recorte (13 meses); com canal não há embalagem (o export de abertura é por marca × categoria)
  const embs = emCanal ? [] : [...M.agregar(B, { ...GpSemEmb, meses }, (r, i) => B.dims.emb[B.itemEmb[i]])].filter(([, a]) => a.kg > 0).sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
  const prEmb = embs.includes(ui.rpe) ? ui.rpe : "";
  const Gp = { ...GpSemEmb, embs: prEmb ? new Set([prEmb]) : GpSemEmb.embs };
  const qPreco = quem(prG, agr(Gp, prG === "fab" ? K.fab : K.marca), "rpv", "rps");
  const gPreco = div("grafico g-reg alto"), notaPreco = h("p", { class: "nota" });
  const mistura = !prCat && catsPr.length > 1 ? `Mistura categorias (${catsPr.map(nome).join(", ")}): o preço por kg reflete também o mix de categorias de cada marca. Escolha uma categoria para comparar produtos equivalentes.`
    : !emCanal && !prEmb && embs.length > 1 ? `Mistura gramaturas (${embs.length} no recorte): o preço por kg reflete também o mix de embalagens. Escolha uma gramatura para comparar produtos equivalentes.` : null;
  const cPreco = h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, prIx ? "Evolução do índice de preço (categoria = 100)" : "Evolução do preço ponderado (R$/kg)", rec(nSel, prCat ? nome(prCat) : R.seg, prEmb || null)),
      botoes({ fab: "Fabricantes", marca: "Marcas" }, prG, v => setUI({ rpg: v, rpv: "", rps: "" })), bt({ rs: "R$/kg", ix: "Índice de preço" }, prIx ? "ix" : "rs", "rpi")),
    h("div", { class: "controles solta quem" }, ...qPreco.controles,
      h("span", { class: "rot" }, "Categoria"), seletor({ "": catsPr.length > 1 ? "Todas as do filtro" : nome(catsPr[0] ?? ""), ...(catsPr.length > 1 ? Object.fromEntries(catsPr.map(s => [s, nome(s)])) : {}) }, prCat, v => setUI({ rpc: v, rpe: "" }), "Categoria do gráfico de preço"),
      emCanal ? h("span", { class: "rot" }, "· gramatura não se aplica ao recorte de canal") : [h("span", { class: "rot" }, "Gramatura"), seletor({ "": "Todas", ...Object.fromEntries(embs.map(e => [e, e])) }, prEmb, v => setUI({ rpe: v }), "Gramatura do gráfico de preço")]),
    mistura ? h("p", { class: "aviso alerta-mix" }, h("b", {}, "Atenção: "), mistura) : null,
    h("div", { class: "sub solta" }, `${janela} (${meses.length} meses) · ${prIx ? "preço de cada um ÷ preço da categoria (todas as marcas) no mesmo recorte × 100" : "valor ÷ volume do recorte; linha tracejada = categoria (todas as marcas)"} · mês com menos de 1 t fica em branco`), gPreco, notaPreco);

  // ---------- 7) distribuição por marca, uma categoria por vez (DN e DP nunca se somam entre marcas nem entre categorias) ----------
  const rivais = [...todas].filter(([m, a]) => !fabsFoco.has(B.marcaFab.get(m)) && a.kg >= 1000).sort((x, y) => y[1].kg - x[1].kg).slice(0, 3).map(x => x[0]);
  const marcasDist = [...new Set([...(marca ? [marca] : marcasFoco), ...rivais])]; // padrão: a marca escolhida na página (ou as do foco) e os 3 maiores concorrentes
  const todasMarcas = [...proprias, ...rivaisTab];
  const temDist = (m, s) => meses.some(p => M.distMarca(B, sel, p, m, s));
  const catsTodas = cats.filter(s => todasMarcas.some(m => M.distMarca(B, sel, c.corte, m, s)));
  // com uma marca escolhida, só as categorias em que ela tem distribuição (senão o gráfico abriria sem a própria marca)
  const catsDaMarca = marca ? catsTodas.filter(s => temDist(marca, s)) : catsTodas;
  const catsDist = catsDaMarca.length ? catsDaMarca : catsTodas;
  const semDist = marca && catsTodas.length && !catsDaMarca.length ? `${marca} não tem distribuição por marca em ${nReg} na base; os gráficos mostram as demais marcas.` : null;
  const catD = catsDist.includes(ui.rdc) ? ui.rdc : catsDist[0];
  const candDist = catD ? todasMarcas.filter(m => temDist(m, catD)) : [];
  const manualDist = String(ui.rds ?? "").split(",").filter(m => candDist.includes(m)).slice(0, N_MANUAL);
  const marcasD = manualDist.length ? candDist.filter(m => manualDist.includes(m)) : marcasDist.filter(m => candDist.includes(m));
  const mesD = c.corte, mesD0 = M.anoAnt(c.corte);
  const pts = v => (v == null ? "—" : fmt.num(v, 1));
  const tabDist = h("table", { class: "det simples resumo maior" },
    cab(["Marca", `DN ${fmt.mes(mesD)}`, `DN ${fmt.mes(mesD0)}`, "Var. DN (p.p.)", `DP ${fmt.mes(mesD)}`, `DP ${fmt.mes(mesD0)}`, "Var. DP (p.p.)"]),
    h("tbody", {}, ...marcasD.map(m => {
      const d1 = M.distMarca(B, sel, mesD, m, catD), d0 = M.distMarca(B, sel, mesD0, m, catD), ponto = h("i", { class: "ponto" });
      ponto.style.background = corMarca(m);
      const dn = dif(d1?.dn, d0?.dn), dpp = dif(d1?.dp, d0?.dp);
      return h("tr", { class: ehSel(m) ? "sel" : null }, h("td", { class: "txt" }, ponto, m),
        h("td", {}, pts(d1?.dn)), h("td", {}, pts(d0?.dn)), h("td", {}, ppCel(dn)),
        h("td", {}, pts(d1?.dp)), h("td", {}, pts(d0?.dp)), h("td", {}, ppCel(dpp)));
    })));
  const notaExc = catD ? M.notaExcluidos(B, marcasD, catD) : null;
  const cDistRes = h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, "Distribuição por marca — resumo", rec(nReg, catD ? nome(catD) : R.seg)), h("span", { class: "sub" }, `mês de ${fmt.mes(mesD)} vs. ${fmt.mes(mesD0)}`)),
    catsDist.length ? h("div", { class: "controles solta quem" }, h("span", { class: "rot" }, "Categoria"), botoes(Object.fromEntries(catsDist.map(s => [s, nome(s)])), catD, v => setUI({ rdc: v })),
      escolher("rds", "Escolher marcas", [["Marcas próprias (Friboi)", candDist.filter(m => proprias.includes(m))], ["Marcas concorrentes", candDist.filter(m => !proprias.includes(m))]], manualDist, corMarca, m => setUI({ rds: alternar(manualDist, m) })),
      manualDist.length ? (() => { const b = h("button", { type: "button", class: "link-limpar" }, "voltar ao padrão"); b.addEventListener("click", () => setUI({ rds: "" })); return b; })() : null) : null,
    h("div", { class: "sub solta" }, `A categoria e as marcas escolhidas aqui valem para a tabela e para os dois gráficos abaixo. Distribuição é sempre a do mês (não se acumula): a tabela compara ${fmt.mes(mesD)} com ${fmt.mes(mesD0)}.`),
    catD ? h("div", { class: "tabela-wrap", "data-cols": "Distribuição resumo" }, tabDist) : h("p", { class: "vazio" }, "Sem distribuição por marca neste recorte."),
    h("p", { class: "nota" }, `Canal: a base só traz DN e DP por marca para a regional inteira${emCanal ? ` — o recorte ${rotCanal} não se aplica a este bloco` : "; não há leitura por canal"}. Embalagem e Item também não se aplicam (DN e DP não se somam entre itens).`),
    semDist ? h("p", { class: "nota" }, semDist) : null, notaExc ? h("p", { class: "nota" }, notaExc) : null);
  const dist = [["dn", "Distribuição numérica (DN) por marca", "DN — Em quantas lojas estamos presentes?", "% das lojas que têm a marca"],
    ["dp", "Distribuição ponderada (DP) por marca", "DP — Qual é o peso das lojas em que estamos presentes nas vendas da categoria?", "% das vendas da categoria feitas pelas lojas que têm a marca"]].map(([k, tit, pergunta, def]) => {
    const g = div("grafico g-reg");
    const el = h("section", { class: "cartao bloco" }, h("header", {}, h("h2", {}, tit, rec(nReg, catD ? nome(catD) : R.seg))),
      h("p", { class: "pergunta" }, pergunta),
      h("div", { class: "sub solta" }, `${def} · ${janela} (${meses.length} meses) · mês de corte: ${fmt.mes(mesD)}`), g);
    return { k, g, el };
  });

  // ---------- página ----------
  const aviso = emCanal ? h("p", { class: "aviso" }, h("b", {}, `Recorte de canal: ${rotCanal}. `), "Cards, share, tabelas, evolução do mercado e preço mostram só esse recorte. Distribuição (DN/DP) e a aba Itens continuam na regional inteira; Embalagem e Item não se aplicam aqui.") : null;
  raiz.replaceChildren(aviso ?? "", tiles,
    h("div", { class: "grade2" }, h("div", { class: "larga" }, cShare), abert ? h("div", { class: "larga" }, abert) : null,
      h("div", { class: "larga" }, cCats), h("div", { class: "larga" }, cMarcas), h("div", { class: "larga" }, cEvo), h("div", { class: "larga" }, cPreco),
      h("div", { class: "larga" }, cDistRes), ...dist.map(d => d.el)),
    h("p", { class: "nota legenda" }, "Preço, promoção e distribuição são sinais associados ao volume; o dado não prova causa. Qualquer causa = [hipótese a validar com comercial/supply]."));

  // ---------- gráficos ----------
  {
    // evolução: vendas no varejo monitorado ou crescimento contra o mesmo mês do ano anterior (que tira o efeito do tamanho de cada categoria)
    const segMes = mesE(K.seg), mesesLY = meses.map(M.anoAnt);
    const temP = p => (emCanal ? B.ab.dims.periodo.includes(p) : B.idx.periodo.has(p));
    const kmLY = evCresc ? agr({ ...Gc, meses: mesesLY }, K.mes) : null, segLY = evCresc ? mesE(K.seg, Gc, mesesLY) : null;
    const brutas = [...(comMercado ? [{ nome: "Mercado total", cor: COR.anoAtual, largura: 4, rotulos: true, v: p => km.get(p)?.[evM] ?? 0, v0: p => kmLY?.get(M.anoAnt(p))?.[evM] ?? 0 }] : []),
      ...(semCats ? [] : catsVis).map(s => ({ nome: nome(s), cor: corCat(s), largura: 2.2, v: p => segMes.get(`${p}|${s}`)?.[evM] ?? 0, v0: p => segLY?.get(`${M.anoAnt(p)}|${s}`)?.[evM] ?? 0 }))];
    const abs = new Map(brutas.map(s => [s.nome, s]));
    if (evCresc) {
      const semLY = meses.filter(p => !temP(M.anoAnt(p))).length;
      subEvo.textContent = `${nSel} · todas as marcas · ${evM === "val" ? "valor" : "volume"} de cada mês contra o mesmo mês do ano anterior (%) · ${janela}${semLY ? ` · ${semLY} ${semLY === 1 ? "mês" : "meses"} sem base do ano anterior` : ""} · passe o mouse para ver ${evM === "val" ? "os valores em R$" : "as toneladas"}`;
      const series = brutas.map(s => ({ ...s, dados: meses.map(p => (temP(M.anoAnt(p)) ? M.varP(s.v(p), s.v0(p)) : null)) }));
      const dica = ps => `<b>${ps[0]?.axisValueLabel ?? ""}</b>` + ps.map(p => { const s = abs.get(p.seriesName), m = meses[p.dataIndex];
        return `<br>${p.marker}${p.seriesName}: <b>${p.value == null ? "—" : fmt.varPct(p.value)}</b> · ${fmt.medida(evM, s.v(m))} (era ${fmt.medida(evM, s.v0(m))})`; }).join("");
      linhas(gEvo, xs, comDestaque(series, n => n === "Mercado total"), x => fmt.sinal(x, 1), { un: "%", unEixo: "%", zero: true, dica, rotulosDe: s => s.rotulos });
    } else {
      // unidade pelo tamanho do que está na tela: R$ mi ou R$ mil; t ou kg
      const pico = Math.max(0, ...brutas.flatMap(s => meses.map(s.v)));
      const [esc, un, casas] = evM === "val" ? (pico >= 2e6 ? [1e6, "R$ mi", 1] : [1e3, "R$ mil", 0]) : (pico >= 100000 ? [1000, "t", 1] : pico >= 1000 ? [1000, "t", 1] : [1, "kg", 0]);
      // casas pela grandeza de cada ponto, como no resto do painel: 1 casa abaixo de 100 t (categoria pequena não vira "0 t")
      const fEvo = v => (un === "t" ? fmt.num(v, fmt.casasT(v)) : un === "R$ mi" && v > 0 && v < 0.1 ? fmt.num(v, 2) : fmt.num(v, casas));
      subEvo.textContent = `${nSel} · todas as marcas · vendas no varejo monitorado (NielsenIQ), ${un} por mês · ${janela}`;
      linhas(gEvo, xs, comDestaque(brutas.map(s => ({ ...s, dados: meses.map(p => s.v(p) / esc) })), n => n === "Mercado total"), fEvo, { un: evM === "val" ? un.replace("R$", "") : " " + un, zero: true, rotulosDe: s => s.rotulos });
    }
  }
  {
    // share mês a mês e acumulado do ano: mesmos nomes e mesma medida nos dois; o que não está na lista vira "Outros" (só na visão "Todos")
    const nomes = qShare.nomes, kk = shG === "fab" ? K.fab : K.marca, mm = mesE(kk), cor = corDe(shG), comOutros = !qShare.visao;
    const v = (p, k) => { const a = mm.get(`${p}|${k}`), t = km.get(p); return a && t ? M.razao(a[shM], t[shM]) : t ? 0 : null; };
    const outros = meses.map(p => { const t = km.get(p); return t ? Math.max(0, 100 - nomes.reduce((s, k) => s + (v(p, k) ?? 0), 0)) : null; });
    const temOutros = comOutros && outros.some(x => x > 0.05);
    const corRef = marca ? corMarca(marca) : c.corFoco, nomeRef = `${nomeSel} · ${rotBR}`;
    const brF = refBR ? agrBR({ ...Gs, meses }, K.mes) : null, brK = refBR ? agrBR({ ...Gc, meses }, K.mes) : null;
    linhas(gShare, xs, [...comDestaque(nomes.map(k => ({ nome: k, cor: cor(k), largura: ehFoco(shG)(k) ? 3 : 2, dados: meses.map(p => v(p, k)) })), ehFoco(shG)),
      ...(temOutros ? [{ nome: "OUTROS", cor: COR.neutro, largura: 2, tracejado: true, dados: outros }] : []),
      ...(refBR ? [{ nome: nomeRef, cor: corRef, largura: 1.6, tracejado: true, opacidade: 0.75, dados: meses.map(p => { const t = brK.get(p); return t ? M.razao(brF.get(p)?.[shM] ?? 0, t[shM]) : null; }) }] : [])],
    x => fmt.num(x, 1), { un: "%", unEixo: "%", zero: true, rotulosDe: s => s.rotulos, _exp: { titulo: "Mês a mês" } });
    // acumulado YTD: ano sem venda no recorte não entra
    const mesesAno = a => Array.from({ length: nMesYtd }, (_, i) => `${a}-${String(i + 1).padStart(2, "0")}`);
    const anos = [ano - 1, ano].map(a => { const Ga = { ...Gc, meses: mesesAno(a) }; return { a, completo: emCanal || M.temTodos(B, mesesAno(a)), n: agr(Ga, kk), t: tot(Ga) }; }).filter(x => x.completo && x.t[shM] > 0);
    const sy = (x, k) => M.razao(x.n.get(k)?.[shM] ?? 0, x.t[shM]);
    const pedacos = [...nomes, ...(temOutros ? ["OUTROS"] : [])];
    // barras empilhadas: uma barra por ano, cada pedaço na cor do fabricante ou da marca; na visão "Todos" o resto vira "Outros" e a barra fecha em 100%
    const vy = (x, k) => (k === "OUTROS" ? Math.max(0, 100 - nomes.reduce((s, n) => s + (sy(x, n) ?? 0), 0)) : sy(x, k) ?? 0);
    const corY = k => (k === "OUTROS" ? COR.neutro : cor(k));
    if (!anos.length || !pedacos.length) gShareYtd.replaceChildren(h("p", { class: "vazio" }, "Sem venda no acumulado do ano neste recorte."));
    else grafico(gShareYtd, {
      _exp: { titulo: "Acumulado YTD" },
      grid: { left: 4, right: 4, top: 8, bottom: 24 },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: x => fmt.pct(x) },
      xAxis: { type: "category", data: anos.map(x => `YTD ${String(x.a).slice(2)}`), axisTick: { show: false }, axisLabel: { fontSize: 13.5, fontWeight: 600, interval: 0 } },
      yAxis: { type: "value", show: false, max: comOutros ? 100 : null },
      series: pedacos.map(k => ({
        name: k, type: "bar", stack: "s", barWidth: "70%", itemStyle: { color: corY(k), borderRadius: 0 },
        data: anos.map(x => { const val = vy(x, k); return { value: val, label: { fontSize: val < 6 ? 11 : 13.5 } }; }),
        label: { show: true, fontWeight: 600, color: textoSobre(corY(k)), formatter: p => (p.value >= 3 ? fmt.pct(p.value) : "") },
      })),
    });
    // referência Brasil do acumulado: em texto, para não misturar outra base dentro da barra da regional
    if (refBR) {
      const br = anos.map(x => { const Ga = { meses: mesesAno(x.a) }, f = M.total(agrBR({ ...Gs, ...Ga })), t = M.total(agrBR({ ...Gc, ...Ga })); return `YTD ${String(x.a).slice(2)} ${fmt.pct(sh(f, t, shM))}`; });
      notaBR.textContent = `Referência — share ${shM === "val" ? "valor" : "volume"} de ${nomeSel} no ${rotBR}: ${br.join(" · ")}`;
    } else notaBR.remove();
  }
  {
    // preço: R$/kg de cada fabricante ou marca, ou índice sobre a categoria (todas as marcas) no mesmo recorte
    const kk = prG === "fab" ? K.fab : K.marca, mm = mesE(kk, Gp), kmP = agr({ ...Gp, meses }, K.mes), cor = corDe(prG);
    const pr = (p, k) => M.precoKg(mm.get(`${p}|${k}`)), ref = p => M.precoKg(kmP.get(p));
    const series = comDestaque(qPreco.nomes.map(k => ({ nome: k, cor: cor(k), largura: ehFoco(prG)(k) ? 3 : 2, dados: meses.map(p => (prIx ? M.indice(pr(p, k), ref(p)) : pr(p, k))) })).filter(comDado), ehFoco(prG));
    const linhaRef = prIx ? { nome: "Categoria = 100", cor: COR.mercado, largura: 2, tracejado: true, semPontos: true, dados: meses.map(p => (ref(p) == null ? null : 100)) }
      : { nome: "Categoria (todas as marcas)", cor: COR.mercado, largura: 2, tracejado: true, dados: meses.map(ref) };
    const semLeitura = qPreco.nomes.filter(k => !series.some(s => s.nome === k));
    if (semLeitura.length) notaPreco.textContent = `Sem leitura de preço neste recorte (menos de 1 t em todos os meses): ${semLeitura.join(", ")}.`; else notaPreco.remove();
    linhas(gPreco, xs, series.length ? [...series, linhaRef] : [], x => fmt.num(x, prIx ? 0 : 2), { un: prIx ? "" : " R$/kg", fonte: 13.5, rotulosDe: s => s.rotulos });
  }
  for (const d of dist) {
    if (!catD || !marcasD.length) { d.g.replaceChildren(h("p", { class: "vazio" }, "Sem distribuição por marca neste recorte.")); continue; }
    const comD = marcasD.filter(m => meses.some(p => M.distMarca(B, sel, p, m, catD)?.[d.k] != null));
    linhas(d.g, xs, destacar(comD.map(m => ({ nome: m, cor: corMarca(m), largura: ehSel(m) ? 3 : 2, tracejado: !ehSel(m),
      dados: meses.map(p => M.distMarca(B, sel, p, m, catD)?.[d.k] ?? null) })), ehSel), x => fmt.num(x, 0), { un: " pts", zero: true });
  }
}
