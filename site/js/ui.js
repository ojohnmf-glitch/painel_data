// Componentes de tela compartilhados entre as abas.
import { anotar } from "./exportar.js";
import { regiao } from "./formato.js";
import { ORDEM_SEG } from "./metricas.js";
export const h = (tag, attrs = {}, ...filhos) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  n.append(...filhos.flat(Infinity).filter(x => x != null));
  return n;
};
/** Recorte de região e de categoria em destaque no fim do título: "Volume (t) | Mercado total | Nordeste".
 *  Cada bloco passa só o que de fato usa: bloco que mostra todas as regiões não recebe a região. Nulo = não entra. */
export const rec = (...partes) => {
  const ps = partes.flat().filter(Boolean); // um grupo só: se não couber ao lado do título, desce inteiro para a linha de baixo
  return ps.length ? h("span", { class: "recs" }, ps.map(p => h("span", { class: "rec" }, " | ", h("b", {}, p)))) : null;
};
/** Rótulos do recorte escolhido nos filtros do topo: { reg, seg }; nulo = sem filtro (Brasil, todas as categorias). */
export const recorteDe = (B, f) => {
  const pos = s => { const k = ORDEM_SEG.indexOf(s); return k < 0 ? 99 : k; };
  const segs = [...(f.seg ?? [])].sort((a, b) => pos(a) - pos(b)).map(s => B.meta.segmentos?.[s] ?? s);
  return { reg: f.mercado && f.mercado !== "T.BR" ? regiao(f.mercado) : null,
    seg: !segs.length ? null : segs.length <= 3 ? segs.join(" + ") : `${segs.length} categorias` };
};
export const seletor = (opcoes, valor, aoMudar, rotulo) => {
  // valor em objeto = grupo de opções (rótulo do grupo na chave)
  const op = ([k, v]) => (v && typeof v === "object" ? h("optgroup", { label: k }, ...Object.entries(v).map(op)) : h("option", { value: k }, v));
  const s = h("select", { "aria-label": rotulo }, ...Object.entries(opcoes).map(op));
  s.value = valor;
  s.addEventListener("change", () => aoMudar(s.value));
  return s;
};
export const botoes = (opcoes, valor, aoMudar) => h("div", { class: "botoes" }, ...Object.entries(opcoes).map(([k, v]) => {
  const b = h("button", { type: "button", "aria-pressed": String(valor === k) }, v);
  b.addEventListener("click", () => aoMudar(k));
  return b;
}));
const EIXO = { axisLine: { lineStyle: { color: "#E4E8EF" } }, axisTick: { show: false }, axisLabel: { color: "#566074" }, splitLine: { lineStyle: { color: "#EEF1F5" } } };
echarts.registerTheme("painel", {
  textStyle: { color: "#1D2433" },
  categoryAxis: EIXO, valueAxis: EIXO,
  legend: { icon: "circle", itemWidth: 8, itemHeight: 8, textStyle: { color: "#5B6478" } },
  tooltip: { backgroundColor: "#fff", borderColor: "#E4E8EF", borderWidth: 1, textStyle: { color: "#1D2433", fontSize: 12 }, extraCssText: "border-radius:10px;box-shadow:0 8px 24px rgba(16,24,40,.12);" },
  bar: { itemStyle: { borderRadius: [5, 5, 0, 0] } },
  // linha mensal quase reta entre os pontos (21/12/2026): curva leve e sem passar do valor real (smoothMonotone)
  line: { smooth: 0.12, smoothMonotone: "x", symbol: "circle" },
});
export const grafico = (el, opcao) => {
  const ch = echarts.getInstanceByDom(el) || echarts.init(el, "painel", { renderer: "canvas" });
  // _exp = dados só para "ver em tabela" e exportação (título extra, formato, escala); não vai para o ECharts
  const { _exp, ...opc } = opcao;
  // gráfico sem nenhum ponto (ex.: preço com menos de 1 t em todos os meses do canal): diz isso em vez de ficar em branco
  const temPonto = [opc.series ?? []].flat().some(s => (s.data ?? []).some(d => (d && typeof d === "object" && !Array.isArray(d) ? d.value : d) != null));
  if (!temPonto) opc.graphic = { type: "text", left: "center", top: "middle", silent: true, style: { text: "Sem dado para mostrar neste recorte", fill: "#5B6478", fontSize: 13.5 } };
  if (!opc.legend) opc.legend = { show: false }; // sem legenda nativa: a legenda em HTML do bloco liga e desliga as séries (legendaHtml)
  ch.setOption({ animation: false, textStyle: { fontFamily: "DM Sans, Segoe UI, system-ui, sans-serif" }, ...opc }, true);
  anotar(el, opcao);
  return ch;
};
export const cartao = (titulo, sub, ...corpo) =>
  h("section", { class: "cartao bloco" }, h("header", {}, h("h2", {}, titulo), sub ? h("span", { class: "sub" }, sub) : null), ...corpo);
/** Área em degradê sob uma linha. */
export const degrade = (cor, a = 0.22) => ({ color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: cor + Math.round(a * 255).toString(16).padStart(2, "0") }, { offset: 1, color: cor + "00" }]) });
export const div = (cls, estilo) => { const d = h("div", { class: cls }); if (estilo) d.style.cssText = estilo; return d; };

/** Selo discreto no cabeçalho do bloco quando o período dele não é o do filtro global. tipo: "13m" (janela fixa de 13 meses), "ytd" (sempre acumulado do ano)
 *  ou "mes" (distribuição: só o último mês do período). Devolve nulo quando o filtro global já é esse período. */
export const seloPer = (tipo, modo) => {
  const [txt, dica] = tipo === "13m" ? ["Período fixo · 13 meses", "Este bloco mostra sempre 13 meses até o mês escolhido, qualquer que seja o filtro Período."]
    : tipo === "ytd" ? (modo === "YTD" ? [] : ["Acumulado anual · YTD", "Este bloco é sempre o acumulado do ano até o mês escolhido, mesmo com outro Período no filtro."])
    : tipo === "mes" ? (modo === "Mês" ? [] : ["Distribuição · último mês selecionado", "DN e DP são leituras do mês: não se somam nem se acumulam. O bloco mostra o último mês do período escolhido."]) : [tipo];
  return txt ? h("span", { class: "selo-per", title: dica ?? null }, txt) : null;
};
/** Legenda em HTML clicável: cada filho com data-serie liga e desliga a série de mesmo nome nos gráficos dados (como a legenda nativa do gráfico). */
export function legendaHtml(leg, graficos) {
  for (const it of leg.querySelectorAll("[data-serie]")) {
    it.setAttribute("role", "button"); it.setAttribute("tabindex", "0"); it.title = "Clique para ocultar ou mostrar esta série";
    const alternar = () => { it.classList.toggle("off"); for (const g of graficos) echarts.getInstanceByDom(g)?.dispatchAction({ type: "legendToggleSelect", name: it.dataset.serie }); };
    it.addEventListener("click", alternar);
    it.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); alternar(); } });
  }
  return leg;
}
/** A legenda de um gráfico também liga e desliga as séries de mesmo nome de outro (par barras + linha com a mesma legenda). Chamar depois de desenhar os dois. */
export function espelharLegenda(de, para) {
  const a = echarts.getInstanceByDom(de);
  a?.off("legendselectchanged");
  a?.on("legendselectchanged", ev => echarts.getInstanceByDom(para)?.dispatchAction({ type: ev.selected[ev.name] ? "legendSelect" : "legendUnSelect", name: ev.name }));
}
