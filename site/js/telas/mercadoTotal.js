// Visão geral — mercado total: nível em 3 anos (volume e valor) e variação por categoria, com Friboi opcional para comparar.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { h, botoes, grafico, div } from "../ui.js";
import { COR } from "../cores.js";

const COR_ANOS = ["#BFBFBF", COR.anoAnt, COR.anoAtual];
const MODOS = { m: "Só mercado", f: "Comparar com Friboi" };

export function blocoMercado(B, c, est, setUI, ordemSeg) {
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const ytd = est.f.modo === "YTD";
  // mesmos meses do período escolhido, em até 3 anos (só entra o ano que tem todos os meses na base)
  const anos = [-24, -12, 0].map(k => c.meses.map(p => M.deslocar(p, k))).filter(ms => M.temTodos(B, ms));
  const rotAno = ms => (ytd ? `YTD ${ms.at(-1).slice(2, 4)}` : fmt.periodo(ms));
  const tot = anos.map(ms => M.total(M.agregar(B, { ...c.cat, meses: ms })));
  const gVol = div("graf", "height:230px"), gVal = div("graf", "height:230px");
  const gdVol = div("graf", "height:230px"), gdVal = div("graf", "height:230px");
  const comp = est.ui.mvf === "f";
  const per = `${fmt.regiao(c.mercado)} · ${fmt.rotPeriodo(est.f.modo, c.meses)}`;
  const sub = (t, g) => h("div", { class: "mini" }, h("h3", {}, t), g);

  const els = [h("div", { class: "grade2 mercado-total" },
    h("section", { class: "cartao bloco" },
      h("header", {}, h("h2", {}, "Mercado total"), h("span", { class: "sub" }, `${per} · todas as marcas${c.segs ? " das categorias filtradas" : ""} · variação contra o ano anterior`)),
      h("div", { class: "lado" }, sub("Volume Mercado Total (t)", gVol), sub("Valor Mercado Total (R$ mi)", gVal))),
    h("section", { class: "cartao bloco" },
      h("header", {}, h("h2", {}, "Variação por categoria"), h("span", { class: "sub" }, c.temLY ? `${fmt.rotPeriodo(est.f.modo, c.meses)} vs. ${fmt.periodo(c.mesesLY)}` : "sem base do ano anterior"),
        botoes(MODOS, comp ? "f" : "m", v => setUI({ mvf: v }))),
      h("div", { class: "lado" }, sub("Variação de volume (%)", gdVol), sub("Variação de valor (%)", gdVal)),
      comp ? h("p", { class: "nota" }, `${c.focoNome} e mercado na mesma categoria e período. Diferença de ritmo não indica causa.`) : null))];

  const nivel = (el, campo, escala, casas) => {
    const vs = tot.map(t => t[campo] / escala);
    grafico(el, {
      grid: { left: 8, right: 8, top: 40, bottom: 24 },
      tooltip: { trigger: "axis", valueFormatter: v => fmt.num(v, casas) + (campo === "kg" ? " t" : " mi") },
      xAxis: { type: "category", data: anos.map(rotAno), axisTick: { show: false }, axisLabel: { fontSize: 12.5 } },
      yAxis: { type: "value", show: false, max: v => v.max * 1.05 },
      series: [{ type: "bar", barMaxWidth: 64, data: vs.map((v, k) => ({ value: v, itemStyle: { color: COR_ANOS[k + 3 - vs.length] } })),
        label: { show: true, position: "top", fontSize: 13, fontWeight: 600, lineHeight: 17,
          formatter: p => {
            const d = p.dataIndex > 0 ? M.varP(vs[p.dataIndex], vs[p.dataIndex - 1]) : null;
            const cl = fmt.classeVar(d) || "igual";
            return fmt.num(p.value, casas) + (d == null ? "" : `\n{${cl}|${d > 0 ? "▲" : d < 0 ? "▼" : ""} ${fmt.varPct(d)}}`);
          },
          rich: { sobe: { color: "#0E9F6E", fontSize: 12, fontWeight: 600 }, desce: { color: "#E0483D", fontSize: 12, fontWeight: 600 }, igual: { color: "#5C667A", fontSize: 12 } } } }],
    });
  };

  const variacao = (el, campo) => {
    if (!c.temLY) { el.replaceChildren(h("p", { class: "vazio" }, "Sem base do ano anterior.")); return; }
    const porSeg = (r, i) => B.dims.seg[B.itemSeg[i]];
    const k1 = M.agregar(B, c.cat, porSeg), k0 = M.agregar(B, { ...c.cat, meses: c.mesesLY }, porSeg);
    const f1 = M.agregar(B, c.foco, porSeg), f0 = M.agregar(B, { ...c.foco, meses: c.mesesLY }, porSeg);
    const segs = ordemSeg.filter(s => (k1.get(s)?.kg ?? 0) > 0 || (k0.get(s)?.kg ?? 0) > 0);
    const soma = m => segs.reduce((a, s) => a + (m.get(s)?.[campo] ?? 0), 0);
    const v = (a, b) => (b > 0 ? +((a / b - 1) * 100).toFixed(1) : null);
    const linha = (m1, m0) => [...segs.map(s => v(m1.get(s)?.[campo] ?? 0, m0.get(s)?.[campo] ?? 0)), ...(segs.length > 1 ? [v(soma(m1), soma(m0))] : [])];
    const cats = [...segs.map(nomeSeg), ...(segs.length > 1 ? ["Total"] : [])];
    // barras deitadas: nome da categoria legível à esquerda, uma linha por barra
    const serie = (nome, cor, dados) => ({ name: nome, type: "bar", barMaxWidth: 18, barGap: "15%", itemStyle: { color: cor },
      data: dados.map(x => ({ value: x, itemStyle: { borderRadius: x < 0 ? [5, 0, 0, 5] : [0, 5, 5, 0] },
        label: { position: x < 0 ? "left" : "right", color: x > 0 ? "#0E9F6E" : x < 0 ? "#E0483D" : "#5C667A" } })),
      label: { show: true, fontSize: 12, fontWeight: 600, formatter: p => (p.value == null ? "" : fmt.sinal(p.value) + "%") } });
    const folga = x => Math.max((Math.max(0, x.max) - Math.min(0, x.min)) * 0.45, 1);
    grafico(el, {
      grid: { left: 84, right: 8, top: comp ? 30 : 6, bottom: 6 },
      legend: comp ? { top: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 12 } } : undefined,
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: x => (x == null ? "—" : fmt.varPct(x)) },
      yAxis: { type: "category", data: cats, inverse: true, axisTick: { show: false }, axisLine: { show: false }, axisLabel: { fontSize: 12.5, interval: 0 } },
      xAxis: { type: "value", show: false, min: x => Math.min(0, x.min) - folga(x), max: x => Math.max(0, x.max) + folga(x) },
      series: [{ ...serie("Mercado", COR.mercado, linha(k1, k0)), markLine: { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "#9AA3B2", type: "solid", width: 1 }, data: [{ xAxis: 0 }] } },
        ...(comp ? [serie(c.focoNome, COR.friboi, linha(f1, f0))] : [])],
    });
  };

  return { els, desenhar() { nivel(gVol, "kg", 1000, 0); nivel(gVal, "val", 1e6, 1); variacao(gdVol, "kg"); variacao(gdVal, "val"); } };
}
