// Aba 2 — Categorias (doc 02 §2): visões das abas de categoria do check.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corMarca, COR } from "../cores.js";
import { h, botoes, cartao, div } from "../ui.js";
import { linhas, agrupadas } from "../graficos.js";
import { blocoEvolutivo } from "./evolutivos.js";
import { blocoPreco } from "./preco.js";

export const ORDEM_SEG = ["FIAMBRE", "SALSICHA", "FEIJOADA", "CARNE", "ALMONDEGAS"];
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
  const sh1 = M.razao(f1[campo], t1[campo]), sh0 = f0 ? M.razao(f0[campo], t0[campo]) : null;

  const gShare = div("grafico"), gAnos = div("grafico"), gPreco = div("grafico"), gDP = div("grafico g-reg"), gDN = div("grafico g-reg"), gPromo = div("grafico");
  const prc = blocoPreco(B, est.f, cat, est.ui, setUI);
  // evolução: Friboi (total) ou uma marca com venda na categoria e na região
  const marcasEvo = [...mAtual].filter(([, a]) => a.kg > 0).sort((a, b) => b[1].kg - a[1].kg).map(x => x[0]);
  const evb = marcasEvo.includes(est.ui.evb) ? est.ui.evb : "";
  const evo = blocoEvolutivo(B, { ...est.f, seg: [cat], marca: evb ? [evb] : est.f.marca, item: "" }, est.ui, setUI, nome(cat), { "": est.f.marca.length ? `${c.focoNome} (filtro)` : "Friboi (total)", ...Object.fromEntries(marcasEvo.map(m => [m, m])) }, evb);
  const VV = { kg: "Volume", val: "Valor" }, btMed = () => botoes(VV, campo, v => setUI({ csm: v }));
  const porFab = est.ui.cpg === "fab";
  const comBotao = (sec, bt) => { sec.querySelector("header").append(bt); return sec; };
  raiz.replaceChildren(
    h("div", { class: "barra-topo" }, botoes(Object.fromEntries(segs.map(s => [s, nome(s)])), cat, v => setUI({ cat: v })),
      h("span", { class: "sub" }, `${fmt.regiao(c.mercado)} · ${per} · uma categoria por vez${sel.length ? ` · em destaque: ${sel.join(", ")} (share sobre a categoria inteira)` : ""}`), irItens),
    h("div", { class: "tiles" },
      kpi(`Volume ${nome(cat)} (t)`, fmt.t(t1.kg), t0 ? var_(t1.kg, t0.kg) : null),
      kpi(`Valor ${nome(cat)} (R$)`, fmt.mi(t1.val), t0 ? var_(t1.val, t0.val) : null),
      kpi("Preço ponderado da categoria (R$/kg)", fmt.preco(t1.val, t1.kg) || "—", t0 ? var_(t1.val / t1.kg, t0.val / t0.kg) : null, "neutro"),
      kpi(`Share ${rotMed} ${c.focoNome} (%)`, fmt.pct(sh1), sh1 != null && sh0 != null ? sh1 - sh0 : null, "pp")),
    h("div", { class: "grade2" },
      comBotao(cartao(`Share ${rotMed} por marca (%) — 13 meses`, `${est.f.marca.length ? "marca do filtro em destaque" : "Friboi total em linha grossa"} · % da categoria`, gShare,
        fora.length ? h("p", { class: "nota", title: fora.map(x => x[0]).join(", ") }, `Outros (fora do gráfico, ${fmt.pct(shFora)} da categoria no período): ${fora.slice(0, 8).map(x => x[0]).join(", ")}${fora.length > 8 ? ` e mais ${fora.length - 8}` : ""}.`) : null), btMed()),
      comBotao(cartao(`Share ${rotMed} YTD por marca (%) — 3 anos`, `jan–${fmt.mes(c.corte).slice(0, 3)} de cada ano`, gAnos), btMed()),
      cartao("Evolução do preço ponderado por marca (R$/kg)", "13 meses · valor ÷ volume do mês · ponto em branco se < 1 t", gPreco),
      comBotao(cartao(`Volume em promoção por ${porFab ? "fabricante" : "marca"} (% do volume)`, `${per} vs ano passado`, gPromo), botoes({ marca: "Marca", fab: "Fabricante" }, porFab ? "fab" : "marca", v => setUI({ cpg: v }))),
      cartao("Evolução da distribuição numérica (DN) por marca", `${fmt.regiao(c.mercado)} · pontos · 13 meses`, gDN,
        h("p", { class: "nota" }, "DN = % das lojas que têm a marca. Não se soma entre marcas nem entre categorias.")),
      cartao("Evolução da distribuição ponderada (DP) por marca", `${fmt.regiao(c.mercado)} · pontos · 13 meses`, gDP,
        h("p", { class: "nota" }, "DP = % do volume da categoria que passa por lojas que têm a marca. Não se soma entre marcas nem entre categorias."))),
    ...prc.els,
    h("div", { class: "titulo-secao" }, h("h2", {}, `Evolução — ${nome(cat)}`)),
    evo.secao,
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
    ...(est.f.marca.length === 1 ? [] : [{ nome: est.f.marca.length ? `${c.focoNome.toUpperCase()} (filtro)` : "FRIBOI (total)", cor: COR.friboi, largura: 4, area: !sel.length, dados: meses13.map(p => sh(focMes.get(p), p)), rotuloFim: true, opacidade: sel.length ? 0.45 : 1 }]),
    ...comSel(8).map(m => ({ nome: m, cor: corMarca(m), dados: meses13.map(p => sh(porMesMarca.get(`${p}|${m}`), p)),
      largura: sel.includes(m) ? 4.5 : 2, opacidade: sel.length && !sel.includes(m) ? 0.3 : 1 })),
  ], v => fmt.num(v, 1), { un: "%", unEixo: "%" });

  // share YTD 3 anos e preço 3 anos
  const porAno = anos.map(a => ({ a, m: porMarca(mesesAno(a, mm)), t: M.total(M.agregar(B, { ...G, meses: mesesAno(a, mm) })) }));
  const top8 = comSel(8);
  agrupadas(gAnos, top8, porAno.map((x, k) => ({ nome: `YTD ${String(x.a).slice(2)}`, cor: COR_ANOS[k + 3 - porAno.length],
    dados: top8.map(m => M.razao(x.m.get(m)?.[campo] ?? 0, x.t[campo])) })), v => fmt.num(v, 1), { rotacao: top8.length > 5 ? 30 : 0, un: "%", unEixo: "%" });
  // preço mês a mês por marca (as 6 maiores e a categoria)
  const top6p = comSel(6);
  linhas(gPreco, meses13.map(fmt.mes), [
    ...top6p.map(m => ({ nome: m, cor: corMarca(m), dados: meses13.map(p => M.precoKg(porMesMarca.get(`${p}|${m}`))), rotuloFim: true,
      largura: sel.includes(m) ? 4 : 2.2, opacidade: sel.length && !sel.includes(m) ? 0.3 : 1 })),
    { nome: "Categoria (todas as marcas)", cor: COR.mercado, tracejado: true, semPontos: true, rotuloFim: true, dados: meses13.map(p => M.precoKg(totMes.get(p))) },
  ], v => fmt.num(v, 2), { un: " R$/kg" });

  // promo: por marca ou por fabricante
  const mAnt = c.temLY ? porMarca(c.mesesLY) : new Map();
  const pctPromo = a => (a?.kg ? (a.kgp / a.kg) * 100 : null);
  let nomesP = top8, atualP = mAtual, antP = mAnt;
  if (porFab) {
    const porF = meses => M.agregar(B, { ...G, meses }, (r, i) => B.dims.fab[B.itemFab[i]]);
    atualP = porF(c.meses); antP = c.temLY ? porF(c.mesesLY) : new Map();
    nomesP = [...atualP].filter(([, a]) => a.kg >= 1000).sort((a, b) => b[1].kg - a[1].kg).slice(0, 8).map(x => x[0]);
  }
  agrupadas(gPromo, nomesP, [
    ...(c.temLY ? [{ nome: "Ano passado", cor: COR.anoAnt, dados: nomesP.map(m => pctPromo(antP.get(m))) }] : []),
    { nome: "Ano atual", cor: COR.anoAtual, dados: nomesP.map(m => pctPromo(atualP.get(m))) },
  ], v => fmt.num(v, 1), { rotacao: nomesP.length > 5 ? 30 : 0, un: "%", unEixo: "%" });

  // DP e DN
  const top6 = comSel(6);
  for (const [el, k] of [[gDP, "dp"], [gDN, "dn"]]) {
    linhas(el, meses13.map(fmt.mes), top6.map(m => ({ nome: m, cor: corMarca(m), dados: meses13.map(p => M.distMarca(B, c.mercado, p, m, cat)?.[k] ?? null),
      largura: sel.includes(m) ? 4 : 2, opacidade: sel.length && !sel.includes(m) ? 0.3 : 1 }))
      .filter(s => s.dados.some(v => v != null)).map(s => ({ ...s, rotuloFim: true })), v => fmt.num(v, 0), { zero: true, un: " pts" });
  }
}
