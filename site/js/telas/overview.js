// Aba 1 — Overview (doc 02 §1). Cálculos em metricas.js; aqui só montagem e gráficos.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corFab, corMarca, COR } from "../cores.js";
import { h, seletor, grafico, botoes, degrade } from "../ui.js";
import { blocoShare, caixasShare } from "./shareTopo.js";
import { ORDEM_SEG } from "./categorias.js";

const RK = { share_vol: "Share volume", share_val: "Share valor", dn: "DN", dp: "DP" };
const EVO = { mensal: "Mensal", anual: "Anual", dp_seg: "DP × Segmento", dp_reg: "DP × Região" };
const EVOM = { nivel: "Nível", share: "Share", preco: "Preço R$/kg" };
const COR_UI = "#2F6FED";
const DET = { fab: "Fabricante", marca: "Marca", seg: "Segmento", item: "Item", reg: "Região" };

export function renderOverview(raiz, B, est, setUI) {
  const ui = est.ui;
  const c = M.contexto(B, est.f);
  const catTot = M.total(M.agregar(B, c.cat));
  if (catTot.kg <= 0) {
    raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem venda no recorte. Ajuste ou limpe os filtros."));
    return;
  }
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const subtit = `${est.f.mercado} · ${est.f.modo} ${c.meses.length > 1 ? fmt.mes(c.meses[0]) + "–" : ""}${fmt.mes(c.corte)}`;

  // ---------- esqueleto ----------
  const gRkFab = h("div", { class: "grafico" }), gEvo = h("div", { class: "grafico" }), gItem = h("div");
  const kpiVal = h("div", { class: "kpi" }), kpiT = h("div", { class: "kpi" });
  const rkTit = h("h2"), evoNota = h("p", { class: "nota" }), itemNota = h("p", { class: "nota" });
  const tabela = h("table", { class: "det" }), detNota = h("p", { class: "nota" });
  const botoesEvo = botoes(EVO, ui.evo, k => setUI({ evo: k }));
  const copiar = h("button", { type: "button", class: "btn-sec" }, "Copiar tabela");

  const topo = blocoShare(B, c, est);
  raiz.replaceChildren(caixasShare(B, c, ORDEM_SEG), ...topo.els, h("div", { class: "ov" },
    h("section", { class: "cartao ov-cards" },
      h("header", {}, h("h2", {}, `Overview ${c.focoNome}`), h("span", { class: "sub" }, subtit)),
      h("div", { class: "kpis" }, kpiVal, kpiT)),
    h("section", { class: "cartao ov-rkfab" },
      h("header", {}, rkTit, seletor(RK, ui.rk, v => setUI({ rk: v }), "Métrica do ranking")), gRkFab),
    h("section", { class: "cartao ov-evo" },
      h("header", {}, h("h2", {}, "Evolutivo"), botoesEvo,
        ui.evo === "mensal" || ui.evo === "anual" ? seletor(EVOM, ui.evom, v => setUI({ evom: v }), "Métrica do evolutivo") : null),
      gEvo, evoNota),
    h("section", { class: "cartao ov-rkitem" },
      h("header", {}, h("h2", {}, "Ranking por item"), h("span", { class: "sub" }, RK[ui.rk])),
      h("div", { class: "rolavel" }, gItem), itemNota),
    h("section", { class: "cartao ov-det" },
      h("header", {}, h("h2", {}, "Detalhado"), seletor(DET, ui.det, v => setUI({ det: v, detord: "val" }), "Agrupar por"), copiar),
      h("div", { class: "tabela-wrap" }, tabela), detNota),
  ));
  topo.desenhar();

  // ---------- cartões ----------
  const serieFoco = M.agregar(B, { ...c.foco, meses: B.dims.periodo }, r => B.dims.periodo[B.periodo[r]]);
  const focoTot = M.total(M.agregar(B, c.foco));
  const focoLY = c.temLY ? M.total(M.agregar(B, { ...c.foco, meses: c.mesesLY })) : null;
  const catLY = c.temLY ? M.total(M.agregar(B, { ...c.cat, meses: c.mesesLY })) : null;
  for (const [el, campo, rotulo] of [[kpiVal, "val", "Vendas valor"], [kpiT, "kg", "Vendas volume"]]) {
    if (focoTot.kg <= 0) { el.replaceChildren(h("p", { class: "vazio" }, `${c.focoNome}: sem venda no recorte.`)); continue; }
    const v = p => serieFoco.get(p)?.[campo] ?? 0;
    const tem = p => B.idx.periodo.has(p);
    const ult = v(c.corte);
    const linha = (rot, d, base) => {
      const pc = base > 0 ? (d / base) * 100 : null;
      return h("li", {}, h("span", {}, rot), h("b", { class: fmt.classeVar(d) }, `${fmt.deltaMedida(campo, d)}`,
        pc != null ? h("small", {}, ` (${fmt.varPct(pc)})`) : null));
    };
    const ant = M.deslocar(c.corte, -1), aa = M.anoAnt(c.corte);
    const m3 = [1, 2, 3].map(k => M.deslocar(c.corte, -k));
    const media3 = m3.every(tem) ? m3.reduce((s, p) => s + v(p), 0) / 3 : null;
    const share = M.razao(focoTot[campo], catTot[campo]);
    const shareLY = c.temLY ? M.razao(focoLY[campo], catLY[campo]) : null;
    const varPer = c.temLY && focoLY[campo] > 0 ? (focoTot[campo] / focoLY[campo] - 1) * 100 : null;
    let pico = null;
    for (const [p, a] of serieFoco) if (!pico || a[campo] > pico[1]) pico = [p, a[campo]];
    const spark = h("div", { class: "spark", role: "img", "aria-label": "Tendência dos últimos 13 meses" });
    const dsh = shareLY != null ? share - shareLY : null;
    el.replaceChildren(
      h("div", { class: "kpi-rot" }, rotulo),
      h("div", { class: "kpi-num" }, fmt.medida(campo, focoTot[campo])),
      h("div", { class: "kpi-linha" },
        h("div", { class: "kpi-share" }, h("span", {}, `Share ${campo === "val" ? "valor" : "volume"} `, h("b", {}, fmt.pct(share))),
          dsh != null ? h("span", { class: "chip " + fmt.classeVar(dsh) }, `${fmt.pp(dsh)} vs AA`) : null),
        spark),
      h("ul", { class: "kpi-lista" },
        h("li", {}, h("span", {}, `Últ. mês (${fmt.mes(c.corte)})`), h("b", {}, fmt.medida(campo, ult))),
        tem(ant) ? linha("vs mês ant.", ult - v(ant), v(ant)) : null,
        media3 != null ? linha("vs média 3m", ult - media3, media3) : null,
        tem(aa) ? linha("vs mês AA", ult - v(aa), v(aa)) : null,
        varPer != null ? h("li", {}, h("span", {}, "Período vs AA"), h("b", { class: fmt.classeVar(varPer) }, fmt.varPct(varPer))) : null,
        pico ? h("li", {}, h("span", {}, "Pico"), h("b", {}, `${fmt.medida(campo, pico[1])} (${fmt.mes(pico[0])})`)) : null,
      ));
    const m13 = Array.from({ length: 13 }, (_, k) => M.deslocar(c.corte, k - 12)).filter(tem);
    grafico(spark, { grid: { left: 2, right: 2, top: 4, bottom: 2 }, xAxis: { type: "category", show: false, data: m13, boundaryGap: false },
      yAxis: { type: "value", show: false, scale: true }, tooltip: { show: false },
      series: [{ type: "line", data: m13.map(v), symbol: "none", lineStyle: { width: 2, color: COR_UI }, areaStyle: degrade(COR_UI, 0.25) }] });
  }

  // ---------- ranking por fabricante (DN/DP: por marca, pois não há export por fabricante) ----------
  let rk;
  if (ui.rk === "share_vol" || ui.rk === "share_val") {
    const k = ui.rk === "share_vol" ? "kg" : "val";
    const porFab = M.agregar(B, { ...c.base, marcas: null }, (r, i) => B.dims.fab[B.itemFab[i]]);
    rk = [...porFab].map(([n, a]) => ({ n, v: M.razao(a[k], catTot[k]), cor: corFab(n) }));
    rkTit.textContent = "Ranking por fabricante";
  } else {
    rk = [...new Set(B.dims.marca)].map(n => ({ n, v: M.distMarca(B, c.mercado, c.corte, n, c.segFoco)?.[ui.rk] ?? null, cor: corMarca(n) }));
    rkTit.textContent = `Ranking por marca · ${nomeSeg(c.segFoco)} · ${fmt.mes(c.corte)}`;
  }
  rk = rk.filter(x => x.v != null && x.v > 0).sort((a, b) => b.v - a.v);
  barrasH(gRkFab, rk, ui.rk.startsWith("share") ? v => fmt.pct(v) : v => fmt.num(v, 1));

  // ---------- evolutivo ----------
  const campo = c.campo;
  const valorEvo = (fo, ca) => ui.evom === "share" ? M.razao(fo[campo], ca[campo])
    : ui.evom === "preco" ? (fo.kg >= 1000 ? fo.val / fo.kg : null)
    : campo === "val" ? fo.val / 1e6 : fo.kg / 1000;
  const fmtEvo = v => ui.evom === "share" ? fmt.num(v, 1) : ui.evom === "preco" ? fmt.num(v, 2) : fmt.num(v, campo === "val" ? 1 : fmt.casasT(v));
  const unidadeEvo = ui.evom === "share" ? `share ${campo === "val" ? "valor" : "volume"} (%)` : ui.evom === "preco" ? "R$/kg" : campo === "val" ? "R$ mi" : "t";
  if (ui.evo === "mensal" || ui.evo === "anual") {
    let pontos;
    if (ui.evo === "mensal") {
      const meses = Array.from({ length: 13 }, (_, k) => M.deslocar(c.corte, k - 12)).filter(p => B.idx.periodo.has(p));
      const catSerie = M.agregar(B, { ...c.cat, meses }, r => B.dims.periodo[B.periodo[r]]);
      pontos = meses.map(p => ({ x: fmt.mes(p), v: valorEvo(serieFoco.get(p) ?? { kg: 0, val: 0 }, M.total(catSerie, p)), cor: p === c.corte ? COR_UI : "#A9C3F7" }));
    } else {
      const ano = +c.corte.slice(0, 4), mm = +c.corte.slice(5);
      pontos = [ano - 2, ano - 1, ano].map(a => {
        const meses = Array.from({ length: mm }, (_, k) => `${a}-${String(k + 1).padStart(2, "0")}`);
        if (!M.temTodos(B, meses)) return null;
        const fo = M.total(M.agregar(B, { ...c.foco, meses })), ca = M.total(M.agregar(B, { ...c.cat, meses }));
        return { x: `YTD ${String(a).slice(2)} (jan–${fmt.mes(c.corte).slice(0, 3)})`, v: valorEvo(fo, ca), cor: a === ano ? COR.anoAtual : COR.anoAnt };
      }).filter(Boolean);
    }
    pontos.forEach((p, k) => { p.d = k && p.v != null && pontos[k - 1].v != null ? (ui.evom === "share" ? p.v - pontos[k - 1].v : (p.v / pontos[k - 1].v - 1) * 100) : null; });
    colunas(gEvo, pontos, fmtEvo, ui.evom === "share" ? "pp" : "%");
    evoNota.textContent = `${c.focoNome} · ${est.f.mercado} · ${unidadeEvo}. Rótulo: nível e, abaixo do mês, variação vs ${ui.evo === "mensal" ? "mês anterior" : "ano anterior"} (${ui.evom === "share" ? "pp" : "%"}).`;
  } else {
    const porMarca = M.agregar(B, c.foco, (r, i) => B.dims.marca[B.itemMarca[i]]);
    const marcas = [...porMarca].sort((a, b) => b[1].kg - a[1].kg).slice(0, 4).map(x => x[0]);
    let cats, valor;
    if (ui.evo === "dp_seg") {
      cats = (c.segs ? [...c.segs] : B.dims.seg);
      valor = (m, s) => M.distMarca(B, c.mercado, c.corte, m, s)?.dp ?? null;
      evoNota.textContent = `DP por marca × segmento · ${est.f.mercado} · ${fmt.mes(c.corte)} (export Marca × Segmento).`;
    } else {
      cats = M.REGIOES;
      valor = (m, r) => M.distMarca(B, r, c.corte, m, c.segFoco)?.dp ?? null;
      evoNota.textContent = `DP por marca × região · ${nomeSeg(c.segFoco)}${c.segUnico ? "" : " (maior segmento do foco; escolha outro no filtro)"} · ${fmt.mes(c.corte)}.`;
    }
    agrupadas(gEvo, cats.map(x => (ui.evo === "dp_seg" ? nomeSeg(x) : x)),
      marcas.map(m => ({ nome: m, cor: corMarca(m), dados: cats.map(x => valor(m, x)) })));
  }

  // ---------- ranking por item ----------
  const porItem = M.agregar(B, c.base, (r, i) => i);
  let itens;
  if (ui.rk.startsWith("share")) {
    const k = ui.rk === "share_vol" ? "kg" : "val";
    itens = [...porItem].map(([i, a]) => ({ n: B.dims.item[i], v: M.razao(a[k], catTot[k]), cor: corMarca(B.dims.marca[B.itemMarca[i]]) }));
    itemNota.textContent = "Share do item na categoria (mesmo mercado, período e segmentos).";
  } else {
    itens = [...porItem.keys()].map(i => {
      const d = M.distItem(B, c.mercado, c.corte, i);
      return { n: (d?.aprox ? "≈ " : "") + B.dims.item[i], v: d?.[ui.rk] ?? null, cor: corMarca(B.dims.marca[B.itemMarca[i]]) };
    });
    itemNota.textContent = `${RK[ui.rk]} do item em ${fmt.mes(c.corte)}. ≈ = item com vários UPCs: máximo (tendência, não nível exato).`;
  }
  itens = itens.filter(x => x.v != null && x.v > 0).sort((a, b) => b.v - a.v);
  gItem.style.height = `${Math.max(120, itens.length * 22 + 20)}px`;
  barrasH(gItem, itens, ui.rk.startsWith("share") ? v => fmt.pct(v) : v => fmt.num(v, 1), 230);

  // ---------- detalhado ----------
  const det = detalhado(B, c, ui);
  montarTabela(tabela, det, ui, setUI);
  detNota.textContent = "%: participação na categoria (mesmo mercado, período e segmentos). Δ share: " +
    `${campo === "val" ? "valor" : "volume"} vs mesmo período do ano anterior. DN/DP: ${fmt.mes(c.corte)}; por marca só com 1 segmento no filtro; ` +
    "≈ = item com vários UPCs (máximo). Preço em branco se < 1 t.";
  copiar.addEventListener("click", async () => {
    const tsv = [det.colunas.map(x => x.rot), ...det.linhas.concat([det.total]).map(l => det.colunas.map(x => x.txt(l)))]
      .map(l => l.join("\t")).join("\n");
    try { await navigator.clipboard.writeText(tsv); copiar.textContent = "Copiado ✓"; }
    catch { copiar.textContent = "Não foi possível copiar"; }
    setTimeout(() => (copiar.textContent = "Copiar tabela"), 1500);
  });
}

// ---------- gráficos ----------
function barrasH(el, dados, fmtV, larguraRot = 90) {
  if (!dados.length) { echarts.getInstanceByDom(el)?.dispose(); el.replaceChildren(h("p", { class: "vazio" }, "Sem dado no recorte.")); return; }
  grafico(el, {
    grid: { left: larguraRot, right: 48, top: 6, bottom: 6 },
    xAxis: { type: "value", show: false, max: v => v.max * 1.05 },
    yAxis: { type: "category", inverse: true, data: dados.map(d => d.n), axisTick: { show: false }, axisLine: { show: false },
      axisLabel: { fontSize: 12.5, width: larguraRot - 8, overflow: "truncate", color: "#3A4254" } },
    tooltip: { trigger: "item", formatter: p => `${p.name}<br><b>${fmtV(p.value)}</b>` },
    series: [{ type: "bar", barMaxWidth: 16, data: dados.map(d => ({ value: d.v, itemStyle: { color: d.cor, borderRadius: [0, 6, 6, 0] } })),
      label: { show: true, position: "right", fontSize: 12.5, formatter: p => fmtV(p.value) } }],
  });
}

function colunas(el, pontos, fmtV, unidDelta) {
  // nível no topo da coluna; variação embaixo do mês, colorida (evita sobreposição com 13 colunas)
  const rot = p => p.d == null ? `{m|${p.x}}` : `{m|${p.x}}\n{${p.d > 0 ? "up" : p.d < 0 ? "dn" : "eq"}|${fmt.sinal(p.d)}}`;
  grafico(el, {
    grid: { left: 4, right: 4, top: 22, bottom: 38 },
    xAxis: { type: "category", data: pontos.map(rot), axisTick: { show: false },
      axisLabel: { interval: 0, fontSize: 12, lineHeight: 14, formatter: v => v,
        rich: { m: { fontSize: 11, color: "#444" }, up: { color: COR.sobe, fontSize: 11, fontWeight: 600 },
          dn: { color: COR.desce, fontSize: 11, fontWeight: 600 }, eq: { color: "#888", fontSize: 11 } } } },
    yAxis: { type: "value", show: false, min: 0 },
    tooltip: { trigger: "axis", formatter: ps => `${pontos[ps[0].dataIndex].x}<br><b>${fmtV(ps[0].value)}</b>` },
    series: [{
      type: "bar", barMaxWidth: 46, barCategoryGap: "25%",
      data: pontos.map(p => ({ value: p.v, itemStyle: { color: p.cor } })),
      label: { show: true, position: "top", fontSize: 12.5, fontWeight: 600, color: "#222", formatter: p => fmtV(p.value) },
    }],
  });
}

function agrupadas(el, categorias, series) {
  grafico(el, {
    grid: { left: 30, right: 8, top: 30, bottom: 24 },
    legend: { top: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 12.5 } },
    xAxis: { type: "category", data: categorias, axisTick: { show: false }, axisLabel: { fontSize: 12, interval: 0 } },
    yAxis: { type: "value", max: 100, axisLabel: { fontSize: 12 }, splitLine: { lineStyle: { color: "#eee" } } },
    tooltip: { trigger: "axis", valueFormatter: v => fmt.num(v, 1) },
    series: series.map(s => ({ name: s.nome, type: "bar", data: s.dados, itemStyle: { color: s.cor }, barMaxWidth: 14,
      label: { show: series.length <= 2, position: "top", fontSize: 12, formatter: p => fmt.num(p.value, 0) } })),
  });
}

// ---------- tabela detalhada ----------
function detalhado(B, c, ui) {
  const D = B.dims;
  const reg = ui.det === "reg";
  const chave = {
    fab: (r, i) => D.fab[B.itemFab[i]], marca: (r, i) => D.marca[B.itemMarca[i]], seg: (r, i) => D.seg[B.itemSeg[i]],
    item: (r, i) => i, reg: r => D.mercado[B.mercado[r]],
  }[ui.det];
  const G = reg ? { ...c.base, mercados: M.REGIOES } : c.base;
  const Gc = reg ? { ...c.cat, mercados: M.REGIOES } : c.cat;
  const atual = M.agregar(B, G, chave), ly = c.temLY ? M.agregar(B, { ...G, meses: c.mesesLY }, chave) : new Map();
  const catA = reg ? M.agregar(B, Gc, chave) : M.agregar(B, Gc), catL = c.temLY ? (reg ? M.agregar(B, { ...Gc, meses: c.mesesLY }, chave) : M.agregar(B, { ...Gc, meses: c.mesesLY })) : new Map();
  const den = (mapa, k) => M.total(mapa, reg ? k : "_");
  const campo = c.campo;
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const dist = k => {
    if (ui.det === "item") return M.distItem(B, c.mercado, c.corte, k);
    if (ui.det === "marca" && c.segUnico) return M.distMarca(B, c.mercado, c.corte, k, [...c.segs][0]);
    if (reg && c.segUnico && c.marcas?.size === 1) return M.distMarca(B, k, c.corte, [...c.marcas][0], [...c.segs][0]);
    return null;
  };
  const linhas = [...atual].map(([k, a]) => {
    const ca = den(catA, k), cl = den(catL, k), l = ly.get(k);
    const share = M.razao(a[campo], ca[campo]);
    const shareLY = c.temLY && l ? M.razao(l[campo], cl[campo]) : c.temLY ? 0 : null;
    const d = dist(k);
    const nome = ui.det === "item" ? D.item[k] : ui.det === "seg" ? nomeSeg(k) : k;
    return { nome, val: a.val, kg: a.kg, pval: M.razao(a.val, ca.val), pkg: M.razao(a.kg, ca.kg),
      preco: a.kg >= 1000 ? a.val / a.kg : null, dn: d?.dn ?? null, dp: d?.dp ?? null, aprox: !!d?.aprox,
      dsh: shareLY != null ? share - shareLY : null };
  }).filter(l => l.kg > 0);
  const tA = [...atual.values()].reduce((s, a) => ({ kg: s.kg + a.kg, val: s.val + a.val }), { kg: 0, val: 0 });
  const tL = [...ly.values()].reduce((s, a) => ({ kg: s.kg + a.kg, val: s.val + a.val }), { kg: 0, val: 0 });
  const sum = m => [...m.values()].reduce((s, a) => ({ kg: s.kg + a.kg, val: s.val + a.val }), { kg: 0, val: 0 });
  const cA = sum(catA), cL = sum(catL);
  const total = { nome: "Total", val: tA.val, kg: tA.kg, pval: M.razao(tA.val, cA.val), pkg: M.razao(tA.kg, cA.kg),
    preco: tA.kg >= 1000 ? tA.val / tA.kg : null, dn: null, dp: null,
    dsh: c.temLY ? M.razao(tA[campo], cA[campo]) - (M.razao(tL[campo], cL[campo]) ?? 0) : null, total: true };
  const dnTxt = (l, k) => l[k] == null ? "—" : (l.aprox ? "≈" : "") + fmt.num(l[k], 1);
  const colunas = [
    { k: "nome", rot: DET[ui.det], txt: l => l.nome, texto: true },
    { k: "val", rot: "Vendas valor (R$ mi)", txt: l => fmt.num(l.val / 1e6, 1), barra: true },
    { k: "pval", rot: "% valor", txt: l => fmt.pct(l.pval), barra: true },
    { k: "kg", rot: "Vendas (t)", txt: l => fmt.num(l.kg / 1000, fmt.casasT(l.kg / 1000)), barra: true },
    { k: "pkg", rot: "% volume", txt: l => fmt.pct(l.pkg), barra: true },
    { k: "preco", rot: "Preço R$/kg", txt: l => (l.preco == null ? "" : fmt.num(l.preco, 2)), barra: true },
    { k: "dn", rot: "DN", txt: l => dnTxt(l, "dn"), barra: true },
    { k: "dp", rot: "DP", txt: l => dnTxt(l, "dp"), barra: true },
    { k: "dsh", rot: "Δ share vs AA", txt: l => fmt.pp(l.dsh), cls: l => fmt.classeVar(l.dsh) },
  ];
  const col = colunas.find(x => x.k === ui.detord) ?? colunas[1];
  const dir = ui.detdir === "asc" ? 1 : -1;
  linhas.sort((a, b) => col.texto ? dir * String(a.nome).localeCompare(b.nome) : dir * ((a[col.k] ?? -Infinity) - (b[col.k] ?? -Infinity)));
  return { linhas, total, colunas };
}

function montarTabela(tabela, det, ui, setUI) {
  const max = {};
  for (const col of det.colunas) if (col.barra) max[col.k] = Math.max(0, ...det.linhas.map(l => l[col.k] ?? 0));
  const th = det.colunas.map(col => {
    const ativo = ui.detord === col.k;
    const b = h("th", { scope: "col", class: col.texto ? "txt" : null, "aria-sort": ativo ? (ui.detdir === "asc" ? "ascending" : "descending") : null },
      col.rot, ativo ? (ui.detdir === "asc" ? " ▲" : " ▼") : "");
    b.addEventListener("click", () => setUI({ detord: col.k, detdir: ativo && ui.detdir !== "asc" ? "asc" : "desc" }));
    return b;
  });
  const linha = l => h("tr", { class: l.total ? "total" : null }, ...det.colunas.map(col => {
    const td = h("td", { class: [col.texto ? "txt" : null, col.cls?.(l)].filter(Boolean).join(" ") || null }, col.txt(l));
    if (col.barra && !l.total && max[col.k] > 0 && l[col.k] > 0) td.style.setProperty("--barra", `${(l[col.k] / max[col.k]) * 100}%`);
    if (col.texto) td.title = l.nome;
    return td;
  }));
  tabela.replaceChildren(h("thead", {}, h("tr", {}, ...th)), h("tbody", {}, ...det.linhas.map(linha)), h("tfoot", {}, linha(det.total)));
}
