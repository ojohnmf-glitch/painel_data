// Navegação, filtros globais (estado na URL) e carga dos dados.
// Regra de negócio fica no Python; aqui só agregação do que já veio tratado.
import { carregar, sair } from "./dados.js";
import { mes } from "./formato.js";
import { REGIOES } from "./metricas.js";
import { renderResumo } from "./telas/resumo.js";
import { renderOverview } from "./telas/overview.js";
import { renderCategorias } from "./telas/categorias.js";
import { renderRegional } from "./telas/regional.js";
import { renderConcorrencia } from "./telas/concorrencia.js";
import { renderItens } from "./telas/itens.js";
import { renderPreco } from "./telas/preco.js";
import { renderSobre } from "./telas/sobre.js";

const ABAS = [
  { id: "resumo", nome: "Resumo", render: renderResumo },
  { id: "overview", nome: "Visão geral", render: renderOverview },
  { id: "regional", nome: "Onde agir", render: renderRegional },
  { id: "itens", nome: "Itens", render: renderItens },
  { id: "preco", nome: "Preço", render: renderPreco },
  { id: "categorias", nome: "Categorias", render: renderCategorias },
  { id: "concorrencia", nome: "Concorrência", render: renderConcorrencia },
  { id: "sobre", nome: "Sobre os dados", render: renderSobre },
];
const MODOS = ["Mês", "YTD", "Últimos 3 meses", "12 meses móveis"];
const MEDIDAS = ["Volume (t)", "Valor (R$)"];
const PADRAO_F = { mercado: "T.BR", corte: "", modo: "YTD", seg: [], marca: [], emb: [], item: "", medida: "Volume (t)" };
const PADRAO_UI = { rk: "share_vol", evo: "mensal", evom: "nivel", det: "fab", detord: "val", detdir: "desc", cat: "FIAMBRE", evm: "nivel", reg: "", ito: "queda" };
const LISTAS = new Set(["seg", "marca", "emb"]);

let B = null;
let maisFiltros = false;
const ROT_MODO = { "Mês": "Só o mês", "YTD": "Acumulado do ano (YTD)", "Últimos 3 meses": "Últimos 3 meses", "12 meses móveis": "Últimos 12 meses" };
const est = { aba: "resumo", f: { ...PADRAO_F }, ui: { ...PADRAO_UI } };

// ---------- URL ----------
function lerHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  const pedida = p.get("aba") === "evolutivos" ? "categorias" : p.get("aba"); // Evolutivos foi incorporada a Categorias
  est.aba = ABAS.some(a => a.id === pedida) ? pedida : "resumo";
  for (const [k, v] of Object.entries(PADRAO_F)) {
    const x = p.get(k);
    est.f[k] = x == null ? (Array.isArray(v) ? [] : v) : LISTAS.has(k) ? x.split(",").filter(Boolean) : x;
  }
  for (const [k, v] of Object.entries(PADRAO_UI)) est.ui[k] = p.get(k) ?? v;
}
function gravarHash() {
  const p = new URLSearchParams({ aba: est.aba });
  for (const [k, v] of Object.entries(PADRAO_F)) {
    const x = est.f[k];
    if (Array.isArray(x) ? x.length : x !== v) p.set(k, Array.isArray(x) ? x.join(",") : x);
  }
  for (const [k, v] of Object.entries(PADRAO_UI)) if (est.ui[k] !== v) p.set(k, est.ui[k]);
  history.replaceState(null, "", "#" + p.toString());
}

// ---------- DOM ----------
function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  n.append(...filhos.flat().filter(x => x != null));
  return n;
}

function montarAbas() {
  document.getElementById("abas").replaceChildren(...ABAS.map(a => {
    const link = el("a", { href: "#aba=" + a.id, "aria-current": a.id === est.aba ? "page" : null }, a.nome);
    link.addEventListener("click", ev => { ev.preventDefault(); est.aba = a.id; gravarHash(); render(); });
    return link;
  }));
}

function select(id, rotulo, opcoes, valor, aoMudar) {
  const s = el("select", { id }, ...opcoes.map(([v, t]) => el("option", { value: v }, t)));
  s.value = valor;
  s.addEventListener("change", () => aoMudar(s.value));
  return el("label", { for: id }, rotulo, s);
}

/** Seleção múltipla em lista suspensa; grupos = [{nome, itens:[[valor, texto]]}]. Vazio = Todos. */
function multi(id, rotulo, grupos, selecionados, aoMudar) {
  const todos = grupos.flatMap(g => g.itens.map(([v]) => v));
  const sel = new Set(selecionados);
  const resumo = () => (sel.size === 0 || sel.size === todos.length ? "Todos"
    : sel.size === 1 ? grupos.flatMap(g => g.itens).find(([v]) => sel.has(v))[1] : `${sel.size} selecionados`);
  const sum = el("summary", { id }, resumo());
  const aplicar = () => { sum.textContent = resumo(); aoMudar(sel.size === todos.length ? [] : [...sel]); };
  const caixa = (v, t) => {
    const c = el("input", { type: "checkbox", value: v });
    c.checked = sel.has(v);
    c.addEventListener("change", () => { c.checked ? sel.add(v) : sel.delete(v); aplicar(); });
    return el("label", { class: "op" }, c, t);
  };
  const painel = el("div", { class: "painel" }, ...grupos.map(g => {
    if (!g.nome) return g.itens.map(([v, t]) => caixa(v, t));
    const cg = el("input", { type: "checkbox" });
    cg.checked = g.itens.every(([v]) => sel.has(v));
    cg.indeterminate = !cg.checked && g.itens.some(([v]) => sel.has(v));
    cg.addEventListener("change", () => { for (const [v] of g.itens) cg.checked ? sel.add(v) : sel.delete(v); aplicar(); });
    return el("div", { class: "grupo" }, el("label", { class: "op grp" }, cg, g.nome), ...g.itens.map(([v, t]) => caixa(v, t)));
  }));
  const det = el("details", { class: "multi" }, sum, painel);
  return el("div", { class: "campo" }, el("span", { class: "rot" }, rotulo), det);
}

function montarFiltros() {
  const box = document.getElementById("filtros");
  if (!B) { box.replaceChildren(); return; }
  const D = B.dims, nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const mercados = ["T.BR", ...REGIOES.filter(r => D.mercado.includes(r))];
  const periodos = [...D.periodo].reverse();
  const fabs = [...new Set(B.marcaFab.values())].sort((a, b) => (a === "FRIBOI" ? -1 : b === "FRIBOI" ? 1 : a.localeCompare(b)));
  const mudar = (k, v) => { est.f[k] = v; gravarHash(); render(); };
  const mudarERedesenhar = (k, v) => { mudar(k, v); };
  const item = el("input", { id: "f-item", type: "search", placeholder: "buscar item", value: est.f.item });
  let t;
  item.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => mudar("item", item.value), 300); });
  const limpar = el("button", { type: "button" }, "Limpar filtros");
  limpar.addEventListener("click", () => { est.f = { ...PADRAO_F, seg: [], marca: [], emb: [] }; maisFiltros = false; gravarHash(); montarFiltros(); render(); });
  const avancados = [
    multi("f-marca", "Fabricante / Marca", fabs.map(f => ({
      nome: f, itens: [...B.marcaFab].filter(([, fb]) => fb === f).map(([m]) => [m, m]).sort((a, b) => a[0].localeCompare(b[0])),
    })), est.f.marca, v => mudar("marca", v)),
    multi("f-emb", "Embalagem", [{ itens: [...D.emb].sort((a, b) => parseFloat(a) - parseFloat(b)).map(e => [e, e]) }], est.f.emb, v => mudar("emb", v)),
    el("label", { for: "f-item" }, "Item", item),
    select("f-medida", "Medida", MEDIDAS.map(m => [m, m]), est.f.medida, v => mudar("medida", v)),
  ];
  const nAtivos = (est.f.marca.length ? 1 : 0) + (est.f.emb.length ? 1 : 0) + (est.f.item ? 1 : 0) + (est.f.medida !== PADRAO_F.medida ? 1 : 0);
  if (nAtivos) maisFiltros = true;
  const mais = el("button", { type: "button", class: "sec", "aria-expanded": String(maisFiltros) }, maisFiltros ? "Menos filtros" : `Mais filtros${nAtivos ? ` (${nAtivos})` : ""}`);
  mais.addEventListener("click", () => { maisFiltros = !maisFiltros; montarFiltros(); });
  box.replaceChildren(
    select("f-mercado", "Região", mercados.map(m => [m, m === "T.BR" ? "Brasil (T.BR)" : m]), est.f.mercado, v => mudar("mercado", v)),
    select("f-corte", "Mês", periodos.map(p => [p, mes(p)]), est.f.corte || periodos[0], v => mudar("corte", v)),
    select("f-modo", "Período", MODOS.map(m => [m, ROT_MODO[m]]), est.f.modo, v => mudar("modo", v)),
    multi("f-seg", "Categoria", [{ itens: D.seg.map(s => [s, nomeSeg(s)]) }], est.f.seg, v => mudarERedesenhar("seg", v)),
    ...(maisFiltros ? avancados : []),
    mais, limpar,
  );
}

function montarRodape() {
  const corte = B ? mes(B.meta.corte) : "—";
  document.getElementById("rodape").textContent = `Fonte: NielsenIQ RMS, AS Mod + C&C · corte ${corte} · uso interno JBS — confidencial`;
}

function render() {
  montarAbas();
  const raiz = document.getElementById("conteudo");
  raiz.querySelectorAll("[_echarts_instance_]").forEach(n => echarts.getInstanceByDom(n)?.dispose());
  const aba = ABAS.find(a => a.id === est.aba);
  if (!B) return;
  if (!aba.render) {
    raiz.replaceChildren(el("div", { class: "cartao vazio" }, `${aba.nome}: em construção (fase ${aba.fase} do plano).`));
    return;
  }
  aba.render(raiz, B, est, mudancas => { Object.assign(est.ui, mudancas); gravarHash(); render(); },
    mudancas => { Object.assign(est.f, mudancas); gravarHash(); montarFiltros(); render(); window.scrollTo({ top: 0 }); });
}

/** Tela de senha: devolve a senha digitada (nunca guardada; só a chave derivada, se pedido). */
function pedirSenha(erro) {
  return new Promise(resolve => {
    const senha = el("input", { id: "senha", type: "password", autocomplete: "current-password", required: "", minlength: "14" });
    const lembrar = el("input", { id: "lembrar", type: "checkbox" });
    const msg = el("p", { class: "erro", role: "alert" }, erro);
    const botao = el("button", { type: "submit" }, "Entrar");
    const form = el("form", { class: "cartao login" },
      el("h2", {}, "Acesso restrito"),
      el("p", { class: "nota" }, "Dados NielsenIQ licenciados — uso interno JBS. Digite a senha do time."),
      el("label", { for: "senha" }, "Senha", senha),
      el("label", { class: "chk", for: "lembrar" }, lembrar, "Lembrar neste computador"),
      msg, botao);
    form.addEventListener("submit", ev => {
      ev.preventDefault();
      botao.disabled = true; botao.textContent = "Abrindo…"; msg.textContent = "";
      resolve({ senha: senha.value, lembrar: lembrar.checked });
    });
    document.getElementById("conteudo").replaceChildren(form);
    senha.focus();
  });
}

async function iniciar() {
  lerHash();
  montarAbas();
  montarRodape();
  const raiz = document.getElementById("conteudo");
  raiz.replaceChildren(el("div", { class: "cartao vazio" }, "Carregando…"));
  let r;
  try {
    r = await carregar(pedirSenha, () => raiz.replaceChildren(el("div", { class: "cartao vazio" }, "Abrindo dados…")));
  } catch (e) {
    raiz.replaceChildren(el("div", { class: "cartao vazio" },
      "Dados não encontrados. Localmente: rode scripts/preparar_dados.py e depois scripts/servir_local.py. ", el("br"), el("small", {}, String(e.message))));
    return;
  }
  B = r.B;
  if (r.cifrado) {
    const bSair = el("button", { type: "button", class: "sair", title: "Apaga a chave guardada neste navegador" }, "Sair");
    bSair.addEventListener("click", () => { sair(); location.reload(); });
    document.querySelector(".topo").append(bSair);
  }
  gravarHash();
  montarFiltros();
  montarRodape();
  render();
}

window.addEventListener("hashchange", () => { lerHash(); montarFiltros(); render(); });
let tm;
window.addEventListener("resize", () => {
  clearTimeout(tm);
  tm = setTimeout(() => document.querySelectorAll("[_echarts_instance_]").forEach(n => echarts.getInstanceByDom(n)?.resize()), 150);
});
document.addEventListener("click", ev => {
  for (const d of document.querySelectorAll("details.multi[open]")) if (!d.contains(ev.target)) d.open = false;
});
iniciar();
