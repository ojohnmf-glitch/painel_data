// Carrega os dados tratados e monta índices para filtrar rápido no navegador.
// Publicado: data/*.enc (AES-256-GCM, chave PBKDF2-SHA256 600.000 it.), decifrado aqui com WebCrypto.
// Local (scripts/servir_local.py): data/*.json em claro, nunca versionados.

const MAGICO = [80, 78, 76, 49]; // "PNL1"
const ITERACOES = 600000;
const TEXTO_CHECK = "PAINEL-NIELSEN-OK";
const CHAVE_STORAGE = "painel_nielsen_chave";
let chaveSessao = null; // chave em uso (só na memória da página): serve para abrir depois os arquivos que só carregam quando pedidos

async function baixar(nome, ext) {
  // "?t=" muda a cada pedido: o servidor do Pages guarda cada arquivo por até 10 minutos e, logo depois de uma publicação,
  // podia entregar arquivos de publicações diferentes (a chave nova não abre o arquivo antigo)
  // pedido que não começa a responder em 15 s é cancelado e refeito uma vez (22/12/2026): conexão parada não segura a abertura sem aviso
  let r;
  for (let vez = 0; !r; vez++) {
    const ctl = new AbortController(), relogio = setTimeout(() => ctl.abort(), 15000);
    try { r = await fetch(`data/${nome}.${ext}?t=${Date.now()}`, { cache: "no-store", signal: ctl.signal }); }
    catch (e) { if (vez >= 1) throw new Error(`data/${nome}.${ext} não respondeu (${e?.name === "AbortError" ? "15 s sem resposta" : e?.message ?? e})`); }
    finally { clearTimeout(relogio); }
  }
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
/** chaves.enc: "PNK1" | salt (16) | por acesso: iv (12) + chave dos dados embrulhada (48). Devolve a chave dos dados se o texto "login\nsenha" abrir algum. */
async function desembrulhar(texto, arq, check) {
  const kek = await derivar(texto, arq.slice(4, 20));
  for (let i = 20; i + 60 <= arq.length; i += 60) {
    try {
      const raw = await crypto.subtle.decrypt({ name: "AES-GCM", iv: arq.slice(i, i + 12) }, kek, arq.slice(i + 12, i + 60));
      const k = await crypto.subtle.importKey("raw", raw, "AES-GCM", true, ["decrypt"]);
      if (await confere(k, check)) return k;
    } catch { /* não é deste acesso */ }
  }
  return null;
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
  const etapa = t => { try { window.__etapa?.(t); } catch { /* sem rastro */ } };
  let check = null;
  etapa("baixando check");
  try { check = await baixar("check", "enc"); } catch (e) { etapa(`check não veio: ${e?.message ?? e}`); /* sem .enc: modo local em claro */ }
  if (!check) {
    const [meta, fatos, distrib, abertura] = await Promise.all([baixar("meta", "json"), baixar("fatos", "json"),
      baixar("distrib", "json").catch(() => null), baixar("abertura", "json").catch(() => null)]);
    return { B: montar(meta, fatos, distrib, abertura), cifrado: false };
  }
  // vários acessos (22/12/2026): cada login + senha abre a mesma chave dos dados; sem chaves.enc vale o formato antigo (chave direto da senha)
  etapa("baixando chaves");
  const chaves = await baixar("chaves", "enc").catch(() => null);
  etapa("conferindo chave guardada");
  let chave = await chaveGuardada(check);
  etapa(chave ? "chave guardada vale" : "sem chave: login");
  let erro = "";
  while (!chave) {
    const { login, senha, lembrar } = await pedirSenha(erro);
    const usuario = (login ?? "").trim().toLowerCase();
    const texto = usuario ? `${usuario}\n${senha}` : senha;
    let k = chaves ? await desembrulhar(texto, chaves, check) : await derivar(texto, partes(check).salt);
    if (k && !chaves && !(await confere(k, check))) k = null;
    if (k) { chave = k; await guardar(k, check, lembrar); }
    else erro = "Login ou senha incorretos.";
  }
  aoAbrir();
  chaveSessao = chave;
  const idPub = b64(partes(check).salt);
  const ler = async nome => {
    const blob = await baixar(nome, "enc");
    // arquivo de outra publicação (atualização em andamento): erro com nome próprio, para a tela orientar a pessoa
    if (b64(partes(blob).salt) !== idPub) { const e = new Error("publicação em andamento"); e.emAndamento = true; throw e; }
    return JSON.parse(await abrir(chave, blob));
  };
  const [meta, fatos, distrib, abertura] = await Promise.all([ler("meta"), ler("fatos"), ler("distrib").catch(() => null), ler("abertura").catch(() => null)]);
  return { B: montar(meta, fatos, distrib, abertura), cifrado: true };
}

export function montar(meta, fatos, distrib, abertura = null) {
  const d = fatos.dims, L = fatos.linhas, A = fatos.item_attr;
  const B = {
    meta, dims: d, n: L.kg.length,
    mercado: L.mercado, periodo: L.periodo, item: L.item,
    kg: L.kg, val: L.val, kgp: L.kg_promo, valp: L.val_promo, dn: L.dn, dp: L.dp, giro: L.giro ?? null,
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

/** Itens por canal, formato, UF e RM (arquivo grande: só é baixado quando o filtro Canal é usado na aba Itens).
 *  Devolve uma base com o mesmo formato de B (mesmos itens e meses), em que "mercado" é o submercado; nulo se o arquivo não existir. Fica guardada em B.porCanal. */
export function carregarCanalItens(B) {
  B.porCanalP ??= (async () => {
    try {
      const j = chaveSessao ? JSON.parse(await abrir(chaveSessao, await baixar("canal_itens", "enc"))) : await baixar("canal_itens", "json");
      B.porCanal = montarCanal(B, j);
    } catch { B.porCanal = null; }
    return B.porCanal;
  })();
  return B.porCanalP;
}
function montarCanal(B, j) {
  const d = j.dims, L = j.linhas;
  const pIdx = d.periodo.map(p => B.idx.periodo.get(p)), iIdx = d.item.map(n => B.idx.item.get(n));
  const C = Object.create(B); // atributos de item, dimensões e meta são os da base principal
  const col = () => [], mercado = col(), periodo = col(), item = col(), kg = col(), val = col(), kgp = col(), dn = col(), dp = col(), giro = col();
  for (let r = 0; r < L.kg.length; r++) {
    const p = pIdx[L.periodo[r]], i = iIdx[L.item[r]];
    if (p === undefined || i === undefined) continue;
    mercado.push(L.mercado[r]); periodo.push(p); item.push(i); kg.push(L.kg[r]); val.push(L.val[r]); kgp.push(L.kg_promo[r] || 0);
    dn.push(L.dn[r]); dp.push(L.dp[r]); giro.push(L.giro[r]);
  }
  Object.assign(C, { n: kg.length, mercado, periodo, item, kg, val, kgp, valp: [], dn, dp, giro,
    dims: { ...B.dims, mercado: d.mercado }, idx: { ...B.idx, mercado: new Map(d.mercado.map((v, k) => [v, k])) }, linhaDe: new Map() });
  for (let r = 0; r < C.n; r++) C.linhaDe.set(chaveLinha(mercado[r], periodo[r], item[r]), r);
  return C;
}

// sem colisão até 4.096 meses e 1.048.576 itens (a base tem dezenas de meses e centenas de itens)
export const chaveLinha = (m, p, i) => (m * 4096 + p) * 1048576 + i;
