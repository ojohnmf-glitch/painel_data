// Seleção manual de séries dos gráficos (abas Regionais e Categorias): lista suspensa com caixas de marcar e caixa de marcar solta.
import { h } from "../ui.js";

export const N_MANUAL = 8; // seleção manual: até 8 séries por gráfico
const aberto = {}; // lista "Escolher…" aberta: continua aberta depois de marcar uma opção (a tela é redesenhada a cada escolha)
/** Lista suspensa para escolher séries à mão (mesmo componente dos blocos de share da Visão geral). grupos = [[título ou nulo, [nomes]]]. */
export function escolher(id, rotVazio, grupos, manual, cor, marcar, max = N_MANUAL) {
  const op = k => { const cb = h("input", { type: "checkbox" }); cb.checked = manual.includes(k); cb.disabled = !cb.checked && manual.length >= max; cb.addEventListener("change", () => marcar(k));
    const b = h("i", { class: "ponto" }); b.style.background = cor(k); return h("label", { class: "op" }, cb, b, k); };
  const d = h("details", { class: "cols escolher" }, h("summary", {}, manual.length ? `${manual.length} ${manual.length === 1 ? "escolhido" : "escolhidos"}` : rotVazio),
    h("div", { class: "painel" }, ...grupos.flatMap(([tit, ks]) => (ks.length ? [tit ? h("div", { class: "op rotulo" }, tit) : null, ...ks.map(op)] : [])), h("div", { class: "op rotulo" }, `até ${max} por vez`)));
  d.open = !!aberto[id];
  d.addEventListener("toggle", () => { aberto[id] = d.open; });
  return d;
}
export const alternar = (lista, k, max = N_MANUAL) => (lista.includes(k) ? lista.filter(x => x !== k) : [...lista, k].slice(0, max)).join(",");
/** Caixa de marcar solta (liga e desliga uma série ou uma referência do gráfico). */
export function marcarCx(rot, ligado, aoMudar, cor) {
  const cb = h("input", { type: "checkbox" }); cb.checked = ligado; cb.addEventListener("change", () => aoMudar(cb.checked));
  const p = cor ? h("i", { class: "ponto" }) : null; if (p) p.style.background = cor;
  return h("label", { class: "marcar" }, cb, p, rot);
}
/** Cabeçalho ordenável: clique ordena pela coluna; clique de novo inverte. */
export function cabOrd(cols, ord, dir, aoMudar) {
  return h("thead", {}, h("tr", {}, ...cols.map(col => {
    const ativo = ord === col.k;
    const th = h("th", { scope: "col", class: "ord" + (col.txt ? " txt" : ""), tabindex: "0", title: col.dica ?? null, "aria-sort": ativo ? (dir === "a" ? "ascending" : "descending") : null }, col.rot, ativo ? (dir === "a" ? "\u00a0▲" : "\u00a0▼") : "");
    const ir = () => aoMudar(col.k, ativo ? (dir === "a" ? "d" : "a") : col.txt ? "a" : "d");
    th.addEventListener("click", ir); th.addEventListener("keydown", ev => { if (ev.key === "Enter") ir(); });
    return th;
  })));
}
