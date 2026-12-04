// Funções puras de cálculo (doc 03 §4). Recebem o recorte, devolvem números. Sem DOM aqui.
import { chaveLinha } from "./dados.js";

export const REGIOES = ["NE", "MG+ES+Int RJ", "Gde RJ", "Gde SP", "Int SP", "Sul", "CO"];
export const FOCO_PADRAO = "FRIBOI";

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

const vazio = () => ({ kg: 0, val: 0, kgp: 0, valp: 0 });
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
    a.kg += B.kg[r]; a.val += B.val[r]; a.kgp += B.kgp[r] || 0; a.valp += B.valp[r] || 0;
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
  const cat = { ...base, marcas: null, embs: null, itens: null };
  const marcasFab = fab => new Set([...B.marcaFab].filter(([, fb]) => fb === fab).map(([m]) => m));
  const focoMarcas = marcas ?? marcasFab(FOCO_PADRAO);
  let focoNome = "Friboi";
  if (marcas) {
    const fabs = new Set([...marcas].map(m => B.marcaFab.get(m)));
    const fab = fabs.size === 1 ? [...fabs][0] : null;
    focoNome = marcas.size === 1 ? [...marcas][0]
      : fab && marcasFab(fab).size === marcas.size ? fab : "Seleção";
  }
  const foco = { ...base, marcas: focoMarcas };
  const campo = f.medida === "Valor (R$)" ? "val" : "kg";
  // segmento único para DN/DP (vêm do export marca × segmento: nunca somar entre segmentos)
  let segFoco = segs && segs.size === 1 ? [...segs][0] : null;
  if (!segFoco) {
    const porSeg = agregar(B, foco, (r, i) => B.dims.seg[B.itemSeg[i]]);
    segFoco = [...porSeg].sort((a, b) => b[1].kg - a[1].kg)[0]?.[0] ?? null;
  }
  return { corte, meses, mesesLY, temLY: temTodos(B, mesesLY), segs, marcas, embs, itens,
    base, cat, foco, focoMarcas, focoNome, campo, segFoco, segUnico: !!(segs && segs.size === 1), mercado: f.mercado };
}

/** DN/DP de marca × segmento (export marca × segmento). */
export const distMarca = (B, mercado, periodo, marca, seg) => B.dist.get(`${mercado}|${periodo}|${marca}|${seg}`) ?? null;

/** DN/DP de item (máximo entre UPCs, já calculado no Python). */
export function distItem(B, mercado, periodo, i) {
  const r = B.linhaDe.get(chaveLinha(B.idx.mercado.get(mercado), B.idx.periodo.get(periodo), i));
  return r === undefined ? null : { dn: B.dn[r], dp: B.dp[r], aprox: !!B.itemMulti[i] };
}
