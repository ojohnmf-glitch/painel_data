// Componentes de tela compartilhados entre as abas.
export const h = (tag, attrs = {}, ...filhos) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  n.append(...filhos.flat().filter(x => x != null));
  return n;
};
export const seletor = (opcoes, valor, aoMudar, rotulo) => {
  const s = h("select", { "aria-label": rotulo }, ...Object.entries(opcoes).map(([k, v]) => h("option", { value: k }, v)));
  s.value = valor;
  s.addEventListener("change", () => aoMudar(s.value));
  return s;
};
export const botoes = (opcoes, valor, aoMudar) => h("div", { class: "botoes" }, ...Object.entries(opcoes).map(([k, v]) => {
  const b = h("button", { type: "button", "aria-pressed": String(valor === k) }, v);
  b.addEventListener("click", () => aoMudar(k));
  return b;
}));
export const grafico = (el, opcao) => {
  const ch = echarts.getInstanceByDom(el) || echarts.init(el, null, { renderer: "canvas" });
  ch.setOption({ animation: false, textStyle: { fontFamily: "Segoe UI, system-ui, sans-serif" }, ...opcao }, true);
  return ch;
};
export const cartao = (titulo, sub, ...corpo) =>
  h("section", { class: "cartao bloco" }, h("header", {}, h("h2", {}, titulo), sub ? h("span", { class: "sub" }, sub) : null), ...corpo);
export const div = (cls, estilo) => { const d = h("div", { class: cls }); if (estilo) d.style.cssText = estilo; return d; };
export const vazio = txt => h("div", { class: "cartao vazio" }, txt);
