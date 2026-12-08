// Cor fixa por marca/fabricante em todo o painel (CLAUDE.md → Visual).
export const COR_FAB = { FRIBOI: "#0070C0", ODERICH: "#ED7D31", MARFRIG: "#00B050", FRISA: "#7030A0", SUPERBOM: "#BF9000", MIKITOS: "#A5A5A5" };
export const COR_MARCA = {
  KITUT: "#FF0000", BORDON: "#FFC000", ANGLO: "#002060", CARIOCA: "#FF66CC", TARGET: "#5B9BD5", PAMPEANO: "#00B050",
  ODERICH: "#ED7D31", FRISA: "#7030A0", SUPERBOM: "#BF9000",
  // fora da paleta do CLAUDE.md (escolhidas aqui; ajustar se o time preferir)
  SWIFT: "#843C0C", BERTIN: "#2F5597", FLUMINENSE: "#9DC3E6", HEREFORD: "#548235", PALATARE: "#A9D18E", SX: "#A5A5A5",
};
// comparativos: uma cor para o foco (Friboi) e outra para o mercado/categoria, iguais em todas as abas
export const COR = { friboi: "#0070C0", mercado: "#8C8C8C", anoAnt: "#7F7F7F", anoAtual: "#1F3864", sobe: "#2E8B57", desce: "#C0392B", neutro: "#A5A5A5" };
export const corFab = f => COR_FAB[f] ?? COR.neutro;
export const corMarca = m => COR_MARCA[m] ?? COR.neutro;
