// Aba Concorrência (doc 02 §4): cenário dos concorrentes — share, desempenho por regional e categoria, preço e promoção. Tela descritiva: sem ranking de ameaça nem recomendação.
// Índice de preço: perspectiva única do painel — preço Friboi ÷ preço da referência × 100 (referência = concorrente, ou a categoria pelo botão).
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corFab, corMarca, COR } from "../cores.js";
import { h, cartao, div, grafico, botoes, seletor, rec, recorteDe, seloPer } from "../ui.js";
import { agrupadas, linhas } from "../graficos.js";
import { ORDEM_SEG, janela13 } from "./categorias.js";
import { celKpi, rotAnterior } from "./shareTopo.js";
import { escolher, alternar, cabOrd } from "./escolha.js";

const COR_ANOS = ["#BFBFBF", COR.anoAnt, COR.anoAtual];
const AVANCO = "#C2570C"; // laranja: concorrente ganhou participação (não é cor de marca; perda fica em tom neutro)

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

/** Cartão "De onde vem a variação de valor": mercado, Friboi e os três maiores concorrentes do recorte (aba Marketing desde 21/12/2026; antes ficava em Concorrência). */
export function cartaoDecomposicao(B, est) {
  const c = M.contexto(B, { ...est.f, marca: [], item: "" }), R = recorteDe(B, est.f);
  const porFab = (r, i) => B.dims.fab[B.itemFab[i]], porSeg = (r, i) => B.dims.seg[B.itemSeg[i]];
  const G = { ...c.base, marcas: null }, per = `${fmt.regiao(c.mercado)} · ${fmt.rotPeriodo(est.f.modo, c.meses)}`;
  let tab = null;
  if (c.temLY) {
    const rivais = [...M.agregar(B, G, porFab)].filter(([f, a]) => f !== "FRIBOI" && f !== "OUTROS" && a.kg > 0).sort((x, y) => y[1].kg - x[1].kg).slice(0, 3).map(x => x[0]);
    const fabs = [...(B.dims.fab.includes("FRIBOI") ? ["FRIBOI"] : []), ...rivais];
    const segDe = Gx => [M.agregar(B, Gx, porSeg), M.agregar(B, { ...Gx, meses: c.mesesLY }, porSeg)];
    const marcasDe = f => new Set([...B.marcaFab].filter(([, fb]) => fb === f).map(([m]) => m));
    const lins = [["Mercado", decompor(...segDe(c.cat))], ...fabs.map(f => [f, decompor(...segDe({ ...c.base, marcas: marcasDe(f) }))])].filter(l => l[1]);
    const mi1 = v => fmt.num(v / 1e6, 1), dmi = v => h("span", { class: fmt.classeVar(v / 1e6) }, fmt.sinal(v / 1e6, 1));
    tab = h("table", { class: "det simples maior" },
      h("thead", {}, h("tr", {}, ...["", `Valor ${fmt.periodo(c.mesesLY)}`, `Valor ${fmt.periodo(c.meses)}`, "Variação", "Efeito volume", "Efeito preço", "Efeito mix"].map((t, i) => h("th", { class: i ? null : "txt" }, t)))),
      h("tbody", {}, ...lins.map(([rot, d], i) => h("tr", { class: i ? null : "total" }, h("td", { class: "txt" }, rot), h("td", {}, mi1(d.v0)), h("td", {}, mi1(d.v1)),
        h("td", {}, h("b", {}, dmi(d.v1 - d.v0))), h("td", {}, dmi(d.volume)), h("td", {}, dmi(d.preco)), h("td", {}, dmi(d.mix))))));
  }
  const s = cartao(["De onde vem a variação de valor (R$ mi)", rec(R.reg, R.seg)], `${per}${c.temLY ? ` vs. ${fmt.periodo(c.mesesLY)}` : ""}`,
    tab ? h("div", { class: "tabela-wrap alta" }, tab) : h("p", { class: "vazio" }, "Sem base do ano anterior."), h("p", { class: "nota" }, "Volume + preço + mix = variação total."));
  s.classList.add("larga");
  return s;
}

// fundo das matrizes: laranja quando o concorrente ganhou share, cinza-azulado quando perdeu; mais forte quanto maior a variação
const corDelta = d => {
  if (d == null) return "transparent";
  const a = Math.min(Math.abs(d) / 3, 1) * 0.42 + 0.05;
  return d > 0 ? `rgba(237,125,49,${a})` : d < 0 ? `rgba(120,132,152,${a * 0.7})` : "transparent";
};
// fundo do índice de preço: quente = Friboi mais caro por kg que a referência, frio = mais barato; sem verde/vermelho (preço mais alto ou mais baixo não é, por si só, melhor ou pior)
const tomIdx = v => { const d = Math.min(Math.abs(v - 100), 40) / 40, a = (0.08 + d * 0.3).toFixed(2); return Math.abs(v - 100) < 0.5 ? "transparent" : v > 100 ? `rgba(230, 145, 56, ${a})` : `rgba(61, 133, 198, ${a})`; };
const cap = s => s[0] + s.slice(1).toLowerCase();

export function renderConcorrencia(raiz, B, est, setUI, setF) {
  const c = M.contexto(B, { ...est.f, marca: [], item: "" }), ui = est.ui;
  const nome = s => B.meta.segmentos?.[s] ?? s;
  const campo = ui.cnm === "val" ? "val" : "kg", rotMed = campo === "val" ? "valor" : "volume"; // botão Volume / Valor dos gráficos e das matrizes
  const btMed = () => botoes({ kg: "Volume", val: "Valor" }, campo, v => setUI({ cnm: v }));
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
  const perA = fmt.periodo(c.meses), perLY = c.temLY ? fmt.periodo(c.mesesLY) : "", ant = c.temLY ? rotAnterior(est.f.modo, c.mesesLY) : "";
  const per = `${onde} · ${fmt.rotPeriodo(est.f.modo, c.meses)}`, perVs = `${fmt.rotPeriodo(est.f.modo, c.meses)}${c.temLY ? ` vs. ${perLY}` : ""}`;
  const G = { ...c.base, marcas: null }, LY = Gx => ({ ...Gx, meses: c.mesesLY });
  const sh = (a, t, k = campo) => M.razao(a?.[k] ?? 0, t?.[k] ?? 0);
  const dif = (x, y) => (x != null && y != null ? x - y : null);
  const lista = (k, cand, max) => String(ui[k] ?? "").split(",").filter(x => cand.includes(x)).slice(0, max);
  const voltar = k => { const b = h("button", { type: "button", class: "link-limpar" }, "voltar ao padrão"); b.addEventListener("click", () => setUI({ [k]: "" })); return b; };
  const ctl = (...els) => h("div", { class: "controles solta quem" }, ...els);
  const ponto = (cor) => h("span", { class: "ponto", style: `background:${cor}` });

  // ---------- 1) indicadores: concorrência consolidada e os três maiores fabricantes ----------
  const f1 = agr(G, porFab), t1 = M.total(agr(G));
  const f0 = c.temLY ? agr(LY(G), porFab) : new Map(), t0 = c.temLY ? M.total(agr(LY(G))) : null;
  // concorrentes = fabricantes com venda no recorte, fora Friboi, do maior para o menor em volume (a lista não é fixa: o 2º e o 3º mudam de regional para regional)
  const fabsTodos = [...f1].filter(([f, a]) => f !== "FRIBOI" && f !== "OUTROS" && a.kg > 0).sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
  const rivais = fabsTodos.slice(0, 3);
  const fabs = [...(B.dims.fab.includes("FRIBOI") ? ["FRIBOI"] : []), ...rivais];
  const menos = (t, a) => (t && a ? { kg: t.kg - a.kg, val: t.val - a.val } : null);
  const cx = (rot, a1, a0, quem) => {
    const s1 = sh(a1, t1, "kg"), s0 = t0 ? sh(a0, t0, "kg") : null, d = dif(s1, s0), cr = a0?.kg > 0 ? M.varP(a1?.kg ?? 0, a0.kg) : null;
    return celKpi({ rot: `Share em volume ${rot}`, num: fmt.pct(s1), delta: !c.temLY ? "sem base do ano anterior" : d == null ? null : fmt.pp(d), cls: d >= 0.05 ? "avanco" : d <= -0.05 ? "recuo" : "",
      antes: s0 == null ? null : `${fmt.pct(s0)} em ${ant}`, extra: c.temLY ? ["Volume ", h("b", {}, cr == null ? "—" : fmt.varPct(cr))] : null,
      title: `Share volume de ${quem} no recorte (${per}). Laranja = ganhou participação contra ${perLY}. Volume = variação percentual das toneladas no mesmo intervalo.` });
  };
  const z = { kg: 0, val: 0 };
  const tiles = h("div", { class: "tiles kpis-conc" }, cx("da concorrência", menos(t1, f1.get("FRIBOI") ?? z), menos(t0, f0.get("FRIBOI") ?? z), "todos os concorrentes somados (mercado menos Friboi)"),
    ...rivais.map(f => cx(`da ${cap(f)}`, f1.get(f), f0.get(f), f)));

  // ---------- 2) desempenho dos concorrentes por regional e categoria ----------
  const naRegiao = regioes.includes(c.mercado);
  const regsTab = emCanal ? [c.mercado] : regioes;
  const fFab = fabsTodos.includes(ui.nvf) ? ui.nvf : "", fCat = cats.includes(ui.nvc) ? ui.nvc : "";
  // regional da tabela: a do filtro do topo (gerente vê a dele), "todas" em Brasil; o seletor troca sem mexer no resto da aba
  const fReg = emCanal ? c.mercado : regioes.includes(ui.nvr) ? ui.nvr : ui.nvr === "*" || !naRegiao ? "" : c.mercado;
  const fGp = ["g", "p"].includes(ui.nvg) ? ui.nvg : "";
  const ord = ["f", "r", "s", "s0", "s1", "d", "cr"].includes(ui.nvo) ? ui.nvo : "s1", dir = ui.nvd === "a" ? "a" : "d";
  const Gr = { ...G, mercados: regioes };
  const marcasDoFab = f => [...B.marcaFab].filter(([, fb]) => fb === f).map(([m]) => m);
  let tabDes = null, nDes = 0;
  {
    const ch3 = junta(porFab, porReg, porSeg), ch2 = junta(porReg, porSeg);
    const a1 = agr(Gr, ch3), a0 = c.temLY ? agr(LY(Gr), ch3) : new Map(), k1 = agr(Gr, ch2), k0 = c.temLY ? agr(LY(Gr), ch2) : new Map();
    const lins = [];
    for (const f of fFab ? [fFab] : fabsTodos) for (const r of fReg ? [fReg] : regsTab) for (const s of fCat ? [fCat] : cats) {
      const x1 = a1.get(`${f}|${r}|${s}`), x0 = a0.get(`${f}|${r}|${s}`), m1 = k1.get(`${r}|${s}`), m0 = k0.get(`${r}|${s}`);
      const kg1 = x1?.kg ?? 0, kg0 = x0?.kg ?? 0;
      if (kg1 <= 0 && kg0 <= 0) continue;
      const s1 = m1?.kg > 0 ? sh(x1, m1, "kg") : null, s0 = m0?.kg > 0 ? sh(x0, m0, "kg") : null, d = dif(s1, s0);
      if ((fGp === "g" && !(d > 0)) || (fGp === "p" && !(d < 0))) continue;
      lins.push({ f, r, s, rr: fmt.regiao(r), ss: nome(s), s0, s1, d, cr: kg0 > 0 ? M.varP(kg1, kg0) : null });
    }
    nDes = lins.length;
    const kTxt = { f: "f", r: "rr", s: "ss" }[ord], sg = dir === "a" ? 1 : -1;
    lins.sort(kTxt ? (x, y) => sg * x[kTxt].localeCompare(y[kTxt], "pt-BR") : (x, y) => (x[ord] == null) - (y[ord] == null) || sg * ((x[ord] ?? 0) - (y[ord] ?? 0)));
    const abrir = l => setF({ aba: "itens", de: "concorrencia", mercado: l.r, seg: [l.s], marca: marcasDoFab(l.f), item: "" });
    const cols = [{ k: "f", rot: "Fabricante", txt: true }, { k: "r", rot: "Regional", txt: true }, { k: "s", rot: "Categoria", txt: true },
      { k: "s0", rot: "Share anterior", dica: `Share volume do fabricante na regional e categoria em ${perLY}` }, { k: "s1", rot: "Share atual", dica: `Share volume do fabricante na regional e categoria em ${perA}` },
      { k: "d", rot: "Var. share (p.p.)", dica: `Share em ${perA} menos share em ${perLY}. Laranja = o concorrente ganhou participação.` }, { k: "cr", rot: "Crescimento (%)", dica: `Variação do volume do fabricante: ${perA} contra ${perLY}` }];
    const thead = cabOrd(cols, ord, dir, (k, d) => setUI({ nvo: k, nvd: d }));
    thead.firstChild.append(h("th", {}, ""));
    tabDes = lins.length ? h("table", { class: "det simples resumo avancos maior desemp" }, thead,
      h("tbody", {}, ...lins.map(l => {
        const tr = h("tr", { class: "clicavel", tabindex: "0", role: "link", title: `Abrir os SKUs de ${l.f} em ${l.rr} · ${l.ss}` },
          h("td", { class: "txt" }, ponto(corFab(l.f)), l.f), h("td", { class: "txt" }, l.rr), h("td", { class: "txt" }, l.ss),
          h("td", {}, l.s0 == null ? "—" : fmt.pct(l.s0)), h("td", {}, l.s1 == null ? "—" : h("b", {}, fmt.pct(l.s1))),
          h("td", { class: l.d > 0.05 ? "avanco" : l.d < -0.05 ? "recuo" : null }, l.d == null ? "—" : fmt.pp(l.d).replace(" p.p.", "")),
          h("td", {}, l.cr == null ? "—" : fmt.varPct(l.cr)), h("td", { class: "ir" }, "ver SKUs →"));
        tr.addEventListener("click", () => abrir(l));
        tr.addEventListener("keydown", e => { if (e.key === "Enter") abrir(l); });
        return tr;
      }))) : null;
  }
  const opc = (todas, ks, rot) => ({ "": todas, ...Object.fromEntries(ks.map(k => [k, rot(k)])) });
  const cDes = cartao(["Desempenho dos concorrentes por regional e categoria", rec(emCanal ? onde : null, recorteDe(B, est.f).seg)], `${perVs} · share volume · ${nDes} ${nDes === 1 ? "linha" : "linhas"} · clique na linha para abrir os SKUs`,
    ctl(h("span", { class: "rot" }, "Concorrente"), seletor(opc("Todos", fabsTodos, f => f), fFab, v => setUI({ nvf: v }), "Concorrente"),
      cats.length > 1 ? [h("span", { class: "rot" }, "Categoria"), seletor(opc("Todas", cats, nome), fCat, v => setUI({ nvc: v }), "Categoria")] : null,
      emCanal ? null : [h("span", { class: "rot" }, "Regional"), seletor(opc("Todas", regioes, fmt.regiao), fReg, v => setUI({ nvr: v || "*" }), "Regional")],
      c.temLY ? botoes({ "": "Ganhos e perdas", g: "Só ganhos de share", p: "Só perdas de share" }, fGp, v => setUI({ nvg: v })) : null),
    tabDes ? h("div", { class: "tabela-wrap longa", "data-cols": "Concorrência desempenho" }, tabDes) : h("p", { class: "vazio" }, "Nenhuma linha com venda neste filtro."),
    h("p", { class: "nota" }, "Tabela descritiva: todas as combinações com venda em um dos dois períodos. Clique no título da coluna para ordenar. Laranja = concorrente ganhou participação; cinza = perdeu. Qualquer causa = [hipótese a validar com comercial/supply]."));
  cDes.classList.add("larga");

  // ---------- 3) share acumulado e mensal ----------
  const meses = janela13(B, c.corte), gMes = div("grafico g-alta"), gYtd = div("grafico g-alta");
  const manS = lista("nss", fabsTodos, 6), fabsS = manS.length ? fabsTodos.filter(f => manS.includes(f)) : rivais;
  const porMarcaK = { n: (r, i) => B.dims.marca[B.itemMarca[i]], a: m => m };
  const mk1 = agr(G, porMarcaK);
  const marcasDe = f => [...mk1].filter(([m, a]) => (B.marcaFab.get(m) ?? "OUTROS") === f && a.kg > 0).sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
  const legMarcas = h("p", { class: "nota marcas-fab" }, h("b", {}, "Marcas de cada fabricante no recorte: "),
    ...fabsS.flatMap((f, i) => { const ms = marcasDe(f); return [i ? " · " : null, ponto(corFab(f)), h("b", {}, f), " — ", ms.slice(0, 6).join(", ") + (ms.length > 6 ? ` e mais ${ms.length - 6}` : "")]; }));

  // ---------- 4) matrizes: share por categoria e por regional ----------
  const celula = (a1, a0, k1, k0) => {
    const s1 = sh(a1, k1), s0 = k0 ? sh(a0, k0) : null, d = dif(s1, s0);
    const tem = s1 != null && (a1?.[campo] > 0 || a0?.[campo] > 0);
    const td = h("td", { title: tem && s0 != null ? `Share anterior (${perLY}): ${fmt.pct(s0)}` : null }, tem ? h("b", {}, fmt.pct(s1)) : "—", tem && d != null ? h("small", {}, fmt.pp(d)) : null);
    td.style.background = corDelta(tem ? d : null);
    return td;
  };
  // colunas: fabricantes concorrentes ou as maiores marcas concorrentes do recorte
  const nivel = ui.cng === "marca" ? "marca" : "fab", porCol = nivel === "marca" ? porMarcaK : porFab, corCol = nivel === "marca" ? corMarca : corFab;
  const marcasRiv = [...mk1].filter(([m, a]) => B.marcaFab.get(m) !== "FRIBOI" && a[campo] > 0).sort((a, b) => b[1][campo] - a[1][campo]).slice(0, 6).map(x => x[0]);
  const cols = nivel === "marca" ? marcasRiv : rivais;
  const btNivel = () => botoes({ fab: "Fabricante", marca: "Marca" }, nivel, v => setUI({ cng: v }));
  // linha que abre: clique no nome mostra, logo abaixo, a mesma leitura na outra dimensão (categoria → regiões; região → categorias)
  const matriz = (rotLinha, lins, cel, aberta, uiK, rotSub) => h("table", { class: "matriz abre" },
    h("thead", {}, h("tr", {}, h("th", {}, rotLinha), ...cols.map(f => h("th", { title: nivel === "marca" ? `Fabricante: ${B.marcaFab.get(f) ?? "—"}` : `Marcas: ${marcasDe(f).join(", ")}` }, ponto(corCol(f)), f)))),
    h("tbody", {}, ...lins.flatMap(({ k, rot, sub }) => {
      const ab = sub && aberta === k;
      const nomeL = sub ? h("button", { type: "button", class: "abre-linha", "aria-expanded": String(!!ab), title: ab ? "Fechar" : `Abrir ${rot} ${rotSub}` }, h("i", {}, ab ? "▾" : "▸"), rot) : rot;
      if (sub) nomeL.addEventListener("click", () => setUI({ [uiK]: ab ? "" : k }));
      return [h("tr", { class: ab ? "aberta" : null }, h("th", { scope: "row" }, nomeL), ...cols.map(f => cel(f, k))),
        ...(ab ? sub.map(([k2, rot2, cel2]) => h("tr", { class: "sub" }, h("th", { scope: "row" }, rot2), ...cols.map(f => cel2(f, k2)))) : [])];
    })));
  const chCS = junta(porCol, porSeg), chCR = junta(porCol, porReg);
  const ch3c = junta(porCol, porReg, porSeg), chRS = junta(porReg, porSeg);
  const comLY = (Gx, ch) => [agr(Gx, ch), c.temLY ? agr(LY(Gx), ch) : null];
  const [cs1, cs0] = comLY(G, chCS), [s1, s0] = comLY(G, porSeg);
  const [cr1, cr0] = comLY(Gr, chCR), [r1, r0] = comLY(Gr, porReg);
  const [x1, x0] = comLY(Gr, ch3c), [m1, m0] = comLY(Gr, chRS);
  const cel3 = (f, r, s) => celula(x1.get(`${f}|${r}|${s}`), x0?.get(`${f}|${r}|${s}`), m1.get(`${r}|${s}`), m0?.get(`${r}|${s}`));
  const catAb = cats.includes(ui.cxc) ? ui.cxc : "", regAb = regioes.includes(ui.cxr) ? ui.cxr : "";
  const matCat = matriz("Categoria", cats.map(s => ({ k: s, rot: nome(s), sub: emCanal ? null : regioes.map(r => [r, fmt.regiao(r), (f, r2) => cel3(f, r2, s)]) })),
    (f, s) => celula(cs1.get(`${f}|${s}`), cs0?.get(`${f}|${s}`), s1.get(s), s0?.get(s)), catAb, "cxc", "por regional");
  // o que o Brasil tem a mais que a soma das 7 regionais (na prática, o Norte, que a NIQ não lê por região)
  const Gb = { ...G, mercados: ["T.BR"] }, FORA = "Fora das 7 regionais";
  const [b1, b0] = comLY(Gb, porCol), [bt1, bt0] = comLY(Gb, null);
  const somaReg = (mapa, pre) => regioes.reduce((t, r) => { const a = mapa?.get(pre + r); return a ? { kg: t.kg + a.kg, val: t.val + a.val } : t; }, { kg: 0, val: 0 });
  const resto = (br, reg) => (br ? { kg: Math.max(0, br.kg - reg.kg), val: Math.max(0, br.val - reg.val) } : null);
  const matReg = emCanal ? null : matriz("Regional", [...regioes.map(r => ({ k: r, rot: fmt.regiao(r), sub: cats.length > 1 ? cats.map(s => [s, nome(s), (f, s2) => cel3(f, r, s2)]) : null })), { k: FORA, rot: FORA }], (f, r) => r === FORA
    ? celula(resto(b1.get(f), somaReg(cr1, f + "|")), resto(b0?.get(f), somaReg(cr0, f + "|")), resto(M.total(bt1), somaReg(r1, "")), r0 ? resto(M.total(bt0), somaReg(r0, "")) : null)
    : celula(cr1.get(`${f}|${r}`), cr0?.get(`${f}|${r}`), r1.get(r), r0?.get(r)), regAb, "cxr", "por categoria");

  // ---------- 5) índice de preço: Friboi ÷ referência × 100 (referência = cada concorrente, ou a categoria) ----------
  const fs1 = agr(G, junta(porFab, porSeg)), sk1 = s1;
  const refCat = ui.nib === "cat";
  const pFab = (f, s) => M.precoKg(s ? fs1.get(`${f}|${s}`) : f1.get(f)), pCat = s => M.precoKg(s ? sk1.get(s) : t1);
  const reais = p => (p == null ? "—" : "R$ " + fmt.num(p, 2));
  const linhasIdx = [...cats.map(s => ({ rot: nome(s), s })), ...(cats.length > 1 ? [{ rot: "Total", s: null }] : [])];
  // célula: índice em destaque; embaixo, o preço de quem está na coluna e a diferença percentual; a diferença em R$/kg fica na dica
  const celIdx = (pa, pb, rotA, rotB, mostra) => {
    const v = M.indice(pa, pb);
    if (v == null) return h("td", { class: "vazia", title: "Menos de 1 t de um dos lados no recorte: sem preço" }, "—");
    const pct = (pa / pb - 1) * 100;
    const td = h("td", { title: `${rotA}: ${reais(pa)}/kg · ${rotB}: ${reais(pb)}/kg · diferença: ${fmt.sinal(pa - pb, 2).replace(/^([+−±])/, "$1R$ ")}/kg (${fmt.varPct(pct)})` },
      h("b", {}, fmt.num(v, 0)), h("small", {}, `${reais(mostra)} · ${Math.abs(v - 100) < 0.5 ? "igual" : fmt.varPct(pct)}`));
    td.style.background = tomIdx(v);
    return td;
  };
  const colsIdx = refCat ? fabs : rivais;
  const tabIdx = h("table", { class: "det simples maior idx-preco" },
    h("thead", {}, h("tr", {}, h("th", { class: "txt" }, "Categoria"), h("th", {}, refCat ? "Preço da categoria (R$/kg)" : "Preço Friboi (R$/kg)"), ...colsIdx.map(f => h("th", {}, ponto(corFab(f)), refCat ? f : `vs. ${f}`)))),
    h("tbody", {}, ...linhasIdx.map(l => h("tr", { class: l.s ? null : "total" }, h("td", { class: "txt" }, l.rot),
      h("td", { class: "base" }, h("b", {}, reais(refCat ? pCat(l.s) : pFab("FRIBOI", l.s)))),
      ...colsIdx.map(f => (refCat ? celIdx(pFab(f, l.s), pCat(l.s), f, "Categoria", pFab(f, l.s)) : celIdx(pFab("FRIBOI", l.s), pFab(f, l.s), "Friboi", f, pFab(f, l.s))))))));
  const refTxt = refCat ? "Referência: categoria = 100 · índice = preço do fabricante ÷ preço da categoria × 100" : "Referência: concorrente = 100 · índice = preço Friboi ÷ preço do concorrente × 100";

  // ---------- 6) promoção ----------
  const gPromo = div("grafico g-reg");
  const catPromo = cats.includes(ui.cpc) ? ui.cpc : "";
  const candP = [...(B.dims.fab.includes("FRIBOI") ? ["FRIBOI"] : []), ...fabsTodos];
  const manP = lista("nps", candP, 8), fabsP = manP.length ? candP.filter(f => manP.includes(f)) : fabs;
  const Gp = catPromo ? { ...G, segs: new Set([catPromo]) } : G;
  const p1 = catPromo ? agr(Gp, porFab) : f1, p0 = catPromo ? (c.temLY ? agr(LY(Gp), porFab) : new Map()) : f0;
  const pctPromo = a => (a?.kg ? (a.kgp / a.kg) * 100 : null);
  const tabPromo = c.temLY ? h("table", { class: "mix-var" }, h("thead", {}, h("tr", {}, h("th", {}, "Fabricante"), h("th", {}, "Var. p.p."))),
    h("tbody", {}, ...fabsP.map(f => { const d = dif(pctPromo(p1.get(f)), pctPromo(p0.get(f))); return h("tr", {}, h("td", { class: "txt" }, ponto(corFab(f)), f), h("td", { class: "neutro-var" }, d == null ? "—" : fmt.pp(d).replace(" p.p.", ""))); }))) : null;

  const larga = sec => { sec.classList.add("larga"); return sec; };
  const comBotao = (sec, ...bt) => { sec.querySelector("header").append(...bt); return sec; };
  const leitura = "Laranja = concorrente ganhou share · cinza = perdeu (p.p. vs. ano anterior) · share anterior na dica da célula";
  const R = recorteDe(B, est.f), tag = () => rec(emCanal ? onde : R.reg, R.seg); // bloco que abre todas as regiões leva só a categoria
  const aviso = emCanal ? h("p", { class: "aviso" }, h("b", {}, `Recorte de canal: ${rotCanal}. `), "Todos os blocos mostram só esse recorte, pelo export de abertura (marca × categoria). A leitura por região não se aplica, e o link \"ver SKUs\" abre a regional inteira.") : null;
  const anoMes = `${+c.corte.slice(5) > 1 ? "jan–" : ""}${fmt.mes(c.corte).slice(0, 3)} de cada ano`;
  raiz.replaceChildren(aviso ?? "", tiles, h("div", { class: "grade2" },
    cDes,
    larga(comBotao(cartao([`Share ${rotMed} dos concorrentes (%)`, tag()], `${onde} · % da categoria`,
      ctl(escolher("nss", "Escolher concorrentes", [[null, fabsTodos]], manS, corFab, f => setUI({ nss: alternar(manS, f, 6) }), 6), manS.length ? voltar("nss") : h("span", { class: "rot" }, "padrão: os 3 maiores em volume")),
      h("div", { class: "par-graf inv2" },
        h("div", {}, h("h3", { class: "tit-graf" }, "Visão YTD", h("span", {}, `${anoMes} · no último ano, variação em p.p. vs. ano anterior`), seloPer("ytd", est.f.modo)), gYtd),
        h("div", {}, h("h3", { class: "tit-graf" }, "Visão Mensal", h("span", {}, meses.length ? `${fmt.mes(meses[0])} a ${fmt.mes(meses.at(-1))} · na dica, variação vs. mesmo mês do ano anterior` : ""), seloPer("13m")), gMes)),
      legMarcas), btMed())),
    comBotao(cartao(["Share dos concorrentes por categoria", tag()], `${per} · share ${rotMed} (%) e var. em p.p.`, emCanal ? null : h("p", { class: "dica-abre" }, "Clique na seta da categoria para abrir por regional."), h("div", { class: "tabela-wrap alta" }, matCat), h("p", { class: "nota" }, leitura)), btMed(), btNivel()),
    emCanal ? null : comBotao(cartao(["Share dos concorrentes por regional", rec(R.seg)], `${fmt.rotPeriodo(est.f.modo, c.meses)} · share ${rotMed} (%) e var. em p.p.`, cats.length > 1 ? h("p", { class: "dica-abre" }, "Clique na seta da regional para abrir por categoria.") : null, h("div", { class: "tabela-wrap alta" }, matReg), h("p", { class: "nota" }, leitura + ` · "${FORA}" = Brasil menos a soma das regionais`)), btMed(), btNivel()),
    larga(comBotao(cartao(["Índice de preço por fabricante", tag()], per,
      h("p", { class: "ref-idx" }, refTxt), h("div", { class: "tabela-wrap alta" }, tabIdx),
      h("p", { class: "nota leg-idx" }, h("i", { class: "q" }), refCat ? "fabricante mais caro por kg que a categoria" : "Friboi mais caro por kg que o concorrente", h("i", { class: "f" }), `mais barato · em cada célula: índice, preço ${refCat ? "do fabricante" : "do concorrente"} e diferença percentual · diferença em R$/kg na dica`)),
      botoes({ "": "Friboi vs. concorrente", cat: "Categoria = 100" }, refCat ? "cat" : "", v => setUI({ nib: v })))),
    larga(cartao(["Volume em promoção por fabricante (% do volume do fabricante)", rec(emCanal ? onde : R.reg, catPromo ? nome(catPromo) : R.seg)], c.temLY ? `${perVs} · ao lado, variação da participação promocional em p.p.` : fmt.rotPeriodo(est.f.modo, c.meses),
      ctl(cats.length > 1 ? [h("span", { class: "rot" }, "Categoria"), botoes({ "": "Todas", ...Object.fromEntries(cats.map(s => [s, nome(s)])) }, catPromo, v => setUI({ cpc: v }))] : null,
        escolher("nps", "Escolher fabricantes", [[null, candP]], manP, corFab, f => setUI({ nps: alternar(manP, f) })), manP.length ? voltar("nps") : null),
      h("div", { class: "mix-par empilha" }, h("div", { class: "mix-g" }, gPromo), tabPromo)))));

  // ---------- gráficos de share: mesma escala (a partir de zero, mesmo teto) nos dois ----------
  const mm = c.corte.slice(5), ano = +c.corte.slice(0, 4);
  const mesesAno = a => Array.from({ length: +mm }, (_, k) => `${a}-${String(k + 1).padStart(2, "0")}`);
  const anos = [ano - 2, ano - 1, ano].filter(a => emCanal || M.temTodos(B, mesesAno(a)));
  const porAno = anos.map(a => { const Ga = { ...G, meses: mesesAno(a) }; return { a, f: agr(Ga, porFab), t: M.total(agr(Ga)) }; }).filter(x => x.t[campo] > 0);
  const vAno = (x, f) => M.razao(x.f.get(f)?.[campo] ?? 0, x.t[campo]);
  const mesesExt = [...new Set(meses.flatMap(p => [p, M.anoAnt(p)]))];
  const fm = agr({ ...G, meses: mesesExt }, junta(porMes, porFab)), tm = agr({ ...G, meses: mesesExt }, porMes);
  const shMes = (f, p) => { const t = tm.get(p); return t?.[campo] > 0 ? M.razao(fm.get(`${p}|${f}`)?.[campo] ?? 0, t[campo]) : null; };
  const seriesM = fabsS.map(f => ({ nome: f, cor: corFab(f), largura: 2.8, dados: meses.map(p => shMes(f, p)) })).filter(s => s.dados.some(v => v > 0));
  const maior = Math.max(0, ...porAno.flatMap(x => fabsS.map(f => vAno(x, f) ?? 0)), ...seriesM.flatMap(s => s.dados.map(v => v ?? 0)));
  const teto = [2, 4, 5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100].find(x => x >= maior * 1.15) ?? 100; // teto "redondo": o eixo divide em passos iguais nos dois gráficos
  linhas(gMes, meses.map(fmt.mes), seriesM, v => fmt.num(v, 1), { _exp: { titulo: "13 meses" }, un: "%", unEixo: "%", zero: true, max: teto, rotulosDe: () => false,
    dica: ps => { const p = meses[ps[0].dataIndex], py = M.anoAnt(p);
      return `<b>${fmt.mes(p)}</b> <span style="color:#8792A5">· vs. ${fmt.mes(py)}</span>` + ps.map(x => { const f = seriesM[x.seriesIndex].nome, a = shMes(f, p), b = shMes(f, py);
        return a == null ? "" : `<br>${x.marker}${f}: <b>${fmt.pct(a)}</b> <span style="color:${a - b > 0.05 ? AVANCO : "#566074"}">· ${b == null ? "—" : fmt.pp(a - b)}</span>`; }).join(""); } });
  {
    const muitos = fabsS.length > 4, ult = porAno.length - 1;
    grafico(gYtd, {
      _exp: { titulo: "YTD, 3 anos" },
      grid: { left: 44, right: 8, top: 34, bottom: 24 },
      legend: { top: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 12.5 } },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: x => (x == null ? "—" : fmt.pct(x)) },
      xAxis: { type: "category", data: fabsS, axisTick: { show: false }, axisLabel: { fontSize: 12.5, fontWeight: 600, interval: 0, rotate: muitos ? 25 : 0 } },
      yAxis: { type: "value", min: 0, max: teto, axisLabel: { fontSize: 12.5, formatter: v => fmt.num(v, 0) + "%" }, splitLine: { lineStyle: { color: "#E9ECF2" } } },
      series: porAno.map((x, k) => ({
        name: `YTD ${String(x.a).slice(2)}`, type: "bar", barMaxWidth: 34, barGap: "10%", itemStyle: { color: COR_ANOS[k + 3 - porAno.length], borderRadius: [4, 4, 0, 0] },
        // a variação em p.p. aparece só na barra do último ano (menos números sobrepostos); com muitos concorrentes, só o último ano leva rótulo
        data: fabsS.map(f => { const at = vAno(x, f), d = k === ult && k > 0 && at != null ? dif(at, vAno(porAno[k - 1], f)) : null; return { value: at, d }; }),
        label: { show: !muitos || k === ult, position: "top", fontSize: muitos ? 12.5 : 13.5, fontWeight: 600, lineHeight: 16,
          formatter: p => (p.value == null ? "" : fmt.num(p.value, 1) + (p.data.d == null ? "" : `\n{${p.data.d > 0.05 ? "av" : "n"}|${fmt.sinal(p.data.d)}}`)),
          rich: { av: { color: AVANCO, fontSize: 12.5, fontWeight: 700 }, n: { color: "#566074", fontSize: 12.5, fontWeight: 600 } } },
        labelLayout: { hideOverlap: true },
      })),
    });
  }

  // promoção: duas barras por fabricante, identificadas pelo período
  agrupadas(gPromo, fabsP, [...(c.temLY ? [{ nome: perLY, cor: COR.anoAnt, dados: fabsP.map(f => pctPromo(p0.get(f))) }] : []), { nome: perA, cor: COR.anoAtual, dados: fabsP.map(f => pctPromo(p1.get(f))) }],
    v => fmt.num(v, 1), { un: "%", unEixo: "%", fonte: 14, vertical: false, rotacao: fabsP.length > 6 || (innerWidth < 700 && fabsP.length > 3) ? 30 : 0 });
}
