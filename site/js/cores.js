// Cor fixa por marca/fabricante em todo o painel (CLAUDE.md → Visual).
export const COR_FAB = { FRIBOI: "#0070C0", ODERICH: "#ED7D31", MARFRIG: "#00B050", FRISA: "#7030A0", SUPERBOM: "#BF9000", MIKITOS: "#A5A5A5" };
export const COR_MARCA = {
  KITUT: "#FF0000", BORDON: "#FFC000", ANGLO: "#002060", CARIOCA: "#FF66CC", TARGET: "#5B9BD5", PAMPEANO: "#00B050",
  ODERICH: "#ED7D31", FRISA: "#7030A0", SUPERBOM: "#BF9000",
  // fora da paleta do CLAUDE.md (escolhidas aqui; ajustar se o time preferir)
  SWIFT: "#843C0C", BERTIN: "#2F5597", FLUMINENSE: "#9DC3E6", HEREFORD: "#548235", PALATARE: "#A9D18E", SX: "#A5A5A5",
};
// categorias (barras empilhadas): família de verdes (23/12/2026, a pedido do John), alternando escuro, médio, claro, verde-azulado e verde-limão
// para vizinhos na pilha não se confundirem; nunca cor de marca
export const COR_SEG = { FIAMBRE: "#14532D", SALSICHA: "#3FA34D", FEIJOADA: "#A9D6A0", CARNE: "#0E8F7E", ALMONDEGAS: "#C9D95B" };
// comparativos: uma cor para o foco (Friboi) e outra para o mercado/categoria, iguais em todas as abas
export const COR = { friboi: "#0070C0", mercado: "#8C8C8C", anoAnt: "#7F7F7F", anoAtual: "#1F3864", sobe: "#2E8B57", desce: "#C0392B", neutro: "#A5A5A5" };
// marca ou fabricante que ainda não está na paleta: cor de reserva escolhida pelo nome (sempre a mesma, em qualquer aba), para não cair todas no mesmo cinza
const RESERVA = ["#008080", "#C55A11", "#7B7B00", "#9E480E", "#636363", "#AA4499", "#117733", "#882255", "#44AA99", "#6A51A3"];
const reserva = n => { let x = 0; for (const ch of String(n)) x = (x * 31 + ch.codePointAt(0)) >>> 0; return RESERVA[x % RESERVA.length]; };
export const corMarca = m => COR_MARCA[m] ?? (m && m !== "OUTROS" ? reserva(m) : COR.neutro);
export const corFab = f => COR_FAB[f] ?? COR_MARCA[f] ?? (f && f !== "OUTROS" ? reserva(f) : COR.neutro);
