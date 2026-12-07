// Aba inicial — Resumo para o comercial: poucos números, semáforo e linguagem direta. Só descreve; não explica causa.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { COR } from "../cores.js";
import { h, cartao, div, grafico, degrade } from "../ui.js";
import { cascata } from "../graficos.js";
import { ORDEM_SEG, janela13 } from "./categorias.js";

const LIMIAR_PP = 1; // mesmo limiar de share YTD do check
const farol = d => (d == null ? "neutro" : d >= LIMIAR_PP ? "bom" : d <= -LIMIAR_PP ? "ruim" : "neutro");
const chip = (txt, d) => h("span", { class: "chip " + fmt.classeVar(d) }, txt);

export function renderResumo(raiz, B, est, setUI, setF) {
  const c = M.contexto(B, est.f);
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const tot = m => M.total(m);
  const cat1 = tot(M.agregar(B, c.cat)), foco1 = tot(M.agregar(B, c.foco));
  if (cat1.kg <= 0 || foco1.kg <= 0) { raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem venda no recorte. Ajuste ou limpe os filtros.")); return; }
  const LY = c.temLY;
  const cat0 = LY ? tot(M.agregar(B, { ...c.cat, meses: c.mesesLY })) : null, foco0 = LY ? tot(M.agregar(B, { ...c.foco, meses: c.mesesLY })) : null;
  const varP = (a, b) => (b > 0 ? (a / b - 1) * 100 : null);
  const sh1 = M.razao(foco1.kg, cat1.kg), sh0 = LY ? M.razao(foco0.kg, cat0.kg) : null, dsh = sh0 != null ? sh1 - sh0 : null;
  const dVol = LY ? varP(foco1.kg, foco0.kg) : null, dMerc = LY ? varP(cat1.kg, cat0.kg) : null;
  const p1 = foco1.val / foco1.kg, p0 = LY && foco0.kg > 0 ? foco0.val / foco0.kg : null;
  const periodo = c.meses.length > 1 ? `${fmt.mes(c.meses[0]).slice(0, 3)}–${fmt.mes(c.corte)}` : fmt.mes(c.corte);
  const onde = est.f.mercado === "T.BR" ? "Brasil" : est.f.mercado;

  // ---------- frase de abertura ----------
  const verbo = d => (d == null ? "" : Math.abs(d) < 0.05 ? "estável" : d > 0 ? `${fmt.num(d, 1)}% acima` : `${fmt.num(-d, 1)}% abaixo`);
  const frase = h("p", { class: "manchete" },
    h("b", {}, c.focoNome), ` vendeu `, h("b", {}, fmt.t(foco1.kg)), ` em ${periodo} (${onde})`,
    LY ? [`, `, h("b", { class: fmt.classeVar(dVol) }, verbo(dVol)), ` do mesmo período do ano passado. `] : ". ",
    `De cada 100 kg vendidos na categoria, `, h("b", {}, fmt.num(sh1, 0)), ` são ${c.focoNome}`,
    dsh != null ? [` (`, h("b", { class: fmt.classeVar(dsh) }, fmt.pp(dsh)), ` de share). `] : ". ",
    LY ? [`O mercado total está `, h("b", { class: fmt.classeVar(dMerc) }, verbo(dMerc)), `.`] : null);

  // ---------- números principais ----------
  const tile = (rot, valor, delta, txtDelta, dica) => h("div", { class: "tile" }, h("div", { class: "tile-rot" }, rot), h("div", { class: "tile-num" }, valor),
    delta == null ? h("span", { class: "chip" }, "sem base do ano anterior") : chip(txtDelta, delta), dica ? h("div", { class: "tile-dica" }, dica) : null);
  const tiles = h("div", { class: "tiles" },
    tile(`Vendas ${c.focoNome}`, fmt.t(foco1.kg), dVol, `${fmt.varPct(dVol)} vs ano passado`, fmt.mi(foco1.val)),
    tile(`Share ${c.focoNome}`, fmt.pct(sh1), dsh, `${fmt.pp(dsh)} vs ano passado`, "participação no volume da categoria"),
    tile(`Preço médio ${c.focoNome}`, fmt.preco(foco1.val, foco1.kg) || "—", p0 ? varP(p1, p0) : null, `${fmt.varPct(p0 ? varP(p1, p0) : null)} vs ano passado`,
      cat1.kg >= 1000 ? `mercado: ${fmt.preco(cat1.val, cat1.kg)}/kg` : null),
    tile("Mercado total", fmt.t(cat1.kg), dMerc, `${fmt.varPct(dMerc)} vs ano passado`, fmt.mi(cat1.val)));

  // ---------- listas com semáforo ----------
  const lista = (titulo, sub, linhas, aoClicar, rotNome, comMercado = false) => {
    const max = Math.max(...linhas.map(l => l.kg), 1);
    const corpo = linhas.map(l => {
      const tr = h("tr", { class: aoClicar ? "clicavel" : null, tabindex: aoClicar ? "0" : null, title: aoClicar ? `Filtrar por ${l.nome}` : null },
        h("td", { class: "txt" }, h("span", { class: "farol " + farol(l.dsh), title: l.dsh == null ? "" : `Share ${fmt.pp(l.dsh)}` }), l.nome),
        h("td", { class: "barra" }, fmt.t(l.kg)),
        h("td", {}, l.dvol == null ? "—" : chip(fmt.varPct(l.dvol), l.dvol)),
        comMercado ? h("td", { class: fmt.classeVar(l.dmerc) }, l.dmerc == null ? "—" : fmt.varPct(l.dmerc)) : null,
        h("td", {}, fmt.pct(l.share)),
        h("td", {}, l.dsh == null ? "—" : chip(fmt.pp(l.dsh), l.dsh)));
      tr.children[1].style.setProperty("--barra", `${(l.kg / max) * 100}%`);
      if (aoClicar) {
        tr.addEventListener("click", () => aoClicar(l));
        tr.addEventListener("keydown", ev => { if (ev.key === "Enter") aoClicar(l); });
      }
      return tr;
    });
    return cartao(titulo, sub, h("div", { class: "tabela-wrap alta" }, h("table", { class: "det simples resumo" },
      h("thead", {}, h("tr", {}, ...[rotNome, "Vendas", "vs ano passado", ...(comMercado ? ["Mercado"] : []), "Share", "vs ano passado"].map((t, i) => h("th", { class: i === 0 ? "txt" : null }, t)))),
      h("tbody", {}, ...corpo))));
  };
  const montar = (chave, Gfoco, Gcat, chaveCat = chave) => {
    const f1 = M.agregar(B, Gfoco, chave), f0 = LY ? M.agregar(B, { ...Gfoco, meses: c.mesesLY }, chave) : new Map();
    const k1 = M.agregar(B, Gcat, chaveCat), k0 = LY ? M.agregar(B, { ...Gcat, meses: c.mesesLY }, chaveCat) : new Map();
    return [...f1].map(([k, a]) => {
      const den1 = chaveCat ? M.total(k1, k) : M.total(k1), den0 = chaveCat ? M.total(k0, k) : M.total(k0), a0 = f0.get(k);
      const s1 = M.razao(a.kg, den1.kg), s0 = LY ? M.razao(a0?.kg ?? 0, den0.kg) : null;
      return { k, kg: a.kg, f0: a0?.kg ?? 0, c1: den1.kg, c0: den0.kg, dmerc: LY ? varP(den1.kg, den0.kg) : null, dvol: LY && a0?.kg > 0 ? varP(a.kg, a0.kg) : null, share: s1, dsh: s1 != null && s0 != null ? s1 - s0 : null };
    }).filter(l => l.kg > 0);
  };
  const porSeg = (r, i) => B.dims.seg[B.itemSeg[i]], porMerc = r => B.dims.mercado[B.mercado[r]], porMarca = (r, i) => B.dims.marca[B.itemMarca[i]];
  const cats = montar(porSeg, c.foco, c.cat).map(l => ({ ...l, nome: nomeSeg(l.k) })).sort((a, b) => ORDEM_SEG.indexOf(a.k) - ORDEM_SEG.indexOf(b.k));
  const regs = montar(porMerc, { ...c.foco, mercados: M.REGIOES }, { ...c.cat, mercados: M.REGIOES }).map(l => ({ ...l, nome: l.k })).sort((a, b) => b.kg - a.kg);
  const marcas = montar(porMarca, c.foco, c.cat, null).map(l => ({ ...l, nome: l.k })).sort((a, b) => b.kg - a.kg);

  // ---------- concorrentes ----------
  const porFab = (r, i) => B.dims.fab[B.itemFab[i]];
  const fabsFoco = new Set([...c.focoMarcas].map(m => B.marcaFab.get(m)));
  const conc = montar(porFab, { ...c.base, marcas: null }, c.cat, null).filter(l => !fabsFoco.has(l.k)).map(l => ({ ...l, nome: l.k })).sort((a, b) => b.kg - a.kg).slice(0, 5);

  // ---------- itens que mais ganharam e perderam ----------
  const it1 = M.agregar(B, c.foco, (r, i) => i), it0 = LY ? M.agregar(B, { ...c.foco, meses: c.mesesLY }, (r, i) => i) : new Map();
  const deltas = [...new Set([...it1.keys(), ...it0.keys()])].map(i => ({ nome: B.dims.item[i], kg: it1.get(i)?.kg ?? 0, d: (it1.get(i)?.kg ?? 0) - (it0.get(i)?.kg ?? 0) }));
  const listaItens = (titulo, itens, cls) => cartao(titulo, `toneladas a ${cls === "sobe" ? "mais" : "menos"} que no ano passado`,
    itens.length ? h("ol", { class: "movers" }, ...itens.map(x => h("li", {}, h("span", { class: "nome", title: x.nome }, x.nome),
      h("b", { class: cls }, fmt.deltaMedida("kg", x.d)), h("small", {}, `hoje ${fmt.t(x.kg)}`)))) : h("p", { class: "nota" }, "Nenhum item nesta situação."));
  const ganham = deltas.filter(x => x.d > 0).sort((a, b) => b.d - a.d).slice(0, 5), perdem = deltas.filter(x => x.d < 0).sort((a, b) => a.d - b.d).slice(0, 5);

  // ---------- ponte de share ----------
  const gPM = div("grafico"), gPC = div("grafico");
  let pMarca = null, pCat = null;
  if (LY && dsh != null) {
    if (marcas.length > 1) {
      const m0 = M.agregar(B, { ...c.foco, meses: c.mesesLY }, porMarca);
      const todas = [...new Set([...marcas.map(l => l.k), ...m0.keys()])].map(k => ({ nome: k, v: M.razao(marcas.find(l => l.k === k)?.kg ?? 0, cat1.kg) - M.razao(m0.get(k)?.kg ?? 0, cat0.kg) }))
        .sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
      const resto = todas.slice(5).reduce((s, x) => s + x.v, 0);
      pMarca = [...todas.slice(0, 5), ...(todas.length > 5 ? [{ nome: "Outras", v: resto }] : [])];
    }
    if (cats.length > 1) {
      const p = M.ponteCategorias(cats.map(l => ({ k: l.k, f1: l.kg, f0: l.f0, c1: l.c1, c0: l.c0 })));
      if (p) pCat = [...p.perf.map(x => ({ nome: nomeSeg(x.k), v: x.v })), { nome: "Mix", v: p.mix }];
    }
  }

  // ---------- montagem ----------
  const gMes = div("grafico");
  const sinais = (c.segs ? [...c.segs] : ORDEM_SEG).flatMap(s => (B.sinais?.categorias?.[s] ?? []).slice(0, c.segs?.size === 1 ? 4 : 1).map(t => [nomeSeg(s), t]));
  raiz.replaceChildren(
    h("section", { class: "cartao abertura" }, h("div", { class: "sub" }, `Resumo · ${onde} · ${est.f.modo} ${periodo}${c.segs ? " · " + [...c.segs].map(nomeSeg).join(", ") : " · todas as categorias"}`), frase),
    tiles,
    h("div", { class: "grade2" },
      lista("Por categoria", "verde = cresce acima do mercado · clique para filtrar", cats, l => setF({ seg: [l.k] }), "Categoria", true),
      lista("Por região", "clique para filtrar", regs, l => setF({ mercado: l.k }), "Região"),
      cartao(`Vendas mês a mês — ${c.focoNome}`, "toneladas · linha cinza = mesmo mês do ano passado", gMes),
      lista(`Marcas ${c.focoNome === "Friboi" ? "Friboi" : "do recorte"}`, "share = participação na categoria", marcas, null, "Marca"),
      pMarca ? cartao(`O que explica a variação de share — por marca`, "pontos de share de cada marca · soma = variação total", gPM) : null,
      pCat ? cartao(`O que explica a variação de share — por categoria`, "desempenho dentro de cada categoria + efeito do mix", gPC,
        h("p", { class: "nota" }, "Mix = efeito de as categorias terem mudado de peso no mercado (ganha quando cresce a categoria em que o share é maior).")) : null,
      LY ? listaItens("Itens que mais cresceram", ganham, "sobe") : null,
      LY ? listaItens("Itens que mais caíram", perdem, "desce") : null,
      lista("Concorrentes", "os 5 maiores no recorte", conc, null, "Fabricante"),
      cartao("Destaques do mês", "T.BR · sinais associados, não causa",
        sinais.length ? h("ul", { class: "sinais" }, ...sinais.slice(0, 5).map(([s, t]) => h("li", {}, h("small", {}, s), h("br"), t))) : h("p", { class: "nota" }, "Nenhum destaque acima dos limiares do check."),
        h("p", { class: "nota" }, "O dado mostra o que aconteceu, não o porquê. Qualquer causa = [hipótese a validar com comercial/supply]."))),
    h("p", { class: "nota legenda" }, h("span", { class: "farol bom" }), " ganhou 1 pp ou mais de share ", h("span", { class: "farol ruim" }), " perdeu 1 pp ou mais ",
      h("span", { class: "farol neutro" }), " estável. Share = parte do volume da categoria (mesma região e período). pp = pontos percentuais. Regiões não incluem o Norte."),
  );

  const fmtPP = (v, delta) => (delta ? fmt.sinal(v, 1) : fmt.num(v, 1) + "%");
  for (const [el, passos] of [[gPM, pMarca], [gPC, pCat]]) {
    if (!passos) continue;
    const piso = Math.min(sh0, sh1) - 2.5 * Math.max(...passos.map(x => Math.abs(x.v)), 0.5);
    cascata(el, { nome: "Ano passado", v: sh0 }, passos, { nome: "Agora", v: sh1 }, fmtPP, { min: Math.max(0, Math.floor(piso)), rotacao: passos.length > 5 ? 25 : 0 });
  }

  const meses = janela13(B, c.corte);
  const serie = M.agregar(B, { ...c.foco, meses: [...meses, ...meses.map(M.anoAnt)] }, r => B.dims.periodo[B.periodo[r]]);
  const v = p => (serie.get(p) ? serie.get(p).kg / 1000 : null);
  grafico(gMes, {
    grid: { left: 8, right: 12, top: 28, bottom: 24 },
    legend: { top: 0, textStyle: { fontSize: 12.5 } },
    tooltip: { trigger: "axis", valueFormatter: x => (x == null ? "—" : fmt.num(x, fmt.casasT(x)) + " t") },
    xAxis: { type: "category", data: meses.map(fmt.mes), axisLabel: { fontSize: 12 } },
    yAxis: { type: "value", show: false },
    series: [
      { name: "Este ano", type: "bar", barMaxWidth: 30, data: meses.map(p => ({ value: v(p), itemStyle: { color: p === c.corte ? "#2F6FED" : "#A9C3F7" } })),
        label: { show: true, position: "top", fontSize: 12, fontWeight: 600, formatter: p => fmt.num(p.value, fmt.casasT(p.value)) } },
      { name: "Ano passado", type: "line", data: meses.map(p => v(M.anoAnt(p))), symbol: "none", lineStyle: { color: COR.anoAnt, width: 2, type: "dashed" }, itemStyle: { color: COR.anoAnt } },
    ],
  });
}
