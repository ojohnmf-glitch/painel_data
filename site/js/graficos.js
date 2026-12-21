// Gráficos reutilizáveis (ECharts). Formatação sempre pt-BR via fmtV.
import { grafico, h, degrade } from "./ui.js";
import { desanotar } from "./exportar.js";

const eixoCat = (dados, extra = {}) => ({ type: "category", data: dados, axisTick: { show: false }, axisLabel: { fontSize: 12.5, interval: 0, ...extra } });
const eixoVal = (fmtV, extra = {}) => ({ type: "value", axisLabel: { fontSize: 12.5, formatter: v => fmtV(v) }, splitLine: { lineStyle: { color: "#eee" } }, ...extra });
// eixo com unidade: "%" sem casas sobrando (60% e não 60,0%)
const comUn = (fmtV, un) => (un === "%" ? v => String(+v.toFixed(1)).replace(".", ",") + "%" : v => fmtV(v) + (un ?? ""));
const semDado = el => { desanotar(el); echarts.getInstanceByDom(el)?.dispose(); el.replaceChildren(h("p", { class: "vazio", title: "Nenhuma série com leitura neste recorte: sem venda ou volume abaixo do mínimo de leitura (1 t para preço)." }, "Sem leitura no recorte (sem venda ou base insuficiente).")); };

/** Gráfico de linhas. Regra de rótulos (16/12/2026), igual para todas as linhas do gráfico:
 *  - linhas afastadas e largura suficiente: rótulo em todos os meses de todas as linhas;
 *  - linhas próximas (ou gráfico estreito): rótulo só no primeiro e no último mês de cada linha, à esquerda e à direita,
 *    afastados na vertical quando se encostam.
 *  "Próximas" = em mais de 15% dos meses há duas linhas a menos de 7% da altura do eixo uma da outra (linhas praticamente
 *  coincidentes, a menos de 1%, não contam: ali só um rótulo aparece de qualquer modo). opc.semRotuloFim desliga os rótulos. */
export function linhas(el, xs, series, fmtV, opc = {}) {
  if (!series.length) return semDado(el);
  const todos = series.flatMap(x => x.dados).filter(v => v != null), faixa = todos.length ? Math.max(...todos) - Math.min(...(opc.zero ? [0] : []), ...todos) : 0;
  let apertados = 0, comDado = 0;
  xs.forEach((_, k) => {
    const vs = series.map(x => x.dados[k]).filter(v => v != null).sort((a, b) => a - b);
    if (!vs.length) return;
    comDado++;
    if (vs.some((v, i) => i && v - vs[i - 1] < faixa * 0.07 && v - vs[i - 1] >= faixa * 0.01)) apertados++;
  });
  const largura = el.clientWidth || el.parentElement?.clientWidth || 600;
  // opc.rotulosDe(série): só as séries indicadas levam rótulo em todos os meses; as outras, só nas pontas (menos números sobrepostos)
  const modo = opc.semRotuloFim ? "nenhum" : opc.rotulosDe ? "pontas" : faixa > 0 && apertados <= comDado * 0.15 && largura / Math.max(xs.length, 1) >= 38 ? "todos" : "pontas";
  const pri = s => s.dados.findIndex(v => v != null), ult = s => s.dados.findLastIndex(v => v != null);
  const cheio = s => !!opc.rotulosDe && opc.rotulosDe(s) && largura / Math.max(xs.length, 1) >= 38;
  const FOLGA = modo === "pontas" ? 40 : 0; // faixa entre os números do eixo e o gráfico, para os rótulos do primeiro mês
  const rot = { show: true, fontSize: opc.fonte ?? 12.5, fontWeight: 600, color: "#1D2433", textBorderColor: "#fff", textBorderWidth: 3 };
  const ch = grafico(el, {
    _exp: opc._exp,
    grid: { left: 44 + FOLGA, right: modo === "nenhum" ? 14 : 54, top: modo === "todos" ? 48 : opc.rotulosDe ? 46 : 34, bottom: opc.zoom ? 56 : 24 },
    legend: { top: 0, type: "scroll", itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 12.5 } },
    tooltip: { trigger: "axis", ...(opc.dica ? { formatter: opc.dica } : { valueFormatter: v => (v == null ? "—" : fmtV(v) + (opc.un ?? "")) }) },
    xAxis: { ...eixoCat(xs, { interval: "auto" }), boundaryGap: false },
    yAxis: eixoVal(comUn(fmtV, opc.unEixo), { scale: !opc.zero, min: opc.min, max: opc.max, axisLabel: { fontSize: 12.5, margin: 8 + FOLGA, formatter: v => comUn(fmtV, opc.unEixo)(v) } }),
    dataZoom: opc.zoom ? [{ type: "slider", height: 18, bottom: 6 }, { type: "inside" }] : undefined,
    toolbox: opc.png ? { right: 0, top: 0, feature: { saveAsImage: { title: "PNG", pixelRatio: 2, name: opc.png } } } : undefined,
    series: series.map(s => ({
      name: s.nome, type: "line", connectNulls: false, symbolSize: 4,
      // no modo "pontas" o rótulo do primeiro mês fica à esquerda do ponto e o do último à direita
      data: modo === "pontas" ? s.dados.map((v, k) => (k === pri(s) && k !== ult(s) ? { value: v, label: { position: "left" } } : cheio(s) && k !== ult(s) ? { value: v, label: { position: "top", distance: 6 } } : v)) : s.dados,
      lineStyle: { width: s.largura ?? 2, color: s.cor, type: s.tracejado ? "dashed" : "solid", opacity: s.opacidade ?? 1 }, itemStyle: { color: s.cor, opacity: s.opacidade ?? 1 }, z: s.opacidade != null && s.opacidade < 1 ? 1 : 3,
      areaStyle: s.area ? degrade(s.cor, 0.2) : undefined, showSymbol: !s.semPontos,
      label: modo === "todos" ? { ...rot, position: "top", distance: 6, formatter: p => (p.value == null ? "" : fmtV(p.value)) }
        : modo === "pontas" ? { ...rot, position: "right", formatter: p => (p.value == null || (!cheio(s) && p.dataIndex !== pri(s) && p.dataIndex !== ult(s)) ? "" : fmtV(p.value)) }
        : undefined,
      // o rótulo do primeiro mês vai um pouco para a direita, para não cair sobre os números do eixo
      labelLayout: modo === "todos" ? p => ({ hideOverlap: true, dx: p.dataIndex === 0 ? 16 : 0 }) : undefined,
    })),
  });
  if (modo !== "pontas") return;
  // Rótulos das pontas que se encostam são afastados na vertical (15 px entre eles), dentro da área do gráfico.
  // Calculado em pixels a cada desenho (o gráfico muda de tamanho com a janela).
  const ALT = 15;
  let chave = "", desvios = new Map();
  const espalhar = () => {
    const k = ch.getWidth() + "x" + ch.getHeight();
    if (k === chave) return desvios;
    chave = k; desvios = new Map();
    const topo = 34, base = ch.getHeight() - (opc.zoom ? 56 : 24);
    for (const lado of [pri, ult]) {
      const pts = series.map((s, si) => ({ si, i: lado(s) })).filter(x => x.i >= 0 && (lado === ult || x.i !== ult(series[x.si])))
        .map(x => ({ ...x, y0: ch.convertToPixel({ yAxisIndex: 0 }, series[x.si].dados[x.i]) })).filter(x => Number.isFinite(x.y0)).sort((a, b) => a.y0 - b.y0);
      // só se comparam rótulos do mesmo mês (linhas que começam mais tarde ficam em outra coluna)
      for (const idx of new Set(pts.map(x => x.i))) {
        const col = pts.filter(x => x.i === idx);
        col.forEach((x, n) => { x.y = n ? Math.max(x.y0, col[n - 1].y + ALT) : x.y0; });
        for (let n = col.length - 1, lim = base - 4; n >= 0; n--) { col[n].y = Math.min(col[n].y, lim); lim = col[n].y - ALT; }
        if (col[0].y < topo) col.forEach((x, n) => { x.y = Math.max(x.y, topo + n * ALT); });
        col.forEach(x => desvios.set(`${x.si}|${x.i}`, x.y - x.y0));
      }
    }
    return desvios;
  };
  ch.setOption({ series: series.map((s, si) => ({ labelLayout: p => ({ dy: espalhar().get(`${si}|${p.dataIndex}`) ?? 0 }) })) });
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
      label: { show: opc.rotulos !== false, position: "top", fontSize: opc.fonte ?? 12.5, formatter: p => (p.value == null ? "" : fmtV(p.value)),
        ...(opc.vertical ? { rotate: 90, align: "left", verticalAlign: "middle", distance: 4 } : {}) },
    })),
  });
}

/** Cascata: inicio, passos [{nome, v}], fim. */

/** Linha de destaque do gráfico: só fica mais grossa (a regra de rótulos é a mesma para todas as linhas — ver linhas()).
 *  O destaque é a primeira série (na ordem recebida, em geral por volume) que atende ao critério. */
export function destacar(series, ehFoco) {
  const alvo = series.find(s => ehFoco(s.nome));
  return series.map(s => (s === alvo ? { ...s, rotulos: true, largura: Math.max(s.largura ?? 2, 3) } : s));
}
