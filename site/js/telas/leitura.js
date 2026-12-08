// "Leitura rápida" da Visão geral: as perguntas do gerente comercial (onde cresço, onde caio, que item olhar, como está a distribuição)
// respondidas com fatos da base. Cada linha leva ao detalhe. Não afirma causa.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { h } from "../ui.js";
import { listaItens, LEITURA_ITEM } from "./itens.js";

const N = 3;

export function blocoLeitura(B, c, est, setF, ordemSeg) {
  if (!c.temLY) return null;
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s, cap = s => s[0] + s.slice(1).toLowerCase();
  const onde = fmt.regiao(c.mercado), per = fmt.rotPeriodo(est.f.modo, c.meses), perLY = fmt.periodo(c.mesesLY);
  const campo = c.campo, LY = G => ({ ...G, meses: c.mesesLY });
  const cats = ordemSeg.filter(s => B.dims.seg.includes(s) && (!c.segs || c.segs.has(s)));
  const porSeg = (r, i) => B.dims.seg[B.itemSeg[i]], porMS = (r, i) => `${B.dims.marca[B.itemMarca[i]]}|${porSeg(r, i)}`;

  // ---------- marca × categoria: onde cresce e onde cai ----------
  const a1 = M.agregar(B, c.foco, porMS), a0 = M.agregar(B, LY(c.foco), porMS), k1 = M.agregar(B, c.cat, porSeg), k0 = M.agregar(B, LY(c.cat), porSeg);
  const mc = [...new Set([...a1.keys(), ...a0.keys()])].map(k => {
    const [m, s] = k.split("|"), v1 = a1.get(k)?.[campo] ?? 0, v0 = a0.get(k)?.[campo] ?? 0;
    const sh1 = M.razao(v1, k1.get(s)?.[campo] ?? 0), sh0 = M.razao(v0, k0.get(s)?.[campo] ?? 0);
    return { m, s, v1, v0, d: v1 - v0, dv: M.varP(v1, v0), sh1, dsh: sh1 != null && sh0 != null ? sh1 - sh0 : null };
  });
  // variação menor que 0,1% do total do foco não entra na leitura (ruído)
  const piso = mc.reduce((s, x) => s + x.v1, 0) * 0.001;
  const sobe = mc.filter(x => x.d > piso).sort((x, y) => y.d - x.d).slice(0, N), cai = mc.filter(x => x.d < -piso).sort((x, y) => x.d - y.d).slice(0, N);

  const linha = (nome, chipTxt, d, detalhe, ir, dica) => {
    const b = h("button", { type: "button", class: "lr-linha", title: dica ?? null },
      h("span", { class: "lr-nome" }, nome), h("span", { class: "chip " + fmt.classeVar(d) }, chipTxt), h("small", {}, detalhe));
    b.addEventListener("click", ir);
    return b;
  };
  const linhaMC = x => linha(`${cap(x.m)} · ${nomeSeg(x.s)}`, fmt.deltaMedida(campo, x.d), x.d,
    `${x.dv == null ? "sem base" : fmt.varPct(x.dv)} · share ${fmt.pct(x.sh1)}${x.dsh == null ? "" : ` (${fmt.pp(x.dsh)})`}`,
    () => setF({ aba: "itens", de: "overview", seg: [x.s], marca: [x.m] }), `Abrir os SKUs de ${x.m} em ${nomeSeg(x.s)}`);

  // ---------- itens ----------
  const itens = (listaItens(B, c) ?? []).filter(x => x.d < 0).sort((x, y) => x.d - y.d);
  const irItens = () => setF({ aba: "itens", de: "overview", ui: { ito: "queda" } });

  // ---------- distribuição ponderada: marca × categoria, mês de corte contra o mesmo mês do ano anterior ----------
  const marcas = [...new Set(mc.filter(x => x.v1 > 0).map(x => x.m))];
  const dps = marcas.flatMap(m => cats.map(s => {
    const d1 = M.distMarca(B, c.mercado, c.corte, m, s)?.dp, d0 = M.distMarca(B, c.mercado, M.anoAnt(c.corte), m, s)?.dp;
    return d1 != null && d0 != null ? { m, s, d1, dd: Math.round(d1) - Math.round(d0) } : null;
  })).filter(Boolean);
  const dpCai = dps.filter(x => x.dd < 0).sort((x, y) => x.dd - y.dd), nLim = dps.filter(x => x.dd <= -M.LIM_DP).length;
  const mesA = fmt.mes(c.corte), mesL = fmt.mes(M.anoAnt(c.corte)), naRegiao = M.REGIOES.includes(c.mercado);

  const coluna = (cls, titulo, sub, linhas, vazio, rodape) => h("div", { class: "lr-col " + cls },
    h("h3", {}, titulo), h("div", { class: "sub" }, sub), ...(linhas.length ? linhas : [h("p", { class: "lr-vazio" }, vazio)]), rodape ?? null);
  const link = (txt, ir) => { const b = h("button", { type: "button", class: "lr-link" }, txt); b.addEventListener("click", ir); return b; };
  const un = campo === "val" ? "valor" : "volume";

  return h("section", { class: "cartao bloco leitura" },
    h("header", {}, h("h2", {}, `Leitura rápida — ${onde}`), h("span", { class: "sub" }, `${c.focoNome} · ${per} vs. ${perLY} · clique numa linha para abrir o detalhe`)),
    h("div", { class: "lr" },
      coluna("sobe", "Onde cresce", `marca × categoria · maior alta de ${un}`, sobe.map(linhaMC), "Nenhuma marca × categoria em alta no recorte."),
      coluna("desce", "Onde cai", `marca × categoria · maior queda de ${un}`, cai.map(linhaMC), "Nenhuma marca × categoria em queda no recorte."),
      coluna("desce", "Itens que pedem atenção", "SKUs com maior queda de volume", itens.slice(0, N).map(x =>
        linha(x.nome.replace(/ LATA/, ""), fmt.deltaMedida("kg", x.d), x.d, `${x.dv == null ? "sem base" : fmt.varPct(x.dv)} · ${LEITURA_ITEM(x.diag).desc}`, irItens, `${x.nome} · ${nomeSeg(x.seg)}`)),
        "Nenhum SKU em queda no recorte.", link(`Ver os ${itens.length} itens em queda →`, irItens)),
      coluna("neutro", "Distribuição (DP)", `marca × categoria · ${mesA} vs ${mesL} · em pontos`, dpCai.slice(0, N).map(x =>
        linha(`${cap(x.m)} · ${nomeSeg(x.s)}`, `${fmt.sinal(x.dd, 0)} ${Math.abs(x.dd) === 1 ? "ponto" : "pontos"}`, x.dd, `DP ${fmt.num(x.d1, 0)} em ${mesA}`,
          () => setF({ aba: "categorias", ui: { cat: x.s } }), `Abrir ${nomeSeg(x.s)} e ver o DP mês a mês`)),
        dps.length ? "Nenhuma marca × categoria com DP em queda." : "Sem DP por marca neste recorte.",
        h("p", { class: "lr-pe" }, dps.length ? `${nLim} de ${dps.length} combinações com queda de ${M.LIM_DP} pontos ou mais. ` : "",
          naRegiao ? link("Ver DP e DN da regional →", () => setF({ aba: "regional" })) : null))),
    h("p", { class: "nota" }, "Fatos da base, ordenados pelo tamanho da variação. O dado mostra o que aconteceu, não o porquê: qualquer causa = [hipótese a validar com comercial/supply]. DP não se soma entre marcas nem entre categorias."));
}
