"""Regras de negócio do painel (iguais às do Check Nielsen). Único lugar com de-para e exclusões."""

# Fabricante: tudo que é JBS vira FRIBOI. Seara e Confiança NÃO entram (não aparecem neste export).
FABRICANTES_FRIBOI = {"JBS", "ANGLO", "FRIBOI", "JBS/ANGLO"}
MARCAS_FRIBOI = {"BORDON", "KITUT", "ANGLO", "TARGET", "CARIOCA", "SWIFT", "BERTIN", "FLUMINENSE", "HEREFORD"}

# Exclusões
MARCAS_EXCLUIDAS = {"PL"}  # private label
ITENS_EXCLUIDOS = {"FRISA SALSICHA LATA 180GX24", "SX FIAMBRE LATA 320G"}

# Mercados: nome do export -> nome curto no painel
MERCADO_TOTAL = "T.BR"
PREFIXO_REGIONAL = "AS Mod+C&C "
REGIOES = ["NE", "MG+ES+Int RJ", "Gde RJ", "Gde SP", "Int SP", "Sul", "CO"]

# Mês pela primeira palavra de Periods ("agosto 26 - até s4 23/08/26"). Grafia fora daqui = abortar.
MESES = {"jan": 1, "fev": 2, "março": 3, "marco": 3, "abril": 4, "maio": 5, "junho": 6,
         "julho": 7, "agosto": 8, "set": 9, "out": 10, "nov": 11, "dez": 12}

SEGMENTOS = {"FIAMBRE": "Fiambre", "SALSICHA": "Salsicha", "FEIJOADA": "Feijoada",
             "CARNE": "Carne", "ALMONDEGAS": "Almôndegas"}


def fabricante(fab_export: str, marca: str) -> str:
    """De-para de fabricante."""
    if fab_export in FABRICANTES_FRIBOI or marca in MARCAS_FRIBOI:
        return "FRIBOI"
    return fab_export


def mercado(nome: str) -> str:
    nome = nome.strip()
    if nome.startswith("T.BR"):
        return MERCADO_TOTAL
    if nome.startswith(PREFIXO_REGIONAL):
        return nome[len(PREFIXO_REGIONAL):].strip()
    return nome


def periodo(texto: str) -> str:
    """'agosto 26 - até s4 23/08/26' -> '2026-08'. Levanta ValueError se a grafia não for reconhecida."""
    partes = str(texto).strip().split()
    if len(partes) < 2 or partes[0].lower() not in MESES or not partes[1].isdigit():
        raise ValueError(f"período não reconhecido: {texto!r}")
    return f"20{int(partes[1]):02d}-{MESES[partes[0].lower()]:02d}"


def motivo_exclusao(marca: str, item: str, kg) -> str | None:
    if marca in MARCAS_EXCLUIDAS:
        return "marca PL"
    if item in ITENS_EXCLUIDOS:
        return "item da lista de exclusão"
    if kg is None or kg != kg or kg <= 0:  # vazio, NaN ou <= 0
        return "KG vazio ou <= 0"
    return None
