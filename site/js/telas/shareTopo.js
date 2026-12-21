// Topo da Visão geral: caixas de share do foco e os blocos de share por fabricante e por marca — barras empilhadas de 3 anos
// + linha mensal de 13 meses, em volume ou em valor conforme o botão do cartão (mesma visão do slide de share do check).
// Denominador = categoria no recorte de região e categoria; os blocos ignoram o filtro de marca.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corFab, corMarca, COR } from "../cores.js";
import { h, div, grafico, botoes, rec, recorteDe } from "../ui.js";
import { janela13 } from "./categorias.js";

const OUTROS = "OUTROS";
export const textoSobre = hex => { // texto escuro em cor clara (ex.: amarelo da Bordon)
  const n = parseInt(hex.slice(1), 16), l = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return l > 165 ? "#1D2433" : "#fff";
};

const MEDIDAS = { kg: "Volume", val: "Valor" };

export function blocoShare(B, c, est, setUI) {
  const G = { ...c.cat }; // categoria: sem filtro de marca e de item (embalagem filtrada vale para o mercado também)
  const anos = [-24, -12, 0].map(k => c.meses.map(p => M.deslocar(p, k))).filter((ms, k) => (k === 2 ? ms.some(p => B.idx.periodo.has(p)) : M.temTodos(B, ms))); // período atual incompleto soma os meses que existem, como as caixas do topo
  const rotAno = ms => (est.f.modo === "YTD" ? `YTD ${ms.at(-1).slice(2, 4)}` : c.meses.length > 1 ? `até ${fmt.mes(ms.at(-1))}` : fmt.mes(ms.at(-1)));
  const rotPer = est.f.modo === "YTD" ? "YTD" : fmt.rotPeriodo(est.f.modo, c.meses);
  const meses = janela13(B, c.corte);
  const porMes = r => B.dims.periodo[B.periodo[r]];
  const totMes = M.agregar(B, { ...G, meses }, porMes);
  const R = recorteDe(B, est.f);

  // um cartão = barras de 3 anos + linha mensal, na medida escolhida no botão Volume / Valor (uma escolha por cartão, guardada na URL)
  const montar = (rotulo, chave, nomes, cor, nLinhas, uiK) => {
    const medida = est.ui[uiK] === "val" ? "val" : "kg";
    const grupo = k => (nomes.includes(k) ? k : OUTROS);
    const ano = anos.map(ms => ({ ms, m: M.agregar(B, { ...G, meses: ms }, (r, i) => grupo(chave(r, i))), t: M.total(M.agregar(B, { ...G, meses: ms })) }));
    const mes = M.agregar(B, { ...G, meses }, (r, i) => `${porMes(r)}|${grupo(chave(r, i))}`);
    const series = [...nomes, OUTROS].filter(k => ano.some(x => x.m.get(k)?.kg > 0));
    const totMesDe = new Map(meses.map(p => [p, M.total(totMes, p)]));
    const sel = new Set((est.f.marca ?? []).map(m => grupo(rotulo === "Marca" ? m : B.marcaFab.get(m))).filter(k => k !== OUTROS)); // seleção do usuário: só destaca, o denominador é a categoria inteira
    const linhas = series.filter(k => k === OUTROS || nomes.indexOf(k) < nLinhas || sel.has(k));
    // quem compõe "Outros" no período atual, do maior para o menor
    const bruto = M.agregar(B, G, chave), fora = [...bruto].filter(([k, a]) => !nomes.includes(k) && a.kg > 0).sort((x, y) => y[1].kg - x[1].kg).map(x => x[0]);
    const txtFora = fora.length ? `Outros = ${fora.slice(0, 6).join(", ")}${fora.length > 6 ? ` e mais ${fora.length - 6}` : ""}` : null;
    const selFora = (est.f.marca ?? []).filter(m => rotulo === "Marca" && !nomes.includes(m));
    const lados = [{ campo: medida, rot: medida === "val" ? "valor" : "volume", gBar: div("grafico g-share"), gLin: div("grafico g-share") }];
    const legenda = h("div", { class: "leg" }, ...series.map(k => { const b = h("i"); b.style.background = cor(k); return h("span", {}, b, k); }),
      linhas.length < series.length ? h("small", {}, `linha mensal: ${linhas.filter(k => k !== OUTROS).length} maiores${linhas.includes(OUTROS) ? " e Outros" : ""}`) : null,
      txtFora ? h("small", { title: `Outros = ${fora.join(", ")}` }, txtFora) : null,
      sel.size ? h("small", {}, `em destaque: ${[...sel].join(", ")} · share sempre sobre a categoria inteira`) : null,
      selFora.length ? h("small", {}, `${selFora.join(", ")} está dentro de Outros`) : null);
    const el = h("section", { class: "cartao share-topo" },
      h("div", { class: "cab" }, h("h2", {}, `Share por ${rotulo} (%)`, rec(R.reg, R.seg)),
        h("div", { class: "medida" }, botoes(MEDIDAS, medida, v => setUI({ [uiK]: v }))),
        h("span", { class: "sub" }, `${fmt.regiao(c.mercado)} · participação na categoria`)),
      legenda,
      ...lados.flatMap(l => [
        h("div", { class: "bloco" }, h("header", {}, h("h2", {}, `Share ${l.rot} · ${rotPer}`)), l.gBar),
        h("div", { class: "bloco" }, h("header", {}, h("h2", {}, `Share ${l.rot} mensal (%)`), h("span", { class: "sub" }, `${meses.length} meses`)), l.gLin)]));
    const desenhar = () => {
      for (const { campo, gBar, gLin } of lados) {
        grafico(gBar, {
          grid: { left: 4, right: 4, top: 8, bottom: 24 },
          tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => fmt.pct(v) },
          xAxis: { type: "category", data: ano.map(x => rotAno(x.ms)), axisLabel: { fontSize: 12.5, fontWeight: 600, interval: 0 } },
          yAxis: { type: "value", show: false, max: 100 },
          series: series.map(k => ({
            name: k, type: "bar", stack: "s", barWidth: "78%", itemStyle: { color: cor(k), borderRadius: 0 },
            data: ano.map(x => { const v = M.razao(x.m.get(k)?.[campo] ?? 0, x.t[campo]); return { value: v, label: { fontSize: v < 6 ? 10.5 : 12.5 } }; }),
            label: { show: true, fontSize: 12.5, fontWeight: 600, color: textoSobre(cor(k)), formatter: p => (p.value >= 3 ? fmt.pct(p.value) : "") },
          })),
        });
        grafico(gLin, {
          grid: { left: 18, right: 20, top: 12, bottom: 24 },
          tooltip: { trigger: "axis", valueFormatter: v => (v == null ? "—" : fmt.pct(v)) },
          xAxis: { type: "category", data: meses.map(fmt.mes), boundaryGap: false, axisLabel: { fontSize: 12.5 } },
          yAxis: { type: "value", show: false, scale: true },
          series: linhas.map(k => ({
            name: k, type: "line", smooth: false, symbolSize: 4, z: sel.has(k) ? 5 : 2, lineStyle: { width: sel.has(k) ? 4.5 : 2.5, color: cor(k), opacity: sel.size && !sel.has(k) ? 0.3 : 1 }, itemStyle: { color: cor(k), opacity: sel.size && !sel.has(k) ? 0.35 : 1 },
            // mês em que a categoria vendeu e o grupo não: share 0 (linha contínua); mês sem venda da categoria: sem ponto
            data: meses.map(p => { const t = totMesDe.get(p)[campo]; return t > 0 ? M.razao(mes.get(`${p}|${k}`)?.[campo] ?? 0, t) : null; }),
            label: { show: true, position: "inside", fontSize: rotulo === "Fabricante" ? 13.5 : 12.5, fontWeight: 600, color: textoSobre(cor(k)), backgroundColor: cor(k), padding: [2, 3], borderRadius: 3, formatter: p => ((sel.size && !sel.has(k)) || p.value < 1 ? "" : fmt.num(p.value, 1)) },
            labelLayout: { hideOverlap: true },
          })),
        });
      }
    };
    return { el, desenhar };
  };

  const porFab = (r, i) => B.dims.fab[B.itemFab[i]], porMarca = (r, i) => B.dims.marca[B.itemMarca[i]];
  // Friboi e os 3 maiores concorrentes em volume no recorte (a lista não é fixa: muda de regional para regional); o resto vira Outros
  const porFabKg = [...M.agregar(B, G, porFab)].filter(([f, a]) => a.kg > 0 && f !== OUTROS).sort((a, b) => b[1].kg - a[1].kg).map(x => x[0]);
  const fabs = [...(porFabKg.includes("FRIBOI") ? ["FRIBOI"] : []), ...porFabKg.filter(f => f !== "FRIBOI").slice(0, 3)];
  const mdM = est.ui.shm === "val" ? "val" : "kg"; // as 7 maiores na medida do cartão (em valor a ordem pode mudar)
  const top = [...M.agregar(B, G, porMarca)].sort((a, b) => b[1][mdM] - a[1][mdM]).slice(0, 7).map(x => x[0]);
  const blocos = [montar("Fabricante", porFab, fabs, k => (k === OUTROS ? COR.neutro : corFab(k)), 4, "shf"),
    montar("Marca", porMarca, top, k => (k === OUTROS ? COR.neutro : corMarca(k)), 5, "shm")];
  return { els: blocos.map(b => b.el), desenhar: () => blocos.forEach(b => b.desenhar()) };
}

/** Caixas no topo da Visão geral: share volume e share valor do foco (nível e variação em p.p.) e share dentro de cada categoria. */
export function caixasShare(B, c, ordemSeg, modo, setF) {
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const tot = G => M.total(M.agregar(B, G));
  const per = fmt.rotPeriodo(modo, c.meses), perLY = fmt.periodo(c.mesesLY);
  const f1 = tot(c.foco), k1 = tot(c.cat);
  const f0 = c.temLY ? tot({ ...c.foco, meses: c.mesesLY }) : null, k0 = c.temLY ? tot({ ...c.cat, meses: c.mesesLY }) : null;
  const sh = (a, b, campo) => (a && b ? M.razao(a[campo], b[campo]) : null);
  const dif = (x, y) => (x != null && y != null ? x - y : null);
  const chip = d => (d == null ? h("span", { class: "chip" }, "sem base do ano anterior")
    : h("span", { class: "chip " + fmt.classeVar(d) }, fmt.ppt(d)));

  const grande = (rot, campo) => {
    const s1 = sh(f1, k1, campo), d = dif(s1, sh(f0, k0, campo));
    return h("div", { class: "tile" }, h("div", { class: "tile-rot" }, `${rot} ${c.focoNome}`, h("small", {}, per)),
      h("div", { class: "tile-linha" }, h("div", { class: "tile-num" }, fmt.pct(s1)), chip(d)));
  };
  // share dentro de cada categoria
  const porSeg = (r, i) => B.dims.seg[B.itemSeg[i]];
  const a = { f1: M.agregar(B, c.foco, porSeg), k1: M.agregar(B, c.cat, porSeg),
    f0: c.temLY ? M.agregar(B, { ...c.foco, meses: c.mesesLY }, porSeg) : new Map(), k0: c.temLY ? M.agregar(B, { ...c.cat, meses: c.mesesLY }, porSeg) : new Map() };
  const z = { kg: 0, val: 0 };
  const cats = ordemSeg.filter(s => (a.k1.get(s)?.kg ?? 0) > 0).map(s => {
    const vol = sh(a.f1.get(s) ?? z, a.k1.get(s), "kg");
    const dvol = c.temLY && a.k0.get(s) ? dif(vol, sh(a.f0.get(s) ?? z, a.k0.get(s), "kg")) : null;
    const cx = h("div", { class: "tile menor" + (setF ? " clicavel" : ""), ...(setF ? { role: "link", tabindex: "0" } : {}), title: `Variação do share dentro da categoria: mudança da participação de ${c.focoNome} em ${nomeSeg(s)}, em p.p. Não é a contribuição para o share total.${setF ? " Clique para abrir a categoria." : ""}` },
      h("div", { class: "tile-rot" }, nomeSeg(s)), h("div", { class: "tile-num" }, fmt.pct(vol)),
      dvol == null ? h("span", { class: "chip" }, "sem base") : h("span", { class: "chip " + fmt.classeVar(dvol) }, fmt.ppt(dvol)));
    if (setF) { const ir = () => setF({ aba: "categorias", ui: { cat: s } }); cx.addEventListener("click", ir); cx.addEventListener("keydown", e => { if (e.key === "Enter") ir(); }); }
    return cx;
  });
  // crescimento em volume contra o mesmo período do ano anterior: mercado (categorias do recorte), foco e concorrência (mercado menos o foco)
  const cresc = (rot, x1, x0) => {
    const v = x0 ? M.varP(x1.kg, x0.kg) : null, vv = x0 ? M.varP(x1.val, x0.val) : null;
    return h("div", { class: "tile menor", title: `Volume de ${per} contra ${perLY}. Embaixo, a mesma variação em valor (R$).` }, h("div", { class: "tile-rot" }, rot),
      h("div", { class: "tile-num " + fmt.classeVar(v) }, v == null ? "—" : fmt.varPct(v)),
      h("div", { class: "tile-dica" }, vv == null ? "sem base" : h("span", {}, `valor ${fmt.varPct(vv)}`)));
  };
  const menos = (x, y) => (x && y ? { kg: x.kg - y.kg, val: x.val - y.val } : null);
  return h("div", { class: "caixas-share com-cresc" },
    h("div", { class: "pilha" }, grande("Share volume", "kg"), grande("Share valor", "val")),
    h("div", { class: "cats" }, h("div", { class: "cats-rot" }, `Share volume de ${c.focoNome} em cada categoria`),
      h("div", { class: "cats-grade" }, ...cats)),
    h("div", { class: "cats cresc" }, h("div", { class: "cats-rot" }, "Crescimento em volume (%)", h("small", {}, c.temLY ? `${per} vs. ${perLY}` : "sem base do ano anterior")),
      h("div", { class: "cats-grade" }, cresc("Mercado total", k1, k0), cresc(c.focoNome, f1, f0), cresc("Concorrência", menos(k1, f1), menos(k0, f0)))));
}
