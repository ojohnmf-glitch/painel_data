// "Ver em tabela" de cada gráfico e exportação da aba (PowerPoint com gráficos editáveis, ou PDF).
// Tudo sai do que já está desenhado na tela: a opção do ECharts guardada pelo grafico() de ui.js e as tabelas da aba.
// Nenhuma regra de negócio aqui: só leitura do que a tela já calculou.
import * as fmt from "./formato.js";
import { marcarRolagem } from "./tabelas.js";

const h = (tag, attrs = {}, ...filhos) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  n.append(...filhos.flat().filter(x => x != null));
  return n;
};
const rodape = () => document.getElementById("rodape")?.textContent ?? "";
const limpo = s => (s ?? "").replace(/\s+/g, " ").trim();

/** Título e subtítulo de um gráfico ou tabela: os cabeçalhos dos blocos em que ele está (do cartão para dentro). */
function titulos(el) {
  const cabs = [];
  for (let n = el.parentElement; n && n.id !== "conteudo"; n = n.parentElement) {
    const cab = [...n.children].find(f => f.matches("header, .cab"));
    if (cab) cabs.push(cab);
  }
  // recorte de região/categoria (.rec) sai do meio e vai para o fim: "Cartão — Gráfico | Nordeste | Fiambre"
  const semRec = t => { if (!t) return ""; const k = t.cloneNode(true); k.querySelectorAll(".rec").forEach(x => x.remove()); return limpo(k.textContent); };
  const recs = [...new Set(cabs.flatMap(c => [...(c.querySelector("h2")?.querySelectorAll(".rec b") ?? [])].map(b => limpo(b.textContent))))];
  const ts = [...new Set(cabs.map(c => semRec(c.querySelector("h2"))).filter(Boolean))].reverse();
  // subtítulo: o do cabeçalho mais próximo; se o cartão o traz solto logo abaixo do cabeçalho (.sub.solta), vale esse
  const sub = cabs.map(c => limpo((c.querySelector(".sub") ?? [...c.parentElement.children].find(f => f.matches(".sub.solta")))?.textContent)).filter(Boolean)[0] ?? "";
  const extra = el.__opc?._exp?.titulo ?? (el.dataset?.filtro ? `filtrado por "${el.dataset.filtro}"` : null);
  return { titulo: ([...ts, extra].filter(Boolean).join(" — ") || "Visualização") + recs.map(r => " | " + r).join(""), sub };
}

/** Lê categorias, séries, cores e formato de um gráfico já desenhado. */
export function extrair(el) {
  const o = el.__opc;
  if (!o?.series?.length) return null;
  const m = o._exp ?? {};
  if (m.disp) { // dispersão (aba Marketing): uma linha por ponto, colunas = eixo x e eixo y, cada uma com o seu formato
    const pts = o.series[0].data ?? [];
    if (!pts.length) return null;
    const cores = pts.map(p => p.itemStyle?.color ?? null);
    return { disp: true, cats: pts.map(p => String(p.name)), horizontal: false, inverso: false, livre: false, eixo: m.eixo ?? "",
      series: [{ nome: m.x, dados: pts.map(p => p.value[0]), fmt: m.fx, cor: "#1F3864", cores }, { nome: m.y, dados: pts.map(p => p.value[1]), fmt: m.fy, cor: "#1F3864", cores }],
      fmtV: v => (v == null ? "—" : fmt.num(v, 1)) };
  }
  const xs = [].concat(o.xAxis ?? [])[0], ys = [].concat(o.yAxis ?? [])[0];
  const horizontal = ys?.type === "category", eixo = horizontal ? ys : xs;
  const cats = (eixo?.data ?? []).map(String);
  if (!cats.length) return null;
  const esc = m.escala ?? 1;
  const val = d => { const v = d != null && typeof d === "object" ? d.value : d; return v == null || Number.isNaN(+v) ? null : +v * esc; };
  const cor = s => [s.itemStyle?.color, s.lineStyle?.color].find(c => typeof c === "string") ?? "#7F7F7F";
  const series = o.series.map(s => ({ nome: s.name ?? m.serie ?? "Valor", linha: s.type === "line", empilha: !!s.stack, cor: cor(s),
    dados: cats.map((_, k) => val(s.data[k])), cores: cats.map((_, k) => s.data[k]?.itemStyle?.color ?? null) }));
  const vf = m.fmt ?? o.tooltip?.valueFormatter ?? (v => fmt.num(v, 1));
  return { cats, series, horizontal, inverso: !!eixo.inverse, livre: !!m.livre, /* pilha em valor absoluto (não soma 100) */ fmtV: v => (v == null ? "—" : vf(v)), eixo: m.eixo ?? (/^[a-zç]{3}\/\d\d$/i.test(cats[0]) ? "Mês" : "") };
}

// ---------- caixa única (ver em tabela e exportar) ----------
let caixa;
function abrirCaixa(titulo, sub, corpo, acoes) {
  caixa ??= document.body.appendChild(h("dialog", { class: "caixa" }));
  const fechar = h("button", { type: "button", class: "fechar", "aria-label": "Fechar" }, "×");
  fechar.addEventListener("click", () => caixa.close());
  caixa.replaceChildren(h("header", {}, h("div", {}, h("h2", {}, titulo), sub ? h("span", { class: "sub" }, sub) : null), fechar), corpo, h("footer", {}, h("span", { class: "sub" }, rodape()), h("div", { class: "acoes-caixa" }, ...acoes)));
  if (!caixa.open) caixa.showModal();
  marcarRolagem(caixa);
  caixa.onclick = e => { if (e.target === caixa) caixa.close(); };
}

function abrirTabela(el) {
  const d = extrair(el);
  if (!d) return;
  const { titulo, sub } = titulos(el);
  const tabela = h("table", { class: "det simples dados-graf" },
    h("thead", {}, h("tr", {}, h("th", { class: "txt" }, d.eixo), ...d.series.map(s => h("th", {}, h("i", { style: `background:${s.cor}` }), s.nome)))),
    h("tbody", {}, ...d.cats.map((c, k) => h("tr", {}, h("td", { class: "txt" }, c), ...d.series.map(s => h("td", {}, s.fmt && s.dados[k] != null ? s.fmt(s.dados[k]) : d.fmtV(s.dados[k])))))));
  const copiar = h("button", { type: "button", class: "btn-sec" }, "Copiar para o Excel");
  copiar.addEventListener("click", async () => {
    // números sem unidade e com vírgula decimal, para colar como número no Excel em português
    const n = v => (v == null ? "" : String(+v.toFixed(4)).replace(".", ","));
    const txt = [[d.eixo, ...d.series.map(s => s.nome)], ...d.cats.map((c, k) => [c, ...d.series.map(s => n(s.dados[k]))])].map(l => l.join("\t")).join("\n");
    try { await navigator.clipboard.writeText(txt); copiar.textContent = "Copiado ✓"; } catch { copiar.textContent = "Não foi possível copiar"; }
  });
  abrirCaixa(titulo, sub, h("div", { class: "tabela-wrap corpo-caixa" }, tabela), [copiar]);
}

/** Chamado por grafico() de ui.js: guarda a opção no elemento e põe o botão discreto "ver em tabela" logo abaixo do gráfico. */
export function anotar(el, opcao) {
  el.__opc = opcao;
  const por = () => {
    if (!el.parentElement || el.nextElementSibling?.classList.contains("ver-tabela") || !extrair(el)) return;
    const b = h("button", { type: "button", class: "ver-tabela", title: "Ver os números deste gráfico em tabela" }, "ver em tabela");
    b.addEventListener("click", () => abrirTabela(el));
    el.after(b);
  };
  if (el.parentElement) por(); else requestAnimationFrame(por);
}
export function desanotar(el) {
  delete el.__opc;
  if (el.nextElementSibling?.classList.contains("ver-tabela")) el.nextElementSibling.remove();
}

// ---------- exportar a aba ----------
const visivel = n => n.offsetParent !== null;
function itensDaAba() {
  const raiz = document.getElementById("conteudo");
  return [...raiz.querySelectorAll("[_echarts_instance_], table")].filter(visivel).map(el => {
    const graf = el.tagName !== "TABLE";
    if (graf ? !extrair(el) : !el.tBodies[0]?.rows.length) return null;
    return { el, graf, ...titulos(el) };
  }).filter(Boolean);
}
const nomeAba = () => limpo(document.querySelector('#abas [aria-current="page"]')?.textContent) || document.getElementById("abas")?.dataset.nome || "Painel";
const nomeArquivo = ext => `Painel_Nielsen_${nomeAba().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\W+/g, "_")}_${(rodape().match(/corte (\S+)/)?.[1] ?? "").replace("/", "-")}.${ext}`;

// Escolha clicando na própria tela (16/12/2026): a aba entra em "modo de seleção", cada gráfico ou tabela vira um alvo clicável
// e uma barra fixa no rodapé reúne a contagem e as ações. Sem lista.
const alvoDe = it => (it.graf ? it.el : it.el.closest(".tabela-wrap") ?? it.el);
let sairModo = null;
export function abrirExportar() {
  if (sairModo) return;
  const itens = itensDaAba();
  if (!itens.length) { abrirCaixa("Exportar", "", h("p", { class: "corpo-caixa" }, "Não há gráfico nem tabela nesta aba com os filtros atuais."), []); return; }
  const sel = new Set();
  const travar = ["abas", "regionais", "filtros"].map(id => document.getElementById(id)).filter(Boolean);
  const conta = h("strong", {}, ""), aviso = h("span", { class: "exp-aviso" }, "");
  // a tela pode ser redesenhada com o modo ligado (ex.: giro do celular): os alvos são sempre os elementos que estão na tela agora
  let atuais = itens;
  const pintar = () => {
    const agora = itensDaAba();
    if (agora.length === itens.length) atuais = agora;
    atuais.forEach((it, k) => { const a = alvoDe(it); a.classList.add("exp-alvo"); a.classList.toggle("exp-tab", !it.graf); a.classList.toggle("exp-sel", sel.has(k)); a.dataset.exp = k; });
    conta.textContent = sel.size === 1 ? "1 selecionado" : `${sel.size} selecionados`;
    aviso.textContent = "";
  };
  const clique = e => {
    if (e.target.closest(".exp-barra")) return;
    e.preventDefault(); e.stopPropagation();
    const a = e.target.closest(".exp-alvo");
    if (!a) return;
    const k = +a.dataset.exp;
    sel.has(k) ? sel.delete(k) : sel.add(k);
    pintar();
  };
  const tecla = e => { if (e.key === "Escape") sair(); };
  let espera;
  const redesenho = () => { clearTimeout(espera); espera = setTimeout(pintar, 500); };
  const sair = () => {
    clearTimeout(espera);
    document.querySelectorAll(".exp-alvo").forEach(a => { a.classList.remove("exp-alvo", "exp-sel", "exp-tab"); delete a.dataset.exp; });
    document.body.classList.remove("escolhendo");
    travar.forEach(n => (n.inert = false));
    document.removeEventListener("click", clique, true); document.removeEventListener("keydown", tecla); removeEventListener("resize", redesenho); removeEventListener("hashchange", sair);
    barra.remove(); sairModo = null;
  };
  const botao = (rotulo, classe, fazer, dica) => { const b = h("button", { type: "button", class: classe, title: dica }, rotulo); b.addEventListener("click", fazer); return b; };
  const acao = (rotulo, fazer, dica) => botao(rotulo, "exp-acao", async () => {
    pintar();
    const escolhidos = atuais.filter((_, k) => sel.has(k));
    if (!escolhidos.length) { aviso.textContent = "Clique em pelo menos um gráfico ou tabela."; return; }
    aviso.textContent = "Gerando…";
    sair();
    try { await fazer(escolhidos); } catch (e) { console.error(e); abrirCaixa("Exportar", "", h("p", { class: "corpo-caixa" }, "Não foi possível gerar o arquivo."), []); }
  }, dica);
  const barra = h("div", { class: "exp-barra", role: "region", "aria-label": "Exportar" },
    h("div", { class: "exp-txt" }, h("span", {}, `Exportar — ${nomeAba()}: clique nos gráficos e tabelas que quer levar`), conta, aviso),
    h("div", { class: "exp-botoes" },
      botao("Selecionar todos", "exp-leve", () => { atuais.forEach((_, k) => sel.add(k)); pintar(); }),
      botao("Limpar", "exp-leve", () => { sel.clear(); pintar(); }),
      acao("PowerPoint (.pptx)", gerarPptx, "Cada gráfico vira um gráfico nativo, editável; cada tabela vira tabela editável"),
      acao("PDF", gerarPdf, "Abre a janela de impressão — escolha \"Salvar como PDF\""),
      botao("Cancelar", "exp-leve", () => sair())));
  document.body.append(barra);
  document.body.classList.add("escolhendo");
  travar.forEach(n => (n.inert = true));
  document.addEventListener("click", clique, true); document.addEventListener("keydown", tecla); addEventListener("resize", redesenho); addEventListener("hashchange", sair);
  sairModo = sair;
  pintar();
}

// ---------- PowerPoint ----------
const hex = c => {
  if (!c) return "7F7F7F";
  const m = String(c).match(/rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)(?:[, /]+([\d.]+))?/);
  // cor translúcida (mapa de calor): mistura com o branco, como aparece na tela
  if (m) { const a = m[4] == null ? 1 : +m[4]; return m.slice(1, 4).map(x => Math.round(+x * a + 255 * (1 - a)).toString(16).padStart(2, "0")).join("").toUpperCase(); }
  const s = String(c).replace("#", "");
  return (s.length === 3 ? [...s].map(x => x + x).join("") : s.slice(0, 6)).toUpperCase();
};
/** Texto de uma célula com espaço entre os pedaços (valor e variação ficam em elementos separados na tela). */
const textoDe = c => { const p = [], w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const t = limpo(w.currentNode.nodeValue); if (t) p.push(t); } return p.join(" "); };
const transparente = c => !c || c === "transparent" || /rgba\(.*,\s*0\)$/.test(c);
const carregarLib = () => (window.PptxGenJS ? Promise.resolve() : new Promise((ok, erro) => {
  const s = document.createElement("script");
  s.src = new URL("../vendor/pptxgen.bundle.js", import.meta.url).href;
  s.onload = ok; s.onerror = erro;
  document.head.append(s);
}));
/** Formato numérico do PowerPoint a partir de como a tela escreve o valor (casas, % e sinal). */
function formato(d) {
  // a tela pode mudar as casas conforme a grandeza (ex.: "+3,4 t" e "+120 t"): vale o maior número de casas entre os valores,
  // a unidade do maior valor e o sinal se algum valor positivo sai com "+"
  const vs = d.series.flatMap(s => s.dados).filter(x => x != null && x !== 0), abs = vs.length ? vs.map(Math.abs) : [1];
  const txt = abs.map(v => d.fmtV(v)), s = d.fmtV(Math.max(...abs));
  const casas = Math.max(...txt.map(x => x.match(/,(\d+)/)?.[1].length ?? 0)), n = "#,##0" + (casas ? "." + "0".repeat(casas) : ""), suf = s.includes("%") ? '"%"' : "";
  const un = limpo(s.replace(/^[^\d]*[\d.,]+/, "").replace("%", ""));
  return { codigo: txt.some(x => /^\+/.test(x)) ? `+${n}${suf};-${n}${suf};${n}${suf}` : n + suf, un };
}
function slideBase(pptx, it, extra = "") {
  const s = pptx.addSlide({ masterName: "PAINEL" });
  s.addText(it.titulo + extra, { x: 0.4, y: 0.28, w: 12.5, h: 0.55, fontSize: 20, bold: true, color: "121A56", fontFace: "Calibri", fit: "shrink" });
  return s;
}
/** Dispersão: gráfico XY nativo do PowerPoint, com o nome de cada ponto como rótulo. */
function slideDispersao(pptx, it, d) {
  const s = slideBase(pptx, it);
  s.addText(it.sub, { x: 0.4, y: 0.8, w: 12.5, h: 0.3, fontSize: 12, color: "6B7385", fontFace: "Calibri" });
  const ok = d.cats.map((_, k) => d.series[0].dados[k] != null && d.series[1].dados[k] != null);
  const pega = a => a.filter((_, k) => ok[k]);
  s.addChart(pptx.charts.SCATTER, [{ name: d.series[0].nome, values: pega(d.series[0].dados).map(v => +v.toFixed(4)) },
    { name: d.series[1].nome, values: pega(d.series[1].dados).map(v => +v.toFixed(4)), labels: pega(d.cats) }],
  { x: 0.4, y: 1.2, w: 12.5, h: 5.65, lineSize: 0, lineDataSymbol: "circle", lineDataSymbolSize: 11, chartColors: ["2F6FED"], showLegend: false,
    showLabel: true, dataLabelFormatScatter: "custom", dataLabelPosition: "r", dataLabelFontSize: 11, dataLabelFontFace: "Calibri", dataLabelColor: "1D2433",
    showValAxisTitle: true, valAxisTitle: d.series[1].nome, showCatAxisTitle: true, catAxisTitle: d.series[0].nome, valAxisTitleFontSize: 12, catAxisTitleFontSize: 12,
    catAxisLabelFontSize: 11, valAxisLabelFontSize: 11, valGridLine: { color: "E4E8EF", size: 0.75 }, catGridLine: { style: "none" } });
}
function slideGrafico(pptx, it) {
  if (extrair(it.el)?.disp) return slideDispersao(pptx, it, extrair(it.el));
  const d = extrair(it.el), f = formato(d), um = d.series.length === 1, linha = d.series.every(s => s.linha), empilha = d.series.some(s => s.empilha);
  const s = slideBase(pptx, it);
  s.addText([it.sub, f.un ? `em ${f.un}` : ""].filter(Boolean).join(" · "), { x: 0.4, y: 0.8, w: 12.5, h: 0.3, fontSize: 12, color: "6B7385", fontFace: "Calibri" });
  const dados = d.series.map(x => ({ name: x.nome, labels: d.cats, values: x.dados.map(v => (v == null ? "" : +v.toFixed(4))) }));
  const cores = um && d.series[0].cores.some(Boolean) ? d.series[0].cores.map(c => hex(c ?? d.series[0].cor)) : d.series.map(x => hex(x.cor));
  let base = { x: 0.4, y: 1.2, w: 12.5, h: 5.65, chartColors: cores, showLegend: !um, legendPos: "t", legendFontSize: 12, legendFontFace: "Calibri",
    catAxisLabelFontSize: 11, valAxisLabelFontSize: 11, catAxisLabelFontFace: "Calibri", valAxisLabelFontFace: "Calibri", dataLabelFontSize: 10, dataLabelFontFace: "Calibri",
    dataLabelFormatCode: f.codigo, valAxisLabelFormatCode: f.codigo, valGridLine: { color: "E4E8EF", size: 0.75 }, catGridLine: { style: "none" } };
  // eixo que na tela não começa no zero (preço, share dos concorrentes): mesmo critério no PowerPoint
  const todos = d.series.flatMap(x => x.dados).filter(v => v != null), mn = Math.min(...todos), mx = Math.max(...todos);
  const eixoY = [].concat(it.el.__opc.yAxis ?? [])[0];
  if (linha && eixoY?.scale && mn > 0 && mx > mn) { const passo = 10 ** Math.floor(Math.log10(mx - mn)); base.valAxisMinVal = Math.max(0, Math.floor((mn - (mx - mn) * 0.1) / passo) * passo); }
  if (linha) s.addChart(pptx.charts.LINE, dados, { ...base, lineSize: 2.25, lineDataSymbolSize: 5, showValue: d.series.length <= 2, dataLabelPosition: "t" });
  else s.addChart(pptx.charts.BAR, dados, { ...base, barDir: d.horizontal ? "bar" : "col", barGrouping: empilha ? "stacked" : "clustered", barGapWidthPct: 60, showValue: true,
    dataLabelPosition: empilha ? "ctr" : "outEnd", dataLabelColor: empilha ? "FFFFFF" : "1D2433", catAxisOrientation: d.horizontal && d.inverso ? "maxMin" : "minMax",
    catAxisLabelPos: "low", ...(empilha ? { ...(d.livre ? {} : { valAxisMaxVal: 100 }), valAxisHidden: true, valGridLine: { style: "none" } } : {}), ...(d.horizontal ? { valAxisHidden: true, valGridLine: { style: "none" } } : {}) });
}
const POR_SLIDE = 14;
function slidesTabela(pptx, it) {
  const cels = r => [...r.cells].filter(c => !c.classList.contains("col-oculta")); // coluna oculta pelo botão "Colunas" não vai para o slide
  const tb = it.el, cab = [...(tb.tHead?.rows ?? [])], corpo = [...tb.tBodies].flatMap(b => [...b.rows]).filter(r => !r.hidden && visivel(r));
  const nCol = Math.max(...[...cab, ...corpo].map(r => cels(r).reduce((a, c) => a + c.colSpan, 0)));
  const fonte = nCol > 9 ? 9 : nCol > 6 ? 10 : 11;
  const celula = (c, cabecalho) => {
    // o fundo pode estar na célula, num bloco dentro dela (mapa de calor) ou na linha (linha em destaque)
    const e = getComputedStyle(c), fundo = [e.backgroundColor, ...[...c.children].map(f => getComputedStyle(f).backgroundColor), getComputedStyle(c.parentElement).backgroundColor].find(x => !transparente(x));
    return { text: textoDe(c), options: { bold: cabecalho || +e.fontWeight >= 600, fontSize: fonte, fontFace: "Calibri", color: hex(e.color), valign: "middle",
      align: e.textAlign === "right" || e.textAlign === "end" ? "right" : e.textAlign === "center" ? "center" : "left",
      fill: { color: fundo ? hex(fundo) : cabecalho ? "F3F5F9" : "FFFFFF" }, border: { type: "solid", pt: 0.5, color: "E4E8EF" },
      ...(c.colSpan > 1 ? { colspan: c.colSpan } : {}), ...(c.rowSpan > 1 ? { rowspan: c.rowSpan } : {}) } };
  };
  // largura das colunas proporcional ao texto mais longo de cada uma (linhas sem célula mesclada)
  const larg = Array(nCol).fill(4);
  for (const r of [...cab, ...corpo]) if (cels(r).length === nCol) cels(r).forEach((c, k) => { larg[k] = Math.max(larg[k], Math.min(textoDe(c).length, 34)); });
  const soma = larg.reduce((a, b) => a + b, 0), colW = larg.map(l => +((l / soma) * 12.5).toFixed(3));
  const linhasCab = cab.map(r => cels(r).map(c => celula(c, true)));
  const pags = Math.max(1, Math.ceil(corpo.length / POR_SLIDE));
  for (let p = 0; p < pags; p++) {
    const s = slideBase(pptx, it, pags > 1 ? ` (${p + 1}/${pags})` : "");
    s.addText(it.sub, { x: 0.4, y: 0.8, w: 12.5, h: 0.3, fontSize: 12, color: "6B7385", fontFace: "Calibri" });
    s.addTable([...linhasCab, ...corpo.slice(p * POR_SLIDE, (p + 1) * POR_SLIDE).map(r => cels(r).map(c => celula(c, c.tagName === "TH" && cels(r).length === 1)))],
      { x: 0.4, y: 1.2, w: 12.5, colW, rowH: 0.3, margin: [2, 5, 2, 5] });
  }
}
/** Mês sem dado: a biblioteca grava a célula vazia; aqui o ponto é retirado do gráfico e da planilha embutida (fica como lacuna, não como zero). */
async function semVazios(buf) {
  const Zip = window.JSZip;
  if (!Zip) return buf;
  const zip = await Zip.loadAsync(buf);
  for (const nome of Object.keys(zip.files)) {
    if (/^ppt\/charts\/chart\d+\.xml$/.test(nome)) zip.file(nome, (await zip.file(nome).async("string")).replace(/<c:pt idx="\d+"><c:v><\/c:v><\/c:pt>/g, ""));
    if (/^ppt\/embeddings\/.*\.xlsx$/.test(nome)) {
      const x = await Zip.loadAsync(await zip.file(nome).async("arraybuffer"));
      for (const f of Object.keys(x.files)) if (/^xl\/worksheets\/sheet\d+\.xml$/.test(f)) x.file(f, (await x.file(f).async("string")).replace(/<c r="[A-Z]+\d+"><v><\/v><\/c>/g, ""));
      zip.file(nome, await x.generateAsync({ type: "arraybuffer", compression: "DEFLATE" }));
    }
  }
  return zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
}
async function gerarPptx(sel) {
  await carregarLib();
  const pptx = new window.PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = `Painel Nielsen Enlatados ALP MI — ${nomeAba()}`;
  pptx.defineSlideMaster({ title: "PAINEL", background: { color: "FFFFFF" },
    objects: [{ rect: { x: 0, y: 0, w: "100%", h: 0.14, fill: { color: "121A56" } } },
      { text: { text: rodape(), options: { x: 0.4, y: 7.0, w: 11.6, h: 0.3, fontSize: 10, color: "6B7385", fontFace: "Calibri" } } }],
    slideNumber: { x: 12.4, y: 7.0, w: 0.6, h: 0.3, fontSize: 10, color: "6B7385", fontFace: "Calibri", align: "right" } });
  for (const it of sel) (it.graf ? slideGrafico : slidesTabela)(pptx, it);
  const buf = await semVazios(await pptx.write({ outputType: "arraybuffer" }));
  const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" }));
  const a = h("a", { href: url, download: nomeArquivo("pptx") });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// ---------- PDF (folha de impressão: uma visualização por página, A4 deitado) ----------
async function gerarPdf(sel) {
  document.getElementById("folha-pdf")?.remove();
  const folha = h("div", { id: "folha-pdf" }, ...sel.map(it => {
    let corpo;
    if (it.graf) {
      const d = extrair(it.el), temLegenda = !!it.el.__opc.legend;
      corpo = [!temLegenda && d.series.length > 1 ? h("div", { class: "leg" }, ...d.series.map(s => h("span", {}, h("i", { style: `background:${s.cor}` }), s.nome))) : null,
        h("img", { src: echarts.getInstanceByDom(it.el).getDataURL({ pixelRatio: 2, backgroundColor: "#fff" }), alt: it.titulo })];
    } else {
      const copia = it.el.cloneNode(true);
      copia.querySelectorAll("tr[hidden]").forEach(r => r.remove());
      corpo = [copia];
    }
    return h("section", { class: "pg" }, h("h1", {}, it.titulo), it.sub ? h("p", { class: "sub" }, it.sub) : null, ...corpo, h("p", { class: "fonte" }, rodape()));
  }));
  document.body.append(folha);
  await Promise.all([...folha.querySelectorAll("img")].map(i => i.decode().catch(() => {})));
  caixa?.close();
  document.body.classList.add("imprimindo");
  const antes = document.title;
  document.title = nomeArquivo("pdf").replace(/\.pdf$/, ""); // nome sugerido pelo navegador ao salvar
  const fim = () => { document.body.classList.remove("imprimindo"); document.title = antes; folha.remove(); removeEventListener("afterprint", fim); };
  addEventListener("afterprint", fim);
  window.print();
}
