// Aba Concorrência (doc 02 §4): cenário dos concorrentes — evolução de share, onde avançam, preço e promoção.
// Índice de preço: Friboi = 100, sempre.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corFab, corMarca, COR } from "../cores.js";
import { h, cartao, div, grafico, botoes, rec, recorteDe } from "../ui.js";
import { agrupadas } from "../graficos.js";
import { ORDEM_SEG, janela13 } from "./categorias.js";

const COR_ANOS = ["#BFBFBF", COR.anoAnt, COR.anoAtual];

/** Decomposição do Δ valor (doc 03 §4): volume = (Σkg1 − Σkg0) × p0 total; preço = Σs (p1s − p0s) × kg1s; mix = resto. */
export function decompor(seg1, seg0) {
  const tot = m => [...m.values()].reduce((s, a) => ({ kg: s.kg + a.kg, val: s.val + a.val }), { kg: 0, val: 0 });
  const t1 = tot(seg1), t0 = tot(seg0);
  if (t0.kg <= 0 || t1.kg <= 0) return null;
  const volume = (t1.kg - t0.kg) * (t0.val / t0.kg);
  let preco = 0;
  for (const [s, a1] of seg1) { const a0 = seg0.get(s); if (a0?.kg > 0 && a1.kg > 0) preco += (a1.val / a1.kg - a0.val / a0.kg) * a1.kg; }
  return { v0: t0.val, v1: t1.val, volume, preco, mix: t1.val - t0.val - volume - preco };
}

const corDelta = d => {
  if (d == null) return "transparent";
  const a = Math.min(Math.abs(d) / 3, 1) * 0.55 + 0.05;
  return d > 0 ? `rgba(46,139,87,${a})` : d < 0 ? `rgba(192,57,43,${a})` : "transparent";
};
const textoSobre = cor => (cor === "#FFC000" ? "#1D2433" : "#fff");

export function renderConcorrencia(raiz, B, est, setUI, setF) {
  const c = M.contexto(B, { ...est.f, marca: [], item: "" });
  const nome = s => B.meta.segmentos?.[s] ?? s;
  const campo = c.campo, rotMed = campo === "val" ? "valor" : "volume";
  const cats = ORDEM_SEG.filter(s => B.dims.seg.includes(s) && (!c.segs || c.segs.has(s)));
  const regioes = M.REGIOES.filter(r => B.idx.mercado.has(r));
  // filtro Canal (21/12/2026): com canal, formato, UF ou RM da regional escolhidos, os números vêm do export de abertura (marca × categoria; sem item nem embalagem).
  // Cada chave tem as duas formas: n(linha, item) para a base normal e a(marca, categoria, mês) para a abertura.
  const canal = (est.f.canal ?? []).filter(n => B.ab?.mercados[n]?.pai === c.mercado), emCanal = canal.length > 0;
  const rotCanal = canal.map(n => B.ab.mercados[n].rot).join(" + ");
  const porFab = { n: (r, i) => B.dims.fab[B.itemFab[i]], a: m => B.marcaFab.get(m) ?? "OUTROS" }, porSeg = { n: (r, i) => B.dims.seg[B.itemSeg[i]], a: (m, sg) => sg },
    porMes = { n: r => B.dims.periodo[B.periodo[r]], a: (m, sg, p) => p }, porReg = { n: r => B.dims.mercado[B.mercado[r]], a: () => c.mercado };
  const junta = (...ks) => ({ n: (r, i) => ks.map(k => k.n(r, i)).join("|"), a: (m, sg, p) => ks.map(k => k.a(m, sg, p)).join("|") });
  const agr = (Gx, k) => (emCanal ? M.agregarAb(B, canal, Gx, k?.a) : M.agregar(B, Gx, k?.n));
  const onde = fmt.regiao(c.mercado) + (emCanal ? ` · ${rotCanal}` : "");
  const per = `${onde} · ${fmt.rotPeriodo(est.f.modo, c.meses)}`;
  const G = { ...c.base, marcas: null }, LY = Gx => ({ ...Gx, meses: c.mesesLY });
  const sh = (a, t, k = campo) => M.razao(a?.[k] ?? 0, t?.[k] ?? 0);
  const dif = (x, y) => (x != null && y != null ? x - y : null);

  // ---------- placar dos concorrentes ----------
  const f1 = agr(G, porFab), t1 = M.total(agr(G));
  const f0 = c.temLY ? agr(LY(G), porFab) : new Map(), t0 = c.temLY ? M.total(agr(LY(G))) : null;
  // concorrentes = os 3 maiores fabricantes em volume no recorte, fora Friboi (a lista não é fixa: o 2º e o 3º mudam de regional para regional)
  const rivais = [...f1].filter(([f, a]) => f !== "FRIBOI" && f !== "OUTROS" && a.kg > 0).sort((x, y) => y[1].kg - x[1].kg).slice(0, 3).map(x => x[0]);
  const fabs = [...(B.dims.fab.includes("FRIBOI") ? ["FRIBOI"] : []), ...rivais];
  const tile = (rot, a1, a0) => {
    const s1 = sh(a1, t1), d = t0 ? dif(s1, sh(a0, t0)) : null;
    return h("div", { class: "tile" }, h("div", { class: "tile-rot" }, `Share ${rotMed} ${rot}`), h("div", { class: "tile-num" }, fmt.pct(s1)),
      d == null ? h("span", { class: "chip" }, "sem base do ano anterior") : h("span", { class: "chip " + fmt.classeVar(d) }, `${fmt.pp(d)} vs ano passado`));
  };
  const menos = (t, a) => (t && a ? { kg: t.kg - a.kg, val: t.val - a.val } : null);
  // faixa de indicadores (23/12/2026): o total dos concorrentes vem primeiro, na célula em destaque; depois os três maiores
  const tiles = h("div", { class: "tiles" }, tile("de todos os concorrentes", menos(t1, f1.get("FRIBOI") ?? { kg: 0, val: 0 }), menos(t0, f0.get("FRIBOI") ?? { kg: 0, val: 0 })),
    ...rivais.slice(0, 3).map(f => tile(f[0] + f.slice(1).toLowerCase(), f1.get(f), f0.get(f))));

  // ---------- share mensal dos concorrentes ----------
  const meses = janela13(B, c.corte), gMes = div("grafico g-alta"), gYtd = div("grafico g-alta");

  // ---------- onde avançam: categoria e região ----------
  const celula = (a1, a0, k1, k0) => {
    const s1 = sh(a1, k1), d = k0 ? dif(s1, sh(a0, k0)) : null;
    const tem = s1 != null && (a1?.[campo] > 0 || a0?.[campo] > 0);
    const td = h("td", {}, tem ? h("b", {}, fmt.pct(s1)) : "—", tem && d != null ? h("small", {}, fmt.pp(d)) : null);
    td.style.background = corDelta(tem ? d : null);
    return td;
  };
  // colunas: fabricantes concorrentes ou as maiores marcas concorrentes do recorte
  const porMarcaK = { n: (r, i) => B.dims.marca[B.itemMarca[i]], a: m => m };
  const nivel = est.ui.cng === "marca" ? "marca" : "fab", porCol = nivel === "marca" ? porMarcaK : porFab, corCol = nivel === "marca" ? corMarca : corFab;
  const marcasRiv = [...agr(G, porMarcaK)].filter(([m, a]) => B.marcaFab.get(m) !== "FRIBOI" && a[campo] > 0).sort((a, b) => b[1][campo] - a[1][campo]).slice(0, 6).map(x => x[0]);
  const cols = nivel === "marca" ? marcasRiv : rivais;
  const btNivel = () => botoes({ fab: "Fabricante", marca: "Marca" }, nivel, v => setUI({ cng: v }));
  // linha que abre: clique no nome mostra, logo abaixo, a mesma leitura na outra dimensão (categoria → regiões; região → categorias)
  const matriz = (rotLinha, linhas, cel, aberta, uiK, rotSub) => h("table", { class: "matriz abre" },
    h("thead", {}, h("tr", {}, h("th", {}, rotLinha), ...cols.map(f => h("th", {}, h("span", { class: "ponto", style: `background:${corCol(f)}` }), f)))),
    h("tbody", {}, ...linhas.flatMap(({ k, rot, sub }) => {
      const ab = sub && aberta === k;
      const nomeL = sub ? h("button", { type: "button", class: "abre-linha", "aria-expanded": String(!!ab), title: ab ? "Fechar" : `Abrir ${rot} ${rotSub}` }, h("i", {}, ab ? "▾" : "▸"), rot) : rot;
      if (sub) nomeL.addEventListener("click", () => setUI({ [uiK]: ab ? "" : k }));
      return [h("tr", { class: ab ? "aberta" : null }, h("th", { scope: "row" }, nomeL), ...cols.map(f => cel(f, k))),
        ...(ab ? sub.map(([k2, rot2, cel2]) => h("tr", { class: "sub" }, h("th", { scope: "row" }, rot2), ...cols.map(f => cel2(f, k2)))) : [])];
    })));
  const Gr = { ...G, mercados: regioes };
  const chCS = junta(porCol, porSeg), chCR = junta(porCol, porReg);
  const ch3c = junta(porCol, porReg, porSeg), chRS = junta(porReg, porSeg);
  const comLY = (Gx, ch) => [agr(Gx, ch), c.temLY ? agr(LY(Gx), ch) : null];
  const fs1 = agr(G, junta(porFab, porSeg));
  const [cs1, cs0] = comLY(G, chCS), [s1, s0] = comLY(G, porSeg);
  const [cr1, cr0] = comLY(Gr, chCR), [r1, r0] = comLY(Gr, porReg);
  const [x1, x0] = comLY(Gr, ch3c), [m1, m0] = comLY(Gr, chRS);
  const cel3 = (f, r, s) => celula(x1.get(`${f}|${r}|${s}`), x0?.get(`${f}|${r}|${s}`), m1.get(`${r}|${s}`), m0?.get(`${r}|${s}`));
  const catAb = cats.includes(est.ui.cxc) ? est.ui.cxc : "", regAb = regioes.includes(est.ui.cxr) ? est.ui.cxr : "";
  const matCat = matriz("Categoria", cats.map(s => ({ k: s, rot: nome(s), sub: emCanal ? null : regioes.map(r => [r, fmt.regiao(r), (f, r2) => cel3(f, r2, s)]) })),
    (f, s) => celula(cs1.get(`${f}|${s}`), cs0?.get(`${f}|${s}`), s1.get(s), s0?.get(s)), catAb, "cxc", "por região");
  // o que o Brasil tem a mais que a soma das 7 regionais (na prática, o Norte, que a NIQ não lê por região)
  const Gb = { ...G, mercados: ["T.BR"] }, FORA = "Fora das 7 regionais";
  const [b1, b0] = comLY(Gb, porCol), [bt1, bt0] = comLY(Gb, null);
  const somaReg = (mapa, pre) => regioes.reduce((t, r) => { const a = mapa?.get(pre + r); return a ? { kg: t.kg + a.kg, val: t.val + a.val } : t; }, { kg: 0, val: 0 });
  const resto = (br, reg) => (br ? { kg: Math.max(0, br.kg - reg.kg), val: Math.max(0, br.val - reg.val) } : null);
  const matReg = emCanal ? null : matriz("Região", [...regioes.map(r => ({ k: r, rot: fmt.regiao(r), sub: cats.length > 1 ? cats.map(s => [s, nome(s), (f, s2) => cel3(f, r, s2)]) : null })), { k: FORA, rot: FORA }], (f, r) => r === FORA
    ? celula(resto(b1.get(f), somaReg(cr1, f + "|")), resto(b0?.get(f), somaReg(cr0, f + "|")), resto(M.total(bt1), somaReg(r1, "")), r0 ? resto(M.total(bt0), somaReg(r0, "")) : null)
    : celula(cr1.get(`${f}|${r}`), cr0?.get(`${f}|${r}`), r1.get(r), r0?.get(r)), regAb, "cxr", "por categoria");

  // ---------- maiores avanços: concorrente × região × categoria ----------
  // gerente com regional escolhida vê só os avanços da regional dele; em Brasil, as 7
  const naRegiao = regioes.includes(c.mercado), regAv = naRegiao ? [c.mercado] : regioes;
  let tabAv = null, nAv = 0;
  const ORD_AV = { share: "Ordenar por Δ share (p.p.)", vol: "Ordenar por Δ volume (t)" }, ordAv = ORD_AV[est.ui.avo] ? est.ui.avo : "share";
  const perLY = c.temLY ? fmt.periodo(c.mesesLY) : "", perA = fmt.periodo(c.meses);
  if (c.temLY) {
    const ch3 = junta(porFab, porReg, porSeg), ch2 = junta(porReg, porSeg);
    const a1 = agr(Gr, ch3), a0 = agr(LY(Gr), ch3), k1 = agr(Gr, ch2), k0 = agr(LY(Gr), ch2);
    const linhas = [];
    for (const f of rivais) for (const r of regAv) for (const s of cats) {
      const x1 = a1.get(`${f}|${r}|${s}`), x0 = a0.get(`${f}|${r}|${s}`), m1 = k1.get(`${r}|${s}`), m0 = k0.get(`${r}|${s}`);
      const sh1 = sh(x1, m1), sh0 = sh(x0, m0), d = dif(sh1, sh0), kg1 = x1?.kg ?? 0, kg0 = x0?.kg ?? 0;
      // avanço = share maior que no ano anterior; corte de 1 t para não ordenar por célula sem volume
      if (d != null && d > 0 && kg1 >= 1000) linhas.push({ f, r, s, sh1, d, kg1, kg0, dkg: kg1 - kg0 });
    }
    nAv = linhas.length;
    linhas.sort(ordAv === "vol" ? (x, y) => y.dkg - x.dkg : (x, y) => y.d - x.d);
    const marcasDoFab = f => [...B.marcaFab].filter(([, fb]) => fb === f).map(([m]) => m);
    const abrir = l => setF({ aba: "itens", de: "concorrencia", mercado: l.r, seg: [l.s], marca: marcasDoFab(l.f), item: "" });
    const th = (t, k, dica) => h("th", { class: k < 3 ? "txt" : null, title: dica ?? null }, t);
    tabAv = h("table", { class: "det simples resumo avancos maior" },
      h("thead", {}, h("tr", {}, th("Concorrente", 0), naRegiao ? null : th("Região", 1), th("Categoria", 2),
        th(`Share ${rotMed} (%)`, 3, `Share do concorrente na região e categoria em ${perA}`),
        th("Δ share (p.p.)", 4, `Share em ${perA} menos share em ${perLY}`), th("Δ volume (t)", 5, `Toneladas em ${perA} menos toneladas em ${perLY}`), th("", 6))),
      h("tbody", {}, ...linhas.slice(0, 12).map(l => {
        const tr = h("tr", { class: "clicavel", tabindex: "0", role: "link", title: `Abrir os SKUs de ${l.f} em ${fmt.regiao(l.r)} · ${nome(l.s)}` },
          h("td", { class: "txt" }, h("span", { class: "ponto", style: `background:${corFab(l.f)}` }), l.f), naRegiao ? null : h("td", { class: "txt" }, fmt.regiao(l.r)), h("td", { class: "txt" }, nome(l.s)),
          h("td", {}, fmt.pct(l.sh1)), h("td", {}, h("span", { class: "chip " + fmt.classeVar(l.d) }, fmt.pp(l.d))),
          h("td", {}, h("span", { class: "chip " + fmt.classeVar(l.dkg) }, fmt.deltaMedida("kg", l.dkg))),
          h("td", { class: "ir" }, "ver SKUs →"));
        tr.addEventListener("click", () => abrir(l));
        tr.addEventListener("keydown", e => { if (e.key === "Enter") abrir(l); });
        return tr;
      })));
    if (!linhas.length) tabAv = h("p", { class: "vazio" }, "Nenhum concorrente com 1 t ou mais avançou em share no recorte.");
  }

  // ---------- preço e promoção ----------
  const gPromo = div("grafico");
  const catPromo = cats.includes(est.ui.cpc) ? est.ui.cpc : "";
  const btPromo = cats.length > 1 ? h("div", { class: "controles solta" }, botoes({ "": "Todas", ...Object.fromEntries(cats.map(s => [s, nome(s)])) }, catPromo, v => setUI({ cpc: v }))) : null;
  const fabSeg = fs1, fabTot = f1;
  const indice = (f, s) => M.indice(M.precoKg(s ? fabSeg.get(`${f}|${s}`) : fabTot.get(f)), M.precoKg(s ? fabSeg.get(`FRIBOI|${s}`) : fabTot.get("FRIBOI")));
  const linhasIdx = [...cats.map(s => ({ rot: nome(s), s })), ...(cats.length > 1 ? [{ rot: "Total", s: null }] : [])];
  // célula: índice em destaque e, embaixo, a distância para Friboi em %; fundo em tom neutro (quente = mais caro por kg, frio = mais barato), mais forte quanto maior a distância.
  // Sem verde/vermelho de propósito: preço mais alto ou mais baixo não é, por si só, melhor ou pior.
  const tomIdx = v => { const d = Math.min(Math.abs(v - 100), 40) / 40, a = (0.08 + d * 0.34).toFixed(2); return Math.abs(v - 100) < 0.5 ? "transparent" : v > 100 ? `rgba(230, 145, 56, ${a})` : `rgba(61, 133, 198, ${a})`; };
  const tabIdx = h("table", { class: "det simples maior idx-preco" },
    h("thead", {}, h("tr", {}, h("th", { class: "txt" }, "Categoria"), ...fabs.map(f => h("th", {}, h("span", { class: "ponto", style: `background:${corFab(f)}` }), f)))),
    h("tbody", {}, ...linhasIdx.map(l => h("tr", { class: l.s ? null : "total" }, h("td", { class: "txt" }, l.rot), ...fabs.map(f => {
      const v = indice(f, l.s), base = f === "FRIBOI";
      if (v == null) return h("td", { class: "vazia", title: "Menos de 1 t no recorte: sem preço" }, "—");
      const td = h("td", { class: base ? "base" : null }, h("b", {}, fmt.num(v, 0)), base ? h("small", {}, "base") : h("small", {}, Math.abs(v - 100) < 0.5 ? "igual" : `${fmt.varPct(v - 100)}`));
      if (!base) td.style.background = tomIdx(v);
      return td;
    })))));

  // ---------- de onde vem a variação de valor ----------
  let tabDec = null;
  if (c.temLY) {
    const segDe = Gx => [agr(Gx, porSeg), agr(LY(Gx), porSeg)];
    const marcasDe = f => new Set([...B.marcaFab].filter(([, fb]) => fb === f).map(([m]) => m));
    const linhas = [["Mercado", decompor(...segDe(c.cat))], ...fabs.map(f => [f, decompor(...segDe({ ...c.base, marcas: marcasDe(f) }))])].filter(l => l[1]);
    const mi1 = v => fmt.num(v / 1e6, 1), dmi = v => h("span", { class: fmt.classeVar(v / 1e6) }, fmt.sinal(v / 1e6, 1));
    tabDec = h("table", { class: "det simples maior" },
      h("thead", {}, h("tr", {}, ...["", "Valor ano passado", "Valor atual", "Variação", "Efeito volume", "Efeito preço", "Efeito mix"].map((t, i) => h("th", { class: i ? null : "txt" }, t)))),
      h("tbody", {}, ...linhas.map(([rot, d], i) => h("tr", { class: i ? null : "total" }, h("td", { class: "txt" }, rot), h("td", {}, mi1(d.v0)), h("td", {}, mi1(d.v1)),
        h("td", {}, h("b", {}, dmi(d.v1 - d.v0))), h("td", {}, dmi(d.volume)), h("td", {}, dmi(d.preco)), h("td", {}, dmi(d.mix))))));
  }

  const larga = (titulo, sub, ...corpo) => { const s = cartao(titulo, sub, ...corpo); s.classList.add("larga"); return s; };
  const comBotao = (sec, bt) => { sec.querySelector("header").append(bt); return sec; };
  const leitura = "Verde = share subiu · vermelho = caiu (p.p. vs ano passado)";
  const R = recorteDe(B, est.f), tag = () => rec(emCanal ? onde : R.reg, R.seg); // bloco que abre todas as regiões leva só a categoria
  const aviso = emCanal ? h("p", { class: "aviso" }, h("b", {}, `Recorte de canal: ${rotCanal}. `), "Todos os blocos mostram só esse recorte, pelo export de abertura (marca × categoria). A leitura por região não se aplica, e o link \"ver SKUs\" abre a regional inteira.") : null;
  raiz.replaceChildren(aviso ?? "", tiles, h("div", { class: "grade2" },
    larga(naRegiao ? ["Maiores avanços — concorrente × categoria", tag()] : ["Maiores avanços — concorrente × região × categoria", rec(R.seg)], `${fmt.rotPeriodo(est.f.modo, c.meses)}${c.temLY ? ` vs. ${perLY}` : ""} · ${nAv > 12 ? `12 maiores de ${nAv}` : `${nAv} ${nAv === 1 ? "avanço" : "avanços"}`} · clique na linha para abrir os SKUs`,
      c.temLY ? h("div", { class: "barra-topo" }, botoes(ORD_AV, ordAv, v => setUI({ avo: v }))) : null,
      tabAv ? h("div", { class: "tabela-wrap alta" }, tabAv) : h("p", { class: "vazio" }, "Sem base do ano anterior."),
      h("p", { class: "nota" }, "Avanço = share acima do mesmo período do ano anterior, com 1 t ou mais. Qualquer causa = [hipótese a validar com comercial/supply].")),
    larga([`Share ${rotMed} dos concorrentes (%)`, tag()], `${onde} · % da categoria`,
      h("div", { class: "par-graf inv2" },
        h("div", {}, h("h3", { class: "tit-graf" }, "Visão YTD", h("span", {}, `${+c.corte.slice(5) > 1 ? "jan–" : ""}${fmt.mes(c.corte).slice(0, 3)} de cada ano · variação em p.p. vs ano anterior`)), gYtd),
        h("div", {}, h("h3", { class: "tit-graf" }, "Visão Mensal", h("span", {}, meses.length ? fmt.mes(meses[0]) + " a " + fmt.mes(meses.at(-1)) : "")), gMes))),
    comBotao(cartao(["Onde avançam — por categoria", tag()], `${per} · share ${rotMed} (%) e variação em p.p.`, emCanal ? null : h("p", { class: "dica-abre" }, "Clique na seta da categoria para abrir por região."), h("div", { class: "tabela-wrap alta" }, matCat), h("p", { class: "nota" }, leitura)), btNivel()),
    emCanal ? null : comBotao(cartao(["Onde avançam — por região", rec(R.seg)], `${fmt.rotPeriodo(est.f.modo, c.meses)} · share ${rotMed} (%) e variação em p.p.`, cats.length > 1 ? h("p", { class: "dica-abre" }, "Clique na seta da região para abrir por categoria.") : null, h("div", { class: "tabela-wrap alta" }, matReg), h("p", { class: "nota" }, leitura + ` · "${FORA}" = Brasil menos a soma das regionais`)), btNivel()),
    cartao(["Índice de preço por fabricante · Friboi = 100", tag()], per, h("div", { class: "tabela-wrap" }, tabIdx),
      h("p", { class: "nota leg-idx" }, h("i", { class: "q" }), "mais caro por kg que Friboi", h("i", { class: "f" }), "mais barato · número pequeno = distância para Friboi · tom mais forte = distância maior")),
    cartao(["Volume em promoção por fabricante (% do volume do fabricante)", rec(emCanal ? onde : R.reg, catPromo ? nome(catPromo) : R.seg)], `${per} vs ano passado · ${catPromo ? nome(catPromo) : R.seg ?? "todas as categorias"}`, btPromo, gPromo),
    larga(["De onde vem a variação de valor (R$ mi)", tag()], `${per} vs ano passado`,
      tabDec ? h("div", { class: "tabela-wrap alta" }, tabDec) : h("p", { class: "vazio" }, "Sem base do ano anterior."),
      h("p", { class: "nota" }, "Volume + preço + mix = variação total."))));

  // gráfico: linhas com rótulo em caixa, só concorrentes (escala própria, sem Friboi achatando)
  const fm = agr({ ...G, meses }, junta(porMes, porFab)), tm = agr({ ...G, meses }, porMes);
  const serie = f => meses.map(p => { const t = tm.get(p); return t?.[campo] > 0 ? M.razao(fm.get(`${p}|${f}`)?.[campo] ?? 0, t[campo]) : null; });
  const estreito = gMes.clientWidth < 600;
  grafico(gMes, {
    _exp: { titulo: "13 meses" },
    grid: { left: 16, right: 24, top: 36, bottom: 26 },
    legend: { top: 0, textStyle: { fontSize: 12.5 } },
    tooltip: { trigger: "axis", valueFormatter: v => (v == null ? "—" : fmt.pct(v)) },
    xAxis: { type: "category", data: meses.map(fmt.mes), boundaryGap: true, axisTick: { show: false }, axisLabel: { fontSize: 12.5, interval: estreito ? 2 : 0 } },
    yAxis: { type: "value", show: false, min: 0 },
    series: rivais.slice(0, 3).filter(f => serie(f).some(v => v >= 0.05)).map(f => ({
      name: f, type: "line", data: serie(f), smooth: false, symbol: "circle", symbolSize: 5, lineStyle: { width: 2.5, color: corFab(f) }, itemStyle: { color: corFab(f) },
      label: { show: true, position: "inside", fontSize: estreito ? 10.5 : 12.5, fontWeight: 600, color: textoSobre(corFab(f)), backgroundColor: corFab(f), padding: estreito ? [2, 3] : [4, 6], borderRadius: 4,
        formatter: p => (p.value == null ? "" : estreito ? fmt.num(p.value, 1) : fmt.pct(p.value)) },
      labelLayout: { moveOverlap: "shiftY" },
    })),
  });

  // YTD de 3 anos ao lado: barras por concorrente, com a variação em p.p. sobre o ano anterior
  {
    const mm = c.corte.slice(5), ano = +c.corte.slice(0, 4);
    const mesesAno = a => Array.from({ length: +mm }, (_, k) => `${a}-${String(k + 1).padStart(2, "0")}`);
    const anos = [ano - 2, ano - 1, ano].filter(a => emCanal || M.temTodos(B, mesesAno(a)));
    const porAno = anos.map(a => { const Ga = { ...G, meses: mesesAno(a) }; return { a, f: agr(Ga, porFab), t: M.total(agr(Ga)) }; }).filter(x => x.t[campo] > 0);
    const riv3 = rivais.slice(0, 3), v = (x, f) => M.razao(x.f.get(f)?.[campo] ?? 0, x.t[campo]);
    grafico(gYtd, {
      _exp: { titulo: "YTD, 3 anos" },
      grid: { left: 8, right: 8, top: 34, bottom: 24 },
      legend: { top: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 12.5 } },
      tooltip: { trigger: "axis", valueFormatter: x => (x == null ? "—" : fmt.pct(x)) },
      xAxis: { type: "category", data: riv3, axisTick: { show: false }, axisLabel: { fontSize: 12.5, fontWeight: 600, interval: 0 } },
      yAxis: { type: "value", show: false, min: 0, max: x => x.max * 1.25 },
      series: porAno.map((x, k) => ({
        name: `YTD ${String(x.a).slice(2)}`, type: "bar", barMaxWidth: 34, barGap: "10%", itemStyle: { color: COR_ANOS[k + 3 - porAno.length] },
        data: riv3.map(f => { const at = v(x, f), d = k > 0 && at != null ? dif(at, v(porAno[k - 1], f)) : null; return { value: at, d }; }),
        label: { show: true, position: "top", fontSize: 14, fontWeight: 600, lineHeight: 17,
          formatter: p => (p.value == null ? "" : fmt.num(p.value, 1) + (p.data.d == null ? "" : `\n{${fmt.classeVar(p.data.d) || "n"}|${fmt.sinal(p.data.d)}}`)),
          rich: { sobe: { color: "#1E7B4B", fontSize: 12.5, fontWeight: 600 }, desce: { color: "#B3362A", fontSize: 12.5, fontWeight: 600 }, n: { color: "#566074", fontSize: 12.5 } } },
      })),
    });
  }

  {
    const Gp = catPromo ? { ...G, segs: new Set([catPromo]) } : G;
    const p1 = catPromo ? agr(Gp, porFab) : f1, p0 = catPromo ? (c.temLY ? agr(LY(Gp), porFab) : new Map()) : f0;
    const promo = mapa => fabs.map(f => { const a = mapa.get(f); return a?.kg ? (a.kgp / a.kg) * 100 : null; });
    agrupadas(gPromo, fabs, [...(c.temLY ? [{ nome: "Ano passado", cor: COR.anoAnt, dados: promo(p0) }] : []), { nome: "Ano atual", cor: COR.anoAtual, dados: promo(p1) }], v => fmt.num(v, 1), { un: "%", unEixo: "%", fonte: 14 });
  }
}
