// Aba "Itens": qual SKU não está performando. Respeita todos os filtros; sem filtro de marca, o foco é Friboi.
// DP de item = máximo entre UPCs (≈ tendência, não nível exato). Diagnóstico descritivo, não causa.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { COR } from "../cores.js";
import { h, cartao, div, grafico, botoes } from "../ui.js";

const DIAG = {
  distribuicao: { rot: "perdeu distribuição", cls: "desce", cor: "#C0392B" },
  giro: { rot: "cai com DP estável", cls: "desce", cor: "#E08E79" },
  semdp: { rot: "cai (sem DP)", cls: "desce", cor: "#E08E79" },
  saiu: { rot: "sem venda no período", cls: "desce", cor: "#7F7F7F" },
  estavel: { rot: "estável", cls: "", cor: "#A5A5A5" },
  cresce: { rot: "cresce", cls: "sobe", cor: "#2E8B57" },
  novo: { rot: "novo", cls: "sobe", cor: "#2F6FED" },
};
const ORDENS = { volume: "Maior volume", alta: "Maiores altas", queda: "Maiores quedas" };
const EM_QUEDA = new Set(["distribuicao", "giro", "semdp", "saiu"]);

export function renderItens(raiz, B, est, setUI) {
  const c = M.contexto(B, est.f);
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  if (!c.temLY) { raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem base do ano anterior para o período escolhido.")); return; }
  const porItem = (r, i) => i, porSeg = (r, i) => B.itemSeg[i];
  const it1 = M.agregar(B, c.foco, porItem), it0 = M.agregar(B, { ...c.foco, meses: c.mesesLY }, porItem);
  const seg1 = M.agregar(B, c.cat, porSeg), seg0 = M.agregar(B, { ...c.cat, meses: c.mesesLY }, porSeg);
  const mes1 = M.agregar(B, { ...c.foco, meses: [c.corte] }, porItem), mes0 = M.agregar(B, { ...c.foco, meses: [M.anoAnt(c.corte)] }, porItem);
  const totFoco = [...it1.values()].reduce((s, a) => s + a.kg, 0);
  if (totFoco <= 0) { raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem venda no recorte. Ajuste ou limpe os filtros.")); return; }

  const itens = [...new Set([...it1.keys(), ...it0.keys()])].map(i => {
    const a1 = it1.get(i), a0 = it0.get(i), kg1 = a1?.kg ?? 0, kg0 = a0?.kg ?? 0, s = B.itemSeg[i];
    const d1 = M.distItem(B, c.mercado, c.corte, i), d0 = M.distItem(B, c.mercado, M.anoAnt(c.corte), i);
    const ddp = d1 && d0 ? d1.dp - d0.dp : d0 && !d1 ? -d0.dp : null;
    const giro = (m, d) => (d && d.dp >= 1 && m?.kg > 0 ? m.kg / d.dp : null);
    const g1 = giro(mes1.get(i), d1), g0 = giro(mes0.get(i), d0);
    const sh1 = M.razao(kg1, seg1.get(s)?.kg ?? 0), sh0 = M.razao(kg0, seg0.get(s)?.kg ?? 0);
    return { i, nome: B.dims.item[i], seg: B.dims.seg[s], kg1, kg0, d: kg1 - kg0, dv: M.varP(kg1, kg0), peso: (kg1 / totFoco) * 100,
      sh1, dsh: sh1 != null && sh0 != null ? sh1 - sh0 : null, preco: M.precoKg(a1), idx: M.indice(M.precoKg(a1), M.precoKg(seg1.get(s))),
      dp: d1?.dp ?? null, ddp, aprox: !!B.itemMulti[i], g1, dg: g1 != null && g0 != null ? M.varP(g1, g0) : null, diag: M.diagItem(kg1, kg0, ddp) };
  });
  const ordem = ORDENS[est.ui.ito] ? est.ui.ito : "volume";
  itens.sort(ordem === "queda" ? (x, y) => x.d - y.d : ordem === "alta" ? (x, y) => y.d - x.d : (x, y) => y.kg1 - x.kg1);

  // ---------- números principais ----------
  const ativos = itens.filter(x => x.kg1 > 0), caem = itens.filter(x => EM_QUEDA.has(x.diag)), sobem = itens.filter(x => x.diag === "cresce" || x.diag === "novo");
  const somaD = l => l.reduce((s, x) => s + x.d, 0);
  const top5 = [...ativos].sort((x, y) => y.kg1 - x.kg1).slice(0, 5).reduce((s, x) => s + x.peso, 0);
  const porDiag = k => caem.filter(x => x.diag === k);
  const tile = (rot, v, chipTxt, cls, dica) => h("div", { class: "tile" }, h("div", { class: "tile-rot" }, rot), h("div", { class: "tile-num" }, v),
    h("span", { class: "chip " + cls }, chipTxt), dica ? h("div", { class: "tile-dica" }, dica) : null);
  const tiles = h("div", { class: "tiles" },
    tile("Itens em queda", String(caem.length), `${fmt.deltaMedida("kg", somaD(caem))} vs ano passado`, "desce", `de ${itens.length} itens no recorte`),
    tile("Perderam distribuição", String(porDiag("distribuicao").length), fmt.deltaMedida("kg", somaD(porDiag("distribuicao"))), "desce", `DP caiu ${M.LIM_DP} pontos ou mais`),
    tile("Caem com DP estável", String(porDiag("giro").length), fmt.deltaMedida("kg", somaD(porDiag("giro"))), "desce", "o ponto de venda tem o item, mas vende menos"),
    tile("Itens em alta", String(sobem.length), `${fmt.deltaMedida("kg", somaD(sobem))} vs ano passado`, "sobe", `os 5 maiores itens somam ${fmt.pct(top5)} do volume`));

  // ---------- tabela ----------
  const chip = (txt, d) => h("span", { class: "chip " + fmt.classeVar(d) }, txt);
  const delta = (d, casas = 0) => (d == null ? null : h("small", { class: fmt.classeVar(d, casas) }, ` ${fmt.sinal(d, casas)}`));
  const tabela = h("table", { class: "det simples itens" },
    h("thead", {}, h("tr", {}, ...["Item", "Vendas", "vs ano passado (t)", "vs ano passado (%)", "Share na categoria", "Preço R$/kg", "Preço vs categoria", "DP", "Venda por ponto de DP", "Leitura"]
      .map((t, k) => h("th", { class: k === 0 || k === 9 ? "txt" : null }, t)))),
    h("tbody", {}, ...itens.map(x => h("tr", { "data-nome": `${x.nome} ${nomeSeg(x.seg)}`.toUpperCase() },
      h("td", { class: "txt", title: `${x.nome} · ${nomeSeg(x.seg)}` }, x.nome),
      h("td", {}, fmt.t(x.kg1)),
      h("td", {}, chip(fmt.deltaMedida("kg", x.d), x.d)),
      h("td", { class: fmt.classeVar(x.dv) }, x.dv == null ? "—" : fmt.varPct(x.dv)),
      h("td", {}, x.sh1 == null ? "—" : fmt.pct(x.sh1), delta(x.dsh, 1)),
      h("td", {}, x.preco == null ? "" : fmt.num(x.preco, 2)),
      h("td", {}, x.idx == null ? "" : fmt.num(x.idx, 0)),
      h("td", {}, x.dp == null ? "—" : (x.aprox ? "≈ " : "") + fmt.num(x.dp, 0), delta(x.ddp, 0)),
      h("td", {}, x.g1 == null ? "—" : fmt.num(x.g1, 0) + " kg", x.dg == null ? null : h("small", { class: fmt.classeVar(x.dg) }, ` ${fmt.varPct(x.dg)}`)),
      h("td", { class: "txt" }, h("span", { class: "chip " + DIAG[x.diag].cls }, DIAG[x.diag].rot))))));

  // busca na tabela: filtra as linhas na hora, sem redesenhar a aba (aceita mais de uma palavra, em qualquer ordem)
  const busca = h("input", { type: "search", class: "busca", placeholder: "Buscar item, marca ou categoria", "aria-label": "Buscar item na tabela" });
  const contagem = h("span", { class: "sub" }, `${itens.length} itens`);
  busca.addEventListener("input", () => {
    const termos = busca.value.toUpperCase().split(/\s+/).filter(Boolean);
    let n = 0;
    for (const tr of tabela.tBodies[0].rows) {
      const ok = termos.every(t => tr.dataset.nome.includes(t));
      tr.hidden = !ok;
      if (ok) n++;
    }
    contagem.textContent = termos.length ? `${n} de ${itens.length} itens` : `${itens.length} itens`;
  });

  const gDisp = div("grafico g-alta");
  const per = `${fmt.regiao(c.mercado)} · ${est.f.modo} ${c.meses.length > 1 ? fmt.mes(c.meses[0]) + "–" : ""}${fmt.mes(c.corte)} vs ano passado`;
  const voltar = est.ui.de === "regional" ? h("button", { type: "button", class: "btn-sec voltar" }, "← Voltar para Regionais") : null;
  voltar?.addEventListener("click", () => history.back());
  raiz.replaceChildren(
    voltar ? h("div", { class: "barra-voltar" }, voltar, h("span", { class: "sub" }, `Itens de ${fmt.regiao(c.mercado)}${c.segs ? " · " + [...c.segs].map(nomeSeg).join(", ") : ""} — recorte vindo da matriz de Regionais`)) : "",
    tiles,
    h("div", { class: "grade2" },
      h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, `Itens ${c.focoNome} — peso no volume × variação`), h("span", { class: "sub" }, `${per} · bolha = toneladas ganhas ou perdidas`)), gDisp,
        h("p", { class: "nota" }, "À direita e abaixo de zero = item grande em queda (prioridade). Variação limitada a ±100% no gráfico; itens novos ou sem venda aparecem só na tabela.")),
      h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, `Todos os itens ${c.focoNome}`), h("span", { class: "sub" }, per)),
        h("div", { class: "barra-topo" }, botoes(ORDENS, ordem, v => setUI({ ito: v })), busca, contagem),
        h("div", { class: "tabela-wrap longa" }, tabela),
        h("p", { class: "nota" }, `Leitura: "perdeu distribuição" = volume caiu e o DP caiu ${M.LIM_DP} pontos ou mais; "cai com DP estável" = volume caiu sem perda relevante de DP. Volume, share e preço são do período; DP e venda por ponto de DP são do mês de ${fmt.mes(c.corte)} contra ${fmt.mes(M.anoAnt(c.corte))}. ` +
          `"≈" = item com mais de um código de barras: o DP é o maior entre eles (tendência, não nível exato). Share na categoria = volume do item ÷ volume da categoria dele. Preço vs categoria: 100 = média da categoria. ` +
          `O dado mostra o que aconteceu, não o porquê. Qualquer causa = [hipótese a validar com comercial/supply].`))));

  const pts = itens.filter(x => x.dv != null && x.kg1 > 0);
  const maiores = new Set([...pts].sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 8).map(x => x.i));
  const maxD = Math.max(...pts.map(x => Math.abs(x.d)), 1);
  grafico(gDisp, {
    grid: { left: 58, right: 150, top: 58, bottom: 42 },
    legend: { top: 0, textStyle: { fontSize: 12.5 } },
    xAxis: { type: "value", min: 0, name: `Peso no volume de ${c.focoNome} (%)`, nameLocation: "middle", nameGap: 26, nameTextStyle: { fontSize: 12.5 }, axisLabel: { fontSize: 12, formatter: v => fmt.num(v, 0) } },
    yAxis: { type: "value", min: -100, max: 100, name: "vs ano passado (%)", nameLocation: "middle", nameGap: 40, nameTextStyle: { fontSize: 12.5 }, axisLabel: { fontSize: 12, formatter: v => fmt.num(v, 0) } },
    tooltip: { formatter: p => `${p.data.x.nome}<br>Vendas: ${fmt.t(p.data.x.kg1)} (${fmt.varPct(p.data.x.dv)}, ${fmt.deltaMedida("kg", p.data.x.d)})<br>Peso: ${fmt.pct(p.data.x.peso)}<br>${DIAG[p.data.x.diag].rot}` },
    series: ["distribuicao", "giro", "semdp", "estavel", "cresce"].filter(k => pts.some(x => x.diag === k)).map((k, n) => ({
      name: DIAG[k].rot, type: "scatter", itemStyle: { color: DIAG[k].cor, opacity: 0.8 },
      data: pts.filter(x => x.diag === k).map(x => ({ value: [x.peso, Math.max(-100, Math.min(100, x.dv))], x })),
      symbolSize: (v, p) => 8 + Math.sqrt(Math.abs(p.data.x.d) / maxD) * 34,
      label: { show: true, position: "right", fontSize: 12, color: "#3A4254", formatter: p => (maiores.has(p.data.x.i) ? p.data.x.nome.replace(/ LATA/, "").slice(0, 28) : "") },
      labelLayout: { hideOverlap: true },
      markLine: n === 0 ? { silent: true, symbol: "none", lineStyle: { color: COR.neutro, type: "dashed" }, label: { show: false }, data: [{ yAxis: 0 }] } : undefined,
    })),
  });
}
