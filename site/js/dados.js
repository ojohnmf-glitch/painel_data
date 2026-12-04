// Carrega os dados tratados (Python) e monta índices para filtrar rápido no navegador.
// Fase 3 troca getJSON por leitura de .enc decifrado com WebCrypto.

async function getJSON(nome) {
  const r = await fetch(`data/${nome}.json`, { cache: "no-store" });
  if (!r.ok) throw new Error(`data/${nome}.json (${r.status})`);
  return r.json();
}

export async function carregar() {
  const [meta, fatos, distrib] = await Promise.all([getJSON("meta"), getJSON("fatos"), getJSON("distrib").catch(() => null)]);
  return montar(meta, fatos, distrib);
}

export function montar(meta, fatos, distrib) {
  const d = fatos.dims, L = fatos.linhas, A = fatos.item_attr;
  const B = {
    meta, dims: d, n: L.kg.length,
    mercado: L.mercado, periodo: L.periodo, item: L.item,
    kg: L.kg, val: L.val, kgp: L.kg_promo, valp: L.val_promo, dn: L.dn, dp: L.dp,
    itemFab: A.fab, itemMarca: A.marca, itemSeg: A.seg, itemEmb: A.emb, itemMulti: A.multi_upc,
    idx: {},
  };
  for (const k of Object.keys(d)) B.idx[k] = new Map(d[k].map((v, i) => [v, i]));
  B.marcaFab = new Map();
  for (let i = 0; i < d.item.length; i++) B.marcaFab.set(d.marca[A.marca[i]], d.fab[A.fab[i]]);
  B.linhaDe = new Map();
  for (let r = 0; r < B.n; r++) B.linhaDe.set(chaveLinha(L.mercado[r], L.periodo[r], L.item[r]), r);
  B.dist = new Map();
  if (distrib) {
    const dd = distrib.dims, dl = distrib.linhas;
    for (let r = 0; r < dl.kg.length; r++) {
      B.dist.set(`${dd.mercado[dl.mercado[r]]}|${dd.periodo[dl.periodo[r]]}|${dd.marca[dl.marca[r]]}|${dd.seg[dl.seg[r]]}`,
        { dn: dl.dn[r], dp: dl.dp[r] });
    }
  }
  return B;
}

export const chaveLinha = (m, p, i) => m * 1e6 + p * 1e3 + i;
