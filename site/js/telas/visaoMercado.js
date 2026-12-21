// Visão geral — mercado total do recorte, no desenho do Check Nielsen (doc 02 §0a-39): volume e valor do período contra o
// ano anterior (barras empilhadas por categoria; na aba Marketing desde 21/12/2026), crescimento % mercado × foco em volume e em valor, e preço médio do mês
// por categoria × marca. Só descreve; não explica causa.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { h, grafico, div, botoes, rec, recorteDe } from "../ui.js";
import { COR, COR_SEG, corMarca } from "../cores.js";

const lim = x => (Number.isFinite(x) ? x : 0);
// texto legível sobre a cor do segmento
const sobre = cor => { const n = parseInt(cor.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150 ? "#1D2433" : "#fff"; };
const N_MARCAS = 7;

export function blocoVisaoMercado(B, c, est, ordemSeg, setUI = null) {
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const rot = ms => (est.f.modo === "YTD" ? `YTD ${ms.at(-1).slice(2, 4)}` : fmt.periodo(ms));
  const onde = fmt.regiao(c.mercado), per = fmt.rotPeriodo(est.f.modo, c.meses), contra = c.temLY ? ` vs. ${rot(c.mesesLY)}` : "";
  const d = M.mercadoFocoPorSeg(B, c);
  const segs = ordemSeg.filter(s => (d.cat1.get(s)?.kg ?? 0) > 0 || (d.cat0.get(s)?.kg ?? 0) > 0);
  const desenhos = [];
  const R = recorteDe(B, est.f), tag = () => rec(R.reg, R.seg); // região e categoria do filtro, em destaque no título

  // ---------- volume e valor do mercado: período vs. ano anterior, empilhado por categoria ----------
  const cartaoPilha = (campo, titulo, esc, fmtV, un) => {
    const g = div("graf", "height:320px");
    const soma = mapa => segs.reduce((a, s) => a + (mapa.get(s)?.[campo] ?? 0), 0);
    const cols = [...(c.temLY ? [{ rot: rot(c.mesesLY), m: d.cat0 }] : []), { rot: rot(c.meses), m: d.cat1 }].map(x => ({ ...x, t: soma(x.m) / esc }));
    const dv = c.temLY ? M.varP(soma(d.cat1), soma(d.cat0)) : null, teto = Math.max(...cols.map(x => x.t), 0);
    const el = h("section", { class: "cartao bloco visao-mercado" },
      h("header", {}, h("h2", {}, titulo, tag()), h("span", { class: "sub" }, `${onde} · ${per}`)),
      h("div", { class: "vm-var" }, dv == null ? h("span", { class: "chip" }, "sem base do ano anterior") : h("span", { class: "chip " + fmt.classeVar(dv) }, `${fmt.varPct(dv)}${contra}`)), g);
    desenhos.push(() => g.isConnected && grafico(g, {
      _exp: { fmt: fmtV, eixo: "Período", livre: true },
      grid: { left: 8, right: 8, top: 46, bottom: 44 },
      legend: { top: 0, data: segs.map(nomeSeg), itemWidth: 10, itemHeight: 10, itemGap: 12, textStyle: { fontSize: 12.5 } },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => (v == null ? "—" : fmtV(v) + un) },
      xAxis: { type: "category", data: cols.map(x => x.rot), axisTick: { show: false },
        axisLabel: { interval: 0, formatter: (n, k) => `{b|${n}}\n{t|${fmtV(cols[k].t)}${un}}`, rich: { b: { fontSize: 13, fontWeight: 700, color: "#1D2433", lineHeight: 18 }, t: { fontSize: 14, color: "#5C667A", lineHeight: 18 } } } },
      yAxis: { type: "value", show: false, max: teto * 1.02 || 1 },
      // a pilha sobe na ordem das séries: a última categoria da ordem padrão fica embaixo e a primeira em cima, como na legenda
      series: [...segs].reverse().map(s => ({ name: nomeSeg(s), type: "bar", stack: "t", barWidth: "52%",
        itemStyle: { color: COR_SEG[s] ?? COR.neutro, borderRadius: 0, borderColor: "#fff", borderWidth: 1 },
        data: cols.map(x => +(((x.m.get(s)?.[campo] ?? 0) / esc).toFixed(3))),
        label: { show: true, fontSize: 14, fontWeight: 600, color: sobre(COR_SEG[s] ?? COR.neutro), formatter: p => (teto > 0 && p.value / teto < 0.045 ? "" : fmtV(p.value)) } })),
    }));
    return el;
  };
  // recorte muito pequeno troca a unidade, como no resto do painel: abaixo de 100 kg em kg e abaixo de R$ 100 mil em R$ mil (evita "0,0 mi")
  const pico = campo => Math.max(...[d.cat1, d.cat0].map(mapa => segs.reduce((a, s) => a + (mapa.get(s)?.[campo] ?? 0), 0)));
  const cVol = pico("kg") < 100 ? cartaoPilha("kg", "Volume (kg) | Mercado total", 1, v => fmt.num(v, 0), " kg")
    : cartaoPilha("kg", "Volume (t) | Mercado total", 1000, v => fmt.num(v, fmt.casasT(v)), " t");
  const cVal = pico("val") < 1e5 ? cartaoPilha("val", "Valor (R$ mil) | Mercado total", 1e3, v => fmt.num(v, v < 10 ? 1 : 0), " mil")
    : cartaoPilha("val", "Valor (R$ mi) | Mercado total", 1e6, v => fmt.num(v, 1), " mi");

  // ---------- representatividade das categorias (%): período vs. ano anterior, empilhado em 100%, volume ou valor (21/12/2026) ----------
  const cartaoMix = () => {
    const campo = est.ui.vmx === "val" ? "val" : "kg", g = div("graf", "height:320px");
    const soma = mapa => segs.reduce((a, s) => a + (mapa.get(s)?.[campo] ?? 0), 0);
    const cols = [...(c.temLY ? [{ rot: rot(c.mesesLY), m: d.cat0 }] : []), { rot: rot(c.meses), m: d.cat1 }].map(x => ({ ...x, t: soma(x.m) })).filter(x => x.t > 0);
    const pct = (x, s) => M.razao(x.m.get(s)?.[campo] ?? 0, x.t) ?? 0;
    const el = h("section", { class: "cartao bloco visao-mercado" },
      h("header", {}, h("h2", {}, "Representatividade das categorias (%)", tag()), setUI ? botoes({ kg: "Volume", val: "Valor" }, campo, v => setUI({ vmx: v })) : null),
      h("div", { class: "vm-var" }, h("span", { class: "sub" }, `${onde} · ${per}${contra} · % do ${campo === "val" ? "valor" : "volume"} do mercado`)),
      cols.length ? g : h("p", { class: "vazio" }, "Sem venda no recorte."));
    if (cols.length) desenhos.push(() => g.isConnected && grafico(g, {
      _exp: { fmt: v => fmt.pct(v), eixo: "Período", livre: true },
      grid: { left: 8, right: 8, top: (g.clientWidth || 500) < 470 ? 64 : 42, bottom: 26 }, // legenda em duas linhas no cartão estreito
      legend: { top: 0, data: segs.map(nomeSeg), itemWidth: 10, itemHeight: 10, itemGap: 12, textStyle: { fontSize: 12.5 } },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => (v == null ? "—" : fmt.pct(v)) },
      xAxis: { type: "category", data: cols.map(x => x.rot), axisTick: { show: false }, axisLabel: { interval: 0, fontSize: 13, fontWeight: 700, color: "#1D2433" } },
      yAxis: { type: "value", show: false, max: 100 },
      series: [...segs].reverse().map(s => ({ name: nomeSeg(s), type: "bar", stack: "t", barWidth: "58%",
        itemStyle: { color: COR_SEG[s] ?? COR.neutro, borderRadius: 0, borderColor: "#fff", borderWidth: 1 },
        data: cols.map(x => +pct(x, s).toFixed(2)),
        label: { show: true, fontSize: 14, fontWeight: 600, color: sobre(COR_SEG[s] ?? COR.neutro), formatter: p => (p.value < 4.5 ? "" : fmt.pct(p.value)) } })),
    }));
    return el;
  };
  const cMix = cartaoMix();

  // ---------- crescimento (%) por categoria: mercado × foco, em volume e em valor (21/12/2026) ----------
  // a primeira linha é o mercado total do recorte (soma das categorias); sem base no ano anterior, a barra fica em branco
  const somaDe = (mapa, campo) => segs.reduce((a, s) => a + (mapa.get(s)?.[campo] ?? 0), 0);
  const cartaoCresc = (campo, rotCampo) => {
    const g = div("graf");
    const linha = (nome, k1, k0, f1, f0) => ({ nome, dm: M.varP(k1, k0), df: M.varP(f1, f0) });
    const linhas = [
      ...(segs.length > 1 ? [linha("Todas as categorias", somaDe(d.cat1, campo), somaDe(d.cat0, campo), somaDe(d.foco1, campo), somaDe(d.foco0, campo))] : []),
      ...segs.map(s => linha(nomeSeg(s), d.cat1.get(s)?.[campo] ?? 0, d.cat0.get(s)?.[campo] ?? 0, d.foco1.get(s)?.[campo] ?? 0, d.foco0.get(s)?.[campo] ?? 0))];
    const el = h("section", { class: "cartao bloco visao-mercado" },
      h("header", {}, h("h2", {}, `Crescimento da categoria (%) | ${rotCampo}`, tag()), h("span", { class: "sub" }, `${onde} · ${per}${contra}`)),
      c.temLY ? g : h("p", { class: "vazio" }, "Sem base do ano anterior."));
    if (c.temLY) desenhos.push(() => {
      if (!g.isConnected) return; // a aba Marketing usa só as pilhas: o que não foi posto na tela não é desenhado
      g.style.height = Math.max(300, linhas.length * 54 + 40) + "px";
      const estreito = (g.clientWidth || 400) < 360, folga = x => Math.max((Math.max(0, lim(x.max)) - Math.min(0, lim(x.min))) * (estreito ? 0.5 : 0.3), 1);
      const serie = (nome, cor, k) => ({ name: nome, type: "bar", barMaxWidth: 14, barGap: "15%", itemStyle: { color: cor },
        data: linhas.map(l => (l[k] == null ? { value: null } : { value: +l[k].toFixed(1), itemStyle: { borderRadius: l[k] < 0 ? [4, 0, 0, 4] : [0, 4, 4, 0] }, label: { position: l[k] < 0 ? "left" : "right" } })),
        label: { show: true, fontSize: 13.5, fontWeight: 600, color: "#3A4254", formatter: p => (p.value == null ? "" : fmt.varPct(p.value)) } });
      const series = [serie("Mercado", COR.mercado, "dm"), serie(c.focoNome, c.corFoco, "df")];
      series[0].markLine = { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "#9AA3B2", type: "solid", width: 1 }, data: [{ xAxis: 0 }] };
      grafico(g, {
        _exp: { fmt: v => fmt.varPct(v), eixo: "Categoria" },
        grid: { left: 6, right: 6, top: 28, bottom: 4, containLabel: true },
        legend: { top: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 12.5 } },
        tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => (v == null ? "sem base" : fmt.varPct(v)) },
        xAxis: { type: "value", show: false, min: x => Math.min(0, lim(x.min)) - folga(x), max: x => Math.max(0, lim(x.max)) + folga(x) },
        yAxis: { type: "category", inverse: true, data: linhas.map(l => l.nome), axisTick: { show: false }, axisLine: { show: false }, splitLine: { show: true, lineStyle: { color: "#EEF1F5" } },
          axisLabel: { interval: 0, fontSize: 13, fontWeight: 600, color: "#1D2433" } },
        series,
      });
    });
    return el;
  };
  const cCrVol = cartaoCresc("kg", "Volume"), cCrVal = cartaoCresc("val", "Valor");

  // ---------- preço médio do mês por categoria × marca ----------
  const mes1 = c.corte, mesAnt = M.deslocar(mes1, -1), mesLY = M.anoAnt(mes1), temAnt = B.idx.periodo.has(mesAnt), temMesLY = B.idx.periodo.has(mesLY);
  const P = M.precoSegMarca(B, c.cat, [mes1, mesAnt, mesLY]);
  // colunas: as maiores marcas em volume no recorte (as do foco primeiro), nunca lista fixa; marca filtrada sempre entra
  const vol = [...M.agregar(B, c.cat, (r, i) => B.dims.marca[B.itemMarca[i]])].filter(([, a]) => a.kg > 0).sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
  const escolhidas = [...new Set([...(c.marcas ? vol.filter(m => c.marcas.has(m)) : []), ...vol])].slice(0, N_MARCAS);
  const marcas = [...escolhidas.filter(m => c.focoMarcas.has(m)), ...escolhidas.filter(m => !c.focoMarcas.has(m))];
  const real = v => "R$ " + fmt.num(v, 2);
  const celula = (seg, m) => {
    const p1 = P(mes1, seg, m), pa = temAnt ? P(mesAnt, seg, m) : null, pl = temMesLY ? P(mesLY, seg, m) : null;
    if (p1 == null && pa == null && pl == null) return h("td", {});
    return h("td", {}, h("b", {}, p1 == null ? "—" : real(p1)), " ", pa == null ? null : h("small", {}, `${fmt.mes(mesAnt)} ${real(pa)}`), " ", pl == null ? null : h("small", {}, `${fmt.mes(mesLY)} ${real(pl)}`));
  };
  const todasCats = segs.length === ordemSeg.filter(s => B.dims.seg.includes(s)).length;
  const cPreco = h("section", { class: "cartao bloco visao-mercado" },
    h("header", {}, h("h2", {}, "Preço médio (R$/kg) | Categoria × Marca", tag()),
      h("span", { class: "sub" }, `${onde} · ${fmt.mes(mes1)} em destaque${temAnt || temMesLY ? ` · abaixo, ${[temAnt ? fmt.mes(mesAnt) : null, temMesLY ? fmt.mes(mesLY) : null].filter(Boolean).join(" e ")}` : ""}`)),
    marcas.length ? h("div", { class: "tabela-wrap alta" }, h("table", { class: "cat-reg preco-cm" },
      h("thead", {}, h("tr", {}, h("th", {}, "Categoria \\ Marca"), ...marcas.map(m => h("th", {}, h("span", { class: "ponto", style: `background:${corMarca(m)}` }), m)))),
      h("tbody", {}, ...segs.map(s => h("tr", {}, h("th", { scope: "row" }, nomeSeg(s)), ...marcas.map(m => celula(s, m)))),
        segs.length > 1 ? h("tr", { class: "brasil" }, h("th", { scope: "row" }, todasCats ? "Total ALP" : "Total das categorias"), ...marcas.map(m => celula(null, m))) : null)))
      : h("p", { class: "vazio" }, "Sem venda no recorte."));

  // els = Visão geral (crescimento em volume e em valor + preço); pilhas = volume e valor do mercado empilhados por categoria, que ficam na aba Marketing
  return { els: [h("div", { class: "grade3 par-cresc" }, cMix, cCrVol, cCrVal), cPreco], pilhas: h("div", { class: "grade2 par-cresc" }, cVol, cVal), desenhar() { desenhos.forEach(f => f()); } };
}
