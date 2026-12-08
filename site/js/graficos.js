// Gráficos reutilizáveis (ECharts). Formatação sempre pt-BR via fmtV.
import { grafico, h, degrade } from "./ui.js";
import { COR } from "./cores.js";

const eixoCat = (dados, extra = {}) => ({ type: "category", data: dados, axisTick: { show: false }, axisLabel: { fontSize: 12, interval: 0, ...extra } });
const eixoVal = (fmtV, extra = {}) => ({ type: "value", axisLabel: { fontSize: 12, formatter: v => fmtV(v) }, splitLine: { lineStyle: { color: "#eee" } }, ...extra });
// eixo com unidade: "%" sem casas sobrando (60% e não 60,0%)
const comUn = (fmtV, un) => (un === "%" ? v => String(+v.toFixed(1)).replace(".", ",") + "%" : v => fmtV(v) + (un ?? ""));
const semDado = el => { echarts.getInstanceByDom(el)?.dispose(); el.replaceChildren(h("p", { class: "vazio" }, "Sem dado no recorte.")); };

export function linhas(el, xs, series, fmtV, opc = {}) {
  if (!series.length) return semDado(el);
  grafico(el, {
    grid: { left: 44, right: series.some(s => s.rotuloFim) ? 50 : 14, top: 34, bottom: opc.zoom ? 56 : 24 },
    legend: { top: 0, type: "scroll", itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 12 } },
    tooltip: { trigger: "axis", valueFormatter: v => (v == null ? "—" : fmtV(v) + (opc.un ?? "")) },
    xAxis: { ...eixoCat(xs, { interval: "auto" }), boundaryGap: false },
    yAxis: eixoVal(comUn(fmtV, opc.unEixo), { scale: !opc.zero, min: opc.min, max: opc.max }),
    dataZoom: opc.zoom ? [{ type: "slider", height: 18, bottom: 6 }, { type: "inside" }] : undefined,
    toolbox: opc.png ? { right: 0, top: 0, feature: { saveAsImage: { title: "PNG", pixelRatio: 2, name: opc.png } } } : undefined,
    series: series.map(s => ({
      name: s.nome, type: "line", data: s.dados, connectNulls: false, symbolSize: 4,
      lineStyle: { width: s.largura ?? 2, color: s.cor, type: s.tracejado ? "dashed" : "solid", opacity: s.opacidade ?? 1 }, itemStyle: { color: s.cor, opacity: s.opacidade ?? 1 }, z: s.opacidade != null && s.opacidade < 1 ? 1 : 3,
      areaStyle: s.area ? degrade(s.cor, 0.2) : undefined, showSymbol: !s.semPontos,
      label: s.rotuloFim ? { show: true, position: "right", fontSize: 12, formatter: p => (p.dataIndex === s.dados.length - 1 ? fmtV(p.value) : "") } : undefined,
    })),
  });
}

export function agrupadas(el, cats, series, fmtV, opc = {}) {
  if (!cats.length || !series.length) return semDado(el);
  // muitas barras lado a lado: rótulo na vertical para caber com fonte maior
  if (opc.vertical == null && cats.length * series.length > 10) opc = { ...opc, vertical: true };
  grafico(el, {
    grid: { left: opc.semEixo ? 8 : 40, right: 8, top: 30, bottom: opc.rotacao ? 46 : 24 },
    legend: { top: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 12 } },
    tooltip: { trigger: "axis", valueFormatter: v => (v == null ? "—" : fmtV(v) + (opc.un ?? "")) },
    xAxis: eixoCat(cats, { rotate: opc.rotacao ?? 0 }),
    yAxis: { ...eixoVal(comUn(fmtV, opc.unEixo), { max: opc.max ?? (opc.vertical ? v => v.max * 1.22 : undefined) }), show: !opc.semEixo },
    series: series.map(s => ({
      name: s.nome, type: "bar", data: s.dados, barMaxWidth: 26, barGap: "12%", itemStyle: { color: s.cor },
      label: { show: opc.rotulos !== false, position: "top", fontSize: 11.5, formatter: p => (p.value == null ? "" : fmtV(p.value)),
        ...(opc.vertical ? { rotate: 90, align: "left", verticalAlign: "middle", distance: 4 } : {}) },
    })),
  });
}

/** Cascata: inicio, passos [{nome, v}], fim. */
