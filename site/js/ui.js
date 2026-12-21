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
  line: { smooth: 0.35, symbol: "circle" },
});
export const grafico = (el, opcao) => {
  const ch = echarts.getInstanceByDom(el) || echarts.init(el, "painel", { renderer: "canvas" });
  // _exp = dados só para "ver em tabela" e exportação (título extra, formato, escala); não vai para o ECharts
  const { _exp, ...opc } = opcao;
  // gráfico sem nenhum ponto (ex.: preço com menos de 1 t em todos os meses do canal): diz isso em vez de ficar em branco
  const temPonto = [opc.series ?? []].flat().some(s => (s.data ?? []).some(d => (d && typeof d === "object" && !Array.isArray(d) ? d.value : d) != null));
  if (!temPonto) opc.graphic = { type: "text", left: "center", top: "middle", silent: true, style: { text: "Sem dado para mostrar neste recorte", fill: "#5B6478", fontSize: 13.5 } };
  ch.setOption({ animation: false, textStyle: { fontFamily: "Inter, Segoe UI, system-ui, sans-serif" }, ...opc }, true);
  anotar(el, opcao);
  return ch;
};
export const cartao = (titulo, sub, ...corpo) =>
  h("section", { class: "cartao bloco" }, h("header", {}, h("h2", {}, titulo), sub ? h("span", { class: "sub" }, sub) : null), ...corpo);
/** Área em degradê sob uma linha. */
export const degrade = (cor, a = 0.22) => ({ color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: cor + Math.round(a * 255).toString(16).padStart(2, "0") }, { offset: 1, color: cor + "00" }]) });
export const div = (cls, estilo) => { const d = h("div", { class: cls }); if (estilo) d.style.cssText = estilo; return d; };
