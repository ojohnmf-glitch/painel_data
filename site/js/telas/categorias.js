// Aba 2 — Categorias (doc 02 §2): visões das abas de categoria do check.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corMarca, COR } from "../cores.js";
import { h, botoes, seletor, cartao, div, grafico, rec, recorteDe, seloPer } from "../ui.js";
import { linhas, agrupadas } from "../graficos.js";
import { blocoPreco, gramaturas, seletorGram, rivaisDe } from "./preco.js";
import { textoSobre, celKpi, rotAnterior, deFoco } from "./shareTopo.js";
import { N_MANUAL, escolher, alternar, marcarCx } from "./escolha.js";

export const ORDEM_SEG = M.ORDEM_SEG;

export const mesesAno = (ano, mm) => Array.from({ length: mm }, (_, k) => `${ano}-${String(k + 1).padStart(2, "0")}`);
export const janela13 = (B, corte) => Array.from({ length: 13 }, (_, k) => M.deslocar(corte, k - 12)).filter(p => B.idx.periodo.has(p));

const cap = s => s[0] + s.slice(1).toLowerCase();
const dif = (x, y) => (x != null && y != null ? x - y : null);
// regiões não têm cor de marca: tons próprios, só para a comparação de distribuição entre regionais
const COR_REG = ["#1F3864", "#2F6FED", "#0E8F7E", "#B7791F", "#8E44AD", "#C2410C", "#64748B", "#DB2777"];

export function renderCategorias(raiz, B, est, setUI, setF) {
  // com Categoria no filtro do topo, a aba mostra só as categorias filtradas
  const segs = ORDEM_SEG.filter(s => B.dims.seg.includes(s) && (!est.f.seg.length || est.f.seg.includes(s)));
  const cat = segs.includes(est.ui.cat) ? est.ui.cat : segs[0];
  const nome = s => B.meta.segmentos?.[s] ?? s, ui = est.ui;
  const c = M.contexto(B, { ...est.f, seg: [cat], item: "" });
  const per = fmt.rotPeriodo(est.f.modo, c.meses), perLY = fmt.periodo(c.mesesLY), ant = c.temLY ? rotAnterior(est.f.modo, c.mesesLY) : "";
  const campo = ui.csm === "val" ? "val" : "kg", rotMed = campo === "val" ? "valor" : "volume"; // botão Volume / Valor dos gráficos de share
  const ano = +c.corte.slice(0, 4), mm = +c.corte.slice(5);
  const anos = [ano - 2, ano - 1, ano].filter(a => M.temTodos(B, mesesAno(a, mm)));
  const pm = (r, i) => B.dims.marca[B.itemMarca[i]], pMes = r => B.dims.periodo[B.periodo[r]];
  const G = c.cat, porMarca = (meses, Gx = G) => M.agregar(B, { ...Gx, meses }, pm);
  const tot = Gx => M.total(M.agregar(B, Gx));
  const t1 = tot(G), t0 = c.temLY ? tot({ ...G, meses: c.mesesLY }) : null;
  if (t1.kg <= 0) { raiz.replaceChildren(h("div", { class: "cartao vazio" }, `Sem venda de ${nome(cat)} no recorte${est.f.emb.length ? ` · só ${est.f.emb.join(", ")} (embalagem que a categoria não tem aqui)` : ""}. Ajuste ou limpe os filtros.`)); return; }
  const f1 = tot(c.foco), f0 = c.temLY ? tot({ ...c.foco, meses: c.mesesLY }) : null;

  // marcas relevantes: share >= 1% no período, ordenadas pela medida do botão Volume / Valor
  const mAtual = porMarca(c.meses), mAnt = c.temLY ? porMarca(c.mesesLY) : new Map();
  const ordem = k => [...mAtual].filter(([, a]) => a[k] > 0).sort((a, b) => b[1][k] - a[1][k]).map(x => x[0]);
  const todas = ordem(campo), todasKg = ordem("kg");
  const marcas = todas.filter(m => mAtual.get(m)[campo] / t1[campo] >= 0.01);
  // marca escolhida no filtro: fica em destaque nos gráficos; o denominador do share continua sendo a categoria inteira
  const sel = est.f.marca.filter(m => (mAtual.get(m)?.[campo] ?? 0) > 0);
  const comSel = (n, base = marcas) => [...new Set([...base.slice(0, n), ...sel])];
  const propria = m => B.marcaFab.get(m) === M.FOCO_PADRAO;
  const grupos = cand => [["Marcas Friboi", cand.filter(propria)], ["Concorrentes", cand.filter(m => !propria(m))]];
  const lista = (k, cand, max = N_MANUAL) => String(ui[k] ?? "").split(",").filter(m => cand.includes(m)).slice(0, max);
  const voltar = (k, extra = {}) => { const b = h("button", { type: "button", class: "link-limpar" }, "voltar ao padrão"); b.addEventListener("click", () => setUI({ [k]: "", ...extra })); return b; };
  const ctl = (...els) => h("div", { class: "controles solta quem" }, ...els);
  const rotFoco = est.f.marca.length ? `${c.focoNome} (filtro)` : "Total Friboi";
  const irItens = h("button", { type: "button", class: "btn-sec" }, `Ver SKUs de ${nome(cat)} →`);
  irItens.addEventListener("click", () => setF({ aba: "itens", de: "categorias", seg: [cat] }));
  const R = recorteDe(B, est.f), tag = (extra = "") => rec(R.reg, nome(cat) + extra); // a aba lê uma categoria por vez: ela vai sempre no título, com a região do filtro
  const meses13 = janela13(B, c.corte), n13 = meses13.length;

  // ---------- 1) indicadores ----------
  const v = x => (x == null ? "—" : fmt.varPct(x)), SEM = "sem base do ano anterior";
  const todasCats = tot({ ...G, segs: null }); // mercado de enlatados no mesmo recorte de região e período (todas as categorias da base)
  const peso = M.razao(t1.kg, todasCats.kg);
  const vK = t0 ? M.varP(t1.kg, t0.kg) : null, vF = f0 ? M.varP(f1.kg, f0.kg) : null, vC = t0 && f0 ? M.varP(t1.kg - f1.kg, t0.kg - f0.kg) : null;
  // com marca filtrada, o resto da categoria inclui outras marcas de Friboi: não é "Concorrência"
  const restoRot = c.marcas ? "Demais marcas" : "Concorrência";
  const cxShare = (rot, k) => { const s1 = M.razao(f1[k], t1[k]), s0 = f0 ? M.razao(f0[k], t0[k]) : null, d = dif(s1, s0);
    return celKpi({ rot: `${rot} ${deFoco(c.focoNome)}`, num: fmt.pct(s1), delta: d == null ? SEM : fmt.pp(d), cls: fmt.classeVar(d), antes: s0 == null ? null : `${fmt.pct(s0)} em ${ant}`,
      title: `${rot} ${deFoco(c.focoNome)} em ${nome(cat)} (todas as marcas da categoria no recorte). ${per}${s0 == null ? "" : ` · era ${fmt.pct(s0)} em ${perLY}`}.` }); };
  const p1 = M.precoKg(f1), p0 = f0 ? M.precoKg(f0) : null, dp = M.varP(p1, p0);
  // índice contra o principal concorrente: o maior de outro fabricante no recorte, ou o escolhido em "Concorrente de referência" (bloco de preço)
  const rivais = rivaisDe(B, c, mAtual), rival = rivais.includes(ui.crv) ? ui.crv : rivais[0] ?? null;
  const pr1 = rival ? M.precoKg(mAtual.get(rival)) : null, pr0 = rival ? M.precoKg(mAnt.get(rival)) : null;
  const i1 = M.indice(p1, pr1), i0 = M.indice(p0, pr0), di = dif(i1, i0);
  const tiles = h("div", { class: "tiles tiles6 kpis-vg" },
    celKpi({ rot: "Variação de volume do mercado total", num: v(vK), antes: t0 ? null : SEM, extra: peso == null ? null : ["Peso da categoria: ", h("b", {}, fmt.pct(peso)), " do mercado"],
      title: `Volume de ${nome(cat)} (todas as marcas) em ${per} contra ${perLY}. Peso da categoria = volume de ${nome(cat)} ÷ volume de todas as categorias de enlatados, na mesma região e período.` }),
    celKpi({ rot: `Variação de volume ${deFoco(c.focoNome)}`, num: v(vF), antes: f0 ? `${restoRot} ${v(vC)}` : SEM,
      title: `Volume de ${c.focoNome} em ${nome(cat)}, ${per} contra ${perLY}. ${restoRot} = categoria menos ${c.focoNome}${c.marcas ? " (inclui as outras marcas de Friboi)" : ""}.` }),
    cxShare("Share em volume", "kg"), cxShare("Share em valor", "val"),
    celKpi({ rot: `Preço ponderado ${deFoco(c.focoNome)}`, num: p1 == null ? "—" : `R$ ${fmt.num(p1, 2)}`, un: p1 == null ? "menos de 1 t" : "/kg", delta: !c.temLY ? SEM : dp == null ? null : fmt.varPct(dp), cls: "neutro",
      antes: p0 == null ? null : `R$ ${fmt.num(p0, 2)} em ${ant}`, title: `Preço ponderado de ${c.focoNome} = valor ÷ volume (R$/kg) no recorte. Sem leitura com menos de 1 t. Variação em cor neutra: alta de preço, por si só, não é melhora de desempenho.` }),
    celKpi({ rot: rival ? `Índice de preço vs. ${cap(rival)}` : "Índice de preço vs. concorrente", num: i1 == null ? "—" : fmt.num(i1, 0), un: rival ? `${cap(rival)} = 100` : "sem concorrente com 1 t",
      delta: di == null ? null : fmt.pts(di), cls: "neutro", antes: i0 == null ? null : `${fmt.num(i0, 0)} em ${ant}`,
      title: rival ? `Preço de ${c.focoNome} ÷ preço de ${rival} × 100. ${rival} é ${rival === rivais[0] ? "o maior concorrente em volume no recorte" : "o concorrente de referência escolhido no bloco de preço"}. Acima de 100 = ${c.focoNome} mais caro por kg.` : null }));

  // ---------- 2) share: três anos e 13 meses ----------
  const VV = { kg: "Volume", val: "Valor" }, btMed = () => botoes(VV, campo, x => setUI({ csm: x }));
  const comBotao = (sec, ...bt) => { sec.querySelector("header").append(...bt); return sec; };
  const larga = sec => { sec.classList.add("larga"); return sec; };
  const gAnos = div("grafico g-reg alto"), gShare = div("grafico g-reg alto"), gPreco = div("grafico g-reg alto"), gPromo = div("grafico g-reg"), gDN = div("grafico g-reg"), gDP = div("grafico g-reg");
  const top8 = comSel(8);
  // "Outros" do gráfico de anos: mesmas contas da última barra (acumulado do ano até o mês de corte), qualquer que seja o filtro Período
  const mesesYtd = mesesAno(ano, mm), mYtd = porMarca(mesesYtd), tYtd = tot({ ...G, meses: mesesYtd }), perYtd = fmt.rotPeriodo("YTD", mesesYtd);
  const fora = [...mYtd].filter(([m, a]) => !top8.includes(m) && (a[campo] ?? 0) > 0).sort((x, y) => y[1][campo] - x[1][campo]).map(x => x[0]);
  const shFora = M.razao(fora.reduce((s, m) => s + mYtd.get(m)[campo], 0), tYtd[campo]);
  const cAnos = comBotao(cartao([`Share ${rotMed} por marca (%)${anos.length > 1 ? ` — ${anos.length} anos` : ""}`, tag(), seloPer("ytd", est.f.modo)], mm > 1 ? `jan–${fmt.mes(c.corte).slice(0, 3)} de cada ano` : `${fmt.mes(c.corte).slice(0, 3)} de cada ano`, gAnos,
    fora.length ? h("p", { class: "nota", title: fora.join(", ") }, h("b", {}, "Outros"), ` (${fmt.pct(shFora)} em ${perYtd}) = ${fora.slice(0, 10).join(", ")}${fora.length > 10 ? ` e mais ${fora.length - 10}` : ""}.`) : null), btMed());

  // 13 meses: quem aparece (as maiores, só Friboi, só concorrentes ou escolha manual), total Friboi liga/desliga e uma marca em destaque
  const manS = lista("css", todas), visS = manS.length ? "m" : ["f", "c"].includes(ui.csv) ? ui.csv : "";
  const nomesS = visS === "m" ? todas.filter(m => manS.includes(m)) : visS === "f" ? todas.filter(propria).slice(0, N_MANUAL) : visS === "c" ? todas.filter(m => !propria(m)).slice(0, 7) : comSel(6);
  const totalS = est.f.marca.length !== 1 && visS !== "c" && ui.cst !== "0";
  const destS = nomesS.includes(ui.csd) ? ui.csd : "", emDest = destS ? [destS] : sel.filter(m => nomesS.includes(m));
  const cShare = comBotao(cartao([`Share ${rotMed} por marca (%) — ${n13} meses`, tag(), seloPer("13m")], `% da categoria · rótulo no primeiro e no último mês`,
    ctl(botoes({ "": "Principais", f: "Só marcas Friboi", c: "Só concorrentes" }, visS === "m" ? "__" : visS, x => setUI({ csv: x, css: "" })),
      escolher("css", "Escolher marcas", grupos(todas), manS, corMarca, m => setUI({ css: alternar(manS, m), csv: "" })),
      est.f.marca.length !== 1 && visS !== "c" ? marcarCx(rotFoco, totalS, x => setUI({ cst: x ? "" : "0" }), c.corFoco) : null,
      h("span", { class: "rot" }, "Destacar"), seletor({ "": sel.length ? "Marca do filtro" : "Nenhuma", ...Object.fromEntries(nomesS.map(m => [m, m])) }, destS, x => setUI({ csd: x }), "Marca em destaque")),
    gShare), btMed());

  // ---------- 3) preço por marca: 13 meses, em R$/kg ou em índice (categoria = 100), com filtro de gramatura ----------
  const grams = gramaturas(B, G), gram = grams.includes(ui.cge) ? ui.cge : "";
  const Gp = gram ? { ...G, embs: new Set([gram]) } : G;
  const mP = gram ? porMarca(c.meses, Gp) : mAtual;
  const candP = [...mP].filter(([, a]) => a.kg > 0).sort((a, b) => b[1].kg - a[1].kg).map(x => x[0]);
  const manP = lista("cps", candP), nomesP = manP.length ? candP.filter(m => manP.includes(m)) : [...new Set([...candP.slice(0, 4), ...sel.filter(m => candP.includes(m))])];
  const idxP = ui.cpi === "ix", totalP = est.f.marca.length !== 1 && ui.cpt === "1";
  const notaVol = h("p", { class: "nota" });
  const cPreco = larga(cartao([`Evolução do preço ponderado por marca (${idxP ? "índice, categoria = 100" : "R$/kg"})`, tag(gram ? ` ${gram}` : ""), seloPer("13m")], `${n13} meses · ${gram ? `só ${gram}` : "todas as gramaturas somadas"}`,
    ctl(botoes({ rs: "R$/kg", ix: "Índice (categoria = 100)" }, idxP ? "ix" : "rs", x => setUI({ cpi: x })),
      escolher("cps", "Escolher marcas", grupos(candP), manP, corMarca, m => setUI({ cps: alternar(manP, m) })),
      manP.length ? voltar("cps") : h("span", { class: "rot" }, "padrão: as 4 maiores em volume"),
      est.f.marca.length !== 1 ? marcarCx(rotFoco, totalP, x => setUI({ cpt: x ? "1" : "" }), c.corFoco) : null,
      ...seletorGram(grams, gram, setUI)),
    gPreco, notaVol));

  // ---------- 4) promoção por marca ----------
  const manM = lista("cms", todasKg), nomesM = manM.length ? todasKg.filter(m => manM.includes(m)) : comSel(8, todasKg.filter(m => marcas.includes(m)));
  const pctPromo = a => (a?.kg ? (a.kgp / a.kg) * 100 : null);
  const ponto = m => { const p = h("i", { class: "ponto" }); p.style.background = corMarca(m); return p; };
  const tabPromo = c.temLY ? h("table", { class: "mix-var" },
    h("thead", {}, h("tr", {}, h("th", {}, "Marca"), h("th", {}, "Var. p.p."))),
    h("tbody", {}, ...nomesM.map(m => { const d = dif(pctPromo(mAtual.get(m)), pctPromo(mAnt.get(m))); return h("tr", {}, h("td", { class: "txt" }, ponto(m), m), h("td", { class: fmt.classeVar(d) ? "neutro-var" : null }, d == null ? "—" : fmt.pp(d).replace(" p.p.", ""))); }))) : null;
  const cPromo = larga(cartao(["Volume em promoção por marca (% do volume)", tag()], c.temLY ? `${per} vs. ${perLY} · ao lado, variação da participação promocional em p.p.` : per,
    ctl(escolher("cms", "Escolher marcas", grupos(todasKg), manM, corMarca, m => setUI({ cms: alternar(manM, m) })), manM.length ? voltar("cms") : null),
    h("div", { class: "mix-par empilha" }, h("div", { class: "mix-g" }, gPromo), tabPromo)));

  // ---------- 5) distribuição: resumo do mês e 13 meses, entre marcas (na região do filtro) ou entre regionais (uma marca) ----------
  const regsD = ["T.BR", ...M.REGIOES.filter(r => B.idx.mercado.has(r))];
  const temDist = (m, reg) => meses13.some(p => M.distMarca(B, reg, p, m, cat));
  const candD = todasKg.filter(m => temDist(m, c.mercado)), candDR = todasKg.filter(m => regsD.some(r => temDist(m, r)));
  const porReg = ui.cdv === "r" && candDR.length > 0;
  const manD = lista("cds", candD), marcasD = manD.length ? candD.filter(m => manD.includes(m)) : comSel(6, todasKg.filter(m => marcas.includes(m))).filter(m => candD.includes(m));
  const marcaR = candDR.includes(ui.cdb) ? ui.cdb : sel.find(m => candDR.includes(m)) ?? candDR.find(m => c.focoMarcas.has(m)) ?? candDR[0];
  const regsR = porReg ? regsD.filter(r => temDist(marcaR, r)) : [];
  const nReg = r => (r === "T.BR" ? "Total Brasil" : fmt.regiao(r)), corReg = r => COR_REG[regsD.indexOf(r) % COR_REG.length];
  // linhas da comparação: marcas na região do filtro, ou regionais para a marca escolhida
  const linD = porReg ? regsR.map(r => ({ rot: nReg(r), cor: corReg(r), d: p => M.distMarca(B, r, p, marcaR, cat), sel: r === c.mercado, forte: r === "T.BR" }))
    : marcasD.map(m => ({ rot: m, cor: corMarca(m), d: p => M.distMarca(B, c.mercado, p, m, cat), sel: sel.includes(m) }));
  const mesD = c.corte, mesD0 = M.anoAnt(c.corte), pts = x => (x == null ? "—" : fmt.num(x, 1));
  const ppCel = d => h("td", { class: "var " + fmt.classeVar(d) }, d == null ? "—" : fmt.pp(d).replace(" p.p.", ""));
  const tabDist = h("table", { class: "det simples resumo maior" },
    h("thead", {}, h("tr", {}, ...[porReg ? "Regional" : "Marca", `DN ${fmt.mes(mesD)}`, `DN ${fmt.mes(mesD0)}`, "Var. DN (p.p.)", `DP ${fmt.mes(mesD)}`, `DP ${fmt.mes(mesD0)}`, "Var. DP (p.p.)"].map((t, i) => h("th", { class: i ? null : "txt" }, t)))),
    h("tbody", {}, ...linD.map(l => { const d1 = l.d(mesD), d0 = l.d(mesD0), pt = h("i", { class: "ponto" }); pt.style.background = l.cor;
      return h("tr", { class: l.sel ? "sel" : null }, h("td", { class: "txt" }, pt, l.rot), h("td", {}, pts(d1?.dn)), h("td", {}, pts(d0?.dn)), ppCel(dif(d1?.dn, d0?.dn)), h("td", {}, pts(d1?.dp)), h("td", {}, pts(d0?.dp)), ppCel(dif(d1?.dp, d0?.dp))); })));
  const notaExc = M.notaExcluidos(B, porReg ? [marcaR] : marcasD, cat);
  const ondeD = porReg ? marcaR : fmt.regiao(c.mercado), tagD = () => (porReg ? rec(marcaR, nome(cat)) : tag());
  const cDistRes = larga(cartao([`Distribuição por ${porReg ? "regional" : "marca"} — resumo`, tagD(), seloPer("mes", est.f.modo)], `mês de ${fmt.mes(mesD)} vs. ${fmt.mes(mesD0)}`,
    ctl(h("span", { class: "rot" }, "Comparar"), botoes({ "": `Marcas em ${fmt.regiao(c.mercado)}`, r: "Regionais de uma marca" }, porReg ? "r" : "", x => setUI({ cdv: x })),
      ...(porReg ? [seletor(Object.fromEntries(candDR.map(m => [m, m])), marcaR, x => setUI({ cdb: x }), "Marca")]
        : [escolher("cds", "Escolher marcas", grupos(candD), manD, corMarca, m => setUI({ cds: alternar(manD, m) })), manD.length ? voltar("cds") : null])),
    h("div", { class: "sub solta" }, `A escolha vale para a tabela e para os dois gráficos abaixo. Distribuição é sempre a do mês (não se soma nem se tira média): a tabela compara ${fmt.mes(mesD)} com ${fmt.mes(mesD0)}.`),
    linD.length ? h("div", { class: "tabela-wrap alta", "data-cols": "Categorias distribuição" }, tabDist) : h("p", { class: "vazio" }, "Sem distribuição por marca neste recorte."),
    h("p", { class: "nota" }, "DN e DP vêm do export por marca × categoria: existem para Brasil e para cada regional, por marca; não há leitura por canal, embalagem, item nem para o total do fabricante."),
    notaExc ? h("p", { class: "nota" }, notaExc) : null));
  const cDist = [["dn", gDN, `Distribuição numérica (DN) por ${porReg ? "regional" : "marca"}`, "DN — Em quantas lojas estamos presentes?", "% das lojas que têm a marca"],
    ["dp", gDP, `Distribuição ponderada (DP) por ${porReg ? "regional" : "marca"}`, "DP — Qual é o peso das lojas em que estamos presentes nas vendas da categoria?", "% das vendas da categoria feitas pelas lojas que têm a marca"]]
    .map(([, g, tit, pergunta, def]) => h("section", { class: "cartao bloco" }, h("header", {}, h("h2", {}, tit, tagD(), seloPer("13m"))), h("p", { class: "pergunta" }, pergunta),
      h("div", { class: "sub solta" }, `${ondeD} · ${def} · ${fmt.mes(meses13[0])} a ${fmt.mes(meses13.at(-1))}`), g));

  const prc = blocoPreco(B, est.f, cat, ui, setUI);
  raiz.replaceChildren(
    h("div", { class: "barra-topo" }, botoes(Object.fromEntries(segs.map(s => [s, nome(s)])), cat, x => setUI({ cat: x })),
      h("span", { class: "sub" }, `${fmt.regiao(c.mercado)} · ${per}${sel.length ? ` · em destaque: ${sel.join(", ")} (share sobre a categoria inteira)` : ""}`), irItens),
    tiles,
    h("div", { class: "grade2" }, cAnos, cShare, cPreco, cPromo, cDistRes, ...cDist),
    ...prc.els,
    tabelaRegioes(B, c, cat, nome(cat), per),
  );
  prc.desenhar();

  // ---------- gráficos ----------
  // share mês a mês: a janela de 13 meses e, para a dica, o mês anterior e o mesmo mês do ano anterior de cada ponto
  const mesesExt = [...new Set(meses13.flatMap(p => [p, M.deslocar(p, -1), M.anoAnt(p)]))].filter(p => B.idx.periodo.has(p));
  const porMesMarca = M.agregar(B, { ...G, meses: mesesExt }, (r, i) => `${pMes(r)}|${pm(r, i)}`);
  const totMes = M.agregar(B, { ...G, meses: mesesExt }, pMes), focMes = M.agregar(B, { ...c.foco, meses: mesesExt }, pMes);
  const sh = (a, p) => (totMes.has(p) ? M.razao(a?.[campo] ?? 0, totMes.get(p)[campo]) : null);
  const seriesS = [
    ...(totalS ? [{ nome: rotFoco, cor: c.corFoco, largura: emDest.length ? 2.5 : 4, area: !emDest.length, opacidade: emDest.length ? 0.4 : 1, em: p => sh(focMes.get(p), p) }] : []),
    ...nomesS.map(m => ({ nome: m, cor: corMarca(m), largura: emDest.includes(m) ? 4.5 : 2, opacidade: emDest.length && !emDest.includes(m) ? 0.3 : 1, em: p => sh(porMesMarca.get(`${p}|${m}`), p) })),
  ].map(s => ({ ...s, dados: meses13.map(s.em) }));
  const vsS = (a, b) => (a == null || b == null ? "—" : fmt.pp(a - b));
  linhas(gShare, meses13.map(fmt.mes), seriesS, x => fmt.num(x, 1), { un: "%", unEixo: "%", rotulosDe: () => false,
    dica: ps => { const p = meses13[ps[0].dataIndex], pa = M.deslocar(p, -1), py = M.anoAnt(p);
      return `<b>${fmt.mes(p)}</b> <span style="color:#8792A5">· vs. ${fmt.mes(pa)} · vs. ${fmt.mes(py)}</span>` + ps.map(x => { const s = seriesS[x.seriesIndex], a = s.em(p);
        return a == null ? "" : `<br>${x.marker}${s.nome}: <b>${fmt.pct(a)}</b> <span style="color:#566074">· ${vsS(a, s.em(pa))} · ${vsS(a, s.em(py))}</span>`; }).join(""); } });

  // share acumulado do ano, três anos: uma barra por ano, cada pedaço na cor da marca; o que não está na lista vira "Outros" e a barra fecha em 100%
  {
    const porAno = anos.map(a => ({ a, m: porMarca(mesesAno(a, mm)), t: tot({ ...G, meses: mesesAno(a, mm) }), f: tot({ ...c.foco, meses: mesesAno(a, mm) }) }));
    const val = (x, m) => M.razao(x.m.get(m)?.[campo] ?? 0, x.t[campo]) ?? 0, resto = x => Math.max(0, 100 - top8.reduce((a, m) => a + val(x, m), 0));
    const nomesY = [...top8, ...(porAno.some(x => resto(x) > 0.05) ? ["OUTROS"] : [])], corY = k => (k === "OUTROS" ? COR.neutro : corMarca(k));
    const de = (x, k) => (k === "OUTROS" ? resto(x) : val(x, k));
    // tabela do "ver em tabela": ano anterior × ano atual por marca, com o total do foco em destaque
    const xa = porAno.at(-1), xb = porAno.length > 1 ? porAno.at(-2) : null, aa = x => `Share YTD ${String(x.a).slice(2)}`;
    const lin = (rot, s1, s0, destaque) => ({ destaque, cels: [rot, s0 == null ? "—" : fmt.pct(s0), fmt.pct(s1), s0 == null ? "—" : fmt.pp(s1 - s0)] });
    const tabela = { cab: ["Marca", xb ? aa(xb) : "Share anterior", aa(xa), "Var. share (p.p.)"],
      linhas: [lin(`${c.focoNome} (total)`, M.razao(xa.f[campo], xa.t[campo]), xb ? M.razao(xb.f[campo], xb.t[campo]) : null, true), ...nomesY.map(k => lin(k === "OUTROS" ? "Outros" : k, de(xa, k), xb ? de(xb, k) : null, false))] };
    grafico(gAnos, {
      _exp: { tabela },
      grid: { left: 4, right: 4, top: 52, bottom: 24 },
      legend: { top: 0, itemWidth: 11, itemHeight: 11, itemGap: 12, textStyle: { fontSize: 12.5 }, formatter: k => (k === "OUTROS" ? "Outros" : k) },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: x => fmt.pct(x) },
      xAxis: { type: "category", data: porAno.map(x => `YTD ${String(x.a).slice(2)}`), axisTick: { show: false }, axisLabel: { fontSize: 13.5, fontWeight: 600, interval: 0 } },
      yAxis: { type: "value", show: false, max: 100 },
      series: nomesY.map(k => ({
        name: k, type: "bar", stack: "s", barWidth: "72%", itemStyle: { color: corY(k), borderColor: "#fff", borderWidth: 1 },
        // fatia pequena: rótulo menor com o nome da marca some; abaixo de 3% só na legenda, na dica e na tabela
        data: porAno.map(x => { const p = de(x, k); return { value: p, label: { fontSize: p < 4 ? 11 : p < 8 ? 12.5 : 14 } }; }),
        label: { show: true, fontWeight: 600, color: textoSobre(corY(k)), formatter: p => (p.value >= 3 ? fmt.pct(p.value) : "") },
        labelLayout: { hideOverlap: true },
      })),
    });
  }

  // preço mês a mês por marca
  {
    const mm13 = M.agregar(B, { ...Gp, meses: meses13 }, (r, i) => `${pMes(r)}|${pm(r, i)}`), tm13 = M.agregar(B, { ...Gp, meses: meses13 }, pMes);
    const fm13 = M.agregar(B, { ...c.foco, embs: Gp.embs, meses: meses13 }, pMes);
    const valor = (a, p) => { const x = M.precoKg(a); return idxP ? M.indice(x, M.precoKg(tm13.get(p))) : x; };
    const series = [
      ...(totalP ? [{ nome: rotFoco, cor: c.corFoco, largura: 3.5, ag: p => fm13.get(p) }] : []),
      ...nomesP.map(m => ({ nome: m, cor: corMarca(m), largura: sel.includes(m) ? 4 : 2.4, opacidade: sel.length && !sel.includes(m) ? 0.35 : 1, ag: p => mm13.get(`${p}|${m}`) })),
      { nome: idxP ? "Categoria = 100" : "Categoria (todas as marcas)", cor: COR.mercado, tracejado: true, semPontos: true, ag: p => tm13.get(p) },
    ].map(s => ({ ...s, dados: meses13.map(p => valor(s.ag(p), p)) }));
    // mês com venda, mas com menos de 1 t: sem preço (fica em branco na linha e é listado abaixo)
    const poucos = series.map(s => [s.nome, meses13.filter(p => { const a = s.ag(p); return a && a.kg > 0 && a.kg < 1000; })]).filter(x => x[1].length);
    notaVol.replaceChildren(h("b", {}, "Volume insuficiente"), poucos.length ? ` (menos de 1 t no mês, sem preço): ${poucos.map(([n, ms]) => `${n} — ${ms.map(fmt.mes).join(", ")}`).join("; ")}.` : ": nenhum mês das marcas mostradas ficou abaixo de 1 t.");
    const f2 = x => (idxP ? fmt.num(x, 0) : "R$ " + fmt.num(x, 2));
    linhas(gPreco, meses13.map(fmt.mes), series.filter(s => s.dados.some(x => x != null)), x => fmt.num(x, idxP ? 0 : 2), { un: idxP ? "" : " R$/kg", rotulosDe: () => false,
      dica: ps => { const p = meses13[ps[0].dataIndex];
        return `<b>${fmt.mes(p)}</b>` + series.map(s => { const a = s.ag(p), x = valor(a, p), mk = `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${s.cor};margin-right:6px"></span>`;
          return `<br>${mk}${s.nome}: ` + (x != null ? `<b>${f2(x)}</b>` : `<span style="color:#8792A5">${a && a.kg > 0 ? "menos de 1 t (sem preço)" : "sem venda"}</span>`); }).join(""); } });
  }

  // promoção: duas barras por marca, identificadas pelo período
  agrupadas(gPromo, nomesM, [
    ...(c.temLY ? [{ nome: perLY, cor: COR.anoAnt, dados: nomesM.map(m => pctPromo(mAnt.get(m))) }] : []),
    { nome: fmt.periodo(c.meses), cor: COR.anoAtual, dados: nomesM.map(m => pctPromo(mAtual.get(m))) },
  ], x => fmt.num(x, 1), { rotacao: nomesM.length > 8 || (innerWidth < 700 && nomesM.length > 3) ? 30 : 0, un: "%", unEixo: "%", fonte: 14, vertical: false });

  // DN e DP: 13 meses
  for (const [el, k] of [[gDN, "dn"], [gDP, "dp"]]) {
    const series = linD.map(l => ({ nome: l.rot, cor: l.cor, largura: l.sel || l.forte ? 3.5 : 2, tracejado: !!l.forte && !l.sel, dados: meses13.map(p => l.d(p)?.[k] ?? null) })).filter(s => s.dados.some(x => x != null));
    linhas(el, meses13.map(fmt.mes), series, x => fmt.num(x, 0), { zero: true, un: " pts", rotulosDe: () => false });
  }
}

/** Categoria em Brasil e nas 7 regionais: peso da regional, crescimento do mercado regional, share do foco e as 3 maiores marcas com share volume e variação em p.p. */
function tabelaRegioes(B, c, cat, nomeCat, per) {
  const regs = M.REGIOES.filter(r => B.idx.mercado.has(r)), todos = ["T.BR", ...regs];
  const G = { ...c.cat, mercados: todos }, Gf = { ...c.foco, mercados: todos }, porReg = r => B.dims.mercado[B.mercado[r]], chRM = (r, i) => `${porReg(r)}|${B.dims.marca[B.itemMarca[i]]}`;
  const ly = (Gx, ch) => (c.temLY ? M.agregar(B, { ...Gx, meses: c.mesesLY }, ch) : new Map());
  const t1 = M.agregar(B, G, porReg), m1 = M.agregar(B, G, chRM), fo1 = M.agregar(B, Gf, porReg);
  const t0 = ly(G, porReg), m0 = ly(G, chRM), fo0 = ly(Gf, porReg);
  const soma7 = regs.reduce((a, r) => a + (t1.get(r)?.kg ?? 0), 0); // peso da região: sobre a soma das 7 regionais, nunca sobre o Brasil (que inclui o Norte)
  // texto na cor da marca; cor clara (amarelo da Bordon) é escurecida para dar leitura sobre branco
  const corTexto = m => { const n = parseInt(corMarca(m).slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, l = 0.299 * r + 0.587 * g + 0.114 * b, k = l > 165 ? 0.72 : 1;
    return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`; };
  const celVar = (d, un) => h("td", { class: "var " + fmt.classeVar(d) }, d == null ? "—" : un === "%" ? fmt.varPct(d) : fmt.pp(d).replace(" p.p.", ""));
  const linha = reg => {
    const tot = t1.get(reg), tot0 = t0.get(reg);
    if (!tot || tot.kg <= 0) return null;
    const marcas = [...m1].filter(([k, a]) => k.startsWith(reg + "|") && a.kg > 0).map(([k, a]) => ({ m: k.slice(reg.length + 1), a })).sort((x, y) => y.a.kg - x.a.kg).slice(0, 3);
    const cels = [0, 1, 2].flatMap(i => {
      const x = marcas[i];
      if (!x) return [h("td", { class: "marca" }, "—"), h("td", {}, "—"), h("td", {}, "—")];
      const s1 = M.razao(x.a.kg, tot.kg), a0 = m0.get(`${reg}|${x.m}`), s0 = tot0?.kg > 0 ? M.razao(a0?.kg ?? 0, tot0.kg) : null;
      return [h("td", { class: "marca", style: `color:${corTexto(x.m)}` }, x.m), h("td", {}, fmt.pct(s1)), celVar(dif(s1, s0))];
    });
    const sf1 = M.razao(fo1.get(reg)?.kg ?? 0, tot.kg), sf0 = tot0?.kg > 0 ? M.razao(fo0.get(reg)?.kg ?? 0, tot0.kg) : null;
    return h("tr", { class: reg === "T.BR" ? "brasil" : reg === c.mercado ? "sel" : null }, h("th", { scope: "row" }, reg === "T.BR" ? "Total Brasil" : fmt.regiao(reg)),
      h("td", { title: reg === "T.BR" ? "O Brasil inclui o Norte, que não é lido por região: o peso é calculado sobre a soma das 7 regionais." : null }, reg === "T.BR" ? "—" : fmt.pct(M.razao(tot.kg, soma7))),
      celVar(tot0?.kg > 0 ? M.varP(tot.kg, tot0.kg) : null, "%"), h("td", { class: "foco" }, fmt.pct(sf1)), celVar(dif(sf1, sf0)), ...cels);
  };
  const cab = ["Região", "Peso da regional", "Cresc. mercado", `Share ${c.focoNome}`, "Var. p.p.", ...[1, 2, 3].flatMap(i => [`Marca ${i}`, "Share", "Var. p.p."])];
  return h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, "Brasil e regiões", rec(nomeCat)), h("span", { class: "sub" }, `${per}${c.temLY ? ` vs. ${fmt.periodo(c.mesesLY)}` : ""} · share volume`)),
    h("div", { class: "tabela-wrap alta" }, h("table", { class: "cat-reg com-foco" },
      h("thead", {}, h("tr", {}, ...cab.map(t => h("th", {}, t)))),
      h("tbody", {}, ...todos.map(linha).filter(Boolean)))),
    h("p", { class: "nota" }, `Peso da regional = participação no volume da categoria, sobre a soma das 7 regionais. Cresc. mercado = variação do volume da categoria na regional (todas as marcas). Share ${c.focoNome} = total do foco na regional. Marcas 1 a 3 = as três maiores em volume em cada regional.`));
}
