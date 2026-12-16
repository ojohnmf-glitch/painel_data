// Primeira coluna fixa nas tabelas que rolam de lado (celular e tablet): marca a caixa com .rola e guarda a largura da
// coluna em --col1. O estilo (.tabela-wrap.rola em style.css) só muda posição, fundo e sombra: não altera a largura da tabela.
export function marcarRolagem(raiz = document) {
  for (const w of raiz.querySelectorAll(".tabela-wrap")) {
    const t = w.querySelector("table");
    if (!t) continue;
    const rola = w.scrollWidth > w.clientWidth + 2;
    w.classList.toggle("rola", rola);
    if (rola) w.style.setProperty("--col1", (t.querySelector("tbody tr > :first-child:not([colspan])")?.offsetWidth ?? 0) + "px");
    else w.style.removeProperty("--col1");
  }
}

/** Refaz a marcação sempre que o conteúdo da aba muda (troca de aba, filtro, ordenação, busca). Mudança dentro de gráfico não conta. */
export function vigiarRolagem(raiz) {
  let q;
  const marcar = () => { cancelAnimationFrame(q); q = requestAnimationFrame(() => marcarRolagem(raiz)); };
  new MutationObserver(ms => { if (ms.some(m => !m.target.closest?.("[_echarts_instance_]"))) marcar(); }).observe(raiz, { childList: true, subtree: true });
  document.fonts?.ready.then(marcar);
  marcar();
}
