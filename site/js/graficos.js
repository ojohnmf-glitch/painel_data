// Gráficos reutilizáveis (ECharts). Formatação sempre pt-BR via fmtV.
import { grafico, h, degrade } from "./ui.js";
import { COR } from "./cores.js";
import { desanotar } from "./exportar.js";

const eixoCat = (dados, extra = {}) => ({ type: "category", data: dados, axisTick: { show: false }, axisLabel: { fontSize: 12.5, interval: 0, ...extra } });
const eixoVal = (fmtV, extra = {}) => ({ type: "value", axisLabel: { fontSize: 12.5, formatter: v => fmtV(v) }, splitLine: { lineStyle: { color: "#eee" } }, ...extra });
// eixo com unidade: "%" sem casas sobrando (60% e não 60,0%)
const comUn = (fmtV, un) => (un === "%" ? v => String(+v.toFixed(1)).replace(".", ",") + "%" : v => fmtV(v) + (un ?? ""));
const semDado = el => { desanotar(el); echarts.getInstanceByDom(el)?.dispose(); el.replaceChildren(h("p", { class: "vazio" }, "Sem dado no recorte.")); };

export function linhas(el, xs, series, fmtV, opc = {}) {
  if (!series.length) return semDado(el);
  // rótulo de fim: quando duas linhas terminam quase no mesmo valor, fica só o da linha mais grossa / maior (o outro está no tooltip), para não encavalar
  const todos = series.flatMap(x => x.dados).filter(v => v != null), faixa = todos.length ? Math.max(...todos) - Math.min(...(opc.zero ? [0] : []), ...todos) : 0;
  const fim = x => x.dados.at(-1), comFim = new Set(), vistos = [];
  for (const x of [...series].filter(x => fim(x) != null).sort((a, b) => (b.largura ?? 2) - (a.largura ?? 2) || fim(b) - fim(a))) {
    if (vistos.every(v => Math.abs(v - fim(x)) >= faixa * 0.07)) { comFim.add(x); vistos.push(fim(x)); }
  }
  // linha de destaque: rótulo só no primeiro e no último mês com dado (pedido de 16/12/2026)
  const pri = s => s.dados.findIndex(v => v != null), ult = s => s.dados.findLastIndex(v => v != null);
  grafico(el, {
    _exp: opc._exp,
    grid: { left: 44, right: opc.semRotuloFim ? 14 : 54, top: series.some(s => s.rotulos) ? 48 : 34, bottom: opc.zoom ? 56 : 24 },
    legend: { top: 0, type: "scroll", itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 12.5 } },
    tooltip: { trigger: "axis", valueFormatter: v => (v == null ? "—" : fmtV(v) + (opc.un ?? "")) },
    xAxis: { ...eixoCat(xs, { interval: "auto" }), boundaryGap: false },
    yAxis: eixoVal(comUn(fmtV, opc.unEixo), { scale: !opc.zero, min: opc.min, max: opc.max }),
    dataZoom: opc.zoom ? [{ type: "slider", height: 18, bottom: 6 }, { type: "inside" }] : undefined,
    toolbox: opc.png ? { right: 0, top: 0, feature: { saveAsImage: { title: "PNG", pixelRatio: 2, name: opc.png } } } : undefined,
    series: series.map(s => ({
      name: s.nome, type: "line", data: s.dados, connectNulls: false, symbolSize: 4,
      lineStyle: { width: s.largura ?? 2, color: s.cor, type: s.tracejado ? "dashed" : "solid", opacity: s.opacidade ?? 1 }, itemStyle: { color: s.cor, opacity: s.opacidade ?? 1 }, z: s.opacidade != null && s.opacidade < 1 ? 1 : 3,
      areaStyle: s.area ? degrade(s.cor, 0.2) : undefined, showSymbol: !s.semPontos,
      // rótulo do último ponto em todas as linhas (as que se encostam são afastadas na vertical); a linha principal leva rótulo também no primeiro mês
      label: s.rotulos ? { show: true, position: "top", distance: 6, fontSize: 12.5, fontWeight: 600, color: "#1D2433", textBorderColor: "#fff", textBorderWidth: 3, formatter: p => (p.value == null || (p.dataIndex !== pri(s) && p.dataIndex !== ult(s)) ? "" : fmtV(p.value)) }
        : opc.semRotuloFim ? undefined : { show: true, position: "right", fontSize: 12.5, fontWeight: 600, color: "#1D2433", formatter: p => (p.dataIndex === s.dados.length - 1 && p.value != null && comFim.has(s) ? fmtV(p.value) : "") },
      // o rótulo do primeiro mês vai um pouco para a direita, para não cair sobre os números do eixo
      labelLayout: s.rotulos ? p => (p.dataIndex === pri(s) ? { dx: 18 } : {}) : undefined,
    })),
  });
}

export function agrupadas(el, cats, series, fmtV, opc = {}) {
  if (!cats.length || !series.length) return semDado(el);
  // muitas barras lado a lado: rótulo na vertical para caber com fonte maior
  if (opc.vertical == null && cats.length * series.length > 10) opc = { ...opc, vertical: true };
  grafico(el, {
    _exp: opc._exp,
    grid: { left: opc.semEixo ? 8 : 40, right: 8, top: 30, bottom: opc.rotacao ? 46 : 24 },
    legend: { top: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 12.5 } },
    tooltip: { trigger: "axis", valueFormatter: v => (v == null ? "—" : fmtV(v) + (opc.un ?? "")) },
    xAxis: eixoCat(cats, { rotate: opc.rotacao ?? 0 }),
    yAxis: { ...eixoVal(comUn(fmtV, opc.unEixo), { max: opc.max ?? (opc.vertical ? v => v.max * 1.22 : undefined) }), show: !opc.semEixo },
    series: series.map(s => ({
      name: s.nome, type: "bar", data: s.dados, barMaxWidth: 26, barGap: "12%", itemStyle: { color: s.cor },
      label: { show: opc.rotulos !== false, position: "top", fontSize: 12.5, formatter: p => (p.value == null ? "" : fmtV(p.value)),
        ...(opc.vertical ? { rotate: 90, align: "left", verticalAlign: "middle", distance: 4 } : {}) },
    })),
  });
}

/** Cascata: inicio, passos [{nome, v}], fim. */

/** Padrão dos gráficos de linha: uma linha de destaque por gráfico leva rótulo no primeiro e no último mês; as demais, só no último mês.
 *  O destaque é a primeira série (na ordem recebida, em geral por volume) que atende ao critério. */
export function destacar(series, ehFoco) {
  const alvo = series.find(s => ehFoco(s.nome));
  return series.map(s => (s === alvo ? { ...s, rotulos: true, largura: Math.max(s.largura ?? 2, 3) } : s));
}
