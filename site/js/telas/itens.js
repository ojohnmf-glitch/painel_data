// Aba "Itens": qual SKU não está performando. Respeita todos os filtros; sem filtro de marca, o foco é Friboi.
// DP de item = máximo entre UPCs (≈ tendência, não nível exato). Diagnóstico descritivo, não causa.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { COR } from "../cores.js";
import { h, cartao, div, grafico, botoes } from "../ui.js";

// rot = texto curto da tabela; desc = descrição verificável; crit = critério exato (vai no tooltip)
const DIAG = {
  distribuicao: { rot: "Queda · DP em queda", desc: "Volume do período em queda; DP do mês em queda", cls: "desce", cor: "#C0392B",
    crit: `Volume do período caiu 2% ou mais e o DP do mês caiu ${M.LIM_DP} pontos ou mais contra o mesmo mês do ano anterior (ou o item não tem registro de DP no mês atual).` },
  giro: { rot: "Queda · DP sem queda relevante", desc: "Volume do período em queda; DP do mês sem queda relevante", cls: "desce", cor: "#E08E79",
    crit: `Volume do período caiu 2% ou mais e o DP do mês caiu menos de ${M.LIM_DP} pontos, ficou igual ou subiu contra o mesmo mês do ano anterior.` },
  semdp: { rot: "Queda · sem DP disponível", desc: "Volume do período em queda; DP não disponível", cls: "desce", cor: "#B9A27F",
    crit: "Volume do período caiu 2% ou mais. Não há DP do item no mesmo mês do ano anterior neste mercado, então a queda não pode ser classificada pela distribuição." },
  saiu: { rot: "Sem venda no período", desc: "Sem venda no período atual", cls: "desce", cor: "#7F7F7F",
    crit: "Teve venda no período anterior e não tem venda no período atual (variação de −100%)." },
  estavel: { rot: "Estável", desc: "Volume estável", cls: "", cor: "#A5A5A5", crit: "Variação de volume do período entre −2% e +2%." },
  cresce: { rot: "Em alta", desc: "Volume em alta", cls: "sobe", cor: "#2E8B57", crit: "Volume do período subiu 2% ou mais." },
  novo: { rot: "Novo · sem base", desc: "Sem venda no período anterior", cls: "sobe", cor: "#2F6FED",
    crit: "Tem venda no período atual e não tinha no período anterior. A variação em % não tem base de comparação." },
};
const ORDENS = { impacto: "Quedas e altas", queda: "Maiores quedas", alta: "Maiores altas", volume: "Maior volume" };
const EM_QUEDA = new Set(["distribuicao", "giro", "semdp", "saiu"]);
const REGRA_APROX = "≈ = item com mais de um código de barras: o DP mostrado é o maior entre os códigos. Indica tendência; não é a distribuição consolidada do item.";

/** Itens do foco no recorte, com variação, share, preço, DP e leitura. Usado aqui e na "Leitura rápida" da Visão geral.
 *  Devolve null sem base do ano anterior ou sem venda. */
export function listaItens(B, c) {
  if (!c.temLY) return null;
  const porItem = (r, i) => i, porSeg = (r, i) => B.itemSeg[i];
  const it1 = M.agregar(B, c.foco, porItem), it0 = M.agregar(B, { ...c.foco, meses: c.mesesLY }, porItem);
  const seg1 = M.agregar(B, c.cat, porSeg), seg0 = M.agregar(B, { ...c.cat, meses: c.mesesLY }, porSeg);
  const mes1 = M.agregar(B, { ...c.foco, meses: [c.corte] }, porItem), mes0 = M.agregar(B, { ...c.foco, meses: [M.anoAnt(c.corte)] }, porItem);
  const totFoco = [...it1.values()].reduce((s, a) => s + a.kg, 0), totFoco0 = [...it0.values()].reduce((s, a) => s + a.kg, 0);
  if (totFoco <= 0) return null;
  return [...new Set([...it1.keys(), ...it0.keys()])].map(i => {
    const a1 = it1.get(i), a0 = it0.get(i), kg1 = a1?.kg ?? 0, kg0 = a0?.kg ?? 0, s = B.itemSeg[i];
    const d1 = M.distItem(B, c.mercado, c.corte, i), d0 = M.distItem(B, c.mercado, M.anoAnt(c.corte), i);
    const ddp = d1 && d0 ? d1.dp - d0.dp : d0 && !d1 ? -d0.dp : null;
    const giro = (m, d) => (d && d.dp >= 1 && m?.kg > 0 ? m.kg / d.dp : null);
    const g1 = giro(mes1.get(i), d1), g0 = giro(mes0.get(i), d0);
    const sh1 = M.razao(kg1, seg1.get(s)?.kg ?? 0), sh0 = M.razao(kg0, seg0.get(s)?.kg ?? 0);
    return { i, nome: B.dims.item[i], seg: B.dims.seg[s], kg1, kg0, d: kg1 - kg0, dv: M.varP(kg1, kg0), peso: (kg1 / totFoco) * 100, peso0: totFoco0 > 0 ? (kg0 / totFoco0) * 100 : null,
      sh1, dsh: sh1 != null && sh0 != null ? sh1 - sh0 : null, preco: M.precoKg(a1), idx: M.indice(M.precoKg(a1), M.precoKg(seg1.get(s))),
      dp: d1?.dp ?? null, dp0: d0?.dp ?? null, ddp, aprox: !!B.itemMulti[i], g1, dg: g1 != null && g0 != null ? M.varP(g1, g0) : null, diag: M.diagItem(kg1, kg0, ddp) };
  });
}
export const LEITURA_ITEM = k => DIAG[k];

export function renderItens(raiz, B, est, setUI) {
  const c = M.contexto(B, est.f);
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  if (!c.temLY) { raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem base do ano anterior para o período escolhido.")); return; }
  const itens = listaItens(B, c);
  if (!itens) { raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem venda no recorte. Ajuste ou limpe os filtros.")); return; }

  const ordem = ORDENS[est.ui.ito] ? est.ui.ito : "impacto";
  itens.sort(ordem === "queda" ? (x, y) => x.d - y.d : ordem === "alta" ? (x, y) => y.d - x.d : ordem === "volume" ? (x, y) => y.kg1 - x.kg1 : (x, y) => Math.abs(y.d) - Math.abs(x.d));

  const perA = fmt.periodo(c.meses), perL = fmt.periodo(c.mesesLY), mesA = fmt.mes(c.corte), mesL = fmt.mes(M.anoAnt(c.corte));
  const local = fmt.regiao(c.mercado);
  const dPct = x => (x.dv == null ? "sem base" : fmt.varPct(x.dv));

  // ---------- números principais ----------
  const ativos = itens.filter(x => x.kg1 > 0), caem = itens.filter(x => EM_QUEDA.has(x.diag)), sobem = itens.filter(x => x.diag === "cresce" || x.diag === "novo");
  const somaD = l => l.reduce((s, x) => s + x.d, 0);
  const porDiag = k => itens.filter(x => x.diag === k);
  const tile = (rot, v, chipTxt, cls, dica, crit) => h("div", { class: "tile", title: crit ?? null }, h("div", { class: "tile-rot" }, rot), h("div", { class: "tile-num" }, v),
    h("span", { class: "chip " + cls }, chipTxt), dica ? h("div", { class: "tile-dica" }, dica) : null);
  const tiles = h("div", { class: "tiles" },
    tile("Itens com volume em queda", String(caem.length), `${fmt.deltaMedida("kg", somaD(caem))} vs. ${perL}`, "desce",
      `de ${itens.length} itens no recorte · ${porDiag("semdp").length} sem DP disponível · ${porDiag("saiu").length} sem venda no período`, "Itens com volume do período 2% ou mais abaixo do período anterior, incluindo os que deixaram de vender."),
    tile("Queda com DP em queda", String(porDiag("distribuicao").length), fmt.deltaMedida("kg", somaD(porDiag("distribuicao"))), "desce", `${DIAG.distribuicao.desc} (${M.LIM_DP} pontos ou mais)`, DIAG.distribuicao.crit),
    tile("Queda sem queda relevante de DP", String(porDiag("giro").length), fmt.deltaMedida("kg", somaD(porDiag("giro"))), "desce", DIAG.giro.desc, DIAG.giro.crit),
    tile("Itens com volume em alta", String(sobem.length), `${fmt.deltaMedida("kg", somaD(sobem))} vs. ${perL}`, "sobe", `${porDiag("novo").length} sem venda no período anterior (Δ% sem base)`, "Itens com volume do período 2% ou mais acima do período anterior, incluindo os novos."));

  // ---------- ranking de contribuição em toneladas ----------
  const estreito = window.innerWidth < 700;
  const perdas = itens.filter(x => x.d < 0).sort((x, y) => x.d - y.d), ganhos = itens.filter(x => x.d > 0).sort((x, y) => y.d - x.d);
  const nDuplo = estreito ? 6 : 8, nUm = estreito ? 10 : 15;
  const rank = ordem === "queda" ? perdas.slice(0, nUm) : ordem === "alta" ? ganhos.slice(0, nUm) : [...perdas.slice(0, nDuplo), ...ganhos.slice(0, nDuplo).reverse()];
  const gRank = div("grafico");
  gRank.style.height = `${Math.max(rank.length, 3) * (estreito ? 36 : 27) + 46}px`;
  const cobre = (l, tot) => (tot.length ? `${l.length} de ${tot.length} (${fmt.pct((somaD(l) / somaD(tot)) * 100)} das toneladas)` : null);
  const mostrados = sinal => rank.filter(x => (sinal < 0 ? x.d < 0 : x.d > 0));
  const resumoRank = [perdas.length && mostrados(-1).length ? `Quedas mostradas: ${cobre(mostrados(-1), perdas)}, soma ${fmt.deltaMedida("kg", somaD(mostrados(-1)))}` : null,
    ganhos.length && mostrados(1).length ? `Altas mostradas: ${cobre(mostrados(1), ganhos)}, soma ${fmt.deltaMedida("kg", somaD(mostrados(1)))}` : null].filter(Boolean).join(" · ");

  // ---------- tabela ----------
  const chip = (txt, d) => h("span", { class: "chip " + fmt.classeVar(d) }, txt);
  const delta = (d, casas = 0) => (d == null ? null : h("small", { class: fmt.classeVar(d, casas) }, ` ${fmt.sinal(d, casas)}`));
  const COLS = [["Vendas", `Volume em ${perA}`], ["Δ volume (t)", `${perA} menos ${perL}, em toneladas`], ["Δ volume (%)", `Sobre o volume de ${perL}. "sem base" = sem venda no período anterior`],
    ["Share na categoria", `Volume do item ÷ volume da categoria dele em ${perA}; ao lado, variação em p.p. vs. ${perL}`], ["Preço (R$/kg)", `Valor ÷ kg em ${perA}. Em branco se o item vendeu menos de 1 t`],
    ["Índice de preço (Categoria = 100)", "Preço do item ÷ preço ponderado da categoria dele no mesmo período × 100"],
    ["DP", `DP do item em ${mesA}; ao lado, variação em pontos vs. ${mesL}. ${REGRA_APROX}`], ["kg por ponto de DP", `Venda por ponto de DP: kg vendidos em ${mesA} ÷ DP de ${mesA}; ao lado, variação vs. ${mesL}`]];
  const tabela = h("table", { class: "det simples itens" },
    h("thead", {},
      h("tr", { class: "grupos" }, h("th", { class: "txt" }, ""),
        h("th", { colspan: "6", class: "grp" }, `Vendas, share e preço · ${perA} vs. ${perL}`),
        h("th", { colspan: "2", class: "grp grp2" }, `Distribuição e venda por ponto de DP · ${mesA} vs. ${mesL}`),
        h("th", { class: "txt" }, "")),
      h("tr", {}, h("th", { class: "txt" }, "Item"), ...COLS.map(([t, dica], k) => h("th", { title: dica, class: k === 6 ? "ini" : null }, t)),
        h("th", { class: "txt", title: "Classificação automática e descritiva. Passe o mouse sobre cada leitura para ver o critério." }, "Leitura"))),
    h("tbody", {}, ...itens.map(x => h("tr", { "data-nome": `${x.nome} ${nomeSeg(x.seg)} ${DIAG[x.diag].rot}`.toUpperCase() },
      h("td", { class: "txt", title: `${x.nome} · ${nomeSeg(x.seg)}` }, x.nome),
      h("td", {}, fmt.t(x.kg1)),
      h("td", {}, chip(fmt.deltaMedida("kg", x.d), x.d)),
      h("td", { class: x.dv == null ? "sem-base" : fmt.classeVar(x.dv), title: x.dv == null ? "Sem volume no período anterior: não há base para calcular a variação em %" : null }, dPct(x)),
      h("td", {}, x.sh1 == null ? "—" : fmt.pct(x.sh1), delta(x.dsh, 1)),
      h("td", {}, x.preco == null ? "" : fmt.num(x.preco, 2)),
      h("td", {}, x.idx == null ? "" : fmt.num(x.idx, 0)),
      h("td", { class: "ini" + (x.dp == null ? " sem-base" : ""), title: x.dp == null ? `Sem registro de DP do item em ${mesA} neste mercado` : x.aprox ? REGRA_APROX : x.dp0 == null ? `Sem DP em ${mesL}: variação não disponível` : null },
        x.dp == null ? "sem DP" : (x.aprox ? "≈ " : "") + fmt.num(x.dp, 0), x.dp == null ? null : delta(x.ddp, 0)),
      h("td", {}, x.g1 == null ? "—" : fmt.num(x.g1, 0) + " kg", x.dg == null ? null : h("small", { class: fmt.classeVar(x.dg) }, ` ${fmt.varPct(x.dg)}`)),
      h("td", { class: "txt", title: `${DIAG[x.diag].desc}. Critério: ${DIAG[x.diag].crit}` }, h("span", { class: "chip " + DIAG[x.diag].cls }, DIAG[x.diag].rot))))));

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
  const per = `${local} · ${perA} vs. ${perL}`;
  const ORIGEM = { overview: ["Visão geral", "recorte vindo da Leitura rápida"], regional: ["Regionais", "recorte vindo da matriz de Regionais"], concorrencia: ["Concorrência", "recorte vindo de Maiores avanços, em Concorrência"], categorias: ["Categorias", "recorte vindo de Categorias"] }[est.ui.de];
  const voltar = ORIGEM ? h("button", { type: "button", class: "btn-sec voltar" }, `← Voltar para ${ORIGEM[0]}`) : null;
  voltar?.addEventListener("click", () => history.back());
  const ordenar = () => botoes(ORDENS, ordem, v => setUI({ ito: v }));
  const pts = itens.filter(x => x.dv != null && x.peso0 != null);
  const novos = porDiag("novo").length, cortados = pts.filter(x => x.dv > 100);
  const maxD = Math.max(...pts.map(x => Math.abs(x.d)), 1);
  const tituloRank = ordem === "queda" ? "maiores quedas" : ordem === "alta" ? "maiores altas" : "maiores quedas e maiores altas";
  raiz.replaceChildren(
    voltar ? h("div", { class: "barra-voltar" }, voltar, h("span", { class: "sub" }, `Itens de ${c.focoNome} · ${local}${c.segs ? " · " + [...c.segs].map(nomeSeg).join(", ") : ""} — ${ORIGEM[1]}`)) : "",
    tiles,
    h("div", { class: "grade2" },
      h("section", { class: "cartao bloco larga" },
        h("header", {}, h("h2", {}, "SKUs que mais contribuíram para a variação de volume no varejo monitorado"),
          h("span", { class: "sub" }, `${c.focoNome} · ${per} · ${tituloRank}, em toneladas (Δ% ao lado)`)),
        h("div", { class: "barra-topo" }, ordenar()),
        rank.length ? gRank : h("p", { class: "nota" }, "Nenhum item com variação de volume nesse critério."),
        h("p", { class: "nota" }, `${resumoRank ? resumoRank + ". " : ""}Ordenado pelo Δ em toneladas (${perA} menos ${perL}). Entram itens novos e itens que deixaram de vender; ` +
          `"sem base" = sem volume no período anterior, então não há Δ%. O mesmo critério ordena a tabela abaixo.`)),
      h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, `Análise complementar — peso do SKU em ${perL} × variação de volume`), h("span", { class: "sub" }, `${c.focoNome} · ${per}`)), gDisp,
        h("p", { class: "nota" }, `Eixo X = peso do SKU no volume de ${c.focoNome} em ${perL} (período anterior), para que um item que era relevante e perdeu quase tudo continue visível. Eixo Y = variação de volume (%). ` +
          `Tamanho da bolha = toneladas ganhas ou perdidas, em valor absoluto (a maior bolha vale ${fmt.t(maxD)}). ${estreito ? "Toque em uma bolha para ver o SKU. " : ""}` +
          (cortados.length ? `▲ = ${cortados.length} ${cortados.length === 1 ? "item cresceu" : "itens cresceram"} mais de 100% e ${cortados.length === 1 ? "aparece" : "aparecem"} no limite do gráfico; o valor real está no tooltip. ` : "") +
          (novos ? `${novos} ${novos === 1 ? "item novo não tem" : "itens novos não têm"} base para Δ% e ${novos === 1 ? "fica" : "ficam"} só no ranking e na tabela.` : ""))),
      h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, `Todos os itens ${c.focoNome}`), h("span", { class: "sub" }, per)),
        h("div", { class: "barra-topo" }, ordenar(), busca, contagem),
        h("p", { class: "regra" }, h("b", {}, "DP: "), REGRA_APROX, " ", h("b", {}, "sem DP"), " = sem registro de DP do item no mês neste mercado."),
        h("div", { class: "tabela-wrap longa" }, tabela),
        h("p", { class: "nota" }, `Vendas, share e preço são de ${perA} contra ${perL}; DP e venda por ponto de DP são só do mês de ${mesA} contra ${mesL}. ` +
          `Leituras: ${["distribuicao", "giro", "semdp"].map(k => `"${DIAG[k].rot}" = ${DIAG[k].desc[0].toLowerCase() + DIAG[k].desc.slice(1)}`).join("; ")}. O critério de cada leitura aparece ao passar o mouse. ` +
          `Share na categoria = volume do item ÷ volume da categoria dele. Índice de preço: Categoria = 100 (preço ponderado da categoria do item). ` +
          `O dado mostra o que aconteceu, não o porquê. Qualquer causa = [hipótese a validar com comercial/supply].`))));

  if (rank.length) {
    const lim = Math.max(...rank.map(x => Math.abs(x.d)), 1), temNeg = rank.some(x => x.d < 0), temPos = rank.some(x => x.d > 0);
    grafico(gRank, {
      grid: { left: 6, right: 6, top: 6, bottom: 4, containLabel: true },
      tooltip: { trigger: "item", formatter: p => { const x = rank[p.dataIndex];
        return `<b>${x.nome}</b><br>${nomeSeg(x.seg)}<br>Vendas ${perA}: ${fmt.t(x.kg1)}<br>Vendas ${perL}: ${fmt.t(x.kg0)}<br>Δ volume: ${fmt.deltaMedida("kg", x.d)} (${dPct(x)})<br>${DIAG[x.diag].desc}`; } },
      xAxis: { type: "value", min: temNeg ? (temPos ? -lim : undefined) : 0, max: temPos ? (temNeg ? lim : undefined) : 0, splitNumber: estreito ? 2 : 4, axisLabel: { fontSize: 11.5, formatter: v => (v === 0 ? "0" : fmt.t(v)) } },
      yAxis: [
        { type: "category", inverse: true, data: rank.map(x => (estreito ? x.nome.replace(/ LATA/, "") : x.nome)), axisTick: { show: false }, axisLine: { show: false },
          axisLabel: { fontSize: estreito ? 11 : 12.5, color: "#3A4254", width: estreito ? 128 : 330, overflow: estreito ? "break" : "truncate", lineHeight: 13 } },
        { type: "category", inverse: true, position: "right", data: rank.map((x, k) => String(k)), axisTick: { show: false }, axisLine: { show: false },
          axisLabel: { fontSize: estreito ? 11 : 12.5, formatter: v => { const x = rank[+v]; return `{${x.d < 0 ? "n" : "p"}|${fmt.deltaMedida("kg", x.d)}}${estreito ? "\n" : "  "}{s|${dPct(x)}}`; },
            rich: { n: { color: "#C0392B", fontWeight: 600 }, p: { color: "#2E8B57", fontWeight: 600 }, s: { color: "#6B7385", fontSize: 11.5 } } } },
      ],
      series: [{ type: "bar", barMaxWidth: 15, data: rank.map(x => ({ value: x.d, itemStyle: { color: x.d < 0 ? "#C0392B" : "#2E8B57", borderRadius: x.d < 0 ? [6, 0, 0, 6] : [0, 6, 6, 0] } })),
        markLine: { silent: true, symbol: "none", lineStyle: { color: "#3A4254", width: 1 }, label: { show: false }, data: [{ xAxis: 0 }] } }],
    });
  }

  const maiores = new Set([...pts].sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, estreito ? 3 : 8).map(x => x.i));
  grafico(gDisp, {
    grid: { left: 58, right: estreito ? 20 : 150, top: estreito ? 128 : 58, bottom: 42 },
    legend: { top: 0, textStyle: { fontSize: 12.5 } },
    xAxis: { type: "value", min: 0, name: `Peso no volume de ${c.focoNome} em ${perL} (%)`, nameLocation: "middle", nameGap: 26, nameTextStyle: { fontSize: 12.5 }, axisLabel: { fontSize: 12, formatter: v => fmt.num(v, 0) } },
    yAxis: { type: "value", min: -100, max: 100, name: "Variação de volume (%)", nameLocation: "middle", nameGap: 40, nameTextStyle: { fontSize: 12.5 }, axisLabel: { fontSize: 12, formatter: v => fmt.num(v, 0) } },
    tooltip: { formatter: p => { const x = p.data.x;
      return `<b>${x.nome}</b><br>Vendas ${perA}: ${fmt.t(x.kg1)} · ${perL}: ${fmt.t(x.kg0)}<br>Δ volume: ${fmt.deltaMedida("kg", x.d)} (${fmt.varPct(x.dv)}${x.dv > 100 ? " — acima do limite do gráfico" : ""})<br>Peso em ${perL}: ${fmt.pct(x.peso0)} · em ${perA}: ${fmt.pct(x.peso)}<br>${DIAG[x.diag].desc}`; } },
    series: ["distribuicao", "giro", "semdp", "saiu", "estavel", "cresce"].filter(k => pts.some(x => x.diag === k)).map((k, n) => ({
      name: DIAG[k].rot, type: "scatter", itemStyle: { color: DIAG[k].cor, opacity: 0.8 },
      data: pts.filter(x => x.diag === k).map(x => ({ value: [x.peso0, Math.max(-100, Math.min(100, x.dv))], x,
        ...(x.dv > 100 ? { symbol: "triangle", itemStyle: { color: DIAG[k].cor, opacity: 0.9, borderColor: "#1F3864", borderWidth: 1.5 } } : {}) })),
      symbolSize: (v, p) => 8 + Math.sqrt(Math.abs(p.data.x.d) / maxD) * 34,
      label: { show: !estreito, position: "right", fontSize: 12, color: "#3A4254",
        formatter: p => (maiores.has(p.data.x.i) ? (p.data.x.dv > 100 ? `▲ ${fmt.varPct(p.data.x.dv)} ` : "") + p.data.x.nome.replace(/ LATA/, "").slice(0, 28) : "") },
      labelLayout: { hideOverlap: true },
      markLine: n === 0 ? { silent: true, symbol: "none", lineStyle: { color: COR.neutro, type: "dashed" }, label: { show: false }, data: [{ yAxis: 0 }] } : undefined,
    })),
  });
}
