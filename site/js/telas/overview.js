// Aba inicial — Visão geral (doc 02 §1): caixas de share, mercado total (volume, valor, mercado × foco e preço por marca), share por fabricante e por marca, matriz e tabela detalhada.
import * as M from "../metricas.js";
import * as fmt from "../formato.js";
import { h, seletor, rec, recorteDe } from "../ui.js";
import { blocoShare, caixasShare } from "./shareTopo.js";
import { ORDEM_SEG } from "./categorias.js";
import { blocoVisaoMercado } from "./visaoMercado.js";
import { cartaoMatriz } from "./regional.js";

const DET = { fab: "Fabricante", marca: "Marca", seg: "Segmento", item: "Item", reg: "Região" };

export function renderOverview(raiz, B, est, setUI, setF) {
  const ui = Object.hasOwn(DET, est.ui.det) ? est.ui : { ...est.ui, det: "fab" }; // "det" inválido no link volta ao padrão
  const c = M.contexto(B, est.f);
  if (M.total(M.agregar(B, c.cat)).kg <= 0) {
    raiz.replaceChildren(h("div", { class: "cartao vazio" }, "Sem venda no recorte. Ajuste ou limpe os filtros."));
    return;
  }
  // por Região a tabela ignora o filtro de Regional: mostra o foco (Friboi ou a marca filtrada) em cada uma das 7 regionais
  const subtit = ui.det === "reg" ? `${c.focoNome} em cada regional · ${fmt.rotPeriodo(est.f.modo, c.meses)}` : `${fmt.regiao(est.f.mercado)} · ${fmt.rotPeriodo(est.f.modo, c.meses)}`;
  const R = recorteDe(B, est.f); // agrupado por região a tabela traz todas as regionais: só a categoria entra no título
  const tabela = h("table", { class: "det maior" }), detNota = h("p", { class: "nota" });
  const copiar = h("button", { type: "button", class: "btn-sec" }, "Copiar tabela");

  const topo = blocoShare(B, c, est, setUI);
  const merc = blocoVisaoMercado(B, c, est, ORDEM_SEG, setUI);
  raiz.replaceChildren(caixasShare(B, c, ORDEM_SEG, est.f.modo, setF), ...merc.els, ...topo.els,
cartaoMatriz(B, c, est, setUI, setF, M.REGIOES.includes(est.f.mercado) ? est.f.mercado : null) ?? "",
    h("section", { class: "cartao bloco" },
      h("header", {}, h("h2", {}, "Detalhado", rec(ui.det === "reg" ? null : R.reg, R.seg)), h("span", { class: "sub" }, subtit), seletor(DET, ui.det, v => setUI({ det: v, detord: "val" }), "Agrupar por"), copiar),
      h("div", { class: "tabela-wrap longa" }, tabela), detNota));
  merc.desenhar();
  topo.desenhar();


  // ---------- detalhado ----------
  const det = detalhado(B, c, ui);
  montarTabela(tabela, det, ui, setUI);
  detNota.textContent = "Δ = contra o mesmo período do ano passado" + (det.colunas.some(x => x.k === "dp") ? ` · DN e DP = ${fmt.mes(c.corte)} · ≈ = item com vários códigos de barras (maior DP)` : "")
    + (ui.det === "reg" ? " · o Brasil inclui o Norte, que não é lido por região: a soma das 7 regionais é menor que o Brasil" : "") + ".";
  if (!det.linhas.length) tabela.replaceChildren(h("tbody", {}, h("tr", {}, h("td", { class: "txt" }, "Sem venda no recorte. Ajuste ou limpe os filtros."))));
  copiar.addEventListener("click", async () => {
    const visiveis = det.colunas.filter((x, k) => !tabela.tHead?.rows[0]?.cells[k]?.classList.contains("col-oculta")); // coluna oculta pelo botão "Colunas" não é copiada
    const tsv = [visiveis.map(x => x.rot), ...det.linhas.concat([det.total]).map(l => visiveis.map(x => x.txt(l)))]
      .map(l => l.join("\t")).join("\n");
    try { await navigator.clipboard.writeText(tsv); copiar.textContent = "Copiado ✓"; }
    catch { copiar.textContent = "Não foi possível copiar"; }
    setTimeout(() => (copiar.textContent = "Copiar tabela"), 1500);
  });
}


function detalhado(B, c, ui) {
  const D = B.dims;
  const reg = ui.det === "reg";
  const chave = {
    fab: (r, i) => D.fab[B.itemFab[i]], marca: (r, i) => D.marca[B.itemMarca[i]], seg: (r, i) => D.seg[B.itemSeg[i]],
    item: (r, i) => i, reg: r => D.mercado[B.mercado[r]],
  }[ui.det];
  const G = reg ? { ...c.foco, mercados: M.REGIOES } : c.base;
  const Gc = reg ? { ...c.cat, mercados: M.REGIOES } : c.cat;
  const atual = M.agregar(B, G, chave), ly = c.temLY ? M.agregar(B, { ...G, meses: c.mesesLY }, chave) : new Map();
  const catA = reg ? M.agregar(B, Gc, chave) : M.agregar(B, Gc), catL = c.temLY ? (reg ? M.agregar(B, { ...Gc, meses: c.mesesLY }, chave) : M.agregar(B, { ...Gc, meses: c.mesesLY })) : new Map();
  const den = (mapa, k) => M.total(mapa, reg ? k : "_");
  const campo = c.campo;
  const nomeSeg = s => B.meta.segmentos?.[s] ?? s;
  const dist = k => {
    if (ui.det === "item") return M.distItem(B, c.mercado, c.corte, k);
    if (ui.det === "marca" && c.segUnico) return M.distMarca(B, c.mercado, c.corte, k, [...c.segs][0]);
    if (reg && c.segUnico && c.marcas?.size === 1) return M.distMarca(B, k, c.corte, [...c.marcas][0], [...c.segs][0]);
    return null;
  };
  // quem vendeu só no ano anterior também tem linha (volume 0, −100%): assim as linhas fecham com o Total
  const VAZIO = { kg: 0, val: 0 }, chaves = new Set([...atual.keys(), ...[...ly].filter(([, a]) => a.kg > 0).map(([k]) => k)]);
  const linhas = [...chaves].map(k => {
    const a = atual.get(k) ?? VAZIO;
    const ca = den(catA, k), cl = den(catL, k), l = ly.get(k);
    const share = M.razao(a[campo], ca[campo]);
    const shareLY = c.temLY && l ? M.razao(l[campo], cl[campo]) : c.temLY ? 0 : null;
    const d = dist(k);
    const nome = ui.det === "item" ? D.item[k] : ui.det === "seg" ? nomeSeg(k) : reg ? fmt.regiao(k) : k;
    return { nome, val: a.val, kg: a.kg, pval: M.razao(a.val, ca.val), pkg: M.razao(a.kg, ca.kg),
      preco: a.kg >= 1000 ? a.val / a.kg : null, dn: d?.dn ?? null, dp: d?.dp ?? null, aprox: !!d?.aprox,
      dsh: shareLY != null && share != null ? share - shareLY : null, dvol: c.temLY && l ? M.varP(a[campo], l[campo]) : null, kg0: l?.kg ?? 0 };
  }).filter(l => l.kg > 0 || l.kg0 > 0);
  const tA = [...atual.values()].reduce((s, a) => ({ kg: s.kg + a.kg, val: s.val + a.val }), { kg: 0, val: 0 });
  const tL = [...ly.values()].reduce((s, a) => ({ kg: s.kg + a.kg, val: s.val + a.val }), { kg: 0, val: 0 });
  const sum = m => [...m.values()].reduce((s, a) => ({ kg: s.kg + a.kg, val: s.val + a.val }), { kg: 0, val: 0 });
  const cA = sum(catA), cL = sum(catL);
  const total = { nome: reg ? "Soma das 7 regionais" : "Total", val: tA.val, kg: tA.kg, pval: M.razao(tA.val, cA.val), pkg: M.razao(tA.kg, cA.kg),
    preco: tA.kg >= 1000 ? tA.val / tA.kg : null, dn: null, dp: null,
    dsh: c.temLY ? M.razao(tA[campo], cA[campo]) - (M.razao(tL[campo], cL[campo]) ?? 0) : null, dvol: c.temLY ? M.varP(tA[campo], tL[campo]) : null, total: true };
  const dnTxt = (l, k) => l[k] == null ? "—" : (l.aprox ? "≈" : "") + fmt.num(l[k], 1);
  const colunas = [
    { k: "nome", rot: DET[ui.det], txt: l => l.nome, texto: true },
    { k: "val", rot: "Valor (R$ mi)", txt: l => fmt.num(l.val / 1e6, 1), barra: true },
    { k: "pval", rot: "Share valor (%)", txt: l => fmt.pct(l.pval), barra: true },
    { k: "kg", rot: "Volume (t)", txt: l => fmt.num(l.kg / 1000, fmt.casasT(l.kg / 1000)), barra: true },
    { k: "pkg", rot: "Share volume (%)", txt: l => fmt.pct(l.pkg), barra: true },
    { k: "preco", rot: "Preço (R$/kg)", txt: l => (l.preco == null ? "" : fmt.num(l.preco, 2)), barra: true },
    { k: "dn", rot: `DN (${fmt.mes(c.corte)})`, txt: l => dnTxt(l, "dn"), barra: true },
    { k: "dp", rot: `DP (${fmt.mes(c.corte)})`, txt: l => dnTxt(l, "dp"), barra: true },
    { k: "dvol", rot: "Δ volume (%)", txt: l => fmt.varPct(l.dvol), cls: l => fmt.classeVar(l.dvol) },
    { k: "dsh", rot: "Δ share vol. (p.p.)", txt: l => fmt.pp(l.dsh), cls: l => fmt.classeVar(l.dsh) },
  ].filter(x => !["dn", "dp"].includes(x.k) || linhas.some(l => l[x.k] != null)); // DN/DP só aparecem quando há dado nesse nível
  const col = colunas.find(x => x.k === ui.detord) ?? colunas[1];
  const dir = ui.detdir === "asc" ? 1 : -1;
  // sem dado ("—") fica sempre no fim, na ordem crescente e na decrescente
  linhas.sort((a, b) => col.texto ? dir * String(a.nome).localeCompare(b.nome)
    : (a[col.k] == null) !== (b[col.k] == null) ? (a[col.k] == null ? 1 : -1) : dir * ((a[col.k] ?? 0) - (b[col.k] ?? 0)));
  return { linhas, total, colunas };
}

function montarTabela(tabela, det, ui, setUI) {
  const max = {};
  for (const col of det.colunas) if (col.barra) max[col.k] = Math.max(0, ...det.linhas.map(l => l[col.k] ?? 0));
  const th = det.colunas.map(col => {
    const ativo = ui.detord === col.k;
    const b = h("th", { scope: "col", class: col.texto ? "txt" : null, "aria-sort": ativo ? (ui.detdir === "asc" ? "ascending" : "descending") : null },
      col.rot, ativo ? (ui.detdir === "asc" ? " ▲" : " ▼") : "");
    b.addEventListener("click", () => setUI({ detord: col.k, detdir: ativo && ui.detdir !== "asc" ? "asc" : "desc" }));
    return b;
  });
  const linha = l => h("tr", { class: l.total ? "total" : null }, ...det.colunas.map(col => {
    const td = h("td", { class: [col.texto ? "txt" : null, col.cls?.(l)].filter(Boolean).join(" ") || null }, col.txt(l));
    if (col.barra && !l.total && max[col.k] > 0 && l[col.k] > 0) td.style.setProperty("--barra", `${(l[col.k] / max[col.k]) * 100}%`);
    if (col.texto) td.title = l.nome;
    return td;
  }));
  tabela.replaceChildren(h("thead", {}, h("tr", {}, ...th)), h("tbody", {}, ...det.linhas.map(linha)), h("tfoot", {}, linha(det.total)));
}
