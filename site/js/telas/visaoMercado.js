// Visão geral — mercado total do recorte, no desenho do Check Nielsen (doc 02 §0a-39): volume e valor do período contra o
// ano anterior (barras empilhadas por categoria; na aba Marketing desde 21/12/2026), crescimento % mercado × foco (volume ou valor, no botão do cartão), e preço médio do mês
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
        data: cols.map(x => (x.m.get(s)?.[campo] ?? 0) / esc),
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

  // ---------- representatividade das categorias (%): barras horizontais, ano anterior × período atual, com a variação em p.p. (22/12/2026) ----------
  // Universo: composição do mercado (todas as marcas) ou do portfólio do foco. Ordem: da maior para a menor participação atual.
  const cartaoMix = () => {
    // barras empilhadas (23/12/2026): uma barra por período, fechando em 100%; ao lado, a participação atual e a variação em p.p. de cada categoria
    // mesma altura do gráfico de crescimento ao lado (uma faixa de 54 px por linha): os dois cartões fecham iguais
    const campo = est.ui.vmx === "val" ? "val" : "kg", univ = est.ui.vmu === "f" ? "f" : "m", g = div("graf", `height:${Math.max(330, (segs.length + (segs.length > 1 ? 1 : 0)) * 54 + 40)}px`);
    const m1 = univ === "f" ? d.foco1 : d.cat1, m0 = univ === "f" ? d.foco0 : d.cat0;
    const soma = mapa => segs.reduce((a, s) => a + (mapa.get(s)?.[campo] ?? 0), 0), t1 = soma(m1), t0 = c.temLY ? soma(m0) : 0;
    const cols = [...(t0 > 0 ? [{ rot: rot(c.mesesLY), m: m0, t: t0 }] : []), ...(t1 > 0 ? [{ rot: rot(c.meses), m: m1, t: t1 }] : [])];
    const pct = (x, s) => M.razao(x.m.get(s)?.[campo] ?? 0, x.t) ?? 0;
    const linhas = segs.map(s => { const p1 = t1 > 0 ? M.razao(m1.get(s)?.[campo] ?? 0, t1) : null, p0 = t0 > 0 ? M.razao(m0.get(s)?.[campo] ?? 0, t0) : null; return { s, nome: nomeSeg(s), p1, p0, dpp: p1 != null && p0 != null ? p1 - p0 : null }; })
      .filter(l => (l.p1 ?? 0) > 0 || (l.p0 ?? 0) > 0);
    const deQuem = univ === "f" ? `de ${c.focoNome}` : "do mercado";
    // lista ao lado, na ordem da pilha (de cima para baixo): cor, categoria e variação em p.p. (a participação já está escrita na barra)
    const lista = h("table", { class: "mix-var" },
      h("thead", {}, h("tr", {}, h("th", {}, "Categoria"), h("th", {}, "Variação"))),
      h("tbody", {}, ...linhas.map(l => { const p = h("i", { class: "ponto" }); p.style.background = COR_SEG[l.s] ?? COR.neutro;
        return h("tr", { title: `${l.nome}: ${fmt.pct(l.p1)} em ${rot(c.meses)}${l.p0 == null ? "" : ` · ${fmt.pct(l.p0)} em ${rot(c.mesesLY)}`}` },
          h("td", { class: "txt" }, p, l.nome), h("td", { class: fmt.classeVar(l.dpp) }, l.dpp == null ? "—" : fmt.pp(l.dpp))); })));
    const el = h("section", { class: "cartao bloco visao-mercado" },
      h("header", {}, h("h2", {}, `Representatividade das categorias (%) | ${univ === "f" ? c.focoNome : "Mercado total"}`, tag()),
        setUI ? h("div", { class: "controles" }, botoes({ kg: "Volume", val: "Valor" }, campo, v => setUI({ vmx: v })), botoes({ m: "Mercado total", f: c.focoNome }, univ, v => setUI({ vmu: v }))) : null),
      h("div", { class: "vm-var" }, h("span", { class: "sub", title: `% do ${campo === "val" ? "valor" : "volume"} ${deQuem}; ao lado, variação em p.p.` }, `${per}${contra}`)),
      cols.length ? h("div", { class: "mix-par empilha" }, h("div", { class: "mix-g" }, g), lista) : h("p", { class: "vazio" }, "Sem venda no recorte."));
    if (cols.length) desenhos.push(() => g.isConnected && grafico(g, {
      _exp: { fmt: v => fmt.pct(v), eixo: "Período", livre: true },
      grid: { left: 4, right: 4, top: 8, bottom: 26 },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => (v == null ? "—" : fmt.pct(v)) },
      xAxis: { type: "category", data: cols.map(x => x.rot), axisTick: { show: false }, axisLabel: { interval: 0, fontSize: 13, fontWeight: 700, color: "#1D2433" } },
      yAxis: { type: "value", show: false, max: 100 },
      series: [...linhas].reverse().map(l => ({ name: l.nome, type: "bar", stack: "t", barWidth: "66%", barMaxWidth: 170,
        itemStyle: { color: COR_SEG[l.s] ?? COR.neutro, borderRadius: 0, borderColor: "#fff", borderWidth: 1.5 },
        data: cols.map(x => pct(x, l.s)), // valor cheio: o arredondamento é só do rótulo (antes arredondava duas vezes)
        label: { show: true, fontSize: 13.5, fontWeight: 600, color: sobre(COR_SEG[l.s] ?? COR.neutro), formatter: p => (p.value < 4.5 ? "" : fmt.pct(p.value)) } })),
    }));
    return el;
  };
  const cMix = cartaoMix();

  // ---------- crescimento (%) por categoria: mercado × foco; um cartão só, com o botão Volume | Valor (22/12/2026; antes eram dois cartões) ----------
  // a primeira linha é o mercado total do recorte (soma das categorias); sem base no ano anterior, a barra fica em branco
  const somaDe = (mapa, campo) => segs.reduce((a, s) => a + (mapa.get(s)?.[campo] ?? 0), 0);
  const cartaoCresc = () => {
    const campo = est.ui.crx === "val" ? "val" : "kg", rotCampo = campo === "val" ? "Valor" : "Volume";
    const g = div("graf");
    const linha = (nome, k1, k0, f1, f0) => ({ nome, dm: M.varP(k1, k0), df: M.varP(f1, f0), k1, k0, f1, f0 });
    const linhas = [
      ...(segs.length > 1 ? [linha("Todas as categorias", somaDe(d.cat1, campo), somaDe(d.cat0, campo), somaDe(d.foco1, campo), somaDe(d.foco0, campo))] : []),
      ...segs.map(s => linha(nomeSeg(s), d.cat1.get(s)?.[campo] ?? 0, d.cat0.get(s)?.[campo] ?? 0, d.foco1.get(s)?.[campo] ?? 0, d.foco0.get(s)?.[campo] ?? 0))];
    const el = h("section", { class: "cartao bloco visao-mercado" },
      h("header", {}, h("h2", {}, `Crescimento da categoria (%) | ${rotCampo}`, tag()),
        setUI ? h("div", { class: "controles" }, botoes({ kg: "Volume", val: "Valor" }, campo, v => setUI({ crx: v }))) : null),
      h("div", { class: "vm-var" }, h("span", { class: "sub", title: `Variação do ${campo === "val" ? "valor" : "volume"} de cada categoria: mercado total e ${c.focoNome}` }, `${per}${contra}`)),
      c.temLY ? g : h("p", { class: "vazio" }, "Sem base do ano anterior."));
    if (c.temLY) desenhos.push(() => {
      if (!g.isConnected) return; // a aba Marketing usa só as pilhas: o que não foi posto na tela não é desenhado
      g.style.height = Math.max(300, linhas.length * 54 + 40) + "px";
      // folga do eixo = largura de um rótulo ("−25,0%", ~64 px) convertida para a escala: o rótulo de uma queda grande não encosta no nome da categoria
      const nomeMax = Math.max(...linhas.map(l => l.nome.length)) * 7.4 + 16, util = Math.max(120, (g.clientWidth || 400) - nomeMax - 12), fr = Math.min(0.42, 66 / util);
      const amp = x => Math.max(Math.max(0, lim(x.max)) - Math.min(0, lim(x.min)), 1);
      const folga = (x, lado) => { const tem = lado < 0 ? lim(x.min) < 0 : lim(x.max) > 0, nLados = (lim(x.min) < 0 ? 1 : 0) + (lim(x.max) > 0 ? 1 : 0) || 1; return tem ? amp(x) * fr / (1 - nLados * fr) : amp(x) * 0.04; };
      const med = v => fmt.medida(campo, v);
      const serie = (nome, cor, k) => ({ name: nome, type: "bar", barMaxWidth: 14, barGap: "15%", itemStyle: { color: cor },
        data: linhas.map(l => (l[k] == null ? { value: null } : { value: l[k], itemStyle: { borderRadius: l[k] < 0 ? [4, 0, 0, 4] : [0, 4, 4, 0] }, label: { position: l[k] < 0 ? "left" : "right" } })),
        label: { show: true, fontSize: 13.5, fontWeight: 600, color: "#3A4254", formatter: p => (p.value == null ? "" : fmt.varPct(p.value)) } });
      const series = [serie("Mercado total", COR.mercado, "dm"), serie(c.focoNome, c.corFoco, "df")];
      series[0].markLine = { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "#9AA3B2", type: "solid", width: 1 }, data: [{ xAxis: 0 }] };
      grafico(g, {
        _exp: { fmt: v => fmt.varPct(v), eixo: "Categoria" },
        grid: { left: 6, right: 6, top: 28, bottom: 4, containLabel: true },
        legend: { top: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 12.5 } },
        tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, formatter: ps => { const l = linhas[ps[0].dataIndex];
          const li = (nome, cor, v, a1, a0) => `<i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${cor};margin-right:6px"></i>${nome}: <b>${v == null ? "sem base" : fmt.varPct(v)}</b> · ${med(a1)} (era ${med(a0)})`;
          return `<b>${l.nome}</b> · ${rot(c.meses)} vs. ${rot(c.mesesLY)}<br>${li("Mercado total", COR.mercado, l.dm, l.k1, l.k0)}<br>${li(c.focoNome, c.corFoco, l.df, l.f1, l.f0)}`; } },
        xAxis: { type: "value", show: false, min: x => Math.min(0, lim(x.min)) - folga(x, -1), max: x => Math.max(0, lim(x.max)) + folga(x, 1) },
        yAxis: { type: "category", inverse: true, data: linhas.map(l => l.nome), axisTick: { show: false }, axisLine: { show: false }, splitLine: { show: true, lineStyle: { color: "#EEF1F5" } },
          axisLabel: { interval: 0, fontSize: 13, fontWeight: 600, color: "#1D2433" } },
        series,
      });
    });
    return el;
  };
  const cCresc = cartaoCresc();

  // ---------- preço ponderado por categoria × marca (23/12/2026): YTD ou último mês, escolhidos no próprio cartão ----------
  // Preço = valor ÷ volume do período (em branco com menos de 1 t). Variação contra o mesmo período do ano anterior e, no último mês, também contra o mês anterior.
  // O cartão não segue o filtro de Período: YTD = jan até o mês de corte; último mês = o mês de corte.
  const MODOS_P = { ytd: "YTD", mes: "Último mês" }, modoP = est.ui.pcm === "mes" ? "mes" : "ytd";
  const mesesP = M.mesesDoModo(c.corte, modoP === "mes" ? "Mês" : "YTD"), mesesP0 = mesesP.map(M.anoAnt), temLYp = mesesP0.every(p => B.idx.periodo.has(p));
  const mesAnt = M.deslocar(c.corte, -1), temAnt = modoP === "mes" && B.idx.periodo.has(mesAnt);
  const Gp = { ...c.cat, marcas: null, itens: null }, chSM = (r, i) => `${B.dims.seg[B.itemSeg[i]]}|${B.dims.marca[B.itemMarca[i]]}`;
  const tabP = meses => {
    const cel = M.agregar(B, { ...Gp, meses }, chSM), tot = new Map();
    const junta = (k, a) => { const t = tot.get(k) ?? tot.set(k, { kg: 0, val: 0 }).get(k); t.kg += a.kg; t.val += a.val; };
    for (const [k, a] of cel) { const [sg, m] = k.split("|"); junta(`|${m}`, a); junta(`${sg}|`, a); junta("|", a); }
    // seg nulo = todas as categorias; marca nula = todas as marcas (preço da categoria)
    return { p: (sg, m) => M.precoKg(sg && m ? cel.get(`${sg}|${m}`) : tot.get(`${sg ?? ""}|${m ?? ""}`)), kg: (sg, m) => (sg && m ? cel.get(`${sg}|${m}`) : tot.get(`${sg ?? ""}|${m ?? ""}`))?.kg ?? 0 };
  };
  const T1 = tabP(mesesP), T0 = temLYp ? tabP(mesesP0) : null, TA = temAnt ? tabP([mesAnt]) : null;
  // colunas: as maiores marcas em volume no recorte (as do foco primeiro), nunca lista fixa; marca filtrada sempre entra
  const vol = [...M.agregar(B, { ...c.cat, meses: mesesP }, (r, i) => B.dims.marca[B.itemMarca[i]])].filter(([, a]) => a.kg > 0).sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
  const escolhidas = [...new Set([...(c.marcas ? vol.filter(m => c.marcas.has(m)) : []), ...vol])].slice(0, N_MARCAS);
  const ehFriboi = m => B.marcaFab.get(m) === "FRIBOI";
  const mFri = escolhidas.filter(ehFriboi), mConc = escolhidas.filter(m => !ehFriboi(m)), marcas = [...mFri, ...mConc];
  const real = v => "R$ " + fmt.num(v, 2), perP = modoP === "mes" ? fmt.mes(c.corte) : `YTD ${fmt.periodo(mesesP)}`, perP0 = fmt.periodo(mesesP0);
  const celula = (seg, m, k) => {
    const borda = k === mFri.length && mFri.length && mConc.length ? " div" : "";
    const p1 = T1.p(seg, m), p0 = T0?.p(seg, m) ?? null, pa = TA?.p(seg, m) ?? null, pc = T1.p(seg, null);
    const v0 = p1 != null && p0 != null ? M.varP(p1, p0) : null, va = p1 != null && pa != null ? M.varP(p1, pa) : null, ix = M.indice(p1, pc);
    if (p1 == null) {
      const kg = T1.kg(seg, m), teve = (T0?.kg(seg, m) ?? 0) > 0;
      return h("td", { class: "sem" + borda, title: kg > 0 ? `Menos de 1 t em ${perP}: preço em branco.` : teve ? `Sem venda em ${perP} (vendia em ${perP0}).` : "Sem venda no recorte." }, kg > 0 ? "< 1 t" : "—");
    }
    const dica = [`${m} · ${seg ? nomeSeg(seg) : "todas as categorias"}`, `${perP}: ${real(p1)}/kg`, T0 ? `${perP0}: ${p0 == null ? "sem leitura" : real(p0) + "/kg"}${v0 == null ? "" : ` (${fmt.varPct(v0)})`}` : null,
      TA ? `${fmt.mes(mesAnt)}: ${pa == null ? "sem leitura" : real(pa) + "/kg"}${va == null ? "" : ` (${fmt.varPct(va)})`}` : null, pc == null ? null : `Categoria (todas as marcas): ${real(pc)}/kg · índice ${fmt.num(ix, 0)}`].filter(Boolean).join("\n");
    const sm = (...ts) => ts.filter(Boolean).map(t => h("small", {}, t));
    return h("td", { class: borda.trim() || null, title: dica }, h("b", {}, real(p1)), ...sm(v0 == null ? (T0 ? "sem base" : null) : `${fmt.varPct(v0)} vs. ano anterior`, va == null ? null : `${fmt.varPct(va)} vs. ${fmt.mes(mesAnt)}`));
  };
  const todasCats = segs.length === ordemSeg.filter(s => B.dims.seg.includes(s)).length;
  const grupos = mFri.length && mConc.length ? h("tr", { class: "grupos" }, h("th", {}), h("th", { colspan: mFri.length }, "Marcas Friboi"), h("th", { colspan: mConc.length, class: "div" }, "Concorrentes")) : null;
  const cPreco = h("section", { class: "cartao bloco visao-mercado" },
    h("header", {}, h("h2", {}, "Preço ponderado (R$/kg) | Categoria × Marca", tag()), h("span", { class: "sub" }, `${perP}${temLYp ? ` vs. ${perP0}` : ""}`),
      setUI ? botoes(MODOS_P, modoP, v => setUI({ pcm: v })) : null),
    marcas.length ? h("div", { class: "tabela-wrap alta" }, h("table", { class: "cat-reg preco-cm" },
      h("thead", {}, grupos, h("tr", {}, h("th", {}, "Categoria \\ Marca"), ...marcas.map((m, k) => h("th", { class: k === mFri.length && mFri.length && mConc.length ? "div" : null }, h("span", { class: "ponto", style: `background:${corMarca(m)}` }), m)))),
      h("tbody", {}, ...segs.map(s => h("tr", {}, h("th", { scope: "row" }, nomeSeg(s)), ...marcas.map((m, k) => celula(s, m, k)))),
        segs.length > 1 ? h("tr", { class: "brasil" }, h("th", { scope: "row" }, todasCats ? "Total ALP" : "Total das categorias"), ...marcas.map((m, k) => celula(null, m, k))) : null)))
      : h("p", { class: "vazio" }, "Sem venda no recorte."),
    h("p", { class: "nota" }, "AA = mesmo período do ano anterior · “< 1 t” = volume insuficiente para ler preço · “—” = sem venda."));

  // els = Visão geral (representatividade e crescimento, em duas colunas iguais no desktop); pilhas = volume e valor do mercado empilhados por categoria, que ficam na aba Marketing
  return { els: [h("div", { class: "grade2 par-cresc" }, cMix, cCresc)], preco: cPreco, pilhas: h("div", { class: "grade2 par-cresc" }, cVol, cVal), desenhar() { desenhos.forEach(f => f()); } };
}
