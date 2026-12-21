// Comportamento comum das tabelas (toda tabela dentro de .tabela-wrap entra sozinha):
// 1. primeira coluna fixa quando a tabela rola de lado (.rola + --col1; o estilo só muda posição, fundo e sombra);
// 2. botão "Colunas" acima da tabela, para ocultar e voltar a mostrar colunas (escolha guardada só neste navegador, até fechar a aba).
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

export function marcarRolagem(raiz = document) {
  const ordem = new Map();
  for (const w of raiz.querySelectorAll(".tabela-wrap")) {
    const t = w.querySelector("table");
    if (!t) continue;
    const cols = w.closest("#conteudo") ? colunas(t) : []; // a caixa "ver em tabela" não tem o botão
    if (cols.length) {
      const base = `${aba()}|${w.dataset.cols || titulo(w)}`, n = ordem.get(base) ?? 0, chave = `${base}|${n}`;
      ordem.set(base, n + 1);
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
  new MutationObserver(ms => { if (ms.some(m => !m.target.closest?.("[_echarts_instance_], details.cols"))) marcar(); }).observe(raiz, { childList: true, subtree: true });
  document.fonts?.ready.then(marcar);
  document.addEventListener("click", ev => { for (const d of document.querySelectorAll("details.cols[open]")) if (!d.contains(ev.target)) d.open = false; });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape") for (const d of document.querySelectorAll("details.cols[open]")) d.open = false; });
  marcar();
}
