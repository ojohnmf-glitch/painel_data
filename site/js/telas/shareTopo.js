// Topo da Visão geral: caixas de share do foco e os blocos de share por fabricante e por marca — barras empilhadas de 3 anos
// + linha mensal de 13 meses, em volume ou em valor conforme o botão do cartão (mesma visão do slide de share do check).
// Denominador = categoria no recorte de região e categoria; os blocos ignoram o filtro de marca.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { corFab, corMarca, COR } from "../cores.js";
import { h, div, grafico, botoes, rec, recorteDe, seloPer, legendaHtml } from "../ui.js";
import { janela13 } from "./categorias.js";

const OUTROS = "OUTROS";
export const textoSobre = hex => { // texto escuro em cor clara (ex.: amarelo da Bordon)
  const n = parseInt(hex.slice(1), 16), l = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return l > 165 ? "#1D2433" : "#fff";
};

const MEDIDAS = { kg: "Volume", val: "Valor" };
const N_MANUAL = 8; // seleção manual: até 8 séries por gráfico
const aberto = {}; // lista "Escolher…" aberta: continua aberta depois de marcar uma opção (a tela é redesenhada a cada escolha)

export function blocoShare(B, c, est, setUI) {
  const G = { ...c.cat }; // categoria: sem filtro de marca e de item (embalagem filtrada vale para o mercado também)
  const anos = [-24, -12, 0].map(k => c.meses.map(p => M.deslocar(p, k))).filter((ms, k) => (k === 2 ? ms.some(p => B.idx.periodo.has(p)) : M.temTodos(B, ms))); // período atual incompleto soma os meses que existem, como as caixas do topo
  const rotAno = ms => (est.f.modo === "YTD" ? `YTD ${ms.at(-1).slice(2, 4)}` : est.f.modo === "Meses" ? fmt.periodo(ms) : c.meses.length > 1 ? `até ${fmt.mes(ms.at(-1))}` : fmt.mes(ms.at(-1)));
  const rotPer = est.f.modo === "YTD" ? "YTD" : fmt.rotPeriodo(est.f.modo, c.meses);
  const meses = janela13(B, c.corte);
  const porMes = r => B.dims.periodo[B.periodo[r]];
  const totMes = M.agregar(B, { ...G, meses }, porMes);
  const R = recorteDe(B, est.f);

  // um cartão = barras de 3 anos + linha mensal, na medida escolhida no botão Volume / Valor (uma escolha por cartão, guardada na URL)
  const montar = (rotulo, chave, nomesTop, cor, nLinhas, uiK) => {
    const medida = est.ui[uiK] === "val" ? "val" : "kg", plural = rotulo === "Marca" ? "marcas" : "fabricantes";
    // quem aparece (22/12/2026): todos (os maiores + Outros), só Friboi, só concorrentes ou seleção manual. O share é sempre sobre a categoria inteira;
    // a escolha só muda as séries mostradas (fora de "Todos" as barras não somam 100% e a escala se ajusta ao que ficou).
    const bruto = M.agregar(B, G, chave), todos = [...bruto].filter(([k, a]) => a.kg > 0 && k !== OUTROS).sort((x, y) => y[1][medida] - x[1][medida]).map(x => x[0]);
    const ehFriboi = k => (rotulo === "Marca" ? B.marcaFab.get(k) : k) === "FRIBOI";
    const manual = String(est.ui[uiK + "s"] ?? "").split(",").filter(k => todos.includes(k)).slice(0, N_MANUAL);
    const visao = manual.length ? "m" : ["f", "c"].includes(est.ui[uiK + "v"]) ? est.ui[uiK + "v"] : "";
    const nomes = visao === "m" ? todos.filter(k => manual.includes(k)) : visao === "f" ? todos.filter(ehFriboi).slice(0, N_MANUAL) : visao === "c" ? todos.filter(k => !ehFriboi(k)).slice(0, rotulo === "Marca" ? 7 : 5) : nomesTop;
    const grupo = k => (nomes.includes(k) ? k : OUTROS);
    const ano = anos.map(ms => ({ ms, m: M.agregar(B, { ...G, meses: ms }, (r, i) => grupo(chave(r, i))), t: M.total(M.agregar(B, { ...G, meses: ms })) }));
    const mes = M.agregar(B, { ...G, meses }, (r, i) => `${porMes(r)}|${grupo(chave(r, i))}`);
    const series = [...nomes, ...(visao ? [] : [OUTROS])].filter(k => ano.some(x => x.m.get(k)?.kg > 0));
    const totMesDe = new Map(meses.map(p => [p, M.total(totMes, p)]));
    const sel = new Set((est.f.marca ?? []).map(m => grupo(rotulo === "Marca" ? m : B.marcaFab.get(m))).filter(k => k !== OUTROS)); // seleção do usuário: só destaca, o denominador é a categoria inteira
    const linhas = visao ? series : series.filter(k => k === OUTROS || nomes.indexOf(k) < nLinhas || sel.has(k));
    // quem compõe "Outros" no período atual, do maior para o menor
    const fora = visao ? [] : todos.filter(k => !nomes.includes(k));
    const txtFora = fora.length ? `Outros = ${fora.slice(0, 6).join(", ")}${fora.length > 6 ? ` e mais ${fora.length - 6}` : ""}` : null;
    // controles: três visões prontas + lista para escolher à mão (qualquer um que vende no recorte, inclusive quem está dentro de Outros)
    const VISOES = { "": "Todos", f: rotulo === "Marca" ? "Só marcas Friboi" : "Só Friboi", c: rotulo === "Marca" ? "Só marcas concorrentes" : "Só concorrentes" };
    const btVisao = botoes(VISOES, visao === "m" ? "__" : visao, v => setUI({ [uiK + "v"]: v, [uiK + "s"]: "" }));
    const marcar = k => { const nova = manual.includes(k) ? manual.filter(x => x !== k) : [...manual, k].slice(0, N_MANUAL); setUI({ [uiK + "s"]: nova.join(","), [uiK + "v"]: "" }); };
    const op = k => { const cb = h("input", { type: "checkbox" }); cb.checked = manual.includes(k); cb.disabled = !cb.checked && manual.length >= N_MANUAL; cb.addEventListener("change", () => marcar(k));
      const b = h("i", { class: "ponto" }); b.style.background = cor(k); return h("label", { class: "op" }, cb, b, k); };
    const grp = (tit, ks) => (ks.length ? [h("div", { class: "op rotulo" }, tit), ...ks.map(op)] : []);
    const lista = h("details", { class: "cols escolher" }, h("summary", {}, manual.length ? `${manual.length} ${manual.length === 1 ? "escolhido" : "escolhidos"}` : `Escolher ${plural}`),
      h("div", { class: "painel" }, ...(rotulo === "Marca" ? [...grp("Marcas Friboi", todos.filter(ehFriboi)), ...grp("Concorrentes", todos.filter(k => !ehFriboi(k)))] : todos.map(op)),
        h("div", { class: "op rotulo" }, `até ${N_MANUAL} por vez`)));
    lista.open = !!aberto[uiK];
    lista.addEventListener("toggle", () => { aberto[uiK] = lista.open; });
    const selFora = (est.f.marca ?? []).filter(m => rotulo === "Marca" && !nomes.includes(m));
    const lados = [{ campo: medida, rot: medida === "val" ? "valor" : "volume", gBar: div("grafico g-share"), gLin: div("grafico g-share") }];
    const legenda = h("div", { class: "leg" }, ...series.map(k => { const b = h("i"); b.style.background = cor(k); return h("span", { "data-serie": k }, b, k); }),
      visao ? h("small", {}, `mostrando ${visao === "m" ? "a seleção" : visao === "f" ? `só ${rotulo === "Marca" ? "marcas " : ""}Friboi` : `só ${rotulo === "Marca" ? "marcas concorrentes" : "concorrentes"}`} · share sobre a categoria inteira (as barras não somam 100%)`) : null,
      txtFora ? h("small", { title: `Outros = ${fora.join(", ")}` }, txtFora) : null,
      sel.size ? h("small", {}, `em destaque: ${[...sel].join(", ")} · share sempre sobre a categoria inteira`) : null,
      selFora.length ? h("small", {}, `${selFora.join(", ")} está dentro de Outros`) : null);
    const el = h("section", { class: "cartao share-topo" },
      h("div", { class: "cab" }, h("h2", {}, `Share por ${rotulo} (%)`, rec(R.reg, R.seg)),
        h("div", { class: "medida" }, botoes(MEDIDAS, medida, v => setUI({ [uiK]: v }))),
        h("div", { class: "quem" }, btVisao, lista)),
      legendaHtml(legenda, lados.flatMap(l => [l.gBar, l.gLin])),
      ...lados.flatMap(l => [
        h("div", { class: "bloco" }, h("header", {}, h("h2", {}, `Share ${l.rot} · ${rotPer}`)), l.gBar),
        h("div", { class: "bloco" }, h("header", {}, h("h2", { title: linhas.length < series.length ? `Linha mensal: ${linhas.filter(k => k !== OUTROS).length} maiores${linhas.includes(OUTROS) ? " e Outros" : ""}` : null }, `Share ${l.rot} mensal (%)`, seloPer("13m"))), l.gLin)]));
    const desenhar = () => {
      for (const { campo, gBar, gLin } of lados) {
        grafico(gBar, {
          grid: { left: 4, right: 4, top: 8, bottom: 24 },
          tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => fmt.pct(v) },
          xAxis: { type: "category", data: ano.map(x => rotAno(x.ms)), axisLabel: { fontSize: 12.5, fontWeight: 600, interval: 0 } },
          yAxis: { type: "value", show: false, max: visao ? null : 100 },
          series: series.map(k => ({
            name: k, type: "bar", stack: "s", barWidth: "78%", itemStyle: { color: cor(k), borderRadius: 0 },
            data: ano.map(x => { const v = M.razao(x.m.get(k)?.[campo] ?? 0, x.t[campo]); return { value: v, label: { fontSize: v < 6 ? 10.5 : 12.5 } }; }),
            label: { show: true, fontSize: 12.5, fontWeight: 600, color: textoSobre(cor(k)), formatter: p => (p.value >= 3 ? fmt.pct(p.value) : "") },
          })),
        });
        // rótulo em todas as linhas e em todos os meses (23/12/2026, a pedido do John)
        grafico(gLin, {
          grid: { left: 22, right: 24, top: 14, bottom: 24 },
          tooltip: { trigger: "axis", valueFormatter: v => (v == null ? "—" : fmt.pct(v)) },
          xAxis: { type: "category", data: meses.map(fmt.mes), boundaryGap: false, axisLabel: { fontSize: 12.5 } },
          yAxis: { type: "value", show: false, scale: true },
          series: linhas.map(k => ({
            name: k, type: "line", smooth: false, symbolSize: 4, z: sel.has(k) ? 5 : 2, lineStyle: { width: sel.has(k) ? 4.5 : 2.5, color: cor(k), opacity: sel.size && !sel.has(k) ? 0.3 : 1 }, itemStyle: { color: cor(k), opacity: sel.size && !sel.has(k) ? 0.35 : 1 },
            // mês em que a categoria vendeu e o grupo não: share 0 (linha contínua); mês sem venda da categoria: sem ponto
            data: meses.map(p => { const t = totMesDe.get(p)[campo]; return t > 0 ? M.razao(mes.get(`${p}|${k}`)?.[campo] ?? 0, t) : null; }),
            label: { show: true, position: "inside", fontSize: rotulo === "Fabricante" ? 13.5 : 12.5, fontWeight: 600, color: textoSobre(cor(k)), backgroundColor: cor(k), padding: [2, 3], borderRadius: 3, formatter: p => (p.value == null ? "" : fmt.num(p.value, 1)) },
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

/** Célula de indicador da faixa (layout de 23/12/2026): rótulo, número grande com a unidade ao lado e, embaixo, a variação e o valor do ano anterior. */
export const celKpi = ({ rot, num, un, delta, cls, antes, extra, title }) => h("div", { class: "tile", title: title ?? null },
  h("div", { class: "tile-rot" }, rot),
  h("div", { class: "tile-num" }, num, un ? h("small", { class: "un" }, un) : null),
  delta != null || antes ? h("div", { class: "tile-pe" }, delta != null ? h("b", { class: "var " + (cls ?? "") }, delta) : null, antes ? h("span", { class: "antes" }, antes) : null) : null,
  extra ? h("div", { class: "tile-dica" }, extra) : null);
/** Linha de título acima da faixa de indicadores: de quem são os números (à esquerda) e o período e a fonte (à direita). */
/** "da Friboi", "da KITUT", "da seleção": o dono do número no rótulo do indicador, igual em todas as abas (22/12/2026). */
export const deFoco = nome => (nome === "Seleção" ? "da seleção" : `da ${nome}`);
/** Dono do número sem a preposição, para os cards de share ("Share Volume Friboi", "Share Valor KITUT") — 22/12/2026, a pedido do John. */
export const soFoco = nome => (nome === "Seleção" ? "seleção" : nome);
export const cabFaixa = (titulo, recEl, direita) => h("div", { class: "faixa-tit" }, h("h2", {}, titulo, recEl), h("span", { class: "sub" }, direita));
/** Como o ano anterior aparece nas células: o ano no acumulado ("2025"), o intervalo nos outros períodos. */
export const rotAnterior = (modo, mesesLY) => (modo === "YTD" ? mesesLY.at(-1).slice(0, 4) : fmt.periodo(mesesLY));

/** Topo da Visão geral (layout de 23/12/2026): faixa única com cinco indicadores do foco (share volume em destaque, share valor, variação de volume com
 *  mercado e concorrência, preço médio e índice de preço com o mercado = 100) e, abaixo, o share de volume do foco em cada categoria (clique abre Categorias). */
export function caixasShare(B, c, ordemSeg, modo, setF) {
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const tot = G => M.total(M.agregar(B, G));
  const per = fmt.rotPeriodo(modo, c.meses), perLY = fmt.periodo(c.mesesLY), ant = rotAnterior(modo, c.mesesLY);
  const f1 = tot(c.foco), k1 = tot(c.cat);
  const f0 = c.temLY ? tot({ ...c.foco, meses: c.mesesLY }) : null, k0 = c.temLY ? tot({ ...c.cat, meses: c.mesesLY }) : null;
  const sh = (a, b, campo) => (a && b ? M.razao(a[campo], b[campo]) : null);
  const dif = (x, y) => (x != null && y != null ? x - y : null);
  const SEM = "sem base do ano anterior";
  const de = deFoco(c.focoNome), rotCat = `Share ${c.focoNome === "Seleção" ? "seleção" : c.focoNome} Vol.`;

  const share = (rot, campo) => {
    const s1 = sh(f1, k1, campo), s0 = sh(f0, k0, campo), d = dif(s1, s0);
    return celKpi({ rot, num: fmt.pct(s1), delta: d == null ? SEM : fmt.ppt(d), cls: fmt.classeVar(d), // o valor do ano anterior saiu do card em 22/12/2026 (a pedido do John); continua na dica
      title: `${rot}: participação na categoria (todas as marcas) no recorte. ${per}${s0 == null ? "" : ` · era ${fmt.pct(s0)} em ${perLY}`}.` });
  };
  // variação de volume contra o mesmo período do ano anterior: foco no número grande; mercado (categorias do recorte) e concorrência (mercado menos o foco) embaixo
  const menos = (x, y) => (x && y ? { kg: x.kg - y.kg, val: x.val - y.val } : null);
  const cr = (x1, x0) => (x0 ? M.varP(x1.kg, x0.kg) : null);
  const vF = cr(f1, f0), vK = cr(k1, k0), vC = cr(menos(k1, f1), menos(k0, f0));
  const v = x => (x == null ? "—" : fmt.varPct(x));
  // "Concorrência" só quando o foco é o fabricante Friboi inteiro: com marca ou item filtrado, o resto do mercado inclui outras marcas de Friboi
  const focoParcial = !!c.marcas || !!c.itens, resto = focoParcial ? "Demais marcas" : "Concorrência";
  const cresc = celKpi({ rot: `Variação de volume ${de}`, num: v(vF), antes: c.temLY ? `Mercado ${v(vK)} · ${resto} ${v(vC)}` : SEM,
    title: `Volume de ${c.focoNome} em ${per} contra ${perLY}. Mercado = todas as marcas no recorte; ${resto} = mercado menos ${c.focoNome}${focoParcial ? " (inclui as outras marcas de Friboi)" : ""}.` });
  // preço = valor ÷ volume do agregado (em branco com menos de 1 t); índice = preço do foco ÷ preço do mercado (todas as marcas do recorte) × 100
  const p1 = M.precoKg(f1), p0 = f0 ? M.precoKg(f0) : null, dp = p1 != null && p0 != null ? M.varP(p1, p0) : null;
  const preco = celKpi({ rot: `Preço médio ${de}`, num: p1 == null ? "—" : `R$ ${fmt.num(p1, 2)}`, un: p1 == null ? "menos de 1 t" : "/kg",
    delta: !c.temLY ? SEM : dp == null ? null : fmt.varPct(dp), cls: "neutro", antes: p0 == null ? null : `R$ ${fmt.num(p0, 2)} em ${ant}`,
    title: `Preço médio de ${c.focoNome} = valor ÷ volume (R$/kg) no recorte. Em branco com menos de 1 t. Variação em cor neutra: alta de preço, por si só, não é melhora de desempenho.` });
  const i1 = M.indice(p1, M.precoKg(k1)), i0 = p0 != null && k0 ? M.indice(p0, M.precoKg(k0)) : null, di = dif(i1, i0);
  const indice = celKpi({ rot: `Índice de preço ${de}`, num: i1 == null ? "—" : fmt.num(i1, 0), un: "Mercado = 100", delta: di == null ? null : fmt.pts(di), cls: "neutro",
    title: `${i0 == null ? "" : `Era ${fmt.num(i0, 0)} em ${ant}. `}Preço de ${c.focoNome} ÷ preço do mercado (todas as marcas do recorte) × 100. Acima de 100 = mais caro por kg que a média do mercado. Com várias categorias somadas, o índice também reflete o mix de categorias.` });

  // share dentro de cada categoria
  const porSeg = (r, i) => B.dims.seg[B.itemSeg[i]];
  const a = { f1: M.agregar(B, c.foco, porSeg), k1: M.agregar(B, c.cat, porSeg),
    f0: c.temLY ? M.agregar(B, { ...c.foco, meses: c.mesesLY }, porSeg) : new Map(), k0: c.temLY ? M.agregar(B, { ...c.cat, meses: c.mesesLY }, porSeg) : new Map() };
  const z = { kg: 0, val: 0 };
  const cats = ordemSeg.filter(s => (a.k1.get(s)?.kg ?? 0) > 0).map(s => {
    const vol = sh(a.f1.get(s) ?? z, a.k1.get(s), "kg");
    const vol0 = c.temLY && a.k0.get(s) ? sh(a.f0.get(s) ?? z, a.k0.get(s), "kg") : null, dvol = dif(vol, vol0);
    const cx = h("div", { class: "cat-cx" + (setF ? " clicavel" : ""), ...(setF ? { role: "link", tabindex: "0" } : {}),
      title: `${nomeSeg(s)} · share volume de ${c.focoNome}: ${fmt.pct(vol)} em ${fmt.periodo(c.meses)}${vol0 == null ? "" : ` · era ${fmt.pct(vol0)} em ${perLY} (${fmt.ppt(dvol)})`}. Variação da participação dentro da categoria; não é a contribuição para o share total.${setF ? " Clique para abrir a categoria." : ""}` },
      h("span", { class: "cat-txt" }, h("small", {}, rotCat), h("b", { class: "cat-nome" }, nomeSeg(s))),
      h("span", { class: "cat-lin" }, h("span", { class: "cat-num" }, fmt.pct(vol)), h("b", { class: "var " + fmt.classeVar(dvol) }, dvol == null ? "sem base" : fmt.ppt(dvol))),
      setF ? h("i", { class: "ir", "aria-hidden": "true" }) : null);
    if (setF) { const ir = () => setF({ aba: "categorias", ui: { cat: s } }); cx.addEventListener("click", ir); cx.addEventListener("keydown", e => { if (e.key === "Enter") ir(); }); }
    return cx;
  });
  // layout de 22/12/2026 (enviado pelo John): sem linha de título acima da faixa. De quem são os números vai no rótulo de cada indicador;
  // a regional e a categoria estão nos filtros, e o período em leitura, no rodapé. Embaixo, um cartão por categoria (share em volume; o clique abre a categoria).
  return h("div", { class: "topo-vg" },
    h("div", { class: "tiles tiles5 kpis-vg" }, share(`Share Volume ${soFoco(c.focoNome)}`, "kg"), share(`Share Valor ${soFoco(c.focoNome)}`, "val"), cresc, preco, indice),
    h("div", { class: "cats-vg", role: "group", "aria-label": `Share ${de} em volume por categoria` }, ...cats));
}
