"""Leitura de exports NielsenIQ (xlsx). Base da abrir_tolerante() do check-code, reescrita aqui."""
import io
import re
import zipfile

import openpyxl
import pandas as pd


def abrir_tolerante(caminho):
    """Abre o xlsx da NIQ corrigindo em memória o <u val="dash"/> do styles.xml, que o openpyxl rejeita."""
    entrada = zipfile.ZipFile(caminho)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as saida:
        for info in entrada.infolist():
            dados = entrada.read(info.filename)
            if info.filename == "xl/styles.xml":
                dados = re.sub(rb'<u val="dash"\s*/>', b"<u/>", dados)
            saida.writestr(info, dados)
    buf.seek(0)
    return openpyxl.load_workbook(buf, read_only=True, data_only=True)


def ler_tabelas(caminho):
    """Devolve [(nome_aba, DataFrame)] com cada tabela do arquivo.
    Cabeçalho = linha cuja coluna A == 'Markets'; dados até a primeira linha em branco (antes de 'Exportado:')."""
    wb = abrir_tolerante(caminho)
    tabelas = []
    for ws in wb.worksheets:
        cab, linhas = None, []
        for r in ws.iter_rows(values_only=True):
            if cab is None:
                if r and r[0] == "Markets":
                    cab = [str(c).strip() if c is not None else f"_col{i}" for i, c in enumerate(r)]
                continue
            if r[0] is None or str(r[0]).startswith("Exportado"):
                break
            linhas.append(r)
        if cab:
            tabelas.append((ws.title, pd.DataFrame(linhas, columns=cab)))
    wb.close()
    return tabelas


def tipo_tabela(df):
    """UPC (base check) | MARCA_SEG (DN/DP sem UPC) | NE (UPC sem T.BR) | None."""
    cols = set(df.columns)
    tem_tbr = df["Markets"].astype(str).str.startswith("T.BR").any()
    if "UPC" in cols:
        return "UPC" if tem_tbr else "NE"
    if "Distribuição Numerica" in cols or "Distribuição Ponderada" in cols:
        return "MARCA_SEG"
    return None
