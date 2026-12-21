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

# ---------- Abertura das regionais (exports NORDESTE, REGIOES, SUDESTE) ----------
# nome do mercado no export -> (regional pai, grupo, rótulo na tela). Só o que está aqui entra no painel.
# Ficam de fora de propósito: microáreas (zonas de Gde SP/Gde RJ, praças do Int SP), recortes que cruzam duas regionais
# (AS SP, AS RJ), "T.BR AS Gdes Cadeias Ampliado" e formato × região metropolitana — bases pequenas ou sobrepostas.
# UF e região metropolitana só existem para o autosserviço (AS); a NIQ não abre o cash & carry (C&C) nesse nível.
GRUPOS_ABERTURA = {"canal": "Canal", "formato": "Formato de loja (autosserviço)",
                   "uf": "UF ou área (autosserviço)", "rm": "Região metropolitana (autosserviço)"}


def _canal_formato(sufixo, pai, hiper=True):
    d = {f"AS {sufixo}": (pai, "canal", "Autosserviço"), f"C&C {sufixo}": (pai, "canal", "Atacarejo (C&C)"),
         f"AS Super Gde {sufixo}": (pai, "formato", "Supermercado grande"), f"AS Super Peq {sufixo}": (pai, "formato", "Supermercado pequeno")}
    if hiper:
        d[f"AS Hiper {sufixo}"] = (pai, "formato", "Hipermercado")
    return d


ABERTURA = {
    "T.BR AS": ("T.BR", "canal", "Autosserviço"), "T.BR C&C": ("T.BR", "canal", "Atacarejo (C&C)"),
    "T.BR AS Hiper": ("T.BR", "formato", "Hipermercado"), "T.BR AS Super Gde": ("T.BR", "formato", "Supermercado grande"),
    "T.BR AS Super Peq": ("T.BR", "formato", "Supermercado pequeno"),
    **_canal_formato("NE", "NE"), **_canal_formato("CO", "CO"), **_canal_formato("Sul", "Sul"),
    **_canal_formato("Gde RJ", "Gde RJ", hiper=False), **_canal_formato("Gde SP", "Gde SP"),
    **_canal_formato("Int SP", "Int SP"), **_canal_formato("MG+ES+Int RJ", "MG+ES+Int RJ"),
    # Nordeste
    "AS AL": ("NE", "uf", "AL"), "AS BA": ("NE", "uf", "BA"), "AS BA+SE": ("NE", "uf", "BA + SE"), "AS CE": ("NE", "uf", "CE"),
    "AS MA+PI": ("NE", "uf", "MA + PI"), "AS PB": ("NE", "uf", "PB"), "AS PE": ("NE", "uf", "PE"),
    "AS Reg Met Fortaleza": ("NE", "rm", "RM Fortaleza"), "AS Reg Met Recife": ("NE", "rm", "RM Recife"),
    "AS Reg Met Salvador": ("NE", "rm", "RM Salvador"),
    "AS Reg Met Aracaju+Reg Met Natal+Reg Met Joao Pessoa+Gde Teresina": ("NE", "rm", "RM Aracaju + Natal + João Pessoa + Gde Teresina"),
    # Centro-Oeste
    "AS DF": ("CO", "uf", "DF"), "AS MS": ("CO", "uf", "MS"), "AS MT": ("CO", "uf", "MT"), "Interno AS GO": ("CO", "uf", "GO interior"),
    "AS Campo Grande": ("CO", "rm", "Campo Grande"), "AS Reg Met Goiania": ("CO", "rm", "RM Goiânia"),
    # Sul
    "AS PR": ("Sul", "uf", "PR"), "AS RS": ("Sul", "uf", "RS"), "AS SC": ("Sul", "uf", "SC"), "AS Int PR": ("Sul", "uf", "PR interior"),
    "AS Reg Met POA": ("Sul", "rm", "RM Porto Alegre"),
    # MG + ES + interior do RJ
    "AS MG": ("MG+ES+Int RJ", "uf", "MG"), "AS Int MG": ("MG+ES+Int RJ", "uf", "MG interior"), "AS ES": ("MG+ES+Int RJ", "uf", "ES"),
    "AS Int RJ": ("MG+ES+Int RJ", "uf", "RJ interior"),
    "AS Reg Met BH": ("MG+ES+Int RJ", "rm", "RM Belo Horizonte"), "AS Reg Met Vitoria": ("MG+ES+Int RJ", "rm", "RM Vitória"),
}


def mercado_base(nome: str) -> bool:
    """True para os 8 mercados da base check (T.BR AS Mod+C&C e as 7 regionais AS Mod+C&C)."""
    nome = nome.strip()
    return nome == "T.BR AS Mod+C&C" or (nome.startswith(PREFIXO_REGIONAL) and nome[len(PREFIXO_REGIONAL):].strip() in REGIOES)


SEGMENTOS = {"FIAMBRE": "Fiambre", "SALSICHA": "Salsicha", "FEIJOADA": "Feijoada",
             "CARNE": "Carne em conserva", "ALMONDEGAS": "Almôndegas"}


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
