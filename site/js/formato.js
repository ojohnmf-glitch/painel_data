// Formatação pt-BR (vírgula decimal). 1 casa em % e pp; volume em t; valor em R$ mi.
const cache = new Map();
const nf = d => {
  if (!cache.has(d)) cache.set(d, new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }));
  return cache.get(d);
};
const ok = x => x != null && Number.isFinite(x);
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

// um só arredondamento em todo o painel (o do Intl, meio para cima) e um só sinal de menos (U+2212)
export const num = (x, d = 0) => (ok(x) ? nf(d).format(x).replace(/^-/, "−") : "—");
/** Sinal do número já arredondado em d casas: 0 quando arredonda para zero. */
const sinalDe = (x, d) => (/[1-9]/.test(nf(d).format(Math.abs(x))) ? Math.sign(x) : 0);
export const casasT = v => (Math.abs(v) < 100 ? 1 : 0);
// abaixo de 100 kg a tonelada com 1 casa viraria "0,0 t": mostra em kg
const miudo = kg => kg !== 0 && Math.abs(kg) < 100;
export const t = kg => (!ok(kg) ? "—" : miudo(kg) ? num(kg, 0) + " kg" : num(kg / 1000, casasT(kg / 1000)) + " t");
const pouco = val => val !== 0 && Math.abs(val) < 1e5;
export const mi = val => (!ok(val) ? "—" : pouco(val) ? "R$ " + num(val / 1000, 0) + " mil" : "R$ " + num(val / 1e6, 1) + " mi");
export const pct = x => (ok(x) ? num(x, 1) + "%" : "—");
export const sinal = (x, d = 1) => {
  if (!ok(x)) return "—";
  const s = sinalDe(x, d);
  return (s > 0 ? "+" : s < 0 ? "−" : "±") + nf(d).format(Math.abs(x));
};
export const pp = x => (ok(x) ? sinal(x) + " p.p." : "—");
export const ppt = pp;
export const varPct = x => (ok(x) ? sinal(x) + "%" : "—");
export const preco = (val, kg) => (kg >= 1000 ? "R$ " + num(val / kg, 2) : "");
export const mes = p => `${MES[+p.slice(5) - 1]}/${p.slice(2, 4)}`;
/** Intervalo de meses por extenso: "nov/26", "jan–nov/26" ou "dez/25–nov/26". */
const intervalo = ms => (ms.length === 1 ? mes(ms[0])
  : ms[0].slice(0, 4) === ms.at(-1).slice(0, 4) ? `${MES[+ms[0].slice(5) - 1]}–${mes(ms.at(-1))}` : `${mes(ms[0])}–${mes(ms.at(-1))}`);
/** Meses escolhidos à mão (filtro Mês com vários meses) podem ter buracos: cada trecho seguido vira um intervalo ("jan–mar + jul/26"). */
const trechos = ms => { const n = p => +p.slice(0, 4) * 12 + +p.slice(5), out = []; for (const p of ms) { const u = out.at(-1); if (u && n(p) - n(u.at(-1)) === 1) u.push(p); else out.push([p]); } return out; };
const comBuracos = (ms, um, sufAno) => { const t = trechos(ms), mesmoAno = ms[0].slice(0, 4) === ms.at(-1).slice(0, 4), m = p => MES[+p.slice(5) - 1];
  return mesmoAno ? t.map(x => (x.length === 1 ? m(x[0]) : `${m(x[0])}–${m(x.at(-1))}`)).join(" + ") + sufAno(ms[0]) : t.map(um).join(" + "); };
export const periodo = ms => (!ms?.length ? "—" : trechos(ms).length === 1 ? intervalo(ms) : comBuracos(ms, intervalo, p => "/" + p.slice(2, 4)));
/** Mês e intervalo com o ano por extenso, para o cabeçalho (22/12/2026): "nov 2026", "jan–nov 2026", "dez 2025–nov 2026". */
export const mesLongo = p => `${MES[+p.slice(5) - 1]} ${p.slice(0, 4)}`;
const intervaloLongo = ms => (ms.length === 1 ? mesLongo(ms[0])
  : ms[0].slice(0, 4) === ms.at(-1).slice(0, 4) ? `${MES[+ms[0].slice(5) - 1]}–${mesLongo(ms.at(-1))}` : `${mesLongo(ms[0])}–${mesLongo(ms.at(-1))}`);
export const periodoLongo = ms => (!ms?.length ? "—" : trechos(ms).length === 1 ? intervaloLongo(ms) : comBuracos(ms, intervaloLongo, p => " " + p.slice(0, 4)));
/** Rótulo do período escolhido. "YTD" só para o acumulado do ano. */
export const rotPeriodo = (modo, ms) => (modo === "YTD" ? "YTD " : modo === "Últimos 3 meses" ? "últimos 3 meses, " : modo === "12 meses móveis" ? "últimos 12 meses, " : "") + periodo(ms);
export const classeVar = (x, d = 1) => (!ok(x) ? "" : sinalDe(x, d) > 0 ? "sobe" : sinalDe(x, d) < 0 ? "desce" : "");
// valor de uma medida: kg -> t, val -> R$ mi
export const medida = (campo, v) => (campo === "val" ? mi(v) : t(v));
export const deltaMedida = (campo, d) =>
  !ok(d) ? "—" : campo === "val" ? (pouco(d) ? sinal(d / 1000, 0) + " mil" : sinal(d / 1e6, 1) + " mi")
    : d === 0 ? "±0 t" : miudo(d) ? sinal(d, 0) + " kg" : sinal(d / 1000, casasT(d / 1000)) + " t";
/** Nome do mercado na tela: o código NIQ "T.BR" aparece como "Brasil". */
const NOME_REG = { "T.BR": "Brasil", NE: "Nordeste", CO: "Centro-Oeste", "Gde RJ": "Grande RJ", "Gde SP": "Grande SP", "Int SP": "Interior SP", "MG+ES+Int RJ": "MG + ES + Int. RJ", Sul: "Sul" };
export const regiao = m => NOME_REG[m] ?? m;
/** Variação de índice em pontos, sem casas: "+1 pt", "−2 pts". O plural segue o número já arredondado (o mesmo que aparece). */
export const pts = d => (ok(d) ? `${sinal(d, 0)} ${Math.abs(+d.toFixed(0)) === 1 ? "pt" : "pts"}` : "—");
