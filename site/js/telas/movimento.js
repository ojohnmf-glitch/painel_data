// Visão geral: (1) variação em % do foco contra o mercado monitorado — total, por categoria e por região;
// (2) contribuição de cada marca e de cada categoria para a variação do share total. Só descreve; não afirma causa.
// Toneladas e R$ ficam no tooltip, não nos títulos.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { COR } from "../cores.js";
import { h, div, grafico } from "../ui.js";
import { ORDEM_SEG } from "./categorias.js";

const COR_MERC = COR.mercado, COR_FOCO = COR.friboi, COR_MIX = "#8E7CC3";

let aberto = false; // o bloco de contribuição abre recolhido; se o usuário abrir, continua aberto ao trocar filtros

/** Devolve { els, desenhar } ou null se não houver base do ano anterior. */
export function blocoMovimento(B, c, modo, setF) {
  if (!c.temLY) return null;
  const campo = c.campo, rotMed = campo === "val" ? "valor" : "volume";
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const LY = G => ({ ...G, meses: c.mesesLY });
  const v = (mapa, k) => mapa.get(k)?.[campo] ?? 0;
  const tot = G => M.total(M.agregar(B, G))[campo];
  const porSeg = (r, i) => B.dims.seg[B.itemSeg[i]], porReg = r => B.dims.mercado[B.mercado[r]], porMarca = (r, i) => B.dims.marca[B.itemMarca[i]];
  const c1 = tot(c.cat), c0 = tot(LY(c.cat)), f1 = tot(c.foco), f0 = tot(LY(c.foco));
  if (c1 <= 0 || c0 <= 0) return null;
  const per = fmt.rotPeriodo(modo, c.meses), perLY = fmt.periodo(c.mesesLY);
  const med = x => fmt.medida(campo, x);

  // cada taxa sobre o valor anterior da própria série
  const linha = (rot, k, C1, C0, F1, F0) => {
    const s1 = M.razao(F1, C1), s0 = M.razao(F0, C0);
    return { rot, k, c1: C1, c0: C0, f1: F1, f0: F0, vm: M.varP(C1, C0), vf: M.varP(F1, F0), dsh: s1 != null && s0 != null ? s1 - s0 : null };
  };
  const total = linha("Total", "_", c1, c0, f1, f0);
  const par = (chave, Gc, Gf) => {
    const k1 = M.agregar(B, Gc, chave), k0 = M.agregar(B, LY(Gc), chave), x1 = M.agregar(B, Gf, chave), x0 = M.agregar(B, LY(Gf), chave);
    return (k, rot) => linha(rot, k, v(k1, k), v(k0, k), v(x1, k), v(x0, k));
  };
  const cats = ORDEM_SEG.filter(s => B.dims.seg.includes(s) && (!c.segs || c.segs.has(s)));
  const deCat = par(porSeg, c.cat, c.foco);
  const linCat = cats.map(s => deCat(s, nomeSeg(s))).filter(l => l.c1 > 0 || l.c0 > 0);
  const regioes = M.REGIOES.filter(r => B.idx.mercado.has(r));
  const deReg = par(porReg, { ...c.cat, mercados: regioes }, { ...c.foco, mercados: regioes });
  const regs = regioes.map(r => deReg(r, r)).filter(l => l.c1 > 0 || l.c0 > 0), somaReg = regs.reduce((s, l) => s + l.c1, 0);
  const linReg = regs.sort((x, y) => y.c1 - x.c1).map(l => ({ ...l, rot: `${l.k === c.mercado ? "● " : ""}${fmt.regiao(l.k)} (${fmt.num(M.razao(l.c1, somaReg), 0)}%)` }));

  // veredito: o foco foi melhor ou pior que o mercado no mesmo recorte?
  const dif = total.vf != null && total.vm != null ? total.vf - total.vm : null;
  const verbo = x => (x == null ? "—" : Math.abs(x) < 0.05 ? "ficou estável" : x > 0 ? `cresceu ${fmt.num(x, 1)}%` : `caiu ${fmt.num(-x, 1)}%`);
  const veredito = dif == null ? null : h("p", { class: "veredito" }, `${c.focoNome} `, h("b", { class: fmt.classeVar(total.vf) }, verbo(total.vf)), ` e o mercado monitorado `,
    h("b", { class: fmt.classeVar(total.vm) }, verbo(total.vm)), `: ${c.focoNome} foi `,
    h("b", { class: fmt.classeVar(dif) }, Math.abs(dif) < 0.05 ? "igual ao mercado" : `${fmt.num(Math.abs(dif), 1)} p.p. ${dif > 0 ? "melhor" : "pior"} que o mercado`), ` em ${rotMed}.`);

  // contribuição para a variação do share total
  const sh1 = M.razao(f1, c1), sh0 = M.razao(f0, c0), dsh = sh1 - sh0;
  const m1 = M.agregar(B, c.foco, porMarca), m0 = M.agregar(B, LY(c.foco), porMarca);
  let pMarca = [...new Set([...m1.keys(), ...m0.keys()])].map(k => ({ nome: k, d: M.razao(v(m1, k), c1) - M.razao(v(m0, k), c0), s1: M.razao(v(m1, k), c1), s0: M.razao(v(m0, k), c0) }))
    .sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
  if (pMarca.length > 6) pMarca = [...pMarca.slice(0, 6), { nome: "Outras marcas", d: pMarca.slice(6).reduce((s, x) => s + x.d, 0) }];
  const ponte = linCat.length > 1 ? M.ponteCategorias(linCat.map(l => ({ k: l.k, f1: l.f1, f0: l.f0, c1: l.c1, c0: l.c0 }))) : null;
  const pCat = ponte ? [...ponte.perf.map(x => { const l = linCat.find(y => y.k === x.k); return { nome: l.rot, d: x.v, dentro: l.dsh, peso0: M.razao(l.c0, c0) }; }),
    { nome: "Efeito de mix", d: ponte.mix, mix: true }] : null;
  const trivial = pMarca.length < 2 && !pCat; // uma marca numa categoria só: não há o que decompor
  const soma = p => p.reduce((s, x) => s + x.d, 0);
  const fecha = (p, partes) => { const s = soma(p), okF = Math.abs(s - dsh) < 0.05;
    return h("p", { class: "fecha" }, `Fechamento: ${partes} = `, h("b", {}, fmt.ppt(s)), ` · variação do share total = `, h("b", {}, fmt.ppt(dsh)), okF ? " ✓" : " ⚠ não fecha — avisar quem mantém o painel"); };

  const painel = (titulo, sub, ...corpo) => h("div", { class: "mov-painel" }, h("h3", {}, titulo), h("div", { class: "sub" }, sub), ...corpo);
  const alt = n => `height:${Math.max(110, 34 + n * 30)}px`;
  const gTot = div("grafico", alt(2)), gCat = div("grafico", alt(linCat.length * 1.5)), gReg = div("grafico", alt(linReg.length * 1.5));
  const gPM = div("grafico", alt(pMarca.length + 1)), gPC = pCat ? div("grafico", alt(pCat.length + 1)) : null;
  const leg = () => h("span", { class: "mov-leg" }, h("i", { style: `background:${COR_MERC}` }), "Mercado", h("i", { style: `background:${COR_FOCO}` }), c.focoNome);
  const s1 = h("section", { class: "cartao bloco" },
    h("header", {}, h("h2", {}, `${c.focoNome} × mercado — variação de ${rotMed} (%)`), h("span", { class: "sub" }, `${fmt.regiao(c.mercado)} · ${per} vs. ${perLY} · cada taxa sobre o ${rotMed} anterior da própria série`)),
    veredito,
    h("div", { class: "mov" },
      painel("Total do recorte", "mesma escala, origem em zero", gTot, h("p", { class: "nota" }, "Mercado monitorado = todas as marcas lidas pela NIQ no recorte. Passe o mouse para ver toneladas e R$.")),
      painel("Por categoria", ["variação % · ", leg()], gCat, h("p", { class: "nota" }, "Clique numa barra para abrir a categoria.")),
      painel("Por região", [`variação % · entre parênteses, o peso da região no mercado das 7 regionais${M.REGIOES.includes(c.mercado) ? " · ● = regional escolhida" : ""} · `, leg()], gReg, h("p", { class: "nota" }, "Sempre as 7 regionais; o Norte não é lido por região. Clique numa barra para abrir a regional."))));
  const s2 = h("details", { class: "cartao bloco recolhe" },
    h("summary", {}, h("h2", {}, `Análise detalhada — contribuição para a variação do share total de ${c.focoNome}`), h("span", { class: "sub" }, `share ${rotMed} ${fmt.pct(sh0)} → ${fmt.pct(sh1)} (${fmt.ppt(dsh)}) · ${per} vs. ${perLY} · por marca e por categoria, em p.p.`)),
    h("div", { class: "mov dois" },
      painel("Por marca", "p.p. do share total que cada marca somou ou tirou", gPM, fecha(pMarca, "soma das marcas")),
      gPC ? painel("Por categoria", "parcela da variação do share total atribuída a cada categoria + efeito de mix", gPC, fecha(pCat, "categorias + mix")) : null),
    h("p", { class: "nota" }, h("b", {}, "Duas medidas diferentes. "), `"Variação do share dentro da categoria" (caixas do topo) = quanto a participação de ${c.focoNome} mudou naquela categoria. ` +
      `"Contribuição para a variação do share total" (aqui) = quanto dessa mudança pesa no share agregado: variação dentro da categoria × peso da categoria no mercado no período anterior. ` +
      `Efeito de mix = as categorias mudaram de peso no mercado (soma quando cresce a categoria em que o share é maior). O dado mostra o que aconteceu, não o porquê. Qualquer causa = [hipótese a validar com comercial/supply].`));

  // folga para o rótulo do valor caber fora da barra sem invadir o nome da linha
  const folga = (x, estreito) => Math.max(Math.abs(x.min), Math.abs(x.max), 0.5) * (estreito ? 1 : 0.42);
  const eixos = (rots, largura, estreito = false) => ({
    grid: { left: 8, right: 12, top: 6, bottom: 6, containLabel: true },
    xAxis: { type: "value", show: false, min: x => (x.min < 0 ? x.min - folga(x, estreito) : 0), max: x => (x.max > 0 ? x.max + folga(x, estreito) : 0) },
    yAxis: { type: "category", inverse: true, data: rots, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { fontSize: 12.5, color: "#1D2433", width: largura, overflow: "truncate" } },
  });
  const rotulo = fmtV => ({ show: true, fontSize: 12.5, color: "#1D2433", position: "right", formatter: p => (p.value == null ? "" : fmtV(p.value)) });
  const lado = d => ({ value: d, label: { position: d < 0 ? "left" : "right" } });
  const zero = { silent: true, symbol: "none", lineStyle: { color: "#7B8598", width: 1 }, label: { show: false }, data: [{ xAxis: 0 }] };
  const detalhe = (nome, a1, a0) => `${nome}: <b>${fmt.varPct(M.varP(a1, a0))}</b> (${med(a0)} → ${med(a1)}, ${fmt.deltaMedida(campo, a1 - a0)})`;
  const dica = l => `<b>${l.rot}</b><br>${detalhe("Mercado", l.c1, l.c0)}<br>${detalhe(c.focoNome, l.f1, l.f0)}` + (l.dsh == null ? "" : `<br>Variação do share dentro ${l.k === "_" ? "do recorte" : "da linha"}: ${fmt.ppt(l.dsh)}`);
  const duplo = (el, linhas, larg) => grafico(el, {
    ...eixos(linhas.map(l => l.rot), larg, el.clientWidth < 420),
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, formatter: ps => dica(linhas[ps[0].dataIndex]) },
    series: [["Mercado", COR_MERC, l => l.vm], [c.focoNome, COR_FOCO, l => l.vf]].map(([nome, cor, d], n) => ({
      name: nome, type: "bar", barMaxWidth: 13, barGap: "10%", itemStyle: { color: cor, borderRadius: 2 }, data: linhas.map(l => (d(l) == null ? null : lado(d(l)))), label: rotulo(fmt.varPct), markLine: n ? undefined : zero })),
  });
  const simples = (el, linhas, cor, dicaL) => grafico(el, {
    ...eixos(linhas.map(l => l.nome), 150, el.clientWidth < 420),
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, formatter: ps => dicaL(linhas[ps[0].dataIndex]) },
    series: [{ type: "bar", barMaxWidth: 20, data: linhas.map(l => ({ ...lado(l.d), itemStyle: { color: cor(l), borderRadius: 3 } })), label: rotulo(x => fmt.sinal(x, 1)), markLine: zero }],
  });
  const desenhar = () => {
    grafico(gTot, {
      ...eixos(["Mercado monitorado", c.focoNome], 150),
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, formatter: ps => (ps[0].dataIndex ? detalhe(c.focoNome, f1, f0) : detalhe("Mercado monitorado", c1, c0)) },
      series: [{ type: "bar", barMaxWidth: 26, data: [{ ...lado(total.vm), itemStyle: { color: COR_MERC, borderRadius: 3 } }, { ...lado(total.vf), itemStyle: { color: COR_FOCO, borderRadius: 3 } }],
        label: { ...rotulo(fmt.varPct), fontWeight: 700, fontSize: 14 }, markLine: zero }],
    });
    const cCat = duplo(gCat, linCat, 110), cReg = duplo(gReg, linReg, 175);
    if (setF) {
      cCat.on("click", p => setF({ aba: "categorias", ui: { cat: linCat[p.dataIndex].k } }));
      cReg.on("click", p => setF({ aba: "regional", mercado: linReg[p.dataIndex].k }));
    }
    if (trivial) return;
    s2.open = aberto;
    const pontes = () => {
    const corPP = l => (l.tot ? COR.anoAtual : l.mix ? COR_MIX : Number(l.d.toFixed(1)) < 0 ? COR.desce : Number(l.d.toFixed(1)) > 0 ? COR.sobe : COR.neutro);
    const comTotal = p => [{ nome: "Variação do share total", d: dsh, tot: true }, ...p];
    const cab = l => `<b>${l.nome}</b><br>`;
    simples(gPM, comTotal(pMarca), corPP, l => cab(l) + (l.tot ? `Share ${rotMed}: ${fmt.pct(sh0)} → ${fmt.pct(sh1)} (${fmt.ppt(dsh)})`
      : `Contribuição para a variação do share total: <b>${fmt.ppt(l.d)}</b>` + (l.s1 == null ? "" : `<br>Share da marca na categoria: ${fmt.pct(l.s0)} → ${fmt.pct(l.s1)}`)));
    if (gPC) simples(gPC, comTotal(pCat), corPP, l => cab(l) + (l.tot ? `Share ${rotMed}: ${fmt.pct(sh0)} → ${fmt.pct(sh1)} (${fmt.ppt(dsh)})`
      : l.mix ? `Contribuição para a variação do share total: <b>${fmt.ppt(l.d)}</b><br>Vem da mudança de peso das categorias no mercado, não do desempenho dentro delas.`
      : `Contribuição para a variação do share total: <b>${fmt.ppt(l.d)}</b><br>Variação do share dentro da categoria: ${fmt.ppt(l.dentro)}<br>Peso da categoria no mercado em ${perLY}: ${fmt.pct(l.peso0)}`));    };
    // os gráficos só são desenhados com o bloco aberto (recolhido, não têm largura)
    if (aberto) pontes();
    s2.addEventListener("toggle", () => { aberto = s2.open; if (aberto) pontes(); });
  };
  return { els: trivial ? [s1] : [s1, s2], desenhar };
}
