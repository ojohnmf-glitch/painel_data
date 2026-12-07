// Aba 8 — Sobre os dados (doc 02 §8), gerada a partir do meta.json.
import * as fmt from "../formato.js";
import { h, cartao } from "../ui.js";

export function renderSobre(raiz, B) {
  const m = B.meta;
  const lista = itens => h("ul", { class: "lista" }, ...itens.map(i => h("li", {}, i)));
  const ex = m.exclusoes ?? { linhas: 0, kg: 0, por_motivo: {} };
  const cob = Object.values(m.cobertura_regional_pct ?? {});
  const dl = pares => h("dl", { class: "defs" }, ...pares.flatMap(([t, d]) => [h("dt", {}, t), h("dd", {}, d)]));
  raiz.replaceChildren(h("div", { class: "grade2" },
    cartao("Base", null, dl([
      ["Fonte", `${m.fonte} (Scantrack)`], ["Corte", fmt.mes(m.corte)], ["Atualizado em", m.atualizado_em.split("-").reverse().join("/")],
      ["Meses na base", `${m.periodos.length} (${fmt.mes(m.periodos[0])} a ${fmt.mes(m.periodos.at(-1))})`],
      ["Mercados", `T.BR + ${m.regioes_lidas.length} regionais: ${m.regioes_lidas.join(", ")}`],
      ["Itens", `${B.dims.item.length} (${m.itens_multi_upc} com mais de um UPC)`]])),
    cartao("Regras de tratamento", null, lista([
      `Fabricante Friboi = marcas ${(m.regras?.marcas_friboi ?? []).join(", ")}. Seara e Confiança não entram.`,
      `Excluídos: marca ${(m.regras?.marcas_excluidas ?? []).join(", ")} (private label); itens ${(m.regras?.itens_excluidos ?? []).join(" e ")}; linhas com KG vazio ou ≤ 0.`,
      `Nesta base saíram ${fmt.num(ex.linhas)} linhas (${fmt.t(ex.kg)}): ` + Object.entries(ex.por_motivo ?? {}).map(([k, v]) => `${k} ${fmt.num(v.linhas)} linhas / ${fmt.t(v.kg)}`).join("; ") + ".",
      "Preço = valor ÷ kg, sempre recalculado do agregado; em branco se o recorte tem menos de 1 t.",
      "Share = kg (ou valor) do recorte ÷ total da categoria no mesmo mercado, período e segmentos.",
      "YTD = janeiro até o mês de corte, comparado com o mesmo intervalo do ano anterior.",
      "DN e DP nunca se somam: por marca × segmento vêm do export Marca × Segmento; por item, o máximo entre os UPCs (≈ tendência, não nível exato).",
    ])),
    cartao("Avisos", null, lista([
      "T.BR inclui o Norte, que não é lido por região: a soma das 7 regionais é " + (cob.length ? `${fmt.num(Math.min(...cob), 0)}–${fmt.num(Math.max(...cob), 0)}%` : "≈ 83%") + " do T.BR. Pesos regionais usam a soma das 7 regionais.",
      "A NielsenIQ reprocessa meses anteriores: a cada atualização o histórico inteiro é substituído; números passados podem mudar levemente.",
      "Só o T.BR entra nos totais. Painéis que somam T.BR + regionais mostram cerca do dobro do volume.",
      "Preço, promoção, DP e DN são sinais associados ao volume; o dado não prova causa. Qualquer causa = [hipótese a validar com comercial/supply].",
      ...(m.avisos ?? []),
    ])),
    cartao("Glossário", null, dl([
      ["Share", "Participação do recorte no total da categoria (volume ou valor)."], ["pp", "Pontos percentuais: diferença entre dois shares."],
      ["DN", "Distribuição numérica: % das lojas que vendem o produto."], ["DP", "Distribuição ponderada: % do faturamento da categoria nas lojas que vendem o produto."],
      ["YTD", "Acumulado do ano até o mês de corte."], ["AA", "Mesmo período do ano anterior."],
      ["Índice de preço", "Preço de um ÷ preço da referência × 100. A referência (= 100) vem escrita na coluna: a média da categoria, o concorrente ou Friboi. Acima de 100 = mais caro por kg."]])),
    h("section", { class: "cartao bloco larga" }, h("header", {}, h("h2", {}, "Marcas por fabricante")),
      dl(Object.entries(m.marcas_por_fabricante ?? {}).map(([f, ms]) => [f, ms.join(", ")]))),
  ));
}
