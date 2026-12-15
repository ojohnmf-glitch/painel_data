// Aba Concorrência (doc 02 §4): cenário dos concorrentes — evolução de share, onde avançam, preço e promoção.
// Índice de preço: Friboi = 100, sempre.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corFab, corMarca, COR } from "../cores.js";
import { h, cartao, div, grafico, botoes } from "../ui.js";
import { agrupadas } from "../graficos.js";
import { ORDEM_SEG, janela13 } from "./categorias.js";

const FABS = ["FRIBOI", "ODERICH", "MARFRIG", "FRISA"];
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
  const fabs = FABS.filter(f => B.dims.fab.includes(f)), rivais = fabs.filter(f => f !== "FRIBOI");
  const cats = ORDEM_SEG.filter(s => B.dims.seg.includes(s) && (!c.segs || c.segs.has(s)));
  const regioes = M.REGIOES.filter(r => B.idx.mercado.has(r));
  const porFab = (r, i) => B.dims.fab[B.itemFab[i]], porSeg = (r, i) => B.dims.seg[B.itemSeg[i]], porMes = r => B.dims.periodo[B.periodo[r]], porReg = r => B.dims.mercado[B.mercado[r]];
  const onde = fmt.regiao(c.mercado);
  const per = `${onde} · ${est.f.modo} ${c.meses.length > 1 ? fmt.mes(c.meses[0]) + "–" : ""}${fmt.mes(c.corte)}`;
  const G = { ...c.base, marcas: null }, LY = Gx => ({ ...Gx, meses: c.mesesLY });
  const sh = (a, t, k = campo) => M.razao(a?.[k] ?? 0, t?.[k] ?? 0);
  const dif = (x, y) => (x != null && y != null ? x - y : null);

  // ---------- placar dos concorrentes ----------
  const f1 = M.agregar(B, G, porFab), t1 = M.total(M.agregar(B, G));
  const f0 = c.temLY ? M.agregar(B, LY(G), porFab) : new Map(), t0 = c.temLY ? M.total(M.agregar(B, LY(G))) : null;
  const tile = (rot, a1, a0) => {
    const s1 = sh(a1, t1), d = t0 ? dif(s1, sh(a0, t0)) : null, sv = sh(a1, t1, "val"), dv = t0 ? dif(sv, sh(a0, t0, "val")) : null;
    return h("div", { class: "tile" }, h("div", { class: "tile-rot" }, `Share ${rotMed} ${rot}`), h("div", { class: "tile-num" }, fmt.pct(s1)),
      d == null ? h("span", { class: "chip" }, "sem base do ano anterior") : h("span", { class: "chip " + fmt.classeVar(d) }, `${fmt.pp(d)} vs ano passado`),
      h("div", { class: "tile-dica" }, `vendas ${fmt.medida(campo, a1?.[campo] ?? 0)}${a0?.[campo] > 0 ? ` (${fmt.varPct(M.varP(a1?.[campo] ?? 0, a0[campo]))})` : ""} · share ${campo === "val" ? "volume" : "valor"} ${fmt.pct(campo === "val" ? sh(a1, t1, "kg") : sv)}${campo === "val" || dv == null ? "" : ` (${fmt.pp(dv)})`}`));
  };
  const menos = (t, a) => (t && a ? { kg: t.kg - a.kg, val: t.val - a.val } : null);
  const tiles = h("div", { class: "tiles" }, ...rivais.slice(0, 3).map(f => tile(f[0] + f.slice(1).toLowerCase(), f1.get(f), f0.get(f))),
    tile("de todos os concorrentes", menos(t1, f1.get("FRIBOI") ?? { kg: 0, val: 0 }), menos(t0, f0.get("FRIBOI") ?? { kg: 0, val: 0 })));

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
  const porMarcaK = (r, i) => B.dims.marca[B.itemMarca[i]];
  const nivel = est.ui.cng === "marca" ? "marca" : "fab", porCol = nivel === "marca" ? porMarcaK : porFab, corCol = nivel === "marca" ? corMarca : corFab;
  const marcasRiv = [...M.agregar(B, G, porMarcaK)].filter(([m, a]) => B.marcaFab.get(m) !== "FRIBOI" && a[campo] > 0).sort((a, b) => b[1][campo] - a[1][campo]).slice(0, 6).map(x => x[0]);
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
  const chCS = (r, i) => `${porCol(r, i)}|${porSeg(r, i)}`, chCR = (r, i) => `${porCol(r, i)}|${porReg(r)}`;
  const ch3c = (r, i) => `${porCol(r, i)}|${porReg(r)}|${porSeg(r, i)}`, chRS = (r, i) => `${porReg(r)}|${porSeg(r, i)}`;
  const comLY = (Gx, ch) => [M.agregar(B, Gx, ch), c.temLY ? M.agregar(B, LY(Gx), ch) : null];
  const fs1 = M.agregar(B, G, (r, i) => `${porFab(r, i)}|${porSeg(r, i)}`);
  const [cs1, cs0] = comLY(G, chCS), [s1, s0] = comLY(G, porSeg);
  const [cr1, cr0] = comLY(Gr, chCR), [r1, r0] = comLY(Gr, porReg);
  const [x1, x0] = comLY(Gr, ch3c), [m1, m0] = comLY(Gr, chRS);
  const cel3 = (f, r, s) => celula(x1.get(`${f}|${r}|${s}`), x0?.get(`${f}|${r}|${s}`), m1.get(`${r}|${s}`), m0?.get(`${r}|${s}`));
  const catAb = cats.includes(est.ui.cxc) ? est.ui.cxc : "", regAb = regioes.includes(est.ui.cxr) ? est.ui.cxr : "";
  const matCat = matriz("Categoria", cats.map(s => ({ k: s, rot: nome(s), sub: regioes.map(r => [r, fmt.regiao(r), (f, r2) => cel3(f, r2, s)]) })),
    (f, s) => celula(cs1.get(`${f}|${s}`), cs0?.get(`${f}|${s}`), s1.get(s), s0?.get(s)), catAb, "cxc", "por região");
  // o que o Brasil tem a mais que a soma das 7 regionais (na prática, o Norte, que a NIQ não lê por região)
  const Gb = { ...G, mercados: ["T.BR"] }, FORA = "Fora das 7 regionais";
  const [b1, b0] = comLY(Gb, porCol), [bt1, bt0] = comLY(Gb, null);
  const somaReg = (mapa, pre) => regioes.reduce((t, r) => { const a = mapa?.get(pre + r); return a ? { kg: t.kg + a.kg, val: t.val + a.val } : t; }, { kg: 0, val: 0 });
  const resto = (br, reg) => (br ? { kg: Math.max(0, br.kg - reg.kg), val: Math.max(0, br.val - reg.val) } : null);
  const matReg = matriz("Região", [...regioes.map(r => ({ k: r, rot: fmt.regiao(r), sub: cats.length > 1 ? cats.map(s => [s, nome(s), (f, s2) => cel3(f, r, s2)]) : null })), { k: FORA, rot: FORA }], (f, r) => r === FORA
    ? celula(resto(b1.get(f), somaReg(cr1, f + "|")), resto(b0?.get(f), somaReg(cr0, f + "|")), resto(M.total(bt1), somaReg(r1, "")), r0 ? resto(M.total(bt0), somaReg(r0, "")) : null)
    : celula(cr1.get(`${f}|${r}`), cr0?.get(`${f}|${r}`), r1.get(r), r0?.get(r)), regAb, "cxr", "por categoria");

  // ---------- maiores avanços: concorrente × região × categoria ----------
  // gerente com regional escolhida vê só os avanços da regional dele; em Brasil, as 7
  const naRegiao = regioes.includes(c.mercado), regAv = naRegiao ? [c.mercado] : regioes;
  let tabAv = null, nAv = 0;
  const ORD_AV = { share: "Ordenar por Δ share (p.p.)", vol: "Ordenar por Δ volume (t)" }, ordAv = ORD_AV[est.ui.avo] ? est.ui.avo : "share";
  const perLY = c.temLY ? fmt.periodo(c.mesesLY) : "", perA = fmt.periodo(c.meses);
  if (c.temLY) {
    const ch3 = (r, i) => `${porFab(r, i)}|${porReg(r)}|${porSeg(r, i)}`, ch2 = (r, i) => `${porReg(r)}|${porSeg(r, i)}`;
    const a1 = M.agregar(B, Gr, ch3), a0 = M.agregar(B, LY(Gr), ch3), k1 = M.agregar(B, Gr, ch2), k0 = M.agregar(B, LY(Gr), ch2);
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
    const abrir = l => setF({ aba: "itens", de: "concorrencia", mercado: l.r, seg: [l.s], marca: marcasDoFab(l.f) });
    const th = (t, k, dica) => h("th", { class: k < 3 ? "txt" : null, title: dica ?? null }, t);
    tabAv = h("table", { class: "det simples resumo avancos" },
      h("thead", {}, h("tr", {}, th("Concorrente", 0), naRegiao ? null : th("Região", 1), th("Categoria", 2),
        th(`Share ${rotMed} (%)`, 3, `Share do concorrente na região e categoria em ${perA}`),
        th("Δ share (p.p.)", 4, `Share em ${perA} menos share em ${perLY}`), th("Δ volume (t)", 5, `Toneladas em ${perA} menos toneladas em ${perLY}`),
        th("Volume (t)", 6, `Toneladas do concorrente em ${perA}`), th("", 7))),
      h("tbody", {}, ...linhas.slice(0, 12).map(l => {
        const tr = h("tr", { class: "clicavel", tabindex: "0", role: "link", title: `Abrir os SKUs de ${l.f} em ${fmt.regiao(l.r)} · ${nome(l.s)}` },
          h("td", { class: "txt" }, h("span", { class: "ponto", style: `background:${corFab(l.f)}` }), l.f), naRegiao ? null : h("td", { class: "txt" }, fmt.regiao(l.r)), h("td", { class: "txt" }, nome(l.s)),
          h("td", {}, fmt.pct(l.sh1)), h("td", {}, h("span", { class: "chip " + fmt.classeVar(l.d) }, fmt.pp(l.d))),
          h("td", {}, h("span", { class: "chip " + fmt.classeVar(l.dkg) }, fmt.deltaMedida("kg", l.dkg))),
          h("td", {}, fmt.t(l.kg1)), h("td", { class: "ir" }, "ver SKUs →"));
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
  const tabIdx = h("table", { class: "det simples" },
    h("thead", {}, h("tr", {}, h("th", { class: "txt" }, "Categoria"), ...fabs.map(f => h("th", {}, f)))),
    h("tbody", {}, ...linhasIdx.map(l => h("tr", { class: l.s ? null : "total" }, h("td", { class: "txt" }, l.rot), ...fabs.map(f => {
      const v = indice(f, l.s);
      const td = h("td", {}, v == null ? "" : fmt.num(v, 0));
      if (v != null) td.style.setProperty("--barra", `${Math.min(v / 1.5, 100)}%`);
      return td;
    })))));

  // ---------- de onde vem a variação de valor ----------
  let tabDec = null;
  if (c.temLY) {
    const segDe = Gx => [M.agregar(B, Gx, porSeg), M.agregar(B, LY(Gx), porSeg)];
    const marcasDe = f => new Set([...B.marcaFab].filter(([, fb]) => fb === f).map(([m]) => m));
    const linhas = [["Mercado", decompor(...segDe(c.cat))], ...fabs.map(f => [f, decompor(...segDe({ ...c.base, marcas: marcasDe(f) }))])].filter(l => l[1]);
    const mi1 = v => fmt.num(v / 1e6, 1), dmi = v => h("span", { class: fmt.classeVar(v / 1e6) }, fmt.sinal(v / 1e6, 1));
    tabDec = h("table", { class: "det simples" },
      h("thead", {}, h("tr", {}, ...["", "Valor ano passado", "Valor atual", "Variação", "Efeito volume", "Efeito preço", "Efeito mix"].map((t, i) => h("th", { class: i ? null : "txt" }, t)))),
      h("tbody", {}, ...linhas.map(([rot, d], i) => h("tr", { class: i ? null : "total" }, h("td", { class: "txt" }, rot), h("td", {}, mi1(d.v0)), h("td", {}, mi1(d.v1)),
        h("td", {}, h("b", {}, dmi(d.v1 - d.v0))), h("td", {}, dmi(d.volume)), h("td", {}, dmi(d.preco)), h("td", {}, dmi(d.mix))))));
  }

  const larga = (titulo, sub, ...corpo) => { const s = cartao(titulo, sub, ...corpo); s.classList.add("larga"); return s; };
  const comBotao = (sec, bt) => { sec.querySelector("header").append(bt); return sec; };
  const notaMarca = nivel === "marca" ? " · colunas = as maiores marcas concorrentes do recorte (até 6)" : "";
  const leitura = "verde = o share do concorrente subiu naquele mercado · vermelho = caiu · variação em p.p. vs ano passado";
  const semTransf = "A base de varejo mostra o avanço observado em cada mercado; não demonstra transferência direta de compradores ou de vendas entre duas marcas.";
  raiz.replaceChildren(tiles, h("div", { class: "grade2" },
    larga(naRegiao ? `Maiores avanços em ${onde} — concorrente × categoria` : "Maiores avanços — concorrente × região × categoria", `${fmt.rotPeriodo(est.f.modo, c.meses)}${c.temLY ? ` vs. ${perLY}` : ""} · ${nAv > 12 ? `12 maiores de ${nAv}` : `${nAv} ${nAv === 1 ? "avanço" : "avanços"}`} · clique na linha para abrir os SKUs`,
      c.temLY ? h("div", { class: "barra-topo" }, botoes(ORD_AV, ordAv, v => setUI({ avo: v }))) : null,
      tabAv ? h("div", { class: "tabela-wrap alta" }, tabAv) : h("p", { class: "vazio" }, "Sem base do ano anterior."),
      h("p", { class: "nota" }, `Avanço = o share ${rotMed} do concorrente naquela região e categoria está acima do mesmo período do ano anterior. Δ share em p.p. e Δ volume em toneladas, lado a lado: ` +
        `um avanço grande em p.p. pode ser pequeno em toneladas, e o contrário. Só células em que o concorrente vende 1 t ou mais; ${naRegiao ? `só ${onde} (escolha Brasil no topo para ver as 7 regionais)` : "só as 7 regionais lidas (o Norte fica fora)"}. ${semTransf} ` +
        `O dado mostra onde, não o porquê. Qualquer causa = [hipótese a validar com comercial/supply].`)),
    larga(`Share ${rotMed} mensal dos concorrentes (%)`, `${onde} · % da categoria`,
      h("div", { class: "par-graf" },
        h("div", {}, h("div", { class: "sub solta" }, `Mês a mês · ${meses.length ? fmt.mes(meses[0]) + " a " + fmt.mes(meses.at(-1)) : ""}`), gMes),
        h("div", {}, h("div", { class: "sub solta" }, `YTD jan–${fmt.mes(c.corte).slice(0, 3)} de cada ano · variação em p.p. vs ano anterior`), gYtd))),
    comBotao(cartao(`Onde avançam — por categoria`, `${per} · share ${rotMed} (%) e variação em p.p.`, h("p", { class: "dica-abre" }, "Clique em uma categoria para ver em quais regiões o concorrente avança nela."), h("div", { class: "tabela-wrap alta" }, matCat), h("p", { class: "nota" }, leitura + (catAb ? ` · linhas recuadas = ${nome(catAb)} em cada uma das 7 regionais` : "") + notaMarca)), btNivel()),
    comBotao(cartao(`Onde avançam — por região`, `${est.f.modo} ${fmt.mes(c.corte)} · share ${rotMed} (%) e variação em p.p.`, cats.length > 1 ? h("p", { class: "dica-abre" }, "Clique em uma região para ver em quais categorias o concorrente avança nela.") : null, h("div", { class: "tabela-wrap alta" }, matReg), h("p", { class: "nota" }, leitura + ` · "${FORA}" = Brasil menos a soma das regionais (na prática o Norte, que não é lido por região). Sempre as 7 regionais, qualquer que seja o filtro de Região.` + notaMarca)), btNivel()),
    cartao("Índice de preço por fabricante · Friboi = 100", per, h("div", { class: "tabela-wrap" }, tabIdx),
      h("p", { class: "nota" }, "Base do índice: preço ponderado de Friboi (valor ÷ kg) no mesmo recorte = 100. Acima de 100 = mais caro por kg que Friboi. Em branco se < 1 t.")),
    cartao("Volume em promoção por fabricante (% do volume do fabricante)", `${per} vs ano passado · ${catPromo ? nome(catPromo) : "todas as categorias"}`, btPromo, gPromo),
    larga("De onde vem a variação de valor (R$ mi)", `${per} vs ano passado`,
      tabDec ? h("div", { class: "tabela-wrap alta" }, tabDec) : h("p", { class: "vazio" }, "Sem base do ano anterior."),
      h("p", { class: "nota" }, "Efeito volume = variação de kg ao preço do ano passado; efeito preço = variação de R$/kg dentro de cada categoria; mix = resto (troca entre categorias). Os três somam a variação."))));

  // gráfico: linhas com rótulo em caixa, só concorrentes (escala própria, sem Friboi achatando)
  const fm = M.agregar(B, { ...G, meses }, (r, i) => `${porMes(r)}|${porFab(r, i)}`), tm = M.agregar(B, { ...G, meses }, porMes);
  const serie = f => meses.map(p => { const t = tm.get(p); return t?.[campo] > 0 ? M.razao(fm.get(`${p}|${f}`)?.[campo] ?? 0, t[campo]) : null; });
  const estreito = gMes.clientWidth < 600;
  grafico(gMes, {
    grid: { left: 16, right: 24, top: 36, bottom: 26 },
    legend: { top: 0, textStyle: { fontSize: 12.5 } },
    tooltip: { trigger: "axis", valueFormatter: v => (v == null ? "—" : fmt.pct(v)) },
    xAxis: { type: "category", data: meses.map(fmt.mes), boundaryGap: true, axisTick: { show: false }, axisLabel: { fontSize: 12, interval: estreito ? 2 : 0 } },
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
    const anos = [ano - 2, ano - 1, ano].filter(a => M.temTodos(B, mesesAno(a)));
    const porAno = anos.map(a => { const Ga = { ...G, meses: mesesAno(a) }; return { a, f: M.agregar(B, Ga, porFab), t: M.total(M.agregar(B, Ga)) }; });
    const riv3 = rivais.slice(0, 3), v = (x, f) => M.razao(x.f.get(f)?.[campo] ?? 0, x.t[campo]);
    grafico(gYtd, {
      grid: { left: 8, right: 8, top: 34, bottom: 24 },
      legend: { top: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 12 } },
      tooltip: { trigger: "axis", valueFormatter: x => (x == null ? "—" : fmt.pct(x)) },
      xAxis: { type: "category", data: riv3, axisTick: { show: false }, axisLabel: { fontSize: 12, fontWeight: 600, interval: 0 } },
      yAxis: { type: "value", show: false, min: 0, max: x => x.max * 1.25 },
      series: porAno.map((x, k) => ({
        name: `YTD ${String(x.a).slice(2)}`, type: "bar", barMaxWidth: 34, barGap: "10%", itemStyle: { color: COR_ANOS[k + 3 - porAno.length] },
        data: riv3.map(f => { const at = v(x, f), d = k > 0 && at != null ? dif(at, v(porAno[k - 1], f)) : null; return { value: at, d }; }),
        label: { show: true, position: "top", fontSize: 12, fontWeight: 600, lineHeight: 15,
          formatter: p => (p.value == null ? "" : fmt.num(p.value, 1) + (p.data.d == null ? "" : `\n{${fmt.classeVar(p.data.d) || "n"}|${fmt.sinal(p.data.d)}}`)),
          rich: { sobe: { color: "#1E7B4B", fontSize: 11, fontWeight: 600 }, desce: { color: "#B3362A", fontSize: 11, fontWeight: 600 }, n: { color: "#566074", fontSize: 11 } } },
      })),
    });
  }

  {
    const Gp = catPromo ? { ...G, segs: new Set([catPromo]) } : G;
    const p1 = catPromo ? M.agregar(B, Gp, porFab) : f1, p0 = catPromo ? (c.temLY ? M.agregar(B, LY(Gp), porFab) : new Map()) : f0;
    const promo = mapa => fabs.map(f => { const a = mapa.get(f); return a?.kg ? (a.kgp / a.kg) * 100 : null; });
    agrupadas(gPromo, fabs, [...(c.temLY ? [{ nome: "Ano passado", cor: COR.anoAnt, dados: promo(p0) }] : []), { nome: "Ano atual", cor: COR.anoAtual, dados: promo(p1) }], v => fmt.num(v, 1), { un: "%", unEixo: "%" });
  }
}
