// Gráficos reutilizáveis (ECharts). Formatação sempre pt-BR via fmtV.
import { grafico, h, degrade } from "./ui.js";
import { COR } from "./cores.js";

const eixoCat = (dados, extra = {}) => ({ type: "category", data: dados, axisTick: { show: false }, axisLabel: { fontSize: 12, interval: 0, ...extra } });
const eixoVal = (fmtV, extra = {}) => ({ type: "value", axisLabel: { fontSize: 12, formatter: v => fmtV(v) }, splitLine: { lineStyle: { color: "#eee" } }, ...extra });
const semDado = el => { echarts.getInstanceByDom(el)?.dispose(); el.replaceChildren(h("p", { class: "vazio" }, "Sem dado no recorte.")); };

export function linhas(el, xs, series, fmtV, opc = {}) {
  if (!series.length) return semDado(el);
  grafico(el, {
    grid: { left: 44, right: series.some(s => s.rotuloFim) ? 50 : 14, top: 34, bottom: opc.zoom ? 56 : 24 },
    legend: { top: 0, type: "scroll", itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 12 } },
    tooltip: { trigger: "axis", valueFormatter: v => (v == null ? "—" : fmtV(v)) },
    xAxis: { ...eixoCat(xs, { interval: "auto" }), boundaryGap: false },
    yAxis: eixoVal(fmtV, { scale: !opc.zero, min: opc.min, max: opc.max }),
    dataZoom: opc.zoom ? [{ type: "slider", height: 18, bottom: 6 }, { type: "inside" }] : undefined,
    toolbox: opc.png ? { right: 0, top: 0, feature: { saveAsImage: { title: "PNG", pixelRatio: 2, name: opc.png } } } : undefined,
    series: series.map(s => ({
      name: s.nome, type: "line", data: s.dados, connectNulls: false, symbolSize: 4,
      lineStyle: { width: s.largura ?? 2, color: s.cor, type: s.tracejado ? "dashed" : "solid" }, itemStyle: { color: s.cor },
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
    tooltip: { trigger: "axis", valueFormatter: v => (v == null ? "—" : fmtV(v)) },
    xAxis: eixoCat(cats, { rotate: opc.rotacao ?? 0 }),
    yAxis: { ...eixoVal(fmtV, { max: opc.max ?? (opc.vertical ? v => v.max * 1.22 : undefined) }), show: !opc.semEixo },
    series: series.map(s => ({
      name: s.nome, type: "bar", data: s.dados, barMaxWidth: 26, barGap: "12%", itemStyle: { color: s.cor },
      label: { show: opc.rotulos !== false, position: "top", fontSize: 11.5, formatter: p => (p.value == null ? "" : fmtV(p.value)),
        ...(opc.vertical ? { rotate: 90, align: "left", verticalAlign: "middle", distance: 4 } : {}) },
    })),
  });
}

/** Cascata: inicio, passos [{nome, v}], fim. */
export function cascata(el, inicio, passos, fim, fmtV, opc = {}) {
  const cats = [inicio.nome, ...passos.map(p => p.nome), fim.nome];
  const base = [], pos = [], neg = [];
  let acc = inicio.v;
  base.push(0); pos.push(inicio.v); neg.push(null);
  for (const p of passos) {
    if (p.v >= 0) { base.push(acc); pos.push(p.v); neg.push(null); acc += p.v; }
    else { acc += p.v; base.push(acc); pos.push(null); neg.push(-p.v); }
  }
  base.push(0); pos.push(fim.v); neg.push(null);
  const ehTotal = i => i === 0 || i === cats.length - 1;
  const valorReal = i => (i === 0 ? inicio.v : i === cats.length - 1 ? fim.v : passos[i - 1].v);
  const lo = Math.min(inicio.v, fim.v, ...base.slice(1, -1));
  grafico(el, {
    grid: { left: 8, right: 8, top: 18, bottom: opc.rotacao ? 46 : 24 },
    tooltip: { trigger: "axis", formatter: ps => `${ps[0].name}<br><b>${fmtV(valorReal(ps[0].dataIndex), !ehTotal(ps[0].dataIndex))}</b>` },
    xAxis: eixoCat(cats, { rotate: opc.rotacao ?? 0 }),
    yAxis: { type: "value", show: false, min: opc.min ?? Math.max(0, lo * 0.9) },
    series: [
      { type: "bar", stack: "c", data: base, itemStyle: { color: "transparent" }, silent: true },
      { type: "bar", stack: "c", barMaxWidth: 42, data: pos.map((v, i) => (v == null ? null : { value: v, itemStyle: { color: ehTotal(i) ? (i === 0 ? COR.anoAnt : COR.anoAtual) : COR.sobe } })),
        label: { show: true, position: "top", fontSize: 12, formatter: p => fmtV(valorReal(p.dataIndex), !ehTotal(p.dataIndex)) } },
      { type: "bar", stack: "c", barMaxWidth: 42, data: neg, itemStyle: { color: COR.desce },
        label: { show: true, position: "bottom", fontSize: 12, formatter: p => fmtV(valorReal(p.dataIndex), true) } },
    ],
  });
}
