// Esqueleto (fase 0): abas, barra de filtros e rodapé. Estado na URL (hash) para compartilhar a visão.
// Regra de negócio fica no Python; aqui só navegação e, nas próximas fases, agregação do que já veio tratado.

const ABAS = [
  { id: "overview", nome: "Overview" },
  { id: "categorias", nome: "Categorias" },
  { id: "regional", nome: "Regional" },
  { id: "concorrencia", nome: "Concorrência" },
  { id: "evolutivos", nome: "Evolutivos" },
  { id: "sobre", nome: "Sobre os dados" },
];
// Nordeste e Metas entram só quando existir a base (doc 02 §6 e §7).

const FILTROS = [
  { id: "mercado", rotulo: "Mercado", tipo: "select", opcoes: ["T.BR"], padrao: "T.BR" },
  { id: "corte", rotulo: "Mês de corte", tipo: "select", opcoes: [], padrao: "" },
  { id: "modo", rotulo: "Período", tipo: "select", opcoes: ["Mês", "YTD", "Últimos 3 meses", "12 meses móveis"], padrao: "YTD" },
  { id: "seg", rotulo: "Segmento", tipo: "select", opcoes: ["Todos", "Fiambre", "Salsicha", "Feijoada", "Carne", "Almôndegas"], padrao: "Todos" },
  { id: "fab", rotulo: "Fabricante / Marca", tipo: "select", opcoes: ["Todos"], padrao: "Todos" },
  { id: "emb", rotulo: "Embalagem", tipo: "select", opcoes: ["Todos"], padrao: "Todos" },
  { id: "item", rotulo: "Item", tipo: "texto", padrao: "" },
  { id: "medida", rotulo: "Medida", tipo: "select", opcoes: ["Volume (t)", "Valor (R$)"], padrao: "Volume (t)" },
];

const estado = { aba: "overview", filtros: {} };

function lerHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  estado.aba = ABAS.some(a => a.id === p.get("aba")) ? p.get("aba") : "overview";
  for (const f of FILTROS) estado.filtros[f.id] = p.get(f.id) ?? f.padrao;
}

function gravarHash() {
  const p = new URLSearchParams({ aba: estado.aba });
  for (const f of FILTROS) if (estado.filtros[f.id] !== f.padrao) p.set(f.id, estado.filtros[f.id]);
  history.replaceState(null, "", "#" + p.toString());
}

function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...filhos);
  return n;
}

function montarAbas() {
  const nav = document.getElementById("abas");
  nav.replaceChildren(...ABAS.map(a => {
    const link = el("a", { href: "#aba=" + a.id }, a.nome);
    if (a.id === estado.aba) link.setAttribute("aria-current", "page");
    link.addEventListener("click", ev => { ev.preventDefault(); estado.aba = a.id; gravarHash(); render(); });
    return link;
  }));
}

function montarFiltros() {
  const box = document.getElementById("filtros");
  const campos = FILTROS.map(f => {
    let ctrl;
    if (f.tipo === "select") {
      ctrl = el("select", { id: "f-" + f.id });
      const opcoes = f.opcoes.length ? f.opcoes : ["—"];
      ctrl.append(...opcoes.map(o => el("option", { value: o }, o)));
      ctrl.disabled = !f.opcoes.length;
    } else {
      ctrl = el("input", { id: "f-" + f.id, type: "search", placeholder: "buscar item" });
    }
    ctrl.value = estado.filtros[f.id] || ctrl.value;
    ctrl.addEventListener("change", () => { estado.filtros[f.id] = ctrl.value; gravarHash(); render(); });
    return el("label", { for: "f-" + f.id }, f.rotulo, ctrl);
  });
  const limpar = el("button", { type: "button" }, "Limpar filtros");
  limpar.addEventListener("click", () => {
    for (const f of FILTROS) estado.filtros[f.id] = f.padrao;
    gravarHash(); montarFiltros(); render();
  });
  box.replaceChildren(...campos, limpar);
}

function montarRodape(corte = "—") {
  document.getElementById("rodape").textContent =
    `Fonte: NielsenIQ RMS, AS Mod + C&C · corte ${corte} · uso interno JBS — confidencial`;
}

function render() {
  montarAbas();
  const aba = ABAS.find(a => a.id === estado.aba);
  document.getElementById("conteudo").replaceChildren(
    el("div", { class: "cartao vazio" }, `${aba.nome}: sem dados carregados (esqueleto da fase 0).`)
  );
}

lerHash();
gravarHash();
montarFiltros();
montarRodape();
render();
window.addEventListener("hashchange", () => { lerHash(); montarFiltros(); render(); });
console.info("Painel: esqueleto carregado; ECharts", typeof echarts !== "undefined" ? echarts.version : "AUSENTE");
