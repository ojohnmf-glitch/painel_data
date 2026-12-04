// Aba "Onde agir" (antiga Regional, doc 02 §3). Ordena região × categoria pelo tamanho da perda de share em toneladas.
// Pesos sempre sobre a soma das 7 regionais (Norte não é lido por região). Só descreve; não explica causa.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { h, cartao, botoes } from "../ui.js";
import { ORDEM_SEG } from "./categorias.js";

const corDelta = d => {
  if (d == null) return "transparent";
  const a = Math.min(Math.abs(d) / 5, 1) * 0.55 + 0.05;
  return d > 0 ? `rgba(46,139,87,${a})` : d < 0 ? `rgba(192,57,43,${a})` : "transparent";
};
const chip = (txt, d) => h("span", { class: "chip " + fmt.classeVar(d) }, txt);

export function renderRegional(raiz, B, est, setUI) {
  const c = M.contexto(B, est.f);
  const nome = s => B.meta.segmentos?.[s] ?? s;
  const campo = c.campo, rotMed = campo === "val" ? "valor" : "volume";
  const regioes = M.REGIOES.filter(r => B.idx.mercado.has(r));
  const cats = ORDEM_SEG.filter(s => B.dims.seg.includes(s) && (!c.segs || c.segs.has(s)));
  if (!c.temLY) { raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem base do ano anterior para o período escolhido.")); return; }
  const mercados = [...regioes, "T.BR"];
  const chave = (r, i) => `${B.dims.mercado[B.mercado[r]]}|${B.dims.seg[B.itemSeg[i]]}`;
  const Gcat = { ...c.cat, mercados }, Gfoco = { ...c.foco, mercados };
  const a = { c1: M.agregar(B, Gcat, chave), c0: M.agregar(B, { ...Gcat, meses: c.mesesLY }, chave),
    f1: M.agregar(B, Gfoco, chave), f0: M.agregar(B, { ...Gfoco, meses: c.mesesLY }, chave) };
  const soma = (mapa, reg, segs, k = campo) => segs.reduce((s, sg) => s + (mapa.get(`${reg}|${sg}`)?.[k] ?? 0), 0);
  const celula = (reg, segs) => {
    const c1 = soma(a.c1, reg, segs), c0 = soma(a.c0, reg, segs), f1 = soma(a.f1, reg, segs), f0 = soma(a.f0, reg, segs);
    return { c1, c0, f1, f0, e: M.efeitos(f1, f0, c1, c0) };
  };
  const precoDe = (mapa, reg, segs) => M.precoKg({ kg: soma(mapa, reg, segs, "kg"), val: soma(mapa, reg, segs, "val") });
  // marca do foco com mais volume em cada região × categoria: é dela o DP mostrado (DP não se soma entre marcas)
  const porMarca = M.agregar(B, Gfoco, (r, i) => `${chave(r, i)}|${B.dims.marca[B.itemMarca[i]]}`);
  const lider = new Map();
  for (const [k, v] of porMarca) {
    const [reg, seg, marca] = k.split("|"), id = `${reg}|${seg}`;
    if (!lider.has(id) || v.kg > lider.get(id).kg) lider.set(id, { marca, kg: v.kg });
  }
  const dp = (reg, seg, marca) => {
    const d1 = M.distMarca(B, reg, c.corte, marca, seg)?.dp, d0 = M.distMarca(B, reg, M.anoAnt(c.corte), marca, seg)?.dp;
    return d1 == null ? null : { v: d1, d: d0 == null ? null : d1 - d0 };
  };
  const celDP = x => (x ? h("td", {}, fmt.num(x.v, 0), x.d == null ? null : h("small", { class: fmt.classeVar(x.d) }, ` ${fmt.sinal(x.d, 0)}`)) : h("td", {}, "—"));
  const efe = v => chip(fmt.deltaMedida(campo, v), v);

  // ---------- ranking região × categoria ----------
  const pares = regioes.flatMap(reg => cats.map(seg => {
    const x = celula(reg, [seg]);
    if (!x.e || x.f1 + x.f0 <= 0) return null;
    const m = lider.get(`${reg}|${seg}`)?.marca;
    return { reg, seg, ...x, idx: M.indice(precoDe(a.f1, reg, [seg]), precoDe(a.c1, reg, [seg])), marca: m, dp: m ? dp(reg, seg, m) : null };
  }).filter(Boolean)).sort((x, y) => x.e.porShare - y.e.porShare);
  if (!pares.length) { raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem venda no recorte. Ajuste ou limpe os filtros.")); return; }

  const porReg = regioes.map(reg => {
    const x = celula(reg, cats);
    const dela = pares.filter(p => p.reg === reg);
    return { reg, ...x, pior: dela[0], melhor: dela.at(-1) };
  }).filter(l => l.e).sort((x, y) => x.e.porShare - y.e.porShare);
  const totReg = porReg.reduce((s, l) => s + l.c1, 0);

  // região do raio-X: escolhida na aba, senão a do filtro, senão a que mais perde por share
  const sel = regioes.includes(est.ui.reg) ? est.ui.reg : regioes.includes(est.f.mercado) ? est.f.mercado : porReg[0].reg;

  // ---------- frase de abertura ----------
  const pior = pares[0], melhor = pares.at(-1), regPior = porReg[0];
  const frase = h("p", { class: "manchete" },
    regPior.e.porShare < 0
      ? [`A regional que mais pede atenção é `, h("b", {}, regPior.reg), `: perdeu `, h("b", { class: "desce" }, fmt.pp(regPior.e.dshare)), ` de share, o equivalente a `,
        h("b", { class: "desce" }, fmt.deltaMedida(campo, regPior.e.porShare)), `. `]
      : [`Nenhuma regional perde share no recorte. `],
    pior.e.porShare < 0 ? [`A maior perda está em `, h("b", {}, `${pior.reg} · ${nome(pior.seg)}`), ` (`, h("b", { class: "desce" }, fmt.deltaMedida(campo, pior.e.porShare)), `). `] : null,
    melhor.e.porShare > 0 ? [`O maior ganho está em `, h("b", {}, `${melhor.reg} · ${nome(melhor.seg)}`), ` (`, h("b", { class: "sobe" }, fmt.deltaMedida(campo, melhor.e.porShare)), `).`] : null);

  const cab = (rots, txt = [0]) => h("thead", {}, h("tr", {}, ...rots.map((t, i) => h("th", { class: txt.includes(i) ? "txt" : null }, t))));
  const clicavel = (tr, reg) => {
    tr.classList.add("clicavel"); tr.tabIndex = 0; tr.title = `Abrir o raio-X de ${reg}`;
    if (reg === sel) tr.classList.add("sel");
    const ir = () => setUI({ reg });
    tr.addEventListener("click", ir);
    tr.addEventListener("keydown", ev => { if (ev.key === "Enter") ir(); });
    return tr;
  };
  const tabRank = h("table", { class: "det simples resumo" },
    cab(["Região · categoria", "Mercado", "Mercado vs AA", `Share ${c.focoNome}`, "Share vs AA", "Efeito do share", "Efeito do mercado", "Preço vs categoria", "DP da marca líder"]),
    h("tbody", {}, ...pares.map(p => clicavel(h("tr", {},
      h("td", { class: "txt" }, `${p.reg} · ${nome(p.seg)}`),
      h("td", {}, fmt.medida(campo, p.c1)),
      h("td", { class: fmt.classeVar(p.e.dmerc) }, fmt.varPct(p.e.dmerc)),
      h("td", {}, fmt.pct(p.e.share)),
      h("td", {}, chip(fmt.pp(p.e.dshare), p.e.dshare)),
      h("td", {}, efe(p.e.porShare)),
      h("td", { class: fmt.classeVar(p.e.porMercado) }, fmt.deltaMedida(campo, p.e.porMercado)),
      h("td", {}, p.idx == null ? "" : fmt.num(p.idx, 0)),
      p.dp ? (() => { const td = celDP(p.dp); td.prepend(h("small", {}, `${p.marca} `)); return td; })() : h("td", {}, "—")), p.reg))));

  // ---------- por região ----------
  const fabChave = (r, i) => `${B.dims.mercado[B.mercado[r]]}|${B.dims.fab[B.itemFab[i]]}`;
  const fab1 = M.agregar(B, Gcat, fabChave), fab0 = M.agregar(B, { ...Gcat, meses: c.mesesLY }, fabChave);
  const fabsFoco = new Set([...c.focoMarcas].map(m => B.marcaFab.get(m)));
  const concorrente = l => {
    let melhorF = null;
    for (const f of B.dims.fab) {
      if (fabsFoco.has(f)) continue;
      const s1 = M.razao(fab1.get(`${l.reg}|${f}`)?.[campo] ?? 0, l.c1), s0 = M.razao(fab0.get(`${l.reg}|${f}`)?.[campo] ?? 0, l.c0);
      if (s1 != null && s0 != null && (!melhorF || s1 - s0 > melhorF.d)) melhorF = { f, d: s1 - s0 };
    }
    return melhorF && melhorF.d > 0.05 ? `${melhorF.f} (${fmt.pp(melhorF.d)})` : "nenhum ganha share";
  };
  const tabReg = h("table", { class: "det simples resumo" },
    cab(["Região", "Peso", "Share", "Share vs AA", "Efeito do share", "Categoria que mais pesa", "Concorrente que mais ganha"], [0, 5, 6]),
    h("tbody", {}, ...porReg.map(l => clicavel(h("tr", {},
      h("td", { class: "txt" }, h("span", { class: "farol " + (l.e.dshare >= 1 ? "bom" : l.e.dshare <= -1 ? "ruim" : "") }), l.reg),
      h("td", {}, fmt.pct(M.razao(l.c1, totReg))),
      h("td", {}, fmt.pct(l.e.share)),
      h("td", {}, chip(fmt.pp(l.e.dshare), l.e.dshare)),
      h("td", {}, efe(l.e.porShare)),
      h("td", { class: "txt" }, l.pior && l.pior.e.porShare < 0 ? `${nome(l.pior.seg)} (${fmt.deltaMedida(campo, l.pior.e.porShare)})` : "nenhuma perde"),
      h("td", { class: "txt" }, concorrente(l))), l.reg))));

  // ---------- matriz região × categoria ----------
  const colunas = [...cats.map(s => ({ rot: nome(s), segs: [s] })), ...(cats.length > 1 ? [{ rot: "Total", segs: cats }] : [])];
  const matriz = h("table", { class: "matriz" },
    h("thead", {}, h("tr", {}, h("th", {}, "Região"), ...colunas.map(k => h("th", {}, k.rot)))),
    h("tbody", {}, ...regioes.map(reg => h("tr", {}, h("th", { scope: "row" }, reg), ...colunas.map(k => {
      const e = celula(reg, k.segs).e;
      const td = h("td", {}, e ? h("b", {}, fmt.pct(e.share)) : "—", e ? h("small", {}, fmt.pp(e.dshare)) : null);
      td.style.background = corDelta(e?.dshare);
      return td;
    })))));

  // ---------- raio-X da região: distância para o Brasil ----------
  const raioX = cats.map(seg => {
    const r = celula(sel, [seg]), br = celula("T.BR", [seg]);
    if (!r.e || !br.e) return null;
    const m = lider.get(`${sel}|${seg}`)?.marca;
    const pr = precoDe(a.f1, sel, [seg]), pb = precoDe(a.f1, "T.BR", [seg]);
    return { seg, r, br, gap: r.e.share - br.e.share, pot: ((br.e.share - r.e.share) / 100) * r.c1, pr, dpreco: pr && pb ? (pr / pb - 1) * 100 : null,
      marca: m, dpR: m ? dp(sel, seg, m) : null, dpB: m ? dp("T.BR", seg, m) : null };
  }).filter(Boolean).sort((x, y) => x.gap - y.gap);
  const tabX = h("table", { class: "det simples resumo" },
    cab(["Categoria", `Share em ${sel}`, "Share no Brasil", "Diferença", "Se tivesse o share do Brasil", `Preço ${c.focoNome} R$/kg`, "Preço vs Brasil", "Marca líder", `DP em ${sel}`, "DP no Brasil"], [0, 7]),
    h("tbody", {}, ...raioX.map(x => h("tr", {},
      h("td", { class: "txt" }, h("span", { class: "farol " + (x.gap >= 1 ? "bom" : x.gap <= -1 ? "ruim" : "") }), nome(x.seg)),
      h("td", {}, fmt.pct(x.r.e.share), h("small", { class: fmt.classeVar(x.r.e.dshare) }, ` ${fmt.pp(x.r.e.dshare)}`)),
      h("td", {}, fmt.pct(x.br.e.share)),
      h("td", {}, chip(fmt.pp(x.gap), x.gap)),
      h("td", { class: x.pot > 0 ? "sobe" : null }, x.pot > 0 ? fmt.deltaMedida(campo, x.pot) : "já está acima"),
      h("td", {}, x.pr == null ? "" : "R$ " + fmt.num(x.pr, 2)),
      h("td", {}, x.dpreco == null ? "" : fmt.varPct(x.dpreco)),
      h("td", { class: "txt" }, x.marca ?? "—"), celDP(x.dpR), celDP(x.dpB)))));

  const per = `${est.f.modo} ${c.meses.length > 1 ? fmt.mes(c.meses[0]) + "–" : ""}${fmt.mes(c.corte)} vs ano anterior`;
  raiz.replaceChildren(
    h("section", { class: "cartao abertura" }, h("div", { class: "sub" }, `Onde agir · ${c.focoNome} · ${per}${c.segs ? " · " + cats.map(nome).join(", ") : " · todas as categorias"} · em ${rotMed}`), frase),
    h("div", { class: "grade2" },
      h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, "Qual regional pede atenção"), h("span", { class: "sub" }, `${per} · da maior perda por share para o maior ganho · clique para abrir o raio-X`)),
        h("div", { class: "tabela-wrap alta" }, tabReg)),
      h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, "Em qual categoria — região × categoria"), h("span", { class: "sub" }, "da maior perda por share para o maior ganho · clique para abrir o raio-X da região")),
        h("div", { class: "tabela-wrap" }, tabRank),
        h("p", { class: "nota" }, `Efeito do share = variação de share × tamanho atual do mercado: quanto ${c.focoNome} vendeu a menos (ou a mais) por ter mudado de participação. Efeito do mercado = o que mudou só porque a categoria cresceu ou encolheu. Os dois somados dão a variação total de ${c.focoNome}. Preço vs categoria: 100 = igual à média da categoria na região. DP = mês de ${fmt.mes(c.corte)} da marca de ${c.focoNome} com mais volume ali, com a variação em pontos vs ${fmt.mes(M.anoAnt(c.corte))}.`)),
      h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, `Raio-X de ${sel} — distância para o Brasil`), h("span", { class: "sub" }, per)),
        h("div", { class: "barra-topo" }, botoes(Object.fromEntries(regioes.map(r => [r, r])), sel, v => setUI({ reg: v }))),
        h("div", { class: "tabela-wrap alta" }, tabX),
        h("p", { class: "nota" }, `"Se tivesse o share do Brasil" = (share Brasil − share na região) × mercado da região. É referência de tamanho, não meta: o Brasil inclui o Norte e a própria região, e cada praça tem concorrência diferente. Preço, promoção e distribuição são sinais associados ao volume; o dado não prova causa. Qualquer causa = [hipótese a validar com comercial/supply].`)),
      h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, `Share ${rotMed} ${c.focoNome} por região × categoria`), h("span", { class: "sub" }, "cor = variação em pp vs ano anterior")),
        h("div", { class: "tabela-wrap alta" }, matriz))),
    h("p", { class: "nota legenda" }, "Norte não é lido por região; pesos sobre a soma das 7 regionais (≈ 83% do T.BR). O ranking e a matriz mostram sempre as 7 regionais, independentemente do filtro de Região."),
  );
}
