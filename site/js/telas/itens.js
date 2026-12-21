// Aba "Itens": leitura comercial dos SKUs — participação, crescimento, preço e distribuição. Respeita todos os filtros; sem filtro de marca, o foco é Friboi.
// DN e DP de item com mais de um código de barras = maior entre os códigos (≈: estimativa, não é o valor consolidado da NIQ).
// Filtro Canal (21/12/2026): com canal, formato, UF ou RM escolhidos, a aba inteira lê a base de itens por submercado (carregada só nessa hora).
import { carregarCanalItens } from "../dados.js";
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corMarca } from "../cores.js";
import { h, div, grafico, botoes, rec, recorteDe, seloPer } from "../ui.js";
import { linhas } from "../graficos.js";
import { janela13 } from "./categorias.js";
import { cabOrd } from "./escolha.js";

// botões de ordenação: cada um é uma coluna e um sentido (o título da coluna também ordena)
const ORDENS = { part: ["Maior participação", "sh1", "d"], cresc: ["Maior crescimento percentual", "dv", "d"], retr: ["Maior retração percentual", "dv", "a"], dp: ["Maior distribuição ponderada", "dp", "d"] };
const COLS_ORD = ["nome", "sh1", "dsh", "dv", "preco", "dpreco", "idx", "promo", "dpromo", "pemb", "kg1", "dn", "ddn", "dp", "ddp"];
const VISOES = { f: "Itens Friboi", c: "Itens da concorrência" };
const MET_CMP = { share: "Share na categoria (%)", preco: "Preço (R$/kg)", pemb: "Preço por embalagem (R$)", dn: "DN", dp: "DP", promo: "Volume em promoção (%)", cresc: "Crescimento vs. ano anterior (%)" };
const MAX_CMP = 3;
const TXT_APROX = "Indicador estimado a partir do principal código de barras do item. Pode não representar integralmente a distribuição do SKU consolidado.";
const BASE_PEQ = 1000; // kg: base anterior abaixo de 1 t torna o crescimento percentual pouco confiável
const VARIOS = "Com mais de um recorte de canal marcado, DP e DN não podem ser somados: marque um só para ver a distribuição.";
/** DN e DP do item no mês. Só existe para um mercado (ou um submercado) por vez: distribuição não se soma. */
const distDe = (B, mercs, p, i) => (mercs.length === 1 ? M.distItem(B, mercs[0], p, i) : null);
/** Gramatura do item em gramas (da dimensão Embalagem), ou nulo. */
const gramasDe = (B, i) => { const g = parseFloat(B.dims.emb?.[B.itemEmb?.[i]] ?? ""); return g > 0 ? g : null; };
/** Preço equivalente por embalagem: R$/kg × gramatura. Não é preço de etiqueta: é o preço médio por kg aplicado ao peso da embalagem. */
const precoEmb = (p, g) => (p != null && g ? (p * g) / 1000 : null);
// formato e composição lidos do nome do item (a base não tem esses atributos em campo próprio)
const formatoDe = n => (/\bSACHET?\b/.test(n) ? "sachê" : /\bLATA\b/.test(n) ? "lata" : null);
const composDe = n => (/\bVEGETAL\b/.test(n) ? "vegetal" : /\bFRANGO\b/.test(n) ? "frango" : /\bSUINO\b/.test(n) ? "suíno" : /\bMIST[AO]\b/.test(n) ? "misto" : /\bBOV(INA|INO)?\b/.test(n) ? "bovino" : null);
/** Base e mercados em uso: a principal na regional do filtro ou, com o filtro Canal, a de itens por submercado. */
function fonteItens(B, est) {
  const canal = (est.f.canal ?? []).filter(n => B.ab?.mercados[n]?.pai === est.f.mercado);
  if (!canal.length || !B.porCanal) return { Bx: B, mercs: [est.f.mercado], canal: [], rot: "" };
  return { Bx: B.porCanal, mercs: canal, canal, rot: canal.map(n => B.ab.mercados[n].rot).join(" + ") };
}
/** Contexto do recorte na base em uso (no modo canal, os mercados passam a ser os submercados escolhidos). */
function contextoEm(F, f) {
  const c = M.contexto(F.Bx, f);
  if (F.canal.length) {
    for (const G of [c.base, c.cat, c.foco]) G.mercados = F.mercs;
    c.temLY = M.temTodos(F.Bx, c.mesesLY);
  }
  return c;
}

/** Itens do recorte Gf, com share na categoria, crescimento, preço, promoção, DN e DP (atual e variação).
 *  Devolve null sem base do ano anterior ou sem venda. */
export function listaItens(B, c, Gf = c.foco, mercs = [c.mercado]) {
  if (!c.temLY) return null;
  const porItem = (r, i) => i, porSeg = (r, i) => B.itemSeg[i];
  const it1 = M.agregar(B, Gf, porItem), it0 = M.agregar(B, { ...Gf, meses: c.mesesLY }, porItem);
  const seg1 = M.agregar(B, c.cat, porSeg), seg0 = M.agregar(B, { ...c.cat, meses: c.mesesLY }, porSeg);
  const totFoco = [...it1.values()].reduce((s, a) => s + a.kg, 0);
  if (totFoco <= 0) return null;
  const dif = (a, b) => (a != null && b != null ? a - b : null);
  return [...new Set([...it1.keys(), ...it0.keys()])].map(i => {
    const a1 = it1.get(i), a0 = it0.get(i), kg1 = a1?.kg ?? 0, kg0 = a0?.kg ?? 0, s = B.itemSeg[i];
    const d1 = distDe(B, mercs, c.corte, i), d0 = distDe(B, mercs, M.anoAnt(c.corte), i);
    const sh1 = M.razao(kg1, seg1.get(s)?.kg ?? 0), sh0 = M.razao(kg0, seg0.get(s)?.kg ?? 0);
    const pr1 = kg1 > 0 ? ((a1.kgp || 0) / kg1) * 100 : null, pr0 = kg0 > 0 ? ((a0.kgp || 0) / kg0) * 100 : null;
    const preco = M.precoKg(a1), preco0 = M.precoKg(a0), g = gramasDe(B, i);
    return { i, nome: B.dims.item[i], seg: B.dims.seg[s], marca: B.dims.marca[B.itemMarca[i]], gram: g, kg1, kg0, d: kg1 - kg0,
      // crescimento percentual: não existe com base anterior zero (item novo); com base abaixo de 1 t é sinalizado
      dv: kg0 > 0 ? M.varP(kg1, kg0) : null, novo: kg0 <= 0 && kg1 > 0, basePeq: kg0 > 0 && kg0 < BASE_PEQ,
      sh1, dsh: dif(sh1, sh0), preco, dpreco: M.varP(preco, preco0), pemb: precoEmb(preco, g), idx: M.indice(preco, M.precoKg(seg1.get(s))),
      promo: pr1, dpromo: dif(pr1, pr0), dp: d1?.dp ?? null, ddp: dif(d1?.dp, d0?.dp), dn: d1?.dn ?? null, ddn: dif(d1?.dn, d0?.dn), aprox: !!B.itemMulti[i] };
  });
}
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
const aprox = (txt, ehAprox) => (ehAprox ? h("span", { class: "aprox", title: TXT_APROX }, "≈ " + txt) : txt);

export function renderItens(raiz, B, est, setUI, setF) {
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  // duas visões separadas: itens de Friboi e itens da concorrência. O filtro Fabricante / Marca restringe dentro da visão;
  // se ele só tiver marcas do outro lado (ex.: link vindo de Concorrência), a visão acompanha o filtro.
  const ehFriboi = m => B.marcaFab.get(m) === M.FOCO_PADRAO, todas = [...B.marcaFab.keys()];
  const filtroF = est.f.marca.filter(ehFriboi), filtroC = est.f.marca.filter(m => !ehFriboi(m));
  let visao = est.ui.itv === "c" ? "c" : est.ui.itv === "f" ? "f" : filtroC.length && !filtroF.length ? "c" : "f";
  if (est.f.marca.length && !(visao === "c" ? filtroC : filtroF).length) visao = visao === "c" ? "f" : "c";
  const doFiltro = visao === "c" ? filtroC : filtroF;
  const marcasVisao = doFiltro.length ? doFiltro : todas.filter(m => (visao === "c" ? !ehFriboi(m) : ehFriboi(m)));
  // filtro Canal: a base por submercado é grande e só é baixada na primeira vez que o filtro é usado aqui
  const pedeCanal = (est.f.canal ?? []).some(n => B.ab?.mercados[n]?.pai === est.f.mercado);
  if (pedeCanal && B.porCanal === undefined) {
    raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Abrindo os itens por canal…"));
    carregarCanalItens(B).then(() => { if (raiz.isConnected) setUI({}); });
    return;
  }
  const F = fonteItens(B, est), Bx = F.Bx, emCanal = F.canal.length > 0;
  const avisoCanal = pedeCanal && !emCanal ? h("p", { class: "aviso" }, "Não foi possível abrir os itens por canal. A aba mostra a regional inteira.")
    : emCanal ? h("p", { class: "aviso" }, `Recorte de canal: ${F.rot}. Share, crescimento, preço, promoção, DP e DN dos itens são deste recorte (share sobre a categoria no mesmo recorte).${F.mercs.length > 1 ? " " + VARIOS : ""}`) : null;
  const c = contextoEm(F, { ...est.f, marca: marcasVisao });
  if (!doFiltro.length) c.focoNome = visao === "c" ? "concorrência" : "Friboi";
  const deQuem = visao === "c" && !doFiltro.length ? "da concorrência" : `da ${c.focoNome}`;
  const btVisao = h("div", { class: "barra-topo visao-itens" }, botoes(VISOES, visao,
    // filtro de marca só com marcas do outro lado: trocar de visão limpa o filtro (senão o botão não faria nada)
    v => ((v === "c" ? filtroC : filtroF).length || !est.f.marca.length ? setUI({ itv: v }) : setF({ marca: [], ui: { itv: v } }))));
  if (!c.temLY) { raiz.replaceChildren(avisoCanal ?? "", btVisao, h("div", { class: "cartao vazio" }, "Sem base do ano anterior para o período escolhido.")); return; }
  const itens = listaItens(Bx, c, c.foco, F.mercs);
  if (!itens) { raiz.replaceChildren(avisoCanal ?? "", btVisao, h("div", { class: "cartao vazio" }, `Sem venda ${visao === "c" && !doFiltro.length ? "da concorrência" : "de " + c.focoNome} no recorte. Ajuste ou limpe os filtros${visao === "c" ? "" : " ou veja os itens da concorrência no botão acima"}.`)); return; }

  // ordenação: começa pelo share na categoria; vazio vai sempre para o fim
  const ord = COLS_ORD.includes(est.ui.ito) ? est.ui.ito : "sh1", dir = est.ui.itd === "a" ? "a" : "d", sg = dir === "a" ? 1 : -1;
  itens.sort(ord === "nome" ? (x, y) => sg * x.nome.localeCompare(y.nome, "pt-BR") : (x, y) => (x[ord] == null) - (y[ord] == null) || sg * ((x[ord] ?? 0) - (y[ord] ?? 0)) || y.kg1 - x.kg1);
  const botaoAtivo = Object.keys(ORDENS).find(k => ORDENS[k][1] === ord && ORDENS[k][2] === dir) ?? "__";

  const perA = fmt.periodo(c.meses), perL = fmt.periodo(c.mesesLY), mesA = fmt.mes(c.corte), mesL = fmt.mes(M.anoAnt(c.corte));
  const local = fmt.regiao(c.mercado) + (emCanal ? ` · ${F.rot}` : "");
  const semDist = F.mercs.length > 1 ? VARIOS : null;
  const catsNaLista = [...new Set(itens.map(x => x.seg))];
  const denom = catsNaLista.length === 1 ? `a categoria ${nomeSeg(catsNaLista[0])}` : "a categoria de cada item (indicada abaixo do nome)";

  // ---------- tabela: indicadores comerciais | complementares (ocultos de início) | distribuição ----------
  const cols = [{ k: "nome", rot: "Produto", txt: true },
    { k: "sh1", rot: "Share na categoria", dica: `Volume do item ÷ volume de ${denom}, todas as marcas, em ${perA}` }, { k: "dsh", rot: "Var. share (p.p.)", dica: `Share em ${perA} menos share em ${perL}` },
    { k: "dv", rot: "Cresc. volume (%)", dica: `Volume em ${perA} contra ${perL}. "novo" = sem venda no período anterior (não há percentual). * = base anterior menor que 1 t: percentual pouco representativo.` },
    { k: "preco", rot: "Preço (R$/kg)", dica: `Preço ponderado: valor ÷ kg em ${perA}. Sem leitura se o item vendeu menos de 1 t` }, { k: "dpreco", rot: "Var. preço (%)", dica: `Preço em ${perA} contra ${perL}` },
    { k: "idx", rot: "Índice de preço", dica: "Categoria = 100: preço do item ÷ preço ponderado da categoria dele no mesmo período × 100" },
    { k: "promo", rot: "Volume em promoção (%)", dica: `Parte do volume do item vendida em promoção em ${perA}` }, { k: "dpromo", rot: "Var. promoção (p.p.)", dica: `Participação promocional em ${perA} menos a de ${perL}` },
    { k: "pemb", rot: "Preço por embalagem (R$)", dica: "Preço equivalente por embalagem: R$/kg × gramatura do item. É o preço médio por kg aplicado ao peso da embalagem, não o preço de etiqueta." },
    { k: "kg1", rot: "Volume (t)", dica: `Volume monitorado em ${perA}` },
    { k: "dn", rot: "DN", dica: `DN do item em ${mesA}: % das lojas que têm o item` }, { k: "ddn", rot: "Var. DN", dica: `DN de ${mesA} menos DN de ${mesL}, em pontos` },
    { k: "dp", rot: "DP", dica: `DP do item em ${mesA}` }, { k: "ddp", rot: "Var. DP", dica: `DP de ${mesA} menos DP de ${mesL}, em pontos` }];
  const OCULTAS = ["Volume em promoção (%)", "Var. promoção (p.p.)", "Preço por embalagem (R$)", "Volume (t)"];
  const thead = cabOrd(cols, ord, dir, (k, d) => setUI({ ito: k, itd: d }));
  [...thead.firstChild.children].forEach((th, k) => { if (k >= 11) th.classList.add("dist"); if (k === 11) th.classList.add("ini"); });
  thead.prepend(h("tr", { class: "grupos" }, h("th", { class: "txt" }, ""),
    h("th", { colspan: "10", class: "grp" }, h("b", {}, "Share, crescimento, preço e promoção"), h("span", {}, `${perA} vs. ${perL}`)),
    h("th", { colspan: "4", class: "grp grp2" }, h("b", {}, "Distribuição"), h("span", {}, `${mesA} vs. ${mesL}`))));
  const num = (v, f, cls) => h("td", { class: (cls ?? "") + (v == null ? " sem-base" : "") }, v == null ? "—" : f(v));
  const varCel = (d, f, cls = "", casas = 1) => h("td", { class: `${cls} ${d == null ? "sem-base" : fmt.classeVar(d, casas)}` }, d == null ? "—" : f(d));
  const crescCel = x => (x.novo ? h("td", { class: "sem-base", title: `Sem venda em ${perL}: item novo no recorte, sem base para percentual` }, h("span", { class: "selo-novo" }, "novo"))
    : x.dv == null ? h("td", { class: "sem-base" }, "—")
    : h("td", { class: fmt.classeVar(x.dv), title: x.basePeq ? `Base anterior menor que 1 t (${fmt.t(x.kg0)} em ${perL}): percentual pouco representativo` : null }, fmt.varPct(x.dv), x.basePeq ? h("sup", { class: "base-peq" }, "*") : null));
  const distCel = (v, x, cls) => h("td", { class: cls + (v == null ? " sem-base" : ""), title: v == null ? (semDist ?? `Sem registro de distribuição do item em ${mesA} neste mercado`) : null }, v == null ? "—" : aprox(fmt.num(v, 0), x.aprox));
  const tabela = h("table", { class: "det simples itens" }, thead,
    h("tbody", {}, ...itens.map(x => h("tr", { "data-nome": `${x.nome} ${x.marca} ${nomeSeg(x.seg)}`.toUpperCase() },
      h("td", { class: "txt prod", title: `${x.nome} · ${nomeSeg(x.seg)}` }, h("span", { class: "ponto", style: `background:${corMarca(x.marca)}` }), x.nome, x.novo ? h("span", { class: "selo-novo" }, "novo") : null,
        h("small", {}, `${nomeSeg(x.seg)}${x.gram ? ` · ${fmt.num(x.gram, 0)} g` : ""}`)),
      num(x.kg1 > 0 ? x.sh1 : null, v => h("b", {}, fmt.pct(v))), varCel(x.dsh, d => fmt.sinal(d, 1)), crescCel(x),
      num(x.preco, v => fmt.num(v, 2)), h("td", { class: x.dpreco == null ? "sem-base" : "neutro-var" }, x.dpreco == null ? "—" : fmt.varPct(x.dpreco)), num(x.idx, v => fmt.num(v, 0)),
      num(x.promo, v => fmt.pct(v)), h("td", { class: x.dpromo == null ? "sem-base" : "neutro-var" }, x.dpromo == null ? "—" : fmt.sinal(x.dpromo, 1)), num(x.pemb, v => fmt.num(v, 2)), num(x.kg1 > 0 ? x.kg1 : null, v => fmt.t(v)),
      distCel(x.dn, x, "ini dist"), varCel(x.ddn, d => fmt.sinal(d, 0), "dist", 0), distCel(x.dp, x, "dist"), varCel(x.ddp, d => fmt.sinal(d, 0), "dist", 0)))));

  // busca na tabela: filtra as linhas na hora, sem redesenhar a aba (aceita mais de uma palavra, em qualquer ordem)
  const busca = h("input", { type: "search", class: "busca", placeholder: "Buscar produto, marca ou categoria", "aria-label": "Buscar produto na tabela" });
  const nNovos = itens.filter(x => x.novo).length;
  const rotCont = n => `${n} itens${nNovos ? ` · ${nNovos} ${nNovos === 1 ? "novo" : "novos"}` : ""}`;
  const contagem = h("span", { class: "sub" }, rotCont(itens.length));
  busca.addEventListener("input", () => {
    const termos = busca.value.toUpperCase().split(/\s+/).filter(Boolean);
    let n = 0;
    for (const tr of tabela.tBodies[0].rows) {
      const ok = termos.every(t => tr.dataset.nome.includes(t));
      tr.hidden = !ok;
      if (ok) n++;
    }
    tabela.dataset.filtro = busca.value.trim(); // a exportação leva só as linhas visíveis e diz isso no título
    contagem.textContent = termos.length ? `${n} de ${itens.length} itens` : rotCont(itens.length);
  });

  const per = `${local} · ${perA} vs. ${perL}`;
  const ORIGENS = { overview: ["Visão geral", "recorte vindo da Visão geral"], regional: ["Regionais", "recorte vindo da matriz de Regionais"], concorrencia: ["Concorrência", "recorte vindo da tabela de desempenho, em Concorrência"], categorias: ["Categorias", "recorte vindo de Categorias"] }, ORIGEM = Object.hasOwn(ORIGENS, est.ui.de) ? ORIGENS[est.ui.de] : null; // hasOwn: "de=constructor" no link não é origem
  const voltar = ORIGEM ? h("button", { type: "button", class: "btn-sec voltar" }, `← Voltar para ${ORIGEM[0]}`) : null;
  // link aberto direto (sem histórico dentro do painel): volta para a aba de origem em vez de sair do site
  voltar?.addEventListener("click", () => (est.podeVoltar ? history.back() : setF({ aba: est.ui.de })));
  const cmp = comparador(B, est, setUI, nomeSeg, F);
  const R = recorteDe(B, est.f), tag = () => rec(emCanal ? local : R.reg, R.seg);
  raiz.replaceChildren(
    avisoCanal ?? "",
    voltar ? h("div", { class: "barra-voltar" }, voltar, h("span", { class: "sub" }, `Itens ${deQuem} · ${local}${c.segs ? " · " + [...c.segs].map(nomeSeg).join(", ") : ""} — ${ORIGEM[1]}`)) : "",
    btVisao,
    h("div", { class: "grade2" },
      h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, `Todos os itens ${deQuem}`, tag()), h("span", { class: "sub" }, per)),
        h("div", { class: "barra-topo" }, botoes(Object.fromEntries(Object.entries(ORDENS).map(([k, v]) => [k, v[0]])), botaoAtivo, k => setUI({ ito: ORDENS[k][1], itd: ORDENS[k][2] })), busca, contagem),
        h("p", { class: "leg-itens" }, h("span", {}, h("b", {}, "Share"), ` = volume do item ÷ volume de ${denom}.`), h("span", {}, h("b", { class: "aprox" }, "≈"), " " + TXT_APROX),
          h("span", {}, h("span", { class: "selo-novo" }, "novo"), ` = sem venda em ${perL}.`), h("span", {}, h("b", {}, "*"), " = crescimento sobre base anterior menor que 1 t.")),
        h("div", { class: "tabela-wrap longa", "data-cols": "itens v2", "data-ocultar": OCULTAS.join("|") }, tabela), // chave fixa das colunas ocultas: o título muda com a visão e com a marca
        h("p", { class: "nota" }, "Colunas complementares (link \"Colunas\"): volume em promoção, variação da participação promocional, preço equivalente por embalagem e volume monitorado. Índice de preço: categoria do item = 100. Preço e promoção são sinais associados ao volume; qualquer causa = [hipótese a validar com comercial/supply].")),
      cmp.el));
  cmp.desenhar();
}

/** Ranking de contribuição em toneladas (aba Marketing desde 21/12/2026; antes ficava em Itens): SKUs do foco que mais subiram e mais caíram em volume. Devolve { el, desenhar }. */
export function rankingSkus(B, est, setUI) {
  const c = M.contexto(B, est.f), R = recorteDe(B, est.f), nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const itens = listaItens(B, c) ?? [];
  const OPC = { "": "Altas e quedas", alta: "Maiores altas", queda: "Maiores quedas" }, ordem = OPC[est.ui.mro] ? est.ui.mro : "";
  const perA = fmt.periodo(c.meses), perL = fmt.periodo(c.mesesLY);
  const dPct = x => (x.dv == null ? "sem base" : fmt.varPct(x.dv)), somaD = l => l.reduce((s, x) => s + x.d, 0);
  const estreito = window.innerWidth < 700;
  const perdas = itens.filter(x => x.d < 0).sort((x, y) => x.d - y.d), ganhos = itens.filter(x => x.d > 0).sort((x, y) => y.d - x.d);
  const nDuplo = estreito ? 6 : 8, nUm = estreito ? 10 : 15;
  const rank = ordem === "queda" ? perdas.slice(0, nUm) : ordem === "alta" ? ganhos.slice(0, nUm) : [...ganhos.slice(0, nDuplo), ...perdas.slice(0, nDuplo).reverse()];
  const gRank = div("grafico");
  gRank.style.height = `${Math.max(rank.length, 3) * (estreito ? 36 : 27) + 46}px`;
  const cobre = (l, tot) => (tot.length ? `${l.length} de ${tot.length} (${fmt.pct((somaD(l) / somaD(tot)) * 100)} das toneladas)` : null);
  const mostrados = sinal => rank.filter(x => (sinal < 0 ? x.d < 0 : x.d > 0));
  const resumo = [ganhos.length && mostrados(1).length ? `Altas mostradas: ${cobre(mostrados(1), ganhos)}, soma ${fmt.deltaMedida("kg", somaD(mostrados(1)))}` : null,
    perdas.length && mostrados(-1).length ? `Quedas mostradas: ${cobre(mostrados(-1), perdas)}, soma ${fmt.deltaMedida("kg", somaD(mostrados(-1)))}` : null].filter(Boolean).join(" · ");
  const tit = ordem === "queda" ? "maiores quedas" : ordem === "alta" ? "maiores altas" : "maiores altas e maiores quedas";
  const el = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, `SKUs da ${c.focoNome} que mais contribuíram para a variação de volume no varejo monitorado`, rec(R.reg, R.seg)),
      h("span", { class: "sub" }, `${fmt.regiao(c.mercado)} · ${perA} vs. ${perL} · ${tit}, em toneladas (var. % ao lado)`)),
    h("div", { class: "barra-topo" }, botoes(OPC, ordem, v => setUI({ mro: v }))),
    !c.temLY ? h("p", { class: "vazio" }, "Sem base do ano anterior.") : rank.length ? gRank : h("p", { class: "nota" }, "Nenhum item com variação de volume nesse critério."),
    resumo ? h("p", { class: "nota" }, resumo + ".") : null);
  const desenhar = () => {
    if (!rank.length) return;
    const lim = Math.max(...rank.map(x => Math.abs(x.d)), 1), temNeg = rank.some(x => x.d < 0), temPos = rank.some(x => x.d > 0);
    grafico(gRank, {
      _exp: { serie: "Var. volume (t)", escala: 0.001, fmt: v => fmt.deltaMedida("kg", v * 1000), eixo: "SKU" },
      grid: { left: 6, right: 16, top: 6, bottom: 4, containLabel: true },
      tooltip: { trigger: "item", formatter: p => { const x = rank[p.dataIndex];
        return `<b>${esc(x.nome)}</b><br>${esc(nomeSeg(x.seg))}<br>Vendas ${perA}: ${fmt.t(x.kg1)}<br>Vendas ${perL}: ${fmt.t(x.kg0)}<br>Var. volume: ${fmt.deltaMedida("kg", x.d)} (${dPct(x)})`; } },
      xAxis: { type: "value", min: temNeg ? (temPos ? -lim : undefined) : 0, max: temPos ? (temNeg ? lim : undefined) : 0, splitNumber: estreito ? 2 : 4, axisLabel: { fontSize: 12.5, formatter: v => (v === 0 ? "0" : fmt.t(v)) } },
      yAxis: [
        { type: "category", inverse: true, data: rank.map(x => (estreito ? x.nome.replace(/ LATA/, "") : x.nome)), axisTick: { show: false }, axisLine: { show: false },
          axisLabel: { fontSize: estreito ? 11 : 12.5, color: "#3A4254", width: estreito ? 128 : 330, overflow: estreito ? "break" : "truncate", lineHeight: 13 } },
        { type: "category", inverse: true, position: "right", data: rank.map((x, k) => String(k)), axisTick: { show: false }, axisLine: { show: false },
          axisLabel: { fontSize: estreito ? 11 : 12.5, formatter: v => { const x = rank[+v]; return `{${x.d < 0 ? "n" : "p"}|${fmt.deltaMedida("kg", x.d)}}${estreito ? "\n" : "  "}{s|${dPct(x)}}`; },
            rich: { n: { color: "#C0392B", fontWeight: 600 }, p: { color: "#2E8B57", fontWeight: 600 }, s: { color: "#6B7385", fontSize: 12.5 } } } },
      ],
      series: [{ type: "bar", barMaxWidth: 15, data: rank.map(x => ({ value: x.d, itemStyle: { color: x.d < 0 ? "#C0392B" : "#2E8B57", borderRadius: x.d < 0 ? [6, 0, 0, 6] : [0, 6, 6, 0] } })),
        markLine: { silent: true, symbol: "none", lineStyle: { color: "#3A4254", width: 1 }, label: { show: false }, data: [{ xAxis: 0 }] } }],
    });
  };
  return { el, desenhar };
}

/** Comparador de SKUs: até três itens de qualquer marca do mercado, lado a lado (share, crescimento, preço, promoção e distribuição)
 *  e mês a mês na métrica escolhida. Segue Regional, Mês, Período e Categoria; não segue Fabricante / Marca, Embalagem nem Item. */
function comparador(B0, est, setUI, nomeSeg, F) {
  const B = F.Bx, c = contextoEm(F, { ...est.f, marca: [], emb: [], item: "" });
  // nome sem " LATA", a não ser que isso deixe dois SKUs com o mesmo nome
  const semLata = n => n.replace(/ LATA/, ""), repete = new Set(B.dims.item.map(semLata).filter((n, i, a) => a.indexOf(n) !== i));
  const curto = n => (repete.has(semLata(n)) ? n : semLata(n));
  const porItem = (r, i) => i;
  const Gm = c.cat, vend = M.agregar(B, Gm, porItem), vend0 = c.temLY ? M.agregar(B, { ...Gm, meses: c.mesesLY }, porItem) : new Map();
  const disp = [...new Set([...vend.keys(), ...vend0.keys()])].sort((a, b) => (vend.get(b)?.kg ?? 0) - (vend.get(a)?.kg ?? 0));
  const marcaDe = i => B.dims.marca[B.itemMarca[i]], ehFriboi = i => B.marcaFab.get(marcaDe(i)) === M.FOCO_PADRAO;
  // sem escolha ainda: sugere o maior SKU de Friboi e o maior concorrente comparável (mesma categoria; de preferência, mesma gramatura)
  const sugF = disp.find(ehFriboi), mesmaCat = i => B.itemSeg[i] === B.itemSeg[sugF];
  const sugC = sugF == null ? disp.find(i => !ehFriboi(i)) : disp.find(i => !ehFriboi(i) && mesmaCat(i) && gramasDe(B, i) === gramasDe(B, sugF)) ?? disp.find(i => !ehFriboi(i) && mesmaCat(i)) ?? disp.find(i => !ehFriboi(i));
  const sugestao = [sugF, sugC].filter(i => i != null);
  // a escolha vai para a URL pelo nome do SKU (o número interno muda a cada atualização mensal); link antigo, com números, ainda abre
  const bruto = est.ui.cmp ?? "", antigo = /^\d+(\.\d+)*$/.test(bruto);
  const pedidos = bruto === "" ? sugestao : bruto === "-" ? [] : antigo ? bruto.split(".").map(Number) : bruto.split("|").map(n => B.dims.item.indexOf(n));
  const sel = [...new Set(pedidos)].filter(i => disp.includes(i)).slice(0, MAX_CMP);
  const gravar = l => setUI({ cmp: l.length ? l.map(i => B.dims.item[i]).join("|") : "-" });
  const met = MET_CMP[est.ui.cmm] ? est.ui.cmm : "share";

  const marcas = [...new Set(disp.map(marcaDe))].sort((a, b) => (B.marcaFab.get(a) === M.FOCO_PADRAO ? 0 : 1) - (B.marcaFab.get(b) === M.FOCO_PADRAO ? 0 : 1) || a.localeCompare(b));
  // seletor com busca (a lista de SKUs é longa): botão que abre uma caixa com campo de pesquisa e os SKUs agrupados por marca
  const cheio = sel.length >= MAX_CMP, semAcento = t => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const bAdd = h("button", { type: "button", class: "cmp-add-btn", "aria-haspopup": "listbox", "aria-expanded": "false" }, cheio ? `Máximo de ${MAX_CMP} SKUs` : "+ Adicionar SKU…");
  bAdd.disabled = cheio;
  const busca = h("input", { type: "search", placeholder: "Pesquisar SKU ou marca…", "aria-label": "Pesquisar SKU", autocomplete: "off" });
  const semRes = h("p", { class: "cmp-vazio", hidden: "" }, "Nenhum SKU encontrado.");
  const grupos = marcas.map(m => {
    const ops = disp.filter(i => marcaDe(i) === m && !sel.includes(i)).map(i => {
      const o = h("button", { type: "button", role: "option", class: "cmp-op" }, h("span", {}, B.dims.item[i]), h("small", {}, fmt.t(vend.get(i)?.kg ?? 0)));
      o.dataset.txt = semAcento(`${m} ${B.dims.item[i]}`);
      o.addEventListener("click", () => { fechar(); gravar([...sel, i]); });
      return o;
    });
    return ops.length ? { cab: h("div", { class: "cmp-grp" }, m), ops } : null;
  }).filter(Boolean);
  const pop = h("div", { class: "cmp-pop", hidden: "" }, busca, h("div", { class: "cmp-lista", role: "listbox" }, ...grupos.flatMap(g => [g.cab, ...g.ops]), semRes));
  const escolher = h("div", { class: "cmp-add" }, bAdd, pop);
  const filtrar = () => {
    const termos = semAcento(busca.value).split(/\s+/).filter(Boolean);
    let n = 0;
    for (const g of grupos) { let v = 0; for (const o of g.ops) { const ok = termos.every(t => o.dataset.txt.includes(t)); o.hidden = !ok; if (ok) v++; } g.cab.hidden = !v; n += v; }
    semRes.hidden = n > 0;
  };
  const fora = e => { if (!escolher.contains(e.target)) fechar(); };
  function fechar() { pop.hidden = true; bAdd.setAttribute("aria-expanded", "false"); document.removeEventListener("mousedown", fora); }
  bAdd.addEventListener("click", () => {
    if (!pop.hidden) return fechar();
    pop.hidden = false; bAdd.setAttribute("aria-expanded", "true"); busca.value = ""; filtrar(); busca.focus();
    document.addEventListener("mousedown", fora);
  });
  busca.addEventListener("input", filtrar);
  escolher.addEventListener("keydown", e => {
    if (e.key === "Escape") { fechar(); bAdd.focus(); }
    else if (e.key === "Enter" && e.target === busca) { e.preventDefault(); pop.querySelector(".cmp-op:not([hidden])")?.click(); }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const vis = [...pop.querySelectorAll(".cmp-op:not([hidden])")], k = vis.indexOf(document.activeElement);
      e.preventDefault(); (e.key === "ArrowDown" ? vis[k + 1] ?? vis[0] : vis[k - 1] ?? busca)?.focus();
    }
  });
  // dois SKUs da mesma marca: mesma cor, o segundo em tracejado
  const vistos = new Map(), estilo = sel.map(i => { const m = marcaDe(i), n = vistos.get(m) ?? 0; vistos.set(m, n + 1); return { cor: corMarca(m), tracejado: n > 0 }; });
  const fichas = h("div", { class: "cmp-fichas" }, ...sel.map((i, k) => {
    const x = h("button", { type: "button", title: "Tirar da comparação", "aria-label": `Tirar ${B.dims.item[i]}` }, "×");
    x.addEventListener("click", () => gravar(sel.filter(j => j !== i)));
    return h("span", { class: "cmp-ficha" }, h("i", { style: `background:${estilo[k].cor}`, class: estilo[k].tracejado ? "trac" : null }), curto(B.dims.item[i]), x);
  }), escolher);

  const perA = fmt.periodo(c.meses), perL = fmt.periodo(c.mesesLY), mesA = fmt.mes(c.corte);
  const linhasT = sel.length && c.temLY ? listaItens(B, c, { ...Gm, itens: new Set(sel) }, F.mercs) ?? [] : [];
  const deItem = new Map(linhasT.map(x => [x.i, x]));
  const v = (x, f) => (x == null ? "—" : f(x));
  const tabela = h("table", { class: "det simples itens cmp" },
    h("thead", {},
      h("tr", { class: "grupos" }, h("th", { class: "txt" }, ""), h("th", { colspan: "7", class: "grp" }, h("b", {}, "Share, crescimento, preço e promoção"), h("span", {}, `${perA} vs. ${perL}`)),
        h("th", { colspan: "2", class: "grp grp2" }, h("b", {}, "Distribuição"), h("span", {}, mesA))),
      h("tr", {}, h("th", { class: "txt" }, "Produto"), ...["Share na categoria", "Var. share (p.p.)", "Cresc. volume (%)", "Preço (R$/kg)", "Preço por embalagem (R$)", "Índice de preço", "Volume em promoção (%)"].map(t => h("th", {}, t)), h("th", { class: "ini dist" }, "DN"), h("th", { class: "dist" }, "DP"))),
    h("tbody", {}, ...sel.map((i, k) => {
      const x = deItem.get(i);
      return h("tr", {}, h("td", { class: "txt prod", title: `${B.dims.item[i]} · ${nomeSeg(B.dims.seg[B.itemSeg[i]])}` }, h("span", { class: "ponto", style: `background:${estilo[k].cor}` }), B.dims.item[i],
          h("small", {}, `${nomeSeg(B.dims.seg[B.itemSeg[i]])}${gramasDe(B, i) ? ` · ${fmt.num(gramasDe(B, i), 0)} g` : ""}`)),
        h("td", {}, v(x?.kg1 > 0 ? x.sh1 : null, fmt.pct)), h("td", { class: fmt.classeVar(x?.dsh) }, v(x?.dsh, d => fmt.sinal(d, 1))),
        x?.novo ? h("td", { class: "sem-base", title: `Sem venda em ${perL}: sem base para percentual` }, h("span", { class: "selo-novo" }, "novo"))
          : h("td", { class: fmt.classeVar(x?.dv), title: x?.basePeq ? "Base anterior menor que 1 t: percentual pouco representativo" : null }, v(x?.dv, fmt.varPct), x?.basePeq ? h("sup", { class: "base-peq" }, "*") : null),
        h("td", {}, v(x?.preco, p => fmt.num(p, 2))), h("td", {}, v(x?.pemb, p => fmt.num(p, 2))), h("td", {}, v(x?.idx, p => fmt.num(p, 0))), h("td", {}, v(x?.promo, fmt.pct)),
        h("td", { class: "ini dist" + (x?.dn == null ? " sem-base" : "") }, x?.dn == null ? "—" : aprox(fmt.num(x.dn, 0), x.aprox)), h("td", { class: "dist" + (x?.dp == null ? " sem-base" : "") }, x?.dp == null ? "—" : aprox(fmt.num(x.dp, 0), x.aprox)));
    })));

  // dois produtos: diferença de preço entre eles e o que os torna diferentes (gramatura, categoria, formato, composição)
  let difEl = null;
  const attrs = i => ({ gram: gramasDe(B, i), cat: B.dims.seg[B.itemSeg[i]], formato: formatoDe(B.dims.item[i]), compos: composDe(B.dims.item[i]) });
  const diferencas = sel.length >= 2 ? (() => {
    const as = sel.map(attrs), varia = k => new Set(as.map(a => a[k]).filter(x => x != null)).size > 1, out = [];
    if (varia("cat")) out.push(`categorias diferentes (${[...new Set(as.map(a => nomeSeg(a.cat)))].join(" × ")})`);
    if (varia("gram")) out.push(`gramaturas diferentes (${[...new Set(as.map(a => a.gram).filter(Boolean))].map(g => fmt.num(g, 0) + " g").join(" × ")})`);
    if (varia("formato")) out.push(`formatos diferentes (${[...new Set(as.map(a => a.formato).filter(Boolean))].join(" × ")})`);
    if (varia("compos")) out.push(`composições diferentes (${[...new Set(as.map(a => a.compos).filter(Boolean))].join(" × ")})`);
    return out;
  })() : [];
  if (sel.length === 2) {
    const [a, b] = sel.map(i => deItem.get(i)), na = curto(B.dims.item[sel[0]]), nb = curto(B.dims.item[sel[1]]);
    const mesmaGram = a?.gram && a.gram === b?.gram;
    const cx = (rot, txt, dica) => h("div", { class: "dif-cx", title: dica ?? null }, h("span", {}, rot), h("b", {}, txt));
    const sR = d => fmt.sinal(d, 2).replace(/^([+−±])/, "$1R$ ");
    difEl = h("div", { class: "dif-preco" }, h("div", { class: "dif-tit" }, h("b", {}, "Diferença de preço"), h("span", {}, `${na} menos ${nb} · ${perA}`)),
      a?.preco == null || b?.preco == null ? h("p", { class: "nota" }, "Sem preço de um dos dois produtos (menos de 1 t no recorte).")
        : h("div", { class: "dif-cxs" }, cx("R$/kg", sR(a.preco - b.preco)), cx("Percentual", fmt.varPct((a.preco / b.preco - 1) * 100), "(preço do primeiro ÷ preço do segundo − 1) × 100, em R$/kg"),
          cx("R$ por embalagem", mesmaGram ? sR(a.pemb - b.pemb) : "não comparável", mesmaGram ? "Preço equivalente por embalagem: R$/kg × gramatura" : "As embalagens têm gramaturas diferentes: compare em R$/kg")));
  }
  const alerta = diferencas.length ? h("p", { class: "aviso alerta-mix" }, h("b", {}, "Produtos com diferenças: "), diferencas.join("; ") + ". Formato e composição são lidos do nome do item.") : null;

  const g = div("grafico g-reg");
  const el = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "Comparar SKUs do mercado", rec(F.canal.length ? `${fmt.regiao(c.mercado)} · ${F.rot}` : recorteDe(B0, est.f).reg, recorteDe(B0, est.f).seg)), h("span", { class: "sub" }, `${fmt.regiao(c.mercado)}${F.canal.length ? " · " + F.rot : ""} · qualquer marca · até ${MAX_CMP} SKUs${est.f.emb.length || est.f.marca.length || est.f.item.trim() ? " · não segue os filtros de marca, embalagem e item (share sobre a categoria inteira)" : ""}`)),
    fichas,
    sel.length < 2 ? h("p", { class: "dica-abre" }, bruto === "" && sel.length ? "Sugestão inicial. Adicione ou troque os SKUs para comparar." : "Escolha dois ou três SKUs para comparar.") : bruto === "" ? h("p", { class: "dica-abre" }, "Sugestão inicial: o maior SKU de Friboi e o maior concorrente da mesma categoria. Troque ou adicione outro.") : null,
    alerta,
    sel.length ? h("div", { class: "tabela-wrap alta" }, tabela) : null,
    sel.length ? h("p", { class: "nota" }, h("b", { class: "aprox" }, "≈"), " " + TXT_APROX + " Preço por embalagem = R$/kg × gramatura (equivalente, não é preço de etiqueta).") : null,
    difEl,
    sel.length ? h("div", { class: "controles solta cmp-met" }, h("span", { class: "rot" }, `Mês a mês · ${janela13(B, c.corte).length} meses`), seloPer("13m"), botoes(MET_CMP, met, x => setUI({ cmm: x }))) : null,
    sel.length ? g : null,
    sel.length ? h("p", { class: "nota" }, "Clique no nome de um produto na legenda para ocultar ou mostrar a linha; \"ver em tabela\" traz os valores exatos.") : null);
  const desenhar = () => {
    if (!sel.length) return;
    const meses = janela13(B, c.corte), ext = met === "cresc" ? [...new Set(meses.flatMap(p => [p, M.anoAnt(p)]))] : meses, G13 = { ...Gm, meses: ext };
    const pi = M.agregar(B, { ...G13, itens: new Set(sel) }, (r, i) => `${B.dims.periodo[B.periodo[r]]}|${i}`);
    const ps = M.agregar(B, G13, (r, i) => `${B.dims.periodo[B.periodo[r]]}|${B.itemSeg[i]}`);
    const valor = (p, i) => {
      if (met === "dp" || met === "dn") return distDe(B, F.mercs, p, i)?.[met] ?? null;
      const a = pi.get(`${p}|${i}`);
      if (!a || a.kg <= 0) return null;
      if (met === "cresc") { const a0 = pi.get(`${M.anoAnt(p)}|${i}`); return a0?.kg > 0 ? M.varP(a.kg, a0.kg) : null; }
      return met === "share" ? M.razao(a.kg, ps.get(`${p}|${B.itemSeg[i]}`)?.kg ?? 0) : met === "preco" ? M.precoKg(a) : met === "pemb" ? precoEmb(M.precoKg(a), gramasDe(B, i)) : ((a.kgp || 0) / a.kg) * 100;
    };
    const pct = met === "share" || met === "promo" || met === "cresc", casas = met === "preco" || met === "pemb" ? 2 : met === "dp" || met === "dn" ? 0 : 1;
    linhas(g, meses.map(fmt.mes), sel.map((i, k) => ({ nome: curto(B.dims.item[i]), cor: estilo[k].cor, tracejado: estilo[k].tracejado, largura: 2.5, dados: meses.map(p => valor(p, i)) })),
      x => fmt.num(x, casas), { un: pct ? "%" : "", unEixo: pct ? "%" : "", zero: met !== "preco" && met !== "pemb" && met !== "cresc", fonte: 13.5, _exp: { titulo: `${MET_CMP[met]}, mês a mês` } });
  };
  return { el, desenhar };
}
