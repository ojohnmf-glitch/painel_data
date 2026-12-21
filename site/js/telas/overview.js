// Aba inicial — Visão geral (doc 02 §1): cinco indicadores do foco, share por categoria, representatividade e crescimento das categorias,
// share por fabricante e por marca, matriz região × categoria e preço ponderado por categoria × marca. O "Detalhado" foi para a aba Marketing (22/12/2026).
import * as M from "../metricas.js";
import { h } from "../ui.js";
import { blocoShare, caixasShare } from "./shareTopo.js";
import { ORDEM_SEG } from "./categorias.js";
import { blocoVisaoMercado } from "./visaoMercado.js";
import { cartaoMatriz } from "./regional.js";

export function renderOverview(raiz, B, est, setUI, setF) {
  const c = M.contexto(B, est.f);
  if (M.total(M.agregar(B, c.cat)).kg <= 0) {
    raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem venda no recorte. Ajuste ou limpe os filtros."));
    return;
  }
  const topo = blocoShare(B, c, est, setUI);
  const merc = blocoVisaoMercado(B, c, est, ORDEM_SEG, setUI);
  raiz.replaceChildren(caixasShare(B, c, ORDEM_SEG, est.f.modo, setF), ...merc.els, ...topo.els,
    cartaoMatriz(B, c, est, setUI, setF, M.REGIOES.includes(est.f.mercado) ? est.f.mercado : null) ?? "", merc.preco);
  merc.desenhar();
  topo.desenhar();
}
