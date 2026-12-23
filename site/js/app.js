// Navegação, filtros globais (estado na URL) e carga dos dados.
// Regra de negócio fica no Python; aqui só agregação do que já veio tratado.
import { carregar, sair } from "./dados.js";
import { mes, periodo, periodoLongo, regiao } from "./formato.js";
import { abrirExportar } from "./exportar.js";
import { vigiarRolagem } from "./tabelas.js";
import { REGIOES, contexto } from "./metricas.js";
import { renderOverview } from "./telas/overview.js";
import { renderCategorias } from "./telas/categorias.js";
import { renderRegional } from "./telas/regional.js";
import { renderConcorrencia } from "./telas/concorrencia.js";
import { renderItens } from "./telas/itens.js";
import { renderMarketing } from "./telas/marketing.js";

const ABAS = [
  { id: "overview", nome: "Visão geral", render: renderOverview },
  { id: "regional", nome: "Regionais", render: renderRegional },
  { id: "categorias", nome: "Categorias", render: renderCategorias },
  { id: "concorrencia", nome: "Concorrência", render: renderConcorrencia },
  { id: "itens", nome: "Itens", render: renderItens },
  // aba oculta: sem botão na faixa de abas, abre só pelo link (#aba=marketing)
  { id: "marketing", nome: "Marketing", render: renderMarketing, oculta: true },
];
const MODOS = ["Mês", "YTD", "Últimos 3 meses", "12 meses móveis"];
const PADRAO_F = { mercado: "T.BR", corte: "", modo: "YTD", meses: [], seg: [], marca: [], emb: [], item: "", canal: [] }; // meses = meses marcados à mão (dois ou mais); com eles o modo é "Meses"
const PADRAO_UI = { crx: "kg", det: "fab", detord: "val", detdir: "desc", cat: "FIAMBRE", evm: "nivel", rmarca: "", ito: "sh1", itd: "d", mro: "", mx: "share", avo: "share", mvf: "m", shf: "kg", shm: "kg", rev: "kg", rsg: "fab", rsm: "kg", rpg: "fab", rdc: "", rds: "", rab: "", rao: "peso", rad: "d", rsv: "", rss: "", rsb: "", rem: "v", rel: "", rcs: "", rpv: "", rps: "", rpc: "", rpe: "", rpi: "rs", cnm: "kg", nvf: "", nvc: "", nvr: "", nvg: "", nvo: "s1", nvd: "d", nss: "", nib: "", nps: "", csm: "kg", csv: "", css: "", cst: "", csd: "", cps: "", cpi: "rs", cpt: "", cge: "", cms: "", cdv: "", cdb: "", cds: "", crv: "", evb: "", cng: "fab", cxc: "", cxr: "", cpc: "", mcv: "kg", mrv: "kg", mpa: "1", itv: "", cmp: "", cmm: "share", mkc: "", mkd: "marca", mkm: "", mkv: "kg", vmx: "kg", vmu: "m", pcm: "ytd", shfv: "", shfs: "", shmv: "", shms: "", de: "" };
const LISTAS = new Set(["meses", "seg", "marca", "emb", "canal"]);

let B = null;
let maisFiltros = false;
let filtrosAbertos = false; // celular: os filtros ficam recolhidos atrás do botão "Filtros" (não vai para o endereço)
const MODO_CURTO = { "Mês": "só o mês", "YTD": "YTD", "Últimos 3 meses": "3 meses", "12 meses móveis": "12 meses", "Meses": "meses escolhidos" };
const ROT_MODO = { "Mês": "Só o mês", "YTD": "Acumulado (YTD)", "Últimos 3 meses": "Últimos 3 meses", "12 meses móveis": "Últimos 12 meses", "Meses": "Meses escolhidos" };
const est = { aba: "overview", f: { ...PADRAO_F }, ui: { ...PADRAO_UI } };
let modoAntes = PADRAO_F.modo; // Período em uso antes de marcar vários meses: volta quando sobra um mês só

// ---------- URL ----------
function lerHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  const pedida = ["evolutivos", "preco"].includes(p.get("aba")) ? "categorias" : p.get("aba"); // Evolutivos e Preço foram incorporadas a Categorias
  est.aba = ABAS.some(a => a.id === pedida) ? pedida : "overview"; // a antiga aba Resumo foi incorporada à Visão geral
  for (const [k, v] of Object.entries(PADRAO_F)) {
    const x = p.get(k);
    est.f[k] = x == null ? (Array.isArray(v) ? [] : v) : LISTAS.has(k) ? x.split(",").filter(Boolean) : x;
  }
  for (const [k, v] of Object.entries(PADRAO_UI)) est.ui[k] = p.get(k) ?? v;
  // link antigo: a regional do detalhamento era um parâmetro próprio; hoje é o filtro de Região
  // "reg" = regional mostrada na aba Regionais enquanto o filtro geral está em Brasil (em link antigo, era a regional do detalhamento)
  if (p.get("reg") && !p.get("mercado")) { if (est.aba === "regional") est.regAba = p.get("reg"); else est.f.mercado = p.get("reg"); }
  sanear();
}
/** Valor de filtro que não existe na base (link antigo, digitado à mão ou de outro mês) é descartado, em vez de travar a tela ou zerar tudo sem aviso. */
function sanear() {
  if (!B) return;
  const D = B.dims, f = est.f;
  if (!D.mercado.includes(f.mercado)) f.mercado = PADRAO_F.mercado;
  if (!abaComCanal()) f.canal = []; // Canal: abas Regionais e Itens e, com uma regional escolhida, aba Concorrência
  if (!D.periodo.includes(f.corte)) f.corte = "";
  // vários meses marcados: valem só os que existem na base; com menos de dois, volta a ser mês único
  f.meses = [...new Set(f.meses)].filter(p => D.periodo.includes(p)).sort();
  if (f.meses.length > 1) { f.modo = "Meses"; f.corte = f.meses.at(-1); }
  else { if (f.meses.length === 1) f.corte = f.meses[0]; f.meses = []; if (!MODOS.includes(f.modo)) f.modo = PADRAO_F.modo; }
  f.seg = f.seg.filter(s => D.seg.includes(s));
  f.marca = f.marca.filter(m => B.marcaFab.has(m));
  f.emb = f.emb.filter(e => D.emb.includes(e));
  // canal: só recortes da mesma regional, do mesmo grupo e sem sobreposição (a soma só faz sentido assim)
  const AB = B.ab, fica = [];
  for (const n of f.canal) { const m = AB?.mercados[n]; if (m && fica.every(x => AB.mercados[x].pai === m.pai && AB.mercados[x].grupo === m.grupo && !sobrepoe(AB.mercados[x].rot, m.rot))) fica.push(n); }
  f.canal = fica;
}
const abaComCanal = () => est.aba === "regional" || est.aba === "itens" || (est.aba === "concorrencia" && est.f.mercado !== "T.BR");
const sobrepoe = (a, b) => a !== b && (a.startsWith(b + " ") || b.startsWith(a + " "));
function gravarHash(empilhar = false) {
  // o filtro Canal só vale em Regionais, em Itens e, com regional escolhida, em Concorrência: fora disso não fica na URL nem segue para outra aba parecendo aplicado
  if (!abaComCanal() && est.f.canal.length) est.f.canal = [];
  const p = new URLSearchParams({ aba: est.aba });
  for (const [k, v] of Object.entries(PADRAO_F)) {
    const x = est.f[k];
    if (Array.isArray(x) ? x.length : x !== v) p.set(k, Array.isArray(x) ? x.join(",") : x);
  }
  for (const [k, v] of Object.entries(PADRAO_UI)) if (est.ui[k] !== v) p.set(k, est.ui[k]);
  if (est.aba === "regional" && est.f.mercado === "T.BR" && est.regAba) p.set("reg", est.regAba); // o link leva a regional que está na tela
  history[empilhar ? "pushState" : "replaceState"](null, "", "#" + p.toString());
}

// ---------- DOM ----------
function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  n.append(...filhos.flat().filter(x => x != null));
  return n;
}

// Regional padrão do usuário: escolha explícita (opção no fim da lista de regionais), guardada só neste navegador (nome da regional, nenhum dado).
// Vale quando o painel é aberto sem recorte no endereço e como regional inicial da aba Regionais. Link compartilhado nunca é alterado por ela.
const CHAVE_REG = "painel.regiaoPadrao";
function salvarRegiaoPadrao(m) { try { m ? localStorage.setItem(CHAVE_REG, m) : localStorage.removeItem(CHAVE_REG); } catch { /* navegador sem armazenamento: segue sem guardar */ } }
function regiaoPadrao() { try { const m = localStorage.getItem(CHAVE_REG); return B && REGIOES.includes(m) && B.dims.mercado.includes(m) ? m : null; } catch { return null; } }
const ABERTO_SEM_LINK = location.hash.length <= 1; // painel aberto pelo endereço puro (sem recorte): pode começar na regional padrão

function montarAbas() {
  document.getElementById("abas").dataset.nome = ABAS.find(a => a.id === est.aba)?.nome ?? "";
  document.getElementById("abas").replaceChildren(...ABAS.filter(a => !a.oculta).map(a => {
    const link = el("a", { href: "#aba=" + a.id, "aria-current": a.id === est.aba ? "page" : null }, a.nome);
    // trocar de aba preserva regional, mês, período, categoria, marca e (onde vale) canal (21/12/2026; antes toda aba voltava a Brasil).
    // A troca entra no histórico: o Voltar do navegador devolve a aba anterior com o recorte que ela tinha.
    link.addEventListener("click", ev => { ev.preventDefault(); if (a.id === est.aba) { window.scrollTo({ top: 0 }); return; }
      gravarHash(); est.aba = a.id; est.ui.de = ""; est.podeVoltar = true; gravarHash(true); montarFiltros(); render(); window.scrollTo({ top: 0 }); });
    return link;
  }));
  // no celular a faixa de abas rola de lado: deixa a aba ativa à vista
  const nav = document.getElementById("abas"), ativa = nav.querySelector('[aria-current="page"]');
  if (ativa && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = ativa.offsetLeft - (nav.clientWidth - ativa.offsetWidth) / 2;
}

function select(id, rotulo, opcoes, valor, aoMudar) {
  const s = el("select", { id }, ...opcoes.map(([v, t, fora]) => el("option", { value: v, disabled: fora ? "" : null }, t)));
  s.value = valor;
  // a caixa tem a largura do valor escolhido (o navegador usaria a da opção mais longa); no celular o estilo ignora e usa a linha inteira
  const medir = () => { const cx = (medir.c ??= document.createElement("canvas").getContext("2d")); const w = window.innerWidth, [fonte, folga] = w <= 1440 ? [13, 32] : w <= 1760 ? [13.5, 36] : [14.5, 46]; cx.font = `700 ${fonte}px ${getComputedStyle(document.body).fontFamily}`;
    // folga = recuo à esquerda (que a lista de opções do navegador repete, afastando os nomes da borda) + espaço da seta; os três degraus seguem os do estilo (1440 e 1760 px)
    s.style.setProperty("--larg", Math.ceil(cx.measureText(s.selectedOptions[0]?.textContent ?? "").width) + folga + "px"); };
  medir();
  s.addEventListener("medir", medir);
  s.addEventListener("change", () => { medir(); aoMudar(s.value); });
  return el("label", { for: id }, el("span", { class: "rot" }, rotulo), s);
}

/** Seleção múltipla em lista suspensa; grupos = [{nome, itens:[[valor, texto]]}]. Vazio = Todos. */
function multi(id, rotulo, grupos, selecionados, aoMudar, rotTodos = "Todos", rotVarios = n => `${n} selecionados`, classe = "") {
  const todos = grupos.flatMap(g => g.itens.map(([v]) => v));
  const sel = new Set(selecionados);
  const resumo = () => (sel.size === 0 || sel.size === todos.length ? rotTodos
    : sel.size === 1 ? grupos.flatMap(g => g.itens).find(([v]) => sel.has(v))?.[1] ?? "1 selecionado" : rotVarios(sel.size));
  const sum = el("summary", { id }, resumo());
  // "Todos" no topo da lista: marcado quando não há seleção (ou todas marcadas); clicar nele limpa a seleção
  const cTodos = el("input", { type: "checkbox" });
  const semSel = () => sel.size === 0 || sel.size === todos.length;
  cTodos.checked = semSel();
  const aplicar = () => { sum.textContent = resumo(); cTodos.checked = semSel(); aoMudar(sel.size === todos.length ? [] : [...sel]); };
  cTodos.addEventListener("change", () => { sel.clear(); for (const c of painel.querySelectorAll("input[type=checkbox]")) if (c !== cTodos) { c.checked = false; c.indeterminate = false; } aplicar(); });
  const caixa = (v, t) => {
    const c = el("input", { type: "checkbox", value: v });
    c.checked = sel.has(v);
    c.addEventListener("change", () => { c.checked ? sel.add(v) : sel.delete(v); aplicar(); });
    return el("label", { class: "op" }, c, t);
  };
  const painel = el("div", { class: "painel" }, el("label", { class: "op todos" }, cTodos, rotTodos), ...grupos.map(g => {
    if (!g.nome) return g.itens.map(([v, t]) => caixa(v, t));
    if (g.soRotulo) return el("div", { class: "grupo" }, el("div", { class: "op grp rotulo" }, g.nome), ...g.itens.map(([v, t]) => caixa(v, t)));
    const cg = el("input", { type: "checkbox" });
    cg.checked = g.itens.every(([v]) => sel.has(v));
    cg.indeterminate = !cg.checked && g.itens.some(([v]) => sel.has(v));
    cg.addEventListener("change", () => { for (const [v] of g.itens) cg.checked ? sel.add(v) : sel.delete(v); aplicar(); });
    return el("div", { class: "grupo" }, el("label", { class: "op grp" }, cg, g.nome), ...g.itens.map(([v, t]) => caixa(v, t)));
  }));
  const det = el("details", { class: "multi" }, sum, painel);
  // lista mais larga que o espaço à direita do campo (tela estreita): desloca para a esquerda até caber na tela
  det.addEventListener("toggle", () => {
    painel.style.left = "";
    if (!det.open) return;
    const r = painel.getBoundingClientRect(), sobra = r.right - (document.documentElement.clientWidth - 12);
    if (sobra > 0) painel.style.left = -Math.min(sobra, Math.max(0, r.left - 12)) + "px";
  });
  return el("div", { class: "campo" + (classe ? " " + classe : "") }, el("span", { class: "rot" }, rotulo), det);
}

/** Filtro Mês: lista com caixas para marcar um ou vários meses. Um mês = corte (vale o campo Período); dois ou mais = soma dos meses marcados. Nunca fica vazio: sem nenhum, volta o último mês. */
function multiMes(id, rotulo, periodos, selecionados, aoMudar) {
  const sel = new Set(selecionados), ordem = () => [...sel].sort();
  const sum = el("summary", { id }, periodo(ordem()));
  const caixas = periodos.map(p => { const c = el("input", { type: "checkbox", value: p }); c.checked = sel.has(p);
    c.addEventListener("change", () => {
      c.checked ? sel.add(p) : sel.delete(p);
      if (!sel.size) { sel.add(periodos[0]); caixas[0].querySelector("input").checked = true; }
      sum.textContent = periodo(ordem()); aoMudar(ordem());
    });
    return el("label", { class: "op" }, c, mes(p)); });
  const painel = el("div", { class: "painel" }, el("div", { class: "op grp rotulo" }, "Marque um ou mais meses"), ...caixas);
  return el("div", { class: "campo" }, el("span", { class: "rot" }, rotulo), el("details", { class: "multi" }, sum, painel));
}

// Texto do botão "Filtros" do celular: mês, período e quantos filtros estão ligados. Refeito a cada render (os campos não são remontados a cada escolha).
function resumoFiltros() {
  const f = est.f, n = [f.seg, f.marca, f.canal, f.emb, f.item].filter(v => v.length).length;
  return `${regiao(est.aba === "regional" && est.regAba ? est.regAba : f.mercado)} · ${f.modo === "Meses" ? periodo(f.meses) : `${mes(f.corte || B.dims.periodo.at(-1))} · ${MODO_CURTO[f.modo] ?? f.modo}`}${n ? ` · ${n} filtro${n > 1 ? "s" : ""}` : ""}`;
}

let tItem; // espera da digitação no campo Item
function montarFiltros() {
  clearTimeout(tItem);
  const box = document.getElementById("filtros");
  if (!B) { box.replaceChildren(); return; }
  const D = B.dims, nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const periodos = [...D.periodo].reverse();
  const fabs = [...new Set(B.marcaFab.values())].sort((a, b) => (a === "FRIBOI" ? -1 : b === "FRIBOI" ? 1 : a.localeCompare(b)));
  const mudar = (k, v) => { est.f[k] = v; est.ui.de = ""; gravarHash(); render(); };
  // Mês: um mês marcado = corte, e o campo Período volta ao que era; dois ou mais = "Meses escolhidos" (o corte é o último). A lista fica aberta: só o campo Período é ajustado no lugar.
  const mudarMeses = ms => {
    const f = est.f, eraMeses = f.modo === "Meses";
    if (ms.length > 1) { if (!eraMeses) modoAntes = f.modo; f.meses = ms; f.corte = ms.at(-1); f.modo = "Meses"; }
    else { f.meses = []; f.corte = ms[0]; if (eraMeses) f.modo = modoAntes; }
    const sm = document.getElementById("f-modo");
    if (sm) { sm.querySelector('option[value="Meses"]')?.remove(); if (f.modo === "Meses") sm.append(el("option", { value: "Meses" }, ROT_MODO.Meses)); sm.value = f.modo; sm.dispatchEvent(new Event("medir")); }
    est.ui.de = ""; gravarHash(); render();
  };
  const RG = regionais();
  const fReg = select("f-reg", "Regional", RG.mercados.map(m => [m, regiao(m), RG.soRegionais && m === "T.BR"]), RG.ativo,
    m => {
      if (m === "__salvar" || m === "__remover") { salvarRegiaoPadrao(m === "__salvar" ? RG.ativo : null); montarFiltros(); return; }
      est.f.mercado = m; est.ui.de = ""; montarFiltros(); gravarHash(); render();
    });
  if (RG.soRegionais) fReg.title = "A aba Regionais mostra uma regional por vez. Brasil está na Visão geral.";
  // regional padrão: marcada com ★ na lista; as duas últimas opções salvam a regional em uso ou tiram a que está salva
  const sReg = fReg.querySelector("select"), padrao = regiaoPadrao();
  for (const o of sReg.options) if (o.value === padrao) o.textContent += " ★";
  const prefs = [RG.ativo !== "T.BR" && RG.ativo !== padrao ? ["__salvar", `Salvar ${regiao(RG.ativo)} como minha regional padrão`] : null, padrao ? ["__remover", `Tirar a regional padrão (${regiao(padrao)})`] : null].filter(Boolean);
  if (prefs.length) sReg.append(el("optgroup", { label: "Neste navegador" }, ...prefs.map(([v, t]) => el("option", { value: v }, t))));
  sReg.dispatchEvent(new Event("medir"));
  // Canal (canal, formato, UF, região metropolitana da regional): vem do export de abertura, por marca × categoria. Vale em Regionais e Concorrência; na aba Itens os números vêm da base de itens por submercado.
  // A soma só faz sentido dentro de um grupo e sem sobreposição (ex.: BA está dentro de BA + SE): ao marcar, saem os de outro grupo e os que se sobrepõem.
  const AB = B.ab, paiCanal = est.aba === "regional" ? est.regAba : abaComCanal() ? est.f.mercado : null;
  const subs = AB && paiCanal ? Object.entries(AB.mercados).filter(([, m]) => m.pai === paiCanal) : [];
  est.f.canal = est.f.canal.filter(n => !AB || !paiCanal || AB.mercados[n]?.pai === paiCanal);
  const mudarCanal = v => {
    const antes = new Set(est.f.canal), novos = v.filter(n => !antes.has(n));
    let fica = v.filter(n => antes.has(n));
    for (const n of novos) { const m = AB.mercados[n]; fica = fica.filter(x => AB.mercados[x].grupo === m.grupo && !sobrepoe(AB.mercados[x].rot, m.rot)); fica.push(n); }
    if (est.aba === "regional" && est.f.mercado === "T.BR" && fica.length) est.f.mercado = est.regAba; // canal escolhido em Regionais: a regional da tela passa a ser o filtro (segue para as outras abas)
    est.f.canal = fica; est.ui.de = ""; gravarHash(); if (fica.length !== v.length) montarFiltros(); render();
  };
  const fCanal = subs.length
    ? multi("f-canal", "Canal", Object.entries(AB.grupos).map(([g, rot]) => ({ nome: rot, soRotulo: true, itens: subs.filter(([, m]) => m.grupo === g).map(([n, m]) => [n, m.rot]) })).filter(g => g.itens.length), est.f.canal, mudarCanal)
    : el("div", { class: "campo inativo", title: "O filtro de canal vale nas abas Regionais, Concorrência (com uma regional escolhida) e Itens." }, el("span", { class: "rot" }, "Canal"), el("div", { class: "falso" }, !AB ? "sem dado de canal" : est.aba === "concorrencia" ? "escolha uma regional" : "em Regionais, Concorrência e Itens"));
  const item = el("input", { id: "f-item", type: "search", placeholder: "buscar item", value: est.f.item });
  // o temporizador é do módulo: se os filtros forem remontados antes dos 300 ms (clique numa regional, Limpar filtros), ele é cancelado
  item.addEventListener("input", () => { clearTimeout(tItem); tItem = setTimeout(() => mudar("item", item.value), 300); });
  const limpar = el("button", { type: "button", class: "limpar", title: "Volta todos os filtros ao padrão, inclusive a regional (Brasil)" }, "Limpar filtros");
  limpar.addEventListener("click", () => { est.f = { ...PADRAO_F, meses: [], seg: [], marca: [], emb: [], canal: [] }; est.ui.de = ""; maisFiltros = false; /* limpar volta tudo ao padrão, inclusive a regional (Brasil) */ gravarHash(); montarFiltros(); render(); });
  const fMarca =
    multi("f-marca", "Fabricante / marca", fabs.map(f => ({
      nome: f, itens: [...B.marcaFab].filter(([, fb]) => fb === f).map(([m]) => [m, m]).sort((a, b) => a[0].localeCompare(b[0])),
    })), est.f.marca, v => mudar("marca", v));
  const avancados = [
    multi("f-emb", "Embalagem", [{ itens: [...D.emb].sort((a, b) => parseFloat(a) - parseFloat(b)).map(e => [e, e]) }], est.f.emb, v => mudar("emb", v), "Todas", n => `${n} selecionadas`),
    el("label", { for: "f-item" }, el("span", { class: "rot" }, "Item"), item),
  ];
  const nAtivos = (est.f.emb.length ? 1 : 0) + (est.f.item ? 1 : 0);
  if (nAtivos) maisFiltros = true;
  const mais = el("button", { type: "button", class: "mais", "aria-expanded": String(maisFiltros) }, maisFiltros ? "Menos filtros" : `Mais filtros${nAtivos ? ` (${nAtivos})` : ""}`);
  mais.addEventListener("click", () => { maisFiltros = !maisFiltros; montarFiltros(); });
  // celular: uma linha só com o recorte em uso; o toque abre os campos. No desktop essa linha não aparece.
  const alternar = el("button", { type: "button", class: "alternar", "aria-expanded": String(filtrosAbertos) }, el("b", {}, "Filtros"), el("span", {}, resumoFiltros()));
  alternar.addEventListener("click", () => {
    filtrosAbertos = !filtrosAbertos; box.classList.toggle("fechado", !filtrosAbertos); alternar.setAttribute("aria-expanded", String(filtrosAbertos));
    // aberta, a faixa deixa de ficar presa e volta ao lugar dela no alto da página: com a página rolada, leva o usuário até os campos
    const topoBaixo = document.querySelector(".topo")?.getBoundingClientRect().bottom ?? 0, r = box.getBoundingClientRect();
    if (filtrosAbertos && r.top < topoBaixo - 1) window.scrollTo({ top: Math.max(0, window.scrollY + r.top - topoBaixo) });
  });
  box.classList.toggle("fechado", !filtrosAbertos);
  box.replaceChildren(
    el("div", { class: "filtros-topo" }, alternar, botaoExportar()),
    fReg,
    multiMes("f-corte", "Mês", periodos, est.f.meses.length > 1 ? est.f.meses : [est.f.corte || periodos[0]], mudarMeses),
    select("f-modo", "Período", [...MODOS, ...(est.f.modo === "Meses" ? ["Meses"] : [])].map(m => [m, ROT_MODO[m]]), est.f.modo,
      v => { if (est.f.modo === "Meses") est.f.meses = []; est.f.modo = v; est.ui.de = ""; montarFiltros(); gravarHash(); render(); }),
    multi("f-seg", "Categoria", [{ itens: D.seg.map(s => [s, nomeSeg(s)]) }], est.f.seg, v => mudar("seg", v), "Todas", n => `${n} selecionadas`),
    fMarca,
    // Canal: na linha principal só onde vale (há recortes para escolher); nas outras abas fica em "Mais filtros", inativo
    ...(subs.length ? [fCanal] : []),
    ...(maisFiltros ? [...(subs.length ? [] : [fCanal]), ...avancados] : []),
    mais, limpar, botaoExportar(),
  );
}
const maiuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
// período em leitura por extenso ("Jan–nov 2026 vs. jan–nov 2025"): vai no rodapé desde 22/12/2026 (antes ficava no cabeçalho)
function textoPeriodo() {
  const c = contexto(B, est.f);
  return `${maiuscula(periodoLongo(c.meses))}${c.temLY ? ` vs. ${periodoLongo(c.mesesLY)}` : ""}`;
}

// Exportar: no desktop fica no fim da linha de filtros; no celular, ao lado do botão "Filtros" (o estilo mostra um ou outro)
function botaoExportar() {
  const b = el("button", { type: "button", class: "exportar", title: "Baixar gráficos e tabelas desta aba em PowerPoint (editável) ou PDF" }, "Exportar");
  b.addEventListener("click", abrirExportar);
  return b;
}
// Regional: primeiro campo dos filtros (21/12/2026; antes era uma faixa de botões). O navegador lembra a escolha.
// Na aba Regionais não existe leitura de Brasil: a opção fica desativada e vale a última regional usada (est.regAba).
function regionais() {
  const mercados = ["T.BR", ...REGIOES.filter(r => B.dims.mercado.includes(r))];
  const regs = mercados.filter(m => m !== "T.BR");
  if (regs.includes(est.f.mercado)) est.regAba = est.f.mercado;
  else if (!regs.includes(est.regAba)) est.regAba = regiaoPadrao() ?? regs[0];
  const soRegionais = est.aba === "regional" && regs.length > 0;
  return { mercados, soRegionais, ativo: soRegionais ? est.regAba : est.f.mercado };
}

// Filtro ativo que, por natureza do dado, não vale para algum bloco da aba: avisa no topo, em vez de deixar o número parecer filtrado.
function avisoFiltros() {
  const f = est.f, a = est.aba, linhas = [];
  if (f.emb.length) linhas.push(["Embalagem", `mercado, share e preço consideram só ${f.emb.join(", ")} (share dentro dessas embalagens). Distribuição (DN/DP)${a === "regional" ? ", abertura da regional e recorte de canal" : ""} não têm abertura por embalagem e seguem com todas.`]);
  if (f.item.trim() && a !== "itens") linhas.push(["Item", a === "categorias" || a === "concorrencia" || a === "marketing" ? "a busca por item não se aplica nesta aba; use a aba Itens."
    : "a busca restringe só os números da marca (caixas e tabelas); mercado, share por marca e distribuição seguem com a categoria inteira."]);
  if (f.marca.length && a === "concorrencia") linhas.push(["Fabricante / marca", "não se aplica nesta aba: ela sempre compara Friboi com os concorrentes."]);
  if (a === "regional" && f.mercado === "T.BR" && est.regAba) linhas.push(["Regional", `esta aba não tem leitura de Brasil: está mostrando ${regiao(est.regAba)}${est.regAba === regiaoPadrao() ? " (sua regional padrão)" : ""}. O filtro continua em Brasil nas outras abas; escolha a regional no campo Regional para levá-la junto.`]);
  if (f.modo !== "YTD" && a !== "itens") linhas.push(["Período", "gráficos mês a mês mostram sempre 13 meses até o mês escolhido; gráficos de 3 anos com \"YTD\" no título são sempre acumulado do ano."]);
  // período que começa antes do primeiro mês da base: os totais somam só os meses que existem
  const c = contexto(B, f), faltam = c.meses.filter(p => !B.idx.periodo.has(p));
  if (faltam.length) linhas.unshift(["Período incompleto", `a base começa em ${mes(B.dims.periodo[0])}; ${faltam.length === 1 ? "falta 1 mês" : `faltam ${faltam.length} meses`} do período escolhido (${ROT_MODO[f.modo].toLowerCase()} até ${mes(c.corte)}). Os números somam só os meses disponíveis.`]);
  if (!linhas.length) return null;
  return el("div", { class: "aviso aviso-filtros" }, el("b", {}, "Como os filtros valem aqui"), el("ul", {}, ...linhas.map(([k, t]) => el("li", {}, el("b", {}, k + ": "), t))));
}

// Filtro fora do padrão fica em destaque (borda e fundo azul-claros) e o botão "Limpar filtros" ganha cor.
function marcarAtivos() {
  const f = est.f, ult = B.dims.periodo.at(-1);
  const ativo = { "f-reg": f.mercado !== "T.BR", "f-corte": f.meses.length > 1 || (!!f.corte && f.corte !== ult), "f-modo": f.modo !== PADRAO_F.modo, "f-seg": f.seg.length > 0, "f-marca": f.marca.length > 0,
    "f-canal": f.canal.length > 0, "f-emb": f.emb.length > 0, "f-item": !!f.item.trim() };
  for (const [id, on] of Object.entries(ativo)) document.getElementById(id)?.closest("#filtros > label, #filtros > .campo")?.classList.toggle("ativo", on);
  document.querySelector("#filtros button.limpar")?.classList.toggle("ativo", Object.values(ativo).some(Boolean));
}

function montarRodape() {
  const corte = B ? mes(B.meta.corte) : "—";
  let per = ""; try { if (B) per = textoPeriodo() + " · "; } catch { /* sem base ainda: rodapé só com a fonte */ }
  document.getElementById("rodape").textContent = `${per}Fonte: NielsenIQ RMS, AS Mod + C&C · corte ${corte} · uso interno JBS — confidencial`;
}

function render() {
  montarAbas();
  const raiz = document.getElementById("conteudo");
  raiz.querySelectorAll("[_echarts_instance_]").forEach(n => echarts.getInstanceByDom(n)?.dispose());
  const aba = ABAS.find(a => a.id === est.aba);
  if (!B) return;
  const sReg = document.getElementById("f-reg");
  if (sReg) { sReg.value = regionais().ativo; sReg.dispatchEvent(new Event("medir")); }
  marcarAtivos();
  const resumo = document.querySelector("#filtros .alternar span");
  if (resumo) resumo.textContent = resumoFiltros();
  montarRodape(); // o período em leitura muda com os filtros
  const avisar = () => { const a = avisoFiltros(); if (a) raiz.prepend(a); };
  aba.render(raiz, B, est, mudancas => { Object.assign(est.ui, mudancas); gravarHash(); render(); },
    // setF: muda filtros; com { aba } também troca de aba, empilhando no histórico para o botão Voltar do navegador devolver o recorte anterior
    ({ aba: destino, de, ui, ...mudancas }) => {
      if (destino && !ABAS.some(a => a.id === destino)) destino = null; // aba que não existe (link montado à mão) não troca de tela
      if (destino) { gravarHash(); est.ui.de = de ?? ""; est.aba = destino; est.podeVoltar = true; }
      else if (Object.keys(mudancas).length) est.ui.de = "";
      if (ui) Object.assign(est.ui, ui);
      Object.assign(est.f, mudancas); gravarHash(!!destino); montarFiltros(); render(); window.scrollTo({ top: 0 });
    });
  avisar();
}

/** Tela de senha: devolve a senha digitada (nunca guardada; só a chave derivada, se pedido). */
function pedirSenha(erro) {
  return new Promise(resolve => {
    const login = el("input", { id: "login", type: "text", autocomplete: "username", autocapitalize: "none", spellcheck: "false", required: "" });
    const senha = el("input", { id: "senha", type: "password", autocomplete: "current-password", required: "" });
    const lembrar = el("input", { id: "lembrar", type: "checkbox" });
    const msg = el("p", { class: "erro", role: "alert" }, erro);
    const botao = el("button", { type: "submit" }, "Entrar");
    const form = el("form", { class: "cartao login" },
      el("h2", {}, "Acesso restrito"),
      el("label", { for: "login" }, "Login", login),
      el("label", { for: "senha" }, "Senha", senha),
      el("label", { class: "chk", for: "lembrar" }, lembrar, "Lembrar neste computador"),
      msg, botao);
    form.addEventListener("submit", ev => {
      ev.preventDefault();
      botao.disabled = true; botao.textContent = "Abrindo…"; msg.textContent = "";
      resolve({ login: login.value, senha: senha.value, lembrar: lembrar.checked });
    });
    // o passo "montando o login" é pintado antes de o formulário entrar: se o navegador travar ao receber o formulário, é o que fica na tela
    etapa("montando o login");
    setTimeout(() => {
    document.getElementById("conteudo").replaceChildren(form);
    etapa("login na tela");
    setTimeout(() => tentar("conferir login", () => {
      if (!form.isConnected) return;
      const r = form.getBoundingClientRect(), cs = getComputedStyle(form), rs = senha.getBoundingClientRect();
      const visto = r.width > 100 && r.height > 100 && cs.display !== "none" && cs.visibility !== "hidden" && +cs.opacity > 0.5 && rs.height > 10;
      etapa(`login ${visto ? "visível" : "ESCONDIDO"} ${Math.round(r.width)}x${Math.round(r.height)} ${cs.display} ${cs.visibility} op=${cs.opacity}`);
      if (!visto) window.__falha?.("a tela de login foi montada, mas o navegador não a mostra (bloqueador ou extensão?)", true);
    }), 1200);
    // foco automático só com teclado físico: no celular não abre o teclado e só aciona o preenchimento automático do navegador
    if (!window.matchMedia?.("(pointer: coarse)").matches) tentar("foco no login", () => login.focus());
    }, erro ? 0 : 40);
  });
}

// rastro da abertura (site/index.html mostra onde parou, se parar) e passo que pode falhar sem impedir o login
const etapa = t => { try { window.__etapa?.(t); } catch { /* sem rastro: segue */ } };
const tentar = (nome, fn) => { try { fn(); } catch (e) { console.error(e); etapa(`${nome} falhou: ${e?.message ?? e}`); } };
async function iniciar() {
  etapa("iniciar");
  tentar("ler endereço", lerHash);
  tentar("abas", montarAbas);
  tentar("rodapé", montarRodape);
  etapa("pedindo a chave");
  const raiz = document.getElementById("conteudo");
  // "abrindo" = cartão de espera; a página (index.html) escreve embaixo dele o passo em que a abertura está, se demorar
  const espera = texto => el("div", { class: "cartao vazio", id: "abrindo" }, texto, el("small", { id: "passo", style: "display:block;margin-top:6px;opacity:.55;font-size:11px" }));
  if (!document.getElementById("abrindo")) raiz.replaceChildren(espera("Carregando…"));
  let r;
  try {
    r = await carregar(pedirSenha, () => raiz.replaceChildren(espera("Abrindo dados…")));
  } catch (e) {
    const local = ["localhost", "127.0.0.1"].includes(location.hostname);
    raiz.replaceChildren(el("div", { class: "cartao vazio" },
      local ? "Dados não encontrados. Localmente: rode scripts/preparar_dados.py e depois scripts/servir_local.py. "
        : "Não foi possível abrir os dados. Se o painel acabou de ser atualizado, aguarde alguns minutos e recarregue a página. ", el("br"), el("small", {}, String(e.message))));
    return;
  }
  B = r.B;
  document.body.classList.remove("fora"); // abas e rodapé só aparecem com o painel aberto
  sanear();
  if (ABERTO_SEM_LINK && regiaoPadrao()) est.f.mercado = regiaoPadrao();
  const acoes = document.getElementById("topo-acoes") ?? document.querySelector(".topo");
  if (r.cifrado) {
    const bSair = el("button", { type: "button", class: "sair", title: "Apaga a chave guardada neste navegador" }, "Sair");
    bSair.addEventListener("click", () => { sair(); location.reload(); });
    acoes.append(bSair);
  }
  montarFiltros(); // define a regional da aba Regionais antes de gravar a URL
  gravarHash();
  montarRodape();
  render();
  // os gráficos são desenhados em canvas e não se redesenham sozinhos: se a fonte do painel ainda estiver chegando, redesenha uma vez quando ela chegar
  try { if (document.fonts && !document.fonts.check('14px "DM Sans"')) document.fonts.load('14px "DM Sans"').then(() => { montarFiltros(); render(); }, () => {}); } catch { /* sem a API de fontes: fica a fonte do sistema */ }
}

const aoNavegar = () => { lerHash(); montarFiltros(); render(); };
window.addEventListener("hashchange", aoNavegar); // voltar/avançar do navegador e link colado (pushState/replaceState não disparam)
let tm, largura = window.innerWidth;
window.addEventListener("resize", () => {
  if (window.innerWidth === largura) return; // no celular, teclado e barra de endereço mudam só a altura: não redesenha (apagaria o que está sendo digitado)
  largura = window.innerWidth;
  clearTimeout(tm);
  tm = setTimeout(() => { if (B) render(); }, 200); // redesenha: há gráficos que escolhem rótulos e folgas pela largura
});
document.addEventListener("click", ev => {
  for (const d of document.querySelectorAll("details.multi[open]")) if (!d.contains(ev.target)) d.open = false;
});
// Filtros presos no topo ao rolar, em versão compacta. Liga e desliga em alturas diferentes para não piscar no limite,
// e a margem de baixo compensa a altura que a faixa perde ao compactar (o conteúdo não pula).
const faixaF = document.getElementById("filtros");
window.addEventListener("scroll", () => {
  const preso = faixaF.classList.contains("preso"), y = window.scrollY;
  if (preso ? y >= 40 : y <= 130) return;
  const antes = faixaF.offsetHeight;
  faixaF.style.marginBottom = "";
  faixaF.classList.toggle("preso", !preso);
  if (!preso) faixaF.style.marginBottom = Math.max(0, antes - faixaF.offsetHeight) + "px";
}, { passive: true });
vigiarRolagem(document.getElementById("conteudo"));
iniciar();
