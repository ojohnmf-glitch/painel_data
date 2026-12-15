// Bloco Evolutivo (doc 02 §5), mostrado dentro da aba Categorias: série longa com o ano anterior sobreposto.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { COR, corMarca } from "../cores.js";
import { h, seletor, cartao, div } from "../ui.js";
import { linhas } from "../graficos.js";

const METRICAS = { nivel: "Nível (volume ou valor)", share: "Share", preco: "Preço R$/kg", promo: "% volume em promoção" };

/** Devolve { secao, desenhar }: anexar a seção ao DOM e só então chamar desenhar(). */
export function blocoEvolutivo(B, f, ui, setUI, rotulo = "", marcasOp = null, marcaSel = "") {
  const c = M.contexto(B, f);
  const m = METRICAS[ui.evm] ? ui.evm : "nivel";
  const campo = c.campo;
  const periodos = B.dims.periodo;
  const chave = r => periodos[B.periodo[r]];
  // o gráfico começa no primeiro mês que tem o mesmo mês do ano anterior na base (o ano mais antigo entra só como comparação)
  const comBase = periodos.filter(p => B.idx.periodo.has(M.anoAnt(p))), eixo = comBase.length ? comBase : periodos;
  const foco = M.agregar(B, { ...c.foco, meses: periodos }, chave), cat = M.agregar(B, { ...c.cat, meses: periodos }, chave);
  const valor = p => {
    const a = foco.get(p);
    if (!a || a.kg <= 0) return null;
    if (m === "share") return M.razao(a[campo], M.total(cat, p)[campo]);
    if (m === "preco") return a.kg >= 1000 ? a.val / a.kg : null;
    if (m === "promo") return (a.kgp / a.kg) * 100;
    return campo === "val" ? a.val / 1e6 : a.kg / 1000;
  };
  const unidade = m === "share" ? `share ${campo === "val" ? "valor" : "volume"} (%)` : m === "preco" ? "R$/kg" : m === "promo" ? "% do volume" : campo === "val" ? "R$ mi" : "t";
  const serie = eixo.map(valor), topo = Math.max(0, ...serie.filter(v => v != null));
  // série pequena (regional ou categoria menor): sem casa decimal o eixo repetiria o mesmo número
  const casas = m === "preco" ? 2 : m === "nivel" && campo === "kg" && topo >= 20 ? 0 : 1;
  const g = div("grafico g-alta2");
  const secao = h("section", { class: "cartao bloco larga" },
    h("header", {}, h("h2", {}, `Série longa — ${c.focoNome}${rotulo ? " em " + rotulo : ""}`), h("span", { class: "sub" }, `${fmt.regiao(c.mercado)} · ${unidade} · ${fmt.mes(eixo[0])}–${fmt.mes(eixo.at(-1))}`),
      ...(marcasOp ? [h("span", { class: "rot-sel" }, "Ver"), seletor(marcasOp, marcaSel, v => setUI({ evb: v }), "Marca")] : []),
      seletor(METRICAS, m, v => setUI({ evm: v }), "Métrica")),
    g,
    null);
  const desenhar = () => linhas(g, eixo.map(fmt.mes), [
    { nome: "Ano passado (mesmo mês)", cor: COR.anoAnt, tracejado: true, largura: 1.5, semPontos: true, dados: eixo.map(p => valor(M.anoAnt(p))) },
    { nome: `Performance ${c.focoNome}`, cor: marcaSel ? corMarca(marcaSel) : COR.friboi, largura: 3, area: true, dados: serie },
  ], v => fmt.num(v, casas), { un: m === "share" || m === "promo" ? "%" : " " + unidade, unEixo: m === "share" || m === "promo" ? "%" : "", zoom: true, png: `evolutivo_${c.focoNome}_${m}`.toLowerCase(), zero: m === "nivel" });
  return { secao, desenhar };
}
