// Visão geral — dois cartões lado a lado: variação do mercado total por categoria e por região, em volume ou valor (botão),
// nos dois pares de anos (o mais recente primeiro), com Friboi opcional ao lado do mercado em cada período.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { h, botoes, grafico, div, rec, recorteDe, legendaHtml } from "../ui.js";
import { COR } from "../cores.js";

// par mais antigo em tom claro, par atual em tom cheio
const claro = hex => "#" + [1, 3, 5].map(k => Math.round(parseInt(hex.slice(k, k + 2), 16) * 0.45 + 255 * 0.55).toString(16).padStart(2, "0")).join("");

const MEDIDAS = { kg: "Volume", val: "Valor" };

export function blocoMercado(B, c, est, setUI, ordemSeg) {
  const MODOS = { m: "Só mercado", f: `Comparar com ${c.focoNome}` };
  const TONS = { mercado: ["#C9C9C9", COR.mercado], foco: [claro(c.corFoco), c.corFoco] };
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const ytd = est.f.modo === "YTD";
  // mesmos meses do período escolhido, em até 3 anos (só entra o ano que tem todos os meses na base)
  const anos = [-24, -12, 0].map(k => c.meses.map(p => M.deslocar(p, k))).filter(ms => M.temTodos(B, ms));
  const rot = ms => (ytd ? `YTD ${ms.at(-1).slice(2, 4)}` : fmt.periodo(ms));
  // par mais recente primeiro (ex.: YTD 26 vs. 25, depois YTD 25 vs. 24); tom cheio no atual, claro no antigo
  const todosPares = anos.slice(1).map((ms, k) => ({ ms, ant: anos[k], nome: `${rot(ms)} vs. ${rot(anos[k])}`, curto: `${ms.at(-1).slice(2, 4)} vs. ${anos[k].at(-1).slice(2, 4)}` })).reverse();
  // por padrão só o par mais recente (mais limpo); o botão inclui o par anterior
  const dois = est.ui.mpa === "2" && todosPares.length > 1, pares = dois ? todosPares : todosPares.slice(0, 1);
  const btPares = todosPares.length > 1 ? () => botoes({ 1: `Só ${todosPares[0].curto}`, 2: `Incluir ${todosPares[1].curto}` }, dois ? "2" : "1", x => setUI({ mpa: x })) : () => null;
  const comp = est.ui.mvf === "f";
  const tom = k => (k === 0 ? 1 : 0);
  const item = (cor, txt) => h("span", { class: "leg", "data-serie": txt }, h("i", { style: `background:${cor}` }), txt);
  // ordem das barras e da legenda: mercado e Friboi do mesmo período ficam juntos
  const ordem = pares.flatMap((p, k) => [{ k, lado: "mercado", nome: `Mercado · ${p.nome}` }, ...(comp ? [{ k, lado: "foco", nome: `${c.focoNome} · ${p.nome}` }] : [])]);
  const v = (a, b) => (b > 0 ? (a / b - 1) * 100 : null);

  /** linhas = [{ rot, forte, val(lado, meses, campo) }] */
  let maxLinhas = 0; // os dois cartões ficam com a mesma altura: vale o que tem mais linhas
  const cartaoVar = (titulo, sub, linhas, uiK, tags) => {
    const campo = est.ui[uiK] === "val" ? "val" : "kg";
    const g = div("graf");
    const el = h("section", { class: "cartao bloco mercado-total" },
      h("header", {}, h("h2", {}, titulo, tags), h("span", { class: "sub" }, sub)),
      h("div", { class: "controles solta" }, botoes(MEDIDAS, campo, x => setUI({ [uiK]: x })), botoes(MODOS, comp ? "f" : "m", x => setUI({ mvf: x })), btPares()),
      pares.length ? legendaHtml(h("div", { class: "legenda" }, ...ordem.map(o => item(TONS[o.lado][tom(o.k)], o.nome))), [g]) : null,
      pares.length ? g : h("p", { class: "vazio" }, "Sem base do ano anterior."));
    const desenhar = () => {
      if (!pares.length) return;
      g.style.height = Math.max(220, maxLinhas * ordem.length * 18 + maxLinhas * 14 + 20) + "px";
      const series = ordem.map(o => ({ name: o.nome, type: "bar", barMaxWidth: 20, barGap: "12%", barCategoryGap: "22%", itemStyle: { color: TONS[o.lado][tom(o.k)] },
        data: linhas.map(l => { const x = v(l.val(o.lado, pares[o.k].ms, campo), l.val(o.lado, pares[o.k].ant, campo));
          return { value: x, itemStyle: { borderRadius: x < 0 ? [4, 0, 0, 4] : [0, 4, 4, 0] }, label: { position: x < 0 ? "left" : "right", color: x >= 0.05 ? "#0E9F6E" : x <= -0.05 ? "#E0483D" : "#525C6F" } }; }),
        label: { show: true, fontSize: 14, fontWeight: 600, formatter: p => (p.value == null ? "" : fmt.sinal(p.value) + "%") } }));
      series[0].markLine = { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "#9AA3B2", type: "solid", width: 1 }, data: [{ xAxis: 0 }] };
      const lim = x => (Number.isFinite(x) ? x : 0); // sem nenhum valor o ECharts devolve ±Infinity
      // folga de cada lado para o rótulo da barra (uns 56 px): em gráfico estreito (celular) ela precisa ser proporcionalmente maior, senão o número cai sobre o nome da linha
      const largPlot = Math.max((g.clientWidth || 600) - 120, 130), fracao = Math.min(Math.max(0.32, 56 / Math.max(largPlot - 112, 40)), 1.4);
      const folga = x => Math.max((Math.max(0, lim(x.max)) - Math.min(0, lim(x.min))) * fracao, 1);
      const fortes = new Set(linhas.filter(l => l.forte).map(l => l.rot));
      grafico(g, {
        grid: { left: 112, right: 8, top: 4, bottom: 6 },
        tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: x => (x == null ? "—" : fmt.varPct(x)) },
        yAxis: { type: "category", data: linhas.map(l => l.rot), inverse: true, axisTick: { show: false }, axisLine: { show: false },
          axisLabel: { fontSize: 12.5, interval: 0, formatter: n => (fortes.has(n) ? `{b|${n}}` : n), rich: { b: { fontWeight: 700, fontSize: 12.5, color: "#1D2433" } } },
          splitLine: { show: true, lineStyle: { color: "#EEF1F5" } } },
        xAxis: { type: "value", show: false, min: x => Math.min(0, lim(x.min)) - folga(x), max: x => Math.max(0, lim(x.max)) + folga(x) },
        series,
      });
    };
    return { el, desenhar };
  };

  const Gde = lado => (lado === "foco" ? c.foco : c.cat);
  const memo = new Map();
  const mapa = (lado, ms, tipo, chave, mercados) => {
    const id = `${tipo}|${lado}|${ms[0]}|${ms.at(-1)}`;
    if (!memo.has(id)) memo.set(id, M.agregar(B, { ...Gde(lado), meses: ms, ...(mercados ? { mercados } : {}) }, chave));
    return memo.get(id);
  };
  const per = fmt.rotPeriodo(est.f.modo, c.meses), R = recorteDe(B, est.f);

  // por categoria, no mercado do filtro de Regional
  const porSeg = (r, i) => B.dims.seg[B.itemSeg[i]];
  const mSeg = (lado, ms) => mapa(lado, ms, "seg", porSeg);
  const segs = pares.length ? ordemSeg.filter(s => pares.some(p => (mSeg("mercado", p.ms).get(s)?.kg ?? 0) > 0 || (mSeg("mercado", p.ant).get(s)?.kg ?? 0) > 0)) : [];
  const somaSeg = (lado, ms, campo) => segs.reduce((a, s) => a + (mSeg(lado, ms).get(s)?.[campo] ?? 0), 0);
  const linhasCat = [...(segs.length > 1 ? [{ rot: "Mercado total", forte: true, val: somaSeg }] : []),
    ...segs.map(s => ({ rot: nomeSeg(s), val: (lado, ms, campo) => mSeg(lado, ms).get(s)?.[campo] ?? 0 }))];
  const cCat = cartaoVar("Mercado total | Variação x Categoria", `${fmt.regiao(c.mercado)} · ${per} · % vs ano anterior`, linhasCat, "mcv", rec(R.reg, R.seg));

  // por região: Brasil e as 7 regionais, sempre todas (qualquer que seja o filtro de Regional)
  const regs = ["T.BR", ...M.REGIOES.filter(r => B.idx.mercado.has(r))];
  const porReg = r => B.dims.mercado[B.mercado[r]];
  const mReg = (lado, ms) => mapa(lado, ms, "reg", porReg, regs);
  const linhasReg = regs.map(r => ({ rot: fmt.regiao(r), forte: r === "T.BR" || r === c.mercado, val: (lado, ms, campo) => mReg(lado, ms).get(r)?.[campo] ?? 0 }));
  const cReg = cartaoVar("Mercado total | Variação x Região", `Brasil e 7 regionais · ${per} · % vs ano anterior`, linhasReg, "mrv", rec(R.seg)); // todas as regiões: só a categoria

  maxLinhas = Math.max(linhasCat.length, linhasReg.length);
  return { els: [h("div", { class: "grade2 par-mercado" }, cCat.el, cReg.el)], desenhar() { cCat.desenhar(); cReg.desenhar(); } };
}
