// Funções puras de cálculo (doc 03 §4). Recebem o recorte, devolvem números. Sem DOM aqui.
import { chaveLinha } from "./dados.js";
import { corMarca, corFab, COR } from "./cores.js";

export const REGIOES = ["NE", "MG+ES+Int RJ", "Gde RJ", "Gde SP", "Int SP", "Sul", "CO"];
export const FOCO_PADRAO = "FRIBOI";
/** Ordem fixa das categorias em todo o painel. */
export const ORDEM_SEG = ["FIAMBRE", "SALSICHA", "FEIJOADA", "CARNE", "ALMONDEGAS"];

export function deslocar(p, k) {
  const t = +p.slice(0, 4) * 12 + (+p.slice(5) - 1) + k;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}
export const anoAnt = p => deslocar(p, -12);

export function mesesDoModo(corte, modo) {
  if (modo === "Mês") return [corte];
  if (modo === "YTD") return Array.from({ length: +corte.slice(5) }, (_, k) => `${corte.slice(0, 4)}-${String(k + 1).padStart(2, "0")}`);
  const n = modo === "Últimos 3 meses" ? 3 : 12;
  return Array.from({ length: n }, (_, k) => deslocar(corte, k - n + 1));
}
export const temTodos = (B, meses) => meses.every(p => B.idx.periodo.has(p));

const vazio = () => ({ kg: 0, val: 0, kgp: 0, valp: 0, tdp: 0 }); // tdp só tem sentido somado dentro de um mês e um mercado
const paraSet = (mapa, nomes) => (nomes ? new Set([...nomes].map(n => mapa.get(n)).filter(x => x !== undefined)) : null);

/** Soma kg/val/promo do recorte G agrupando por chave(r, i). G: {mercados, meses, segs, marcas, embs, itens}. */
export function agregar(B, G, chave = null) {
  const mk = paraSet(B.idx.mercado, G.mercados);
  const pk = paraSet(B.idx.periodo, G.meses);
  const sk = paraSet(B.idx.seg, G.segs), mak = paraSet(B.idx.marca, G.marcas), ek = paraSet(B.idx.emb, G.embs);
  const it = G.itens;
  const out = new Map();
  for (let r = 0; r < B.n; r++) {
    if (mk && !mk.has(B.mercado[r])) continue;
    if (!pk.has(B.periodo[r])) continue;
    const i = B.item[r];
    if (sk && !sk.has(B.itemSeg[i])) continue;
    if (mak && !mak.has(B.itemMarca[i])) continue;
    if (ek && !ek.has(B.itemEmb[i])) continue;
    if (it && !it.has(i)) continue;
    const k = chave ? chave(r, i) : "_";
    let a = out.get(k);
    if (!a) out.set(k, (a = vazio()));
    a.kg += B.kg[r]; a.val += B.val[r]; a.kgp += B.kgp[r] || 0; a.valp += B.valp[r] || 0; a.tdp += B.tdp?.[r] || 0;
  }
  return out;
}
export const total = (mapa, k = "_") => mapa.get(k) ?? vazio();
export const razao = (a, b) => (b > 0 ? (a / b) * 100 : null);

/** Monta o contexto do recorte a partir do estado dos filtros. */
export function contexto(B, f) {
  const periodos = B.dims.periodo;
  const corte = periodos.includes(f.corte) ? f.corte : periodos.at(-1);
  const meses = mesesDoModo(corte, f.modo);
  const mesesLY = meses.map(anoAnt);
  const segs = f.seg.length ? new Set(f.seg) : null;
  const marcas = f.marca.length ? new Set(f.marca) : null;
  const embs = f.emb.length ? new Set(f.emb) : null;
  let itens = null;
  if (f.item.trim()) {
    const q = f.item.trim().toUpperCase();
    itens = new Set(B.dims.item.map((n, i) => (n.includes(q) ? i : -1)).filter(i => i >= 0));
  }
  const base = { mercados: [f.mercado], meses, segs, marcas, embs, itens };
  // categoria (denominador do share): sem marca e sem item; a embalagem filtrada vale para os dois lados (share dentro da embalagem)
  const cat = { ...base, marcas: null, itens: null };
  const marcasFab = fab => new Set([...B.marcaFab].filter(([, fb]) => fb === fab).map(([m]) => m));
  const focoMarcas = marcas ?? marcasFab(FOCO_PADRAO);
  let focoNome = "Friboi", corFoco = COR.friboi; // cor do foco: a da marca filtrada (ou do fabricante dela), nunca o azul Friboi para outra marca
  if (marcas) {
    const fabs = new Set([...marcas].map(m => B.marcaFab.get(m)));
    const fab = fabs.size === 1 ? [...fabs][0] : null;
    focoNome = marcas.size === 1 ? [...marcas][0]
      : fab && marcasFab(fab).size === marcas.size ? fab : "Seleção";
    corFoco = marcas.size === 1 ? corMarca([...marcas][0]) : fab ? corFab(fab) : COR.anoAtual;
  }
  const foco = { ...base, marcas: focoMarcas };
  const campo = "kg"; // o filtro global de medida foi retirado: cada bloco tem o seu botão Volume / Valor
  // segmento único para DN/DP (vêm do export marca × segmento: nunca somar entre segmentos)
  let segFoco = segs && segs.size === 1 ? [...segs][0] : null;
  if (!segFoco) {
    const porSeg = agregar(B, foco, (r, i) => B.dims.seg[B.itemSeg[i]]);
    segFoco = [...porSeg].sort((a, b) => b[1].kg - a[1].kg)[0]?.[0] ?? null;
  }
  return { corte, meses, mesesLY, temLY: temTodos(B, mesesLY), temAtual: temTodos(B, meses), segs, marcas, embs, itens,
    base, cat, foco, focoMarcas, focoNome, corFoco, campo, segFoco, segUnico: !!(segs && segs.size === 1), mercado: f.mercado };
}

/** DN/DP de marca × segmento (export marca × segmento). */
export const distMarca = (B, mercado, periodo, marca, seg) => B.dist.get(`${mercado}|${periodo}|${marca}|${seg}`) ?? null;

/** DN/DP de item (máximo entre UPCs, já calculado no Python). */
export function distItem(B, mercado, periodo, i) {
  const r = B.linhaDe.get(chaveLinha(B.idx.mercado.get(mercado), B.idx.periodo.get(periodo), i));
  return r === undefined ? null : { dn: B.dn[r], dp: B.dp[r], aprox: !!B.itemMulti[i] };
}

/** Abertura das regionais: soma por submercado da regional `pai`. filtro = {meses, segs, marcas} (Sets ou arrays de nomes; nulo = todos).
 *  Devolve Map nomeDoMercado -> {kg, val, kgp}. */
export function abertura(B, pai, { meses, segs = null, marcas = null }) {
  const out = new Map(), A = B.ab;
  if (!A) return out;
  const d = A.dims, L = A.linhas, idx = (lista, nomes) => (nomes ? new Set([...nomes].map(n => lista.indexOf(n)).filter(i => i >= 0)) : null);
  const mk = new Set(d.mercado.map((n, i) => (A.mercados[n].pai === pai ? i : -1)).filter(i => i >= 0));
  const pk = idx(d.periodo, meses), sk = idx(d.seg, segs), bk = idx(d.marca, marcas);
  for (let r = 0; r < L.kg.length; r++) {
    if (!mk.has(L.mercado[r]) || !pk.has(L.periodo[r]) || (sk && !sk.has(L.seg[r])) || (bk && !bk.has(L.marca[r]))) continue;
    const n = d.mercado[L.mercado[r]];
    let a = out.get(n);
    if (!a) out.set(n, (a = { kg: 0, val: 0, kgp: 0 }));
    a.kg += L.kg[r]; a.val += L.val[r]; a.kgp += L.kg_promo[r] || 0;
  }
  return out;
}

// ---------- Visão geral: mercado total por categoria e preço do mês por categoria × marca ----------
/** Categoria (mercado) e foco por segmento, no período do recorte e no mesmo período do ano anterior. Devolve mapas seg -> {kg, val}. */
export function mercadoFocoPorSeg(B, c) {
  const porSeg = (r, i) => B.dims.seg[B.itemSeg[i]];
  const ly = G => (c.temLY ? agregar(B, { ...G, meses: c.mesesLY }, porSeg) : new Map());
  return { cat1: agregar(B, c.cat, porSeg), cat0: ly(c.cat), foco1: agregar(B, c.foco, porSeg), foco0: ly(c.foco) };
}
/** Preço (valor ÷ volume, R$/kg) de marca em categoria, mês a mês, no recorte G (sem filtro de marca nem de item).
 *  Devolve p(mes, seg, marca); seg nulo = todas as categorias do recorte somadas. Nulo com menos de 1 t (regra do preço em branco). */
export function precoSegMarca(B, G, meses) {
  const cel = agregar(B, { ...G, meses, marcas: null, itens: null }, (r, i) => `${B.dims.periodo[B.periodo[r]]}|${B.dims.seg[B.itemSeg[i]]}|${B.dims.marca[B.itemMarca[i]]}`);
  const tot = new Map();
  for (const [k, a] of cel) { const [p, , m] = k.split("|"), id = `${p}|${m}`, t = tot.get(id) ?? tot.set(id, { kg: 0, val: 0 }).get(id); t.kg += a.kg; t.val += a.val; }
  return (mes, seg, marca) => { const a = seg == null ? tot.get(`${mes}|${marca}`) : cel.get(`${mes}|${seg}|${marca}`); return a && a.kg >= 1000 ? a.val / a.kg : null; };
}

// ---------- leituras derivadas (abas Regionais, Itens, Preço e ponte de share) ----------
/** Abertura: soma dos submercados `nomes` (canal, formato, UF ou RM) agrupando por chave(marca, seg, periodo). G = {meses, segs, marcas}.
 *  Só existe por marca × segmento: não tem item nem embalagem. Quem chama garante que os submercados não se sobrepõem. */
export function agregarAb(B, nomes, G, chave = null) {
  const out = new Map(), A = B.ab;
  if (!A) return out;
  const d = A.dims, L = A.linhas, idx = (lista, ns) => (ns ? new Set([...ns].map(n => lista.indexOf(n)).filter(i => i >= 0)) : null);
  const mk = idx(d.mercado, nomes), pk = idx(d.periodo, G.meses), sk = idx(d.seg, G.segs), bk = idx(d.marca, G.marcas);
  for (let r = 0; r < L.kg.length; r++) {
    if (!mk.has(L.mercado[r]) || !pk.has(L.periodo[r]) || (sk && !sk.has(L.seg[r])) || (bk && !bk.has(L.marca[r]))) continue;
    const k = chave ? chave(d.marca[L.marca[r]], d.seg[L.seg[r]], d.periodo[L.periodo[r]]) : "_";
    let a = out.get(k);
    if (!a) out.set(k, (a = vazio()));
    a.kg += L.kg[r]; a.val += L.val[r]; a.kgp += L.kg_promo[r] || 0;
  }
  return out;
}

// nulo quando falta qualquer um dos lados (ex.: preço em branco por ter menos de 1 t): nunca "−100%" por falta de dado
export const varP = (a, b) => (a != null && b > 0 ? (a / b - 1) * 100 : null);
/** Preço R$/kg do agregado; nulo se < 1 t (regra do check). */
export const precoKg = a => (a && a.kg >= 1000 ? a.val / a.kg : null);
export const indice = (p, base) => (p != null && base ? (p / base) * 100 : null);

/** Δ do foco = efeito mercado + efeito share (identidade exata): f1 − f0 = s0·(c1 − c0) + c1·(s1 − s0). */
export function efeitos(f1, f0, c1, c0) {
  if (!(c1 > 0) || !(c0 > 0)) return null;
  const s1 = f1 / c1, s0 = f0 / c0;
  return { share: s1 * 100, dshare: (s1 - s0) * 100, dmerc: (c1 / c0 - 1) * 100, porMercado: s0 * (c1 - c0), porShare: c1 * (s1 - s0) };
}

/** Ponte de share entre categorias: Δ share total = Σ peso0·Δshare da categoria (desempenho) + Σ share1·Δpeso (mix). Exata.
 *  linhas: [{k, f1, f0, c1, c0}] */
export function ponteCategorias(linhas) {
  const T1 = linhas.reduce((s, l) => s + l.c1, 0), T0 = linhas.reduce((s, l) => s + l.c0, 0);
  if (!(T1 > 0) || !(T0 > 0)) return null;
  let mix = 0;
  const perf = linhas.map(l => {
    const w1 = l.c1 / T1, w0 = l.c0 / T0, s1 = l.c1 > 0 ? l.f1 / l.c1 : 0, s0 = l.c0 > 0 ? l.f0 / l.c0 : 0;
    mix += s1 * (w1 - w0) * 100;
    return { k: l.k, v: w0 * (s1 - s0) * 100 };
  });
  return { perf, mix, s0: (linhas.reduce((s, l) => s + l.f0, 0) / T0) * 100, s1: (linhas.reduce((s, l) => s + l.f1, 0) / T1) * 100 };
}

/** Diagnóstico descritivo do item (não é causa): limiar de DP do check (±3 pontos), volume estável dentro de ±2%. */
export const LIM_DP = 3;
export function diagItem(kg1, kg0, ddp) {
  if (!(kg0 > 0)) return "novo";
  if (!(kg1 > 0)) return "saiu";
  const d = (kg1 / kg0 - 1) * 100;
  if (d >= 2) return "cresce";
  if (d > -2) return "estavel";
  return ddp == null ? "semdp" : Math.round(ddp) <= -LIM_DP ? "distribuicao" : "giro";
}

/** Aviso para blocos de DN/DP por marca: a distribuição vem do export marca × segmento, que inclui os itens excluídos das vendas pela regra do check. */
export function notaExcluidos(B, marcas, seg) {
  const its = (B.meta.regras?.itens_excluidos ?? []).filter(n => marcas.some(m => n.startsWith(m + " ")) && (!seg || n.includes(seg)));
  return its.length ? `A distribuição de ${[...new Set(its.map(n => n.split(" ")[0]))].join(" e ")} inclui ${its.join(" e ")}, item fora das vendas pela regra do check (DN e DP vêm do export por marca).` : null;
}

// ---------- aba Marketing (doc 02 §0a-28): leituras do glossário de métricas NIQ ----------
const LIM_PT = 1; // abaixo de 1 ponto de DN ou DP as razões ficam instáveis: célula em branco
/** Qualidade da distribuição = DP ÷ DN. Nulo sem dado ou com menos de 1 ponto de DN. */
export const qualidadeDist = d => (d && d.dn >= LIM_PT && d.dp != null ? d.dp / d.dn : null);
/** Venda por ponto de DP = volume do mês ÷ DP do mês. Nulo sem venda ou com menos de 1 ponto de DP. */
export const vendaPorDP = (kg, d) => (kg > 0 && d && d.dp >= LIM_PT ? kg / d.dp : null);
/** Variação do share (p.p.) repartida entre DP e relação share ÷ DP (r = share ÷ DP × 100), pelo ponto médio: porDP + porRel = s1 − s0. */
export function shareDP(s1, dp1, s0, dp0) {
  if (s1 == null || !(dp1 >= LIM_PT)) return null;
  const r1 = (s1 / dp1) * 100;
  if (s0 == null || !(dp0 >= LIM_PT)) return { r1, r0: null, porDP: null, porRel: null };
  const r0 = (s0 / dp0) * 100;
  return { r1, r0, porDP: ((dp1 - dp0) * (r1 + r0)) / 200, porRel: ((r1 - r0) * (dp1 + dp0)) / 200 };
}
/** Contribuição ao crescimento (p.p.) = variação absoluta do recorte ÷ total do benchmark no ano anterior × 100. */
export const contribuicao = (a1, a0, base0) => (base0 > 0 ? (((a1 ?? 0) - (a0 ?? 0)) / base0) * 100 : null);
/** Diferença por crescer acima ou abaixo do benchmark = venda do ano anterior × diferença de crescimento (p.p.) ÷ 100. */
export const oportunidade = (venda0, difPP) => (venda0 > 0 && difPP != null ? (venda0 * difPP) / 100 : null);

// ---------- aba Marketing: leituras novas de 18/12/2026 (doc 02 §0a-44) ----------
/** "Avg No. Items Sold Wghtd Dist" da NIQ = TDP ÷ DP: quantos itens da marca a loja ponderada vende, em média. Nulo com DP < 1 ponto. */
export const itensPorLoja = (tdp, d) => (tdp > 0 && d && d.dp >= LIM_PT ? tdp / d.dp : null);
/** Volume por ponto de TDP (giro do sortimento, como o "velocidade = KG ÷ TDP" do check). Nulo com TDP < 1 ponto. */
export const vendaPorTDP = (kg, tdp) => (kg > 0 && tdp >= LIM_PT ? kg / tdp : null);
/** % do volume vendido em qualquer promoção ("% EQ Any Promo" da NIQ, com kg no lugar de EQ). */
export const pctPromo = a => (a && a.kg > 0 ? (a.kgp / a.kg) * 100 : null);
/** Preço R$/kg do volume vendido em promoção e fora dela. Em branco com menos de 1 t de cada lado (regra do preço). */
export const precoPromo = a => (a && a.kgp >= 1000 ? a.valp / a.kgp : null);
export const precoSemPromo = a => (a && a.kg - a.kgp >= 1000 ? (a.val - a.valp) / (a.kg - a.kgp) : null);
/** Índice de desenvolvimento (base 100): peso da regional no recorte ÷ peso da regional na base de referência. */
export const indiceDesenv = (parte, totParte, base, totBase) => (parte != null && totParte > 0 && base > 0 && totBase > 0 ? ((parte / totParte) / (base / totBase)) * 100 : null);
/** Quantos itens, dos maiores para os menores, somam `corte` % do volume. */
export function itensAte(vals, corte = 80) {
  const v = vals.filter(x => x > 0).sort((a, b) => b - a), tot = v.reduce((s, x) => s + x, 0);
  if (!(tot > 0)) return null;
  let s = 0;
  for (let k = 0; k < v.length; k++) { s += v[k]; if (s / tot * 100 >= corte - 1e-9) return k + 1; }
  return v.length;
}
