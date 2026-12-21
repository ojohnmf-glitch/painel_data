// Comportamento comum das tabelas (toda tabela dentro de .tabela-wrap entra sozinha):
// 1. primeira coluna fixa quando a tabela rola de lado (.rola + --col1; o estilo só muda posição, fundo e sombra);
// 2. botão "Colunas" acima da tabela, para ocultar e voltar a mostrar colunas (escolha guardada só neste navegador, até fechar a aba);
// 3. ordenação pelo título da coluna nas tabelas simples que não têm ordenação própria (21/12/2026);
// 4. "Expandir tabela" abaixo da tabela que rola por dentro (mostra todas as linhas sem a rolagem interna).
const CHAVE = "painel.colunas";
let ocultas = {};
try { ocultas = JSON.parse(sessionStorage.getItem(CHAVE)) ?? {}; } catch { /* sem armazenamento: vale só enquanto a página estiver aberta */ }
const gravar = () => { try { sessionStorage.setItem(CHAVE, JSON.stringify(ocultas)); } catch { /* idem */ } };
const limpo = s => (s ?? "").replace(/[▲▼]/g, "").replace(/\s+/g, " ").trim();
const el = (tag, attrs = {}, ...filhos) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v); n.append(...filhos.filter(f => f != null)); return n; };
const span0 = c => +(c.dataset.span0 ?? c.colSpan); // largura original da célula, antes de qualquer coluna oculta
const mapa = r => { let k = 0; return [...r.cells].map(c => { const n = span0(c), x = { c, k, n }; k += n; return x; }); };

function rolagem(w, t) {
  const rola = w.scrollWidth > w.clientWidth + 2;
  w.classList.toggle("rola", rola);
  if (rola) w.style.setProperty("--col1", (t.querySelector("tbody tr > :first-child:not([colspan])")?.offsetWidth ?? 0) + "px");
  else w.style.removeProperty("--col1");
}

/** Colunas que podem ser ocultadas: as do último cabeçalho, menos a primeira (nome da linha). id = rótulo + ordem entre rótulos iguais. */
function colunas(t) {
  const cab = [...(t.tHead?.rows ?? [])].map(mapa);
  if (!cab.length) return [];
  const folhas = cab.at(-1).filter(x => x.k > 0 && x.n === 1).map(x => ({ k: x.k, rot: limpo(x.c.textContent) })).filter(x => x.rot);
  const grupo = k => { const g = cab.length > 1 ? cab[0].find(y => y.n > 1 && y.k <= k && k < y.k + y.n) : null; return g ? limpo((g.c.querySelector("b") ?? g.c).textContent) : ""; };
  const total = new Map(), visto = new Map();
  for (const x of folhas) total.set(x.rot, (total.get(x.rot) ?? 0) + 1);
  return folhas.map(x => {
    const v = (visto.get(x.rot) ?? 0) + 1;
    visto.set(x.rot, v);
    return { k: x.k, id: `${x.rot}#${v}`, rot: total.get(x.rot) > 1 ? (grupo(x.k) ? `${grupo(x.k)}: ${x.rot}` : `${x.rot} (${v})`) : x.rot };
  });
}

/** Oculta as colunas de índice em `fora`: célula simples some; célula mesclada (grupo de colunas, linha de título) encolhe. */
function aplicar(t, fora) {
  for (const r of t.rows) for (const { c, k, n } of mapa(r)) {
    let vis = 0;
    for (let j = k; j < k + n; j++) if (!fora.has(j)) vis++;
    if (n > 1) { c.dataset.span0 = n; if (vis > 0) c.colSpan = vis; }
    c.classList.toggle("col-oculta", vis === 0);
  }
}

// a tabela é reconhecida pela aba e pelo título do cartão sem a parte que muda com o filtro ("Marcas em Nordeste" → "Marcas")
const aba = () => document.getElementById("abas")?.dataset.nome ?? "";
const semRec = t => { if (!t) return ""; const k = t.cloneNode(true); k.querySelectorAll(".rec").forEach(x => x.remove()); return k.textContent; }; // o recorte em destaque no título muda com o filtro: fica fora da chave
const titulo = w => limpo(semRec(w.closest("section")?.querySelector("h2"))).replace(/^[^:|]{1,22}: /, "").split(/ — | em | · /)[0];

function controle(w, t, cols, chave) {
  const assin = chave + "|" + cols.map(x => x.id).join("|");
  // em grade ou em linha flexível o link viraria uma célula e empurraria a tabela para a célula seguinte: os dois passam a dividir a mesma célula
  const pai = w.parentElement, ep = getComputedStyle(pai);
  if (!pai.classList.contains("cols-cx") && (ep.display.includes("grid") || (ep.display.includes("flex") && !ep.flexDirection.startsWith("column")))) {
    const cx = el("div", { class: "cols-cx" });
    w.replaceWith(cx); cx.append(w);
  }
  let d = w.previousElementSibling?.matches("details.cols") ? w.previousElementSibling : null;
  if (d?.dataset.assin === assin) return;
  d?.remove();
  const conta = el("span"), sum = el("summary", { title: "Escolher as colunas que aparecem nesta tabela" }, "Colunas", conta);
  const todas = el("button", { type: "button", class: "todas" }, "Mostrar todas");
  const caixas = cols.map(x => { const i = el("input", { type: "checkbox" }); i.checked = !(ocultas[chave] ?? []).includes(x.id); return { x, i }; });
  const atualizar = () => {
    const fora = caixas.filter(y => !y.i.checked);
    if (fora.length || w.dataset.ocultar) ocultas[chave] = fora.map(y => y.x.id); else delete ocultas[chave]; // com colunas ocultas de fábrica, "mostrar todas" fica gravado como lista vazia
    gravar();
    aplicar(t, new Set(fora.map(y => y.x.k)));
    conta.textContent = fora.length ? ` · ${fora.length} oculta${fora.length > 1 ? "s" : ""}` : "";
    d.classList.toggle("com-oculta", fora.length > 0);
    todas.hidden = !fora.length;
    rolagem(w, t);
  };
  d = el("details", { class: "cols" }, sum, el("div", { class: "painel" }, ...caixas.map(y => el("label", { class: "op" }, y.i, y.x.rot)), todas));
  d.dataset.assin = assin;
  for (const y of caixas) y.i.addEventListener("change", atualizar);
  todas.addEventListener("click", () => { for (const y of caixas) y.i.checked = true; atualizar(); });
  w.before(d);
  const fora = caixas.filter(y => !y.i.checked);
  conta.textContent = fora.length ? ` · ${fora.length} oculta${fora.length > 1 ? "s" : ""}` : "";
  d.classList.toggle("com-oculta", fora.length > 0);
  todas.hidden = !fora.length;
}

// ---------- ordenação genérica ----------
// Vale para tabela de um cabeçalho só, sem células mescladas nem linhas que abrem e fecham, e que não tenha ordenação própria (th.ord / aria-sort).
// Ordena o texto que está na tela (número no formato brasileiro); vazio e travessão vão para o fim; linha de total ou do Brasil não sai do lugar.
const ordens = {}; // chave da tabela → { k, dir }: vale enquanto a página estiver aberta
const numero = s => { const m = limpo(s).replace(/[−–]/g, "-").replace(/\.(?=\d{3})/g, "").replace(",", ".").match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };
const presa = r => /\b(total|brasil)\b/.test(r.className);
function ordenavel(t) {
  if (t.tHead?.rows.length !== 1 || t.tBodies.length !== 1 || t.tHead.querySelector("th.ord:not(.gen), th[aria-sort]:not(.gen)") || t.matches(".matriz, .mix-var")) return false;
  const cab = [...t.tHead.rows[0].cells], linhas = [...t.tBodies[0].rows];
  return linhas.filter(r => !presa(r)).length >= 3 && cab.every(c => c.colSpan === 1) && linhas.every(r => r.cells.length === cab.length && !/\b(sub|grupo|aberta)\b/.test(r.className) && [...r.cells].every(c => c.colSpan === 1 && c.rowSpan === 1));
}
function ordenar(t, { k, dir }) {
  const tb = t.tBodies[0], todas = [...tb.rows], soltas = todas.filter(r => !presa(r));
  const lido = soltas.map(r => { const x = limpo(r.cells[k]?.textContent); return { r, x, n: numero(x) }; });
  const cheias = lido.filter(v => v.x && v.x !== "—"), num = k > 0 && cheias.length > 0 && lido.filter(v => v.n != null).length >= cheias.length * 0.6;
  const vazio = v => (num ? v.n == null : !v.x || v.x === "—");
  lido.sort((a, b) => (vazio(a) || vazio(b) ? vazio(a) - vazio(b) : (num ? a.n - b.n : a.x.localeCompare(b.x, "pt-BR")) * (dir === "a" ? 1 : -1)));
  // linhas presas: as que estavam antes de todas as soltas ficam no topo; as outras, no fim
  const p1 = todas.findIndex(r => !presa(r)), nova = [...todas.slice(0, Math.max(0, p1)).filter(presa), ...lido.map(v => v.r), ...todas.slice(Math.max(0, p1)).filter(presa)];
  if (nova.some((r, i) => r !== todas[i])) tb.append(...nova); // só mexe se a ordem mudou (a marcação roda de novo a cada mudança)
}
function ordenacao(t, chave) {
  if (!ordenavel(t)) return;
  const cab = [...t.tHead.rows[0].cells], atual = ordens[chave];
  cab.forEach((th, k) => {
    if (!th.classList.contains("gen")) {
      th.classList.add("ord", "gen"); th.tabIndex = 0;
      if (!th.title) th.title = "Clique para ordenar por esta coluna";
      const ir = () => { const a = ordens[chave]; ordens[chave] = { k, dir: a?.k === k ? (a.dir === "a" ? "d" : "a") : k === 0 || th.classList.contains("txt") ? "a" : "d" }; ordenacao(t, chave); };
      th.addEventListener("click", ir); th.addEventListener("keydown", ev => { if (ev.key === "Enter") ir(); });
    }
    const seta = atual?.k === k ? (atual.dir === "a" ? "\u00a0▲" : "\u00a0▼") : "";
    let sp = th.querySelector(":scope > span.seta");
    if (!sp && seta) { sp = el("span", { class: "seta" }); th.append(sp); }
    if (sp && sp.textContent !== seta) sp.textContent = seta;
    if (atual?.k === k) th.setAttribute("aria-sort", atual.dir === "a" ? "ascending" : "descending"); else th.removeAttribute("aria-sort");
  });
  if (atual) ordenar(t, atual);
}

// ---------- expandir tabela ----------
const expandidas = new Set();
function expandir(w, chave) {
  let b = w.nextElementSibling?.matches("button.tab-expandir") ? w.nextElementSibling : null;
  const aberta = expandidas.has(chave);
  w.classList.toggle("expandida", aberta);
  const corta = aberta || w.scrollHeight > w.clientHeight + 4;
  if (!corta) { b?.remove(); return; }
  const txt = aberta ? "Recolher tabela ▴" : `Expandir tabela · ${w.querySelector("table").tBodies[0]?.rows.length ?? ""} linhas ▾`;
  if (!b) {
    b = el("button", { type: "button", class: "tab-expandir" });
    b.addEventListener("click", () => { expandidas.has(b.dataset.chave) ? expandidas.delete(b.dataset.chave) : expandidas.add(b.dataset.chave); expandir(w, b.dataset.chave); if (!expandidas.has(b.dataset.chave)) w.scrollIntoView({ block: "nearest" }); });
    w.after(b);
  }
  b.dataset.chave = chave;
  if (b.textContent !== txt) b.textContent = txt;
}

export function marcarRolagem(raiz = document) {
  const ordem = new Map();
  for (const w of raiz.querySelectorAll(".tabela-wrap")) {
    const t = w.querySelector("table");
    if (!t) continue;
    const cols = w.closest("#conteudo") ? colunas(t) : []; // a caixa "ver em tabela" não tem o botão
    const base = `${aba()}|${w.dataset.cols || titulo(w)}`, n = ordem.get(base) ?? 0, chave = `${base}|${n}`;
    ordem.set(base, n + 1);
    if (w.closest("#conteudo")) { ordenacao(t, chave); expandir(w, chave); }
    // travessão sem explicação própria ganha uma dica geral (as células com motivo conhecido — sem venda, menos de 1 t, sem base — já trazem a sua)
    for (const c of t.querySelectorAll("tbody td")) if (!c.title && c.childElementCount === 0 && c.textContent.trim() === "—") c.title = "Indisponível neste recorte: sem venda no período, sem base de comparação no ano anterior ou volume abaixo do mínimo para o cálculo.";
    if (cols.length) {
      // colunas complementares: a tabela pode nascer com algumas ocultas (data-ocultar="Rótulo 1|Rótulo 2"); vale até o usuário mexer no link "Colunas"
      if (ocultas[chave] === undefined && w.dataset.ocultar) { const pad = w.dataset.ocultar.split("|"); ocultas[chave] = cols.filter(x => pad.includes(x.rot)).map(x => x.id); }
      const fora = new Set(cols.filter(x => (ocultas[chave] ?? []).includes(x.id)).map(x => x.k));
      if (fora.size || t.querySelector(".col-oculta, [data-span0]")) aplicar(t, fora); // linhas novas (busca, ordenação) também recebem a escolha
      controle(w, t, cols, chave);
    }
    rolagem(w, t);
  }
}

/** Refaz a marcação sempre que o conteúdo da aba muda (troca de aba, filtro, ordenação, busca). Mudança dentro de gráfico não conta. */
export function vigiarRolagem(raiz) {
  let q;
  const marcar = () => { cancelAnimationFrame(q); q = requestAnimationFrame(() => marcarRolagem(raiz)); };
  new MutationObserver(ms => { if (ms.some(m => !m.target.closest?.("[_echarts_instance_], details.cols, button.tab-expandir, span.seta"))) marcar(); }).observe(raiz, { childList: true, subtree: true });
  document.fonts?.ready.then(marcar);
  document.addEventListener("click", ev => { for (const d of document.querySelectorAll("details.cols[open]")) if (!d.contains(ev.target)) d.open = false; });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape") for (const d of document.querySelectorAll("details.cols[open]")) d.open = false; });
  marcar();
}
