// Visão geral — variação de volume e valor do mercado total e de cada categoria, em dois pares de anos, com Friboi opcional para comparar.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { h, botoes, grafico, div } from "../ui.js";
import { COR } from "../cores.js";

const MODOS = { m: "Só mercado", f: "Comparar com Friboi" };
// par mais antigo em tom claro, par atual em tom cheio
const TONS = { mercado: ["#C9C9C9", COR.mercado], foco: ["#8DBFE6", COR.friboi] };

export function blocoMercado(B, c, est, setUI, ordemSeg) {
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const ytd = est.f.modo === "YTD";
  // mesmos meses do período escolhido, em até 3 anos (só entra o ano que tem todos os meses na base)
  const anos = [-24, -12, 0].map(k => c.meses.map(p => M.deslocar(p, k))).filter(ms => M.temTodos(B, ms));
  const rot = ms => (ytd ? `YTD ${ms.at(-1).slice(2, 4)}` : fmt.periodo(ms));
  const pares = anos.slice(1).map((ms, k) => ({ ms, ant: anos[k], nome: `${rot(ms)} vs. ${rot(anos[k])}` }));
  const comp = est.ui.mvf === "f";
  const porSeg = (r, i) => B.dims.seg[B.itemSeg[i]];
  const ag = (G, ms) => M.agregar(B, { ...G, meses: ms }, porSeg);
  const dados = pares.map(p => ({ ...p, k1: ag(c.cat, p.ms), k0: ag(c.cat, p.ant), f1: comp ? ag(c.foco, p.ms) : null, f0: comp ? ag(c.foco, p.ant) : null }));
  const segs = ordemSeg.filter(s => dados.some(d => (d.k1.get(s)?.kg ?? 0) > 0 || (d.k0.get(s)?.kg ?? 0) > 0));
  const cats = [...(segs.length > 1 ? ["Mercado total"] : []), ...segs.map(nomeSeg)];
  const alt = Math.max(200, cats.length * dados.length * (comp ? 2 : 1) * 19 + 50);
  const gVol = div("graf", `height:${alt}px`), gVal = div("graf", `height:${alt}px`);
  const sub = (t, g) => h("div", { class: "mini" }, h("h3", {}, t), g);

  // legenda única para os dois gráficos (cores iguais nos dois)
  const tomDe = k => k + 2 - pares.length;
  const item = (cor, txt) => h("span", { class: "leg" }, h("i", { style: `background:${cor}` }), txt);
  const legenda = h("div", { class: "legenda" }, ...pares.map((p, k) => item(TONS.mercado[tomDe(k)], `Mercado · ${p.nome}`)),
    ...(comp ? pares.map((p, k) => item(TONS.foco[tomDe(k)], `${c.focoNome} · ${p.nome}`)) : []));

  const els = [h("section", { class: "cartao bloco mercado-total" },
    h("header", {}, h("h2", {}, "Variação Volume e Valor do Mercado Total"),
      h("span", { class: "sub" }, `${fmt.regiao(c.mercado)} · ${fmt.rotPeriodo(est.f.modo, c.meses)} · mercado = todas as marcas${c.segs ? " das categorias filtradas" : ""} · variação % contra o ano anterior`),
      botoes(MODOS, comp ? "f" : "m", v => setUI({ mvf: v }))),
    pares.length ? legenda : null,
    pares.length ? h("div", { class: "lado" }, sub("Variação de volume (%)", gVol), sub("Variação de valor (%)", gVal)) : h("p", { class: "vazio" }, "Sem base do ano anterior."),
    comp && pares.length ? h("p", { class: "nota" }, `${c.focoNome} e mercado na mesma categoria e período. Diferença de ritmo não indica causa.`) : null)];

  const variacao = (el, campo) => {
    const v = (a, b) => (b > 0 ? +((a / b - 1) * 100).toFixed(1) : null);
    const soma = m => segs.reduce((a, s) => a + (m.get(s)?.[campo] ?? 0), 0);
    const linha = (m1, m0) => [...(segs.length > 1 ? [v(soma(m1), soma(m0))] : []), ...segs.map(s => v(m1.get(s)?.[campo] ?? 0, m0.get(s)?.[campo] ?? 0))];
    // barras deitadas: nome da categoria legível à esquerda, uma linha por barra
    const serie = (nome, cor, ds) => ({ name: nome, type: "bar", barMaxWidth: 16, barGap: "12%", barCategoryGap: "24%", itemStyle: { color: cor },
      data: ds.map(x => ({ value: x, itemStyle: { borderRadius: x < 0 ? [4, 0, 0, 4] : [0, 4, 4, 0] },
        label: { position: x < 0 ? "left" : "right", color: x > 0 ? "#0E9F6E" : x < 0 ? "#E0483D" : "#5C667A" } })),
      label: { show: true, fontSize: 12, fontWeight: 600, formatter: p => (p.value == null ? "" : fmt.sinal(p.value) + "%") } });
    const tom = k => k + 2 - dados.length;
    const series = [...dados.map((d, k) => serie(`Mercado · ${d.nome}`, TONS.mercado[tom(k)], linha(d.k1, d.k0))),
      ...(comp ? dados.map((d, k) => serie(`${c.focoNome} · ${d.nome}`, TONS.foco[tom(k)], linha(d.f1, d.f0))) : [])];
    series[0].markLine = { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "#9AA3B2", type: "solid", width: 1 }, data: [{ xAxis: 0 }] };
    const folga = x => Math.max((Math.max(0, x.max) - Math.min(0, x.min)) * 0.3, 1);
    grafico(el, {
      grid: { left: 104, right: 8, top: 4, bottom: 6 },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: x => (x == null ? "—" : fmt.varPct(x)) },
      yAxis: { type: "category", data: cats, inverse: true, axisTick: { show: false }, axisLine: { show: false },
        axisLabel: { fontSize: 12.5, interval: 0, formatter: n => (n === "Mercado total" ? "{b|Mercado total}" : n), rich: { b: { fontWeight: 700, fontSize: 12.5, color: "#1D2433" } } },
        splitLine: { show: true, lineStyle: { color: "#EEF1F5" } } },
      xAxis: { type: "value", show: false, min: x => Math.min(0, x.min) - folga(x), max: x => Math.max(0, x.max) + folga(x) },
      series,
    });
  };

  return { els, desenhar() { if (pares.length) { variacao(gVol, "kg"); variacao(gVal, "val"); } } };
}
