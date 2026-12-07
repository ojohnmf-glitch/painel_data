// Topo da Visão geral: share por fabricante e por marca — barras empilhadas de 3 anos + linha mensal de 13 meses
// (mesma visão do slide de share do check). Denominador = categoria no recorte de região e categoria; ignora o filtro de marca.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corFab, corMarca, COR } from "../cores.js";
import { h, div, grafico } from "../ui.js";
import { janela13 } from "./categorias.js";

const FABS = ["FRIBOI", "ODERICH", "MARFRIG", "FRISA"];
const OUTROS = "OUTROS";
const textoSobre = hex => { // texto escuro em cor clara (ex.: amarelo da Bordon)
  const n = parseInt(hex.slice(1), 16), l = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return l > 165 ? "#1D2433" : "#fff";
};

export function blocoShare(B, c, est) {
  const campo = c.campo, rotMed = campo === "val" ? "valor" : "volume";
  const G = { ...c.cat }; // categoria: sem filtro de marca, embalagem e item
  const anos = [-24, -12, 0].map(k => c.meses.map(p => M.deslocar(p, k))).filter(ms => M.temTodos(B, ms));
  const rotAno = ms => (est.f.modo === "YTD" ? `YTD ${ms.at(-1).slice(2, 4)}` : c.meses.length > 1 ? `até ${fmt.mes(ms.at(-1))}` : fmt.mes(ms.at(-1)));
  const meses = janela13(B, c.corte);
  const porMes = r => B.dims.periodo[B.periodo[r]];
  const totMes = M.agregar(B, { ...G, meses }, porMes);

  const montar = (rotulo, chave, nomes, cor, nLinhas) => {
    const grupo = k => (nomes.includes(k) ? k : OUTROS);
    const ano = anos.map(ms => ({ ms, m: M.agregar(B, { ...G, meses: ms }, (r, i) => grupo(chave(r, i))), t: M.total(M.agregar(B, { ...G, meses: ms })) }));
    const mes = M.agregar(B, { ...G, meses }, (r, i) => `${porMes(r)}|${grupo(chave(r, i))}`);
    const series = [...nomes, OUTROS].filter(k => ano.some(x => (x.m.get(k)?.[campo] ?? 0) > 0));
    const gBar = div("grafico g-alta"), gLin = div("grafico g-alta");
    const el = h("section", { class: "cartao share-topo" },
      h("div", { class: "faixa" }, rotulo),
      h("div", { class: "bloco" }, h("header", {}, h("h2", {}, `Share ${rotMed} · ${est.f.modo === "YTD" ? "YTD" : "período"}`), h("span", { class: "sub" }, "3 anos")), gBar),
      h("div", { class: "bloco" }, h("header", {}, h("h2", {}, `Share ${rotMed} mensal (%)`), h("span", { class: "sub" }, "13 meses")), gLin));
    const desenhar = () => {
      grafico(gBar, {
        grid: { left: 8, right: 8, top: 50, bottom: 24 },
        legend: { top: 0, itemGap: 7, textStyle: { fontSize: 9.5 } },
        tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => fmt.pct(v) },
        xAxis: { type: "category", data: ano.map(x => rotAno(x.ms)), axisLabel: { fontSize: 11, fontWeight: 600 } },
        yAxis: { type: "value", show: false, max: 100 },
        series: series.map(k => ({
          name: k, type: "bar", stack: "s", barWidth: "62%", itemStyle: { color: cor(k), borderRadius: 0 },
          data: ano.map(x => M.razao(x.m.get(k)?.[campo] ?? 0, x.t[campo])),
          label: { show: true, fontSize: 10, fontWeight: 600, color: textoSobre(cor(k)), formatter: p => (p.value >= 2.5 ? fmt.pct(p.value) : "") },
        })),
      });
      const linhas = series.filter(k => k === OUTROS || nomes.indexOf(k) < nLinhas);
      grafico(gLin, {
        grid: { left: 18, right: 22, top: 34, bottom: 24 },
        legend: { top: 0, textStyle: { fontSize: 10 } },
        tooltip: { trigger: "axis", valueFormatter: v => (v == null ? "—" : fmt.pct(v)) },
        xAxis: { type: "category", data: meses.map(fmt.mes), boundaryGap: false, axisLabel: { fontSize: 10 } },
        yAxis: { type: "value", show: false, scale: true },
        series: linhas.map(k => ({
          name: k, type: "line", smooth: false, symbolSize: 4, lineStyle: { width: 2.5, color: cor(k) }, itemStyle: { color: cor(k) },
          data: meses.map(p => { const a = mes.get(`${p}|${k}`); return a ? M.razao(a[campo], M.total(totMes, p)[campo]) : null; }),
          label: { show: true, position: "inside", fontSize: 9.5, fontWeight: 600, color: textoSobre(cor(k)), backgroundColor: cor(k), padding: [2, 4], borderRadius: 3, formatter: p => fmt.num(p.value, 1) },
          labelLayout: { hideOverlap: true },
        })),
      });
    };
    return { el, desenhar };
  };

  const porFab = (r, i) => B.dims.fab[B.itemFab[i]], porMarca = (r, i) => B.dims.marca[B.itemMarca[i]];
  const fabs = FABS.filter(f => B.dims.fab.includes(f));
  const top = [...M.agregar(B, G, porMarca)].sort((a, b) => b[1][campo] - a[1][campo]).slice(0, 7).map(x => x[0]);
  const blocos = [montar("Fabricante", porFab, fabs, k => (k === OUTROS ? COR.neutro : corFab(k)), 4),
    montar("Marca", porMarca, top, k => (k === OUTROS ? COR.neutro : corMarca(k)), 5)];
  return { els: blocos.map(b => b.el), desenhar: () => blocos.forEach(b => b.desenhar()) };
}
