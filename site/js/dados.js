// Carrega os dados tratados e monta índices para filtrar rápido no navegador.
// Publicado: data/*.enc (AES-256-GCM, chave PBKDF2-SHA256 600.000 it.), decifrado aqui com WebCrypto.
// Local (scripts/servir_local.py): data/*.json em claro, nunca versionados.

const MAGICO = [80, 78, 76, 49]; // "PNL1"
const ITERACOES = 600000;
const TEXTO_CHECK = "PAINEL-NIELSEN-OK";
const CHAVE_STORAGE = "painel_nielsen_chave";

async function baixar(nome, ext) {
  const r = await fetch(`data/${nome}.${ext}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`data/${nome}.${ext} (${r.status})`);
  return ext === "json" ? r.json() : new Uint8Array(await r.arrayBuffer());
}
function partes(b) {
  if (!MAGICO.every((x, i) => b[i] === x)) throw new Error("formato .enc desconhecido");
  return { salt: b.slice(4, 20), iv: b.slice(20, 32), ct: b.slice(32) };
}
const b64 = u8 => btoa(String.fromCharCode(...u8));
const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function derivar(senha, salt) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: ITERACOES, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, true, ["decrypt"]);
}
async function abrir(chave, blob) {
  const { iv, ct } = partes(blob);
  const gz = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, chave, ct);
  const fluxo = new Blob([gz]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new TextDecoder().decode(await new Response(fluxo).arrayBuffer());
}
async function confere(chave, check) {
  try { return (await abrir(chave, check)) === TEXTO_CHECK; } catch { return false; }
}

/** Chave guardada (nunca a senha): sessionStorage por padrão; localStorage só se a pessoa marcar "lembrar". */
async function chaveGuardada(check) {
  const salvo = sessionStorage.getItem(CHAVE_STORAGE) ?? localStorage.getItem(CHAVE_STORAGE);
  if (!salvo) return null;
  try {
    const { salt, chave } = JSON.parse(salvo);
    if (salt !== b64(partes(check).salt)) return null; // publicação nova: salt mudou
    const k = await crypto.subtle.importKey("raw", deB64(chave), "AES-GCM", true, ["decrypt"]);
    return (await confere(k, check)) ? k : null;
  } catch { return null; }
}
async function guardar(chave, check, lembrar) {
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", chave));
  const v = JSON.stringify({ salt: b64(partes(check).salt), chave: b64(raw) });
  sessionStorage.setItem(CHAVE_STORAGE, v);
  if (lembrar) localStorage.setItem(CHAVE_STORAGE, v);
}
export function sair() {
  sessionStorage.removeItem(CHAVE_STORAGE);
  localStorage.removeItem(CHAVE_STORAGE);
}

/** pedirSenha(erro) -> Promise<{login, senha, lembrar}>; com login, a chave sai de "login\nsenha" (igual ao scripts/cifrar.py); aoAbrir() avisa que a senha foi aceita. */
export async function carregar(pedirSenha, aoAbrir = () => {}) {
  let check = null;
  try { check = await baixar("check", "enc"); } catch { /* sem .enc: modo local em claro */ }
  if (!check) {
    const [meta, fatos, distrib, sinais, abertura] = await Promise.all([baixar("meta", "json"), baixar("fatos", "json"),
      baixar("distrib", "json").catch(() => null), baixar("sinais", "json").catch(() => null), baixar("abertura", "json").catch(() => null)]);
    return { B: montar(meta, fatos, distrib, sinais, abertura), cifrado: false };
  }
  let chave = await chaveGuardada(check);
  let erro = "";
  while (!chave) {
    const { login, senha, lembrar } = await pedirSenha(erro);
    const usuario = (login ?? "").trim().toLowerCase();
    const k = await derivar(usuario ? `${usuario}\n${senha}` : senha, partes(check).salt);
    if (await confere(k, check)) { chave = k; await guardar(k, check, lembrar); }
    else erro = "Login ou senha incorretos.";
  }
  aoAbrir();
  const ler = async nome => JSON.parse(await abrir(chave, await baixar(nome, "enc")));
  const [meta, fatos, distrib, sinais, abertura] = await Promise.all([ler("meta"), ler("fatos"), ler("distrib").catch(() => null), ler("sinais").catch(() => null), ler("abertura").catch(() => null)]);
  return { B: montar(meta, fatos, distrib, sinais, abertura), cifrado: true };
}

export function montar(meta, fatos, distrib, sinais = null, abertura = null) {
  const d = fatos.dims, L = fatos.linhas, A = fatos.item_attr;
  const B = {
    meta, sinais, dims: d, n: L.kg.length,
    mercado: L.mercado, periodo: L.periodo, item: L.item,
    kg: L.kg, val: L.val, kgp: L.kg_promo, valp: L.val_promo, dn: L.dn, dp: L.dp, tdp: L.tdp ?? null, // tdp = Σ DP dos UPCs do item (fato NIQ "TDP")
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
  B.ab = abertura; // abertura das regionais (canal, formato, UF, RM): mercado × mês × marca × segmento; opcional
  return B;
}

// sem colisão até 4.096 meses e 1.048.576 itens (a base tem dezenas de meses e centenas de itens)
export const chaveLinha = (m, p, i) => (m * 4096 + p) * 1048576 + i;
