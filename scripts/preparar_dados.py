"""Lê os exports NIQ em entrada/, aplica regras.py e grava JSON colunar em build/ (fora do Git).

Uso: python scripts/preparar_dados.py [--corte MM/AAAA] [--entrada entrada] [--saida build]
Grava primeiro em build/_novo/, valida (validar_dados.py) e só então substitui build/.
"""
import argparse
import datetime as dt
import json
import shutil
import sys
from pathlib import Path

import pandas as pd

sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, str(Path(__file__).resolve().parent))
import regras  # noqa: E402
from niq import ler_tabelas, tipo_tabela  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent

COLS_UPC = {  # nome no export -> nome interno
    "Markets": "mercado", "Periods": "periodo_txt", "FABRICANTE": "fab_export", "MARCA": "marca",
    "SEGMENTO": "seg", "PESO/VOLUMEN": "peso", "ITEM": "item", "UPC": "upc",
    "Vendas (KG)": "kg", "Vendas Valor": "val",
    "Vendas (KG) Qualquer Promo": "kg_promo", "Vendas Valor Qualquer Promo": "val_promo",
    "Distribuição Numerica": "dn", "Distribuição Ponderada": "dp",
    "Taxa de Vendas (KG)": "taxa",  # giro (velocity) da NIQ: vendas por semana por ponto de DP, já ajustado ao tamanho do mercado
}
COLS_MARCA_SEG = {"Markets": "mercado", "Periods": "periodo_txt", "MARCA": "marca", "SEGMENTO": "seg",
                  "Vendas (KG)": "kg", "Vendas Valor": "val",
                  "Distribuição Numerica": "dn", "Distribuição Ponderada": "dp"}
NUM = ["kg", "val", "kg_promo", "val_promo", "dn", "dp", "taxa"]


def normalizar(df, mapa, avisos, nome):
    faltando = [c for c in mapa if c not in df.columns]
    obrig = {"Markets", "Periods", "MARCA", "SEGMENTO", "Vendas (KG)", "Vendas Valor"}
    if faltando:
        if obrig & set(faltando):
            sys.exit(f"ERRO: {nome} sem colunas obrigatórias: {sorted(obrig & set(faltando))}")
        avisos.append(f"{nome}: colunas ausentes {faltando} (métricas correspondentes ficam vazias)")
    df = df[[c for c in mapa if c in df.columns]].rename(columns=mapa).copy()
    for c in NUM:
        if c in df.columns:
            df[c] = pd.to_numeric(df[c], errors="coerce")
    for c in ("fab_export", "marca", "seg", "item"):
        if c in df.columns:
            df[c] = df[c].astype(str).str.strip().str.upper()
    df["mercado"] = df["mercado"].astype(str).map(regras.mercado)
    periodos = {}
    for t in df["periodo_txt"].unique():
        try:
            periodos[t] = regras.periodo(t)
        except ValueError as e:
            sys.exit(f"ERRO em {nome}: {e}. Ajuste regras.MESES; não vou adivinhar.")
    df["periodo"] = df["periodo_txt"].map(periodos)
    return df.drop(columns="periodo_txt")


def colunar(df, dims_cols, valores, casas):
    dims, linhas = {}, {}
    for c in dims_cols:
        cat = pd.Categorical(df[c])
        dims[c] = [str(x) for x in cat.categories]
        linhas[c] = cat.codes.tolist()
    for c in valores:
        s = df[c].round(casas.get(c, 2))
        linhas[c] = [None if pd.isna(x) else (int(x) if float(x).is_integer() else float(x)) for x in s]
    return dims, linhas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--corte", help="MM/AAAA esperado (padrão: último mês do export)")
    ap.add_argument("--entrada", default=str(RAIZ / "entrada"))
    ap.add_argument("--saida", default=str(RAIZ / "build"))
    a = ap.parse_args()

    entrada, saida = Path(a.entrada), Path(a.saida)
    avisos, tabelas = [], {"UPC": [], "MARCA_SEG": [], "DETALHE": []}
    arquivos = sorted(p for p in entrada.glob("*.xlsx") if not p.name.startswith("~$"))
    if not arquivos:
        sys.exit(f"ERRO: nenhum .xlsx em {entrada}")
    print("== Arquivos lidos")
    for arq in arquivos:
        for aba, df in ler_tabelas(arq):
            t = tipo_tabela(df)
            # export UPC com mercados além dos 8 da base check = abertura das regionais (canal, formato, UF, RM)
            if t in ("UPC", "NE"):
                t = "UPC" if df["Markets"].astype(str).map(regras.mercado_base).all() else "DETALHE"
            print(f"  {arq.name} [{aba}]: {len(df):,} linhas, tipo {t or 'não reconhecido'}")
            if t:
                tabelas[t].append(df)
            if t == "UPC":
                print("    colunas:", ", ".join(df.columns))
    if not tabelas["UPC"]:
        sys.exit("ERRO: export UPC (BASE CHECK, com T.BR) não encontrado.")
    if not tabelas["MARCA_SEG"]:
        avisos.append("Export Marca × Segmento ausente: DN/DP por marca indisponível (só DN/DP de item).")

    # ---------- UPC ----------
    bruto = normalizar(pd.concat(tabelas["UPC"], ignore_index=True), COLS_UPC, avisos, "export UPC")
    dup = bruto.duplicated(["mercado", "periodo", "upc"]).sum()
    if dup:
        sys.exit(f"ERRO: {dup} linhas duplicadas mercado × mês × UPC.")
    bruto["fab"] = [regras.fabricante(f, m) for f, m in zip(bruto.fab_export, bruto.marca)]
    novas = sorted(set(bruto.loc[bruto.fab_export.isin(regras.FABRICANTES_FRIBOI), "marca"]) - regras.MARCAS_FRIBOI)
    if novas:
        avisos.append(f"Marca nova de fabricante JBS fora da lista Friboi: {novas} (tratada como FRIBOI; confirmar).")
    bruto["motivo"] = [regras.motivo_exclusao(m, i, k) for m, i, k in zip(bruto.marca, bruto.item, bruto.kg)]
    excl = bruto[bruto.motivo.notna()]
    # linhas: todas as do export (T.BR + regionais); kg: só o T.BR, porque somar T.BR com regional conta o volume duas vezes
    kg_tbr = lambda g: round(float(g.loc[g.mercado == regras.MERCADO_TOTAL, "kg"].clip(lower=0).sum()), 1)  # noqa: E731
    exclusoes = {
        "linhas": int(len(excl)),
        "kg": kg_tbr(excl),
        "por_motivo": {m: {"linhas": int(len(g)), "kg": kg_tbr(g)} for m, g in excl.groupby("motivo")},
    }
    base = bruto[bruto.motivo.isna()].copy()

    corte = base.periodo.max()
    if a.corte:
        mm, aaaa = a.corte.split("/")
        esperado = f"{aaaa}-{int(mm):02d}"
        if esperado != corte:
            sys.exit(f"ERRO: corte informado {esperado}, mas o último mês do export é {corte}.")

    # UPC -> item (DN/DP = máximo entre UPCs, aproximado)
    n_upc = base.groupby("item").upc.nunique()
    multi = sorted(n_upc[n_upc > 1].index)
    base["emb"] = base.peso.astype(str).str.strip() + " g"
    attr_cols = ["fab", "marca", "seg", "emb"]
    conflito = base.groupby("item")[attr_cols].nunique().max(axis=1)
    if (conflito > 1).any():
        avisos.append(f"Itens com atributos diferentes entre UPCs (usado o mais frequente): {list(conflito[conflito > 1].index)}")
    agg = {"kg": "sum", "val": "sum", "kg_promo": "sum", "val_promo": "sum", "dn": "max", "dp": "max"}
    agg = {k: v for k, v in agg.items() if k in base.columns}
    fatos = base.groupby(["mercado", "periodo", "item"], as_index=False).agg(agg)
    fatos = giro_item(base, fatos, "mercado", avisos, "base check")
    attrs = base.groupby("item")[attr_cols].agg(lambda s: s.mode().iat[0])

    # ---------- Marca × Segmento ----------
    distrib = None
    if tabelas["MARCA_SEG"]:
        d = normalizar(pd.concat(tabelas["MARCA_SEG"], ignore_index=True), COLS_MARCA_SEG, avisos, "export Marca × Segmento")
        d = d[~d.marca.isin(regras.MARCAS_EXCLUIDAS)]
        sem_item = sorted(set(d.marca) - set(base.marca))
        if sem_item:
            lista = ", ".join(sem_item)  # fora da f-string: aspas iguais dentro dela quebram no Python 3.11
            avisos.append(f"Marcas sem nenhum item válido no export UPC retiradas do DN/DP: {lista}.")
            d = d[~d.marca.isin(sem_item)]
        ult = d.periodo.max()
        if ult < corte:
            avisos.append(f"Export Marca × Segmento vai só até {ult} e o UPC até {corte}: "
                          f"sem DN/DP por marca de {ult} em diante. Refazer o export Marca × Segmento no mesmo corte.")
        elif ult > corte:
            avisos.append(f"Export Marca × Segmento vai até {ult} e o UPC até {corte}: meses depois de {corte} descartados.")
        d = d[(d.periodo >= base.periodo.min()) & (d.periodo <= corte)]
        distrib = d

    # ---------- avisos de cobertura e reprocessamento ----------
    reg = fatos[fatos.mercado != regras.MERCADO_TOTAL].groupby("periodo").kg.sum()
    tbr = fatos[fatos.mercado == regras.MERCADO_TOTAL].groupby("periodo").kg.sum()
    cobertura = (reg / tbr * 100).round(1)
    regioes_lidas = sorted(set(fatos.mercado) - {regras.MERCADO_TOTAL})
    ant = saida / "fatos.json"
    if ant.exists():
        try:
            j = json.loads(ant.read_text(encoding="utf-8"))
            dm, L = j["dims"], j["linhas"]
            old = pd.DataFrame({"mercado": [dm["mercado"][i] for i in L["mercado"]],
                                "periodo": [dm["periodo"][i] for i in L["periodo"]], "kg": L["kg"]})
            old = old[old.mercado == regras.MERCADO_TOTAL].groupby("periodo").kg.sum()
            dif = ((tbr.reindex(old.index) / old - 1) * 100).dropna()
            dif = dif[dif.abs() > 0.5]
            if len(dif):
                avisos.append("Reprocessamento NIQ > 0,5% no volume T.BR: " +
                              ", ".join(f"{p} {v:+.1f}%" for p, v in dif.items()))
        except Exception as e:  # noqa: BLE001
            avisos.append(f"Não consegui comparar com o fatos.json anterior: {e}")

    # ---------- gravação ----------
    novo = saida / "_novo"
    if novo.exists():
        shutil.rmtree(novo)
    novo.mkdir(parents=True)
    # DN, DP e giro com casas de sobra: a tela arredonda de novo (0 a 2 casas) e arredondar duas vezes desloca o último dígito
    casas = {"kg": 3, "val": 2, "kg_promo": 3, "val_promo": 2, "dn": 4, "dp": 4, "giro": 5}

    dims, linhas = colunar(fatos, ["mercado", "periodo", "item"], list(agg) + (["giro"] if "giro" in fatos.columns else []), casas)
    attrs = attrs.reindex(dims["item"])
    item_attr = {}
    for c in attr_cols:
        cats = sorted(attrs[c].unique())
        dims[c] = cats
        item_attr[c] = [cats.index(v) for v in attrs[c]]
    item_attr["multi_upc"] = [1 if i in multi else 0 for i in dims["item"]]
    gravar(novo / "fatos.json", {"dims": dims, "item_attr": item_attr, "linhas": linhas})

    if distrib is not None:
        dd, dl = colunar(distrib, ["mercado", "periodo", "marca", "seg"], ["kg", "val", "dn", "dp"], casas)
        gravar(novo / "distrib.json", {"dims": dd, "linhas": dl})

    abertura = tratar_abertura(tabelas["DETALHE"], fatos, corte, avisos) if tabelas["DETALHE"] else None
    if abertura:
        gravar(novo / "abertura.json", abertura)
    canal_itens = tratar_canal_itens(tabelas["DETALHE"], fatos, corte, avisos) if tabelas["DETALHE"] else None
    if canal_itens:
        gravar(novo / "canal_itens.json", canal_itens)

    meta = {
        "corte": corte, "atualizado_em": dt.date.today().isoformat(),
        "fonte": "NielsenIQ RMS, AS Mod + C&C",
        "periodos": sorted(fatos.periodo.unique()),
        "exclusoes": exclusoes, "avisos": avisos, "regioes_lidas": regioes_lidas,
        "cobertura_regional_pct": {p: float(v) for p, v in cobertura.items()},
        "itens_multi_upc": len(multi),
        "marcas_com_item_excluido": sorted(set(bruto.loc[bruto.item.isin(regras.ITENS_EXCLUIDOS), "marca"])),
        "segmentos": regras.SEGMENTOS,
        "regras": {
            "marcas_friboi": sorted(regras.MARCAS_FRIBOI), "fabricantes_friboi": sorted(regras.FABRICANTES_FRIBOI),
            "marcas_excluidas": sorted(regras.MARCAS_EXCLUIDAS), "itens_excluidos": sorted(regras.ITENS_EXCLUIDOS),
        },
        "marcas_por_fabricante": {f: sorted(g.marca.unique()) for f, g in base.groupby("fab")},
        "versao_dados": 1,
    }
    gravar(novo / "meta.json", meta)

    print(f"\n== Base: corte {corte}; {len(meta['periodos'])} meses ({meta['periodos'][0]} a {corte}); "
          f"{len(regioes_lidas)} regionais + T.BR; {len(dims['item'])} itens ({len(multi)} com mais de um UPC)")
    print(f"   linhas de fato: {len(fatos):,}; excluídas: {exclusoes['linhas']:,} linhas / {exclusoes['kg']/1000:,.1f} t no T.BR")
    for m, v in exclusoes["por_motivo"].items():
        print(f"     - {m}: {v['linhas']:,} linhas, {v['kg']/1000:,.1f} t no T.BR")
    for av in avisos:
        print("   AVISO:", av)

    import sinais
    sinais.gerar(novo)
    import validar_dados
    status = validar_dados.validar(novo)
    if status == "falha":
        print("\nValidação FALHOU: build/ não foi alterado.")
        sys.exit(1)
    gerados = {f.name for f in novo.iterdir()}
    for velho in saida.glob("*.json"):  # export que faltou este mês não pode deixar o arquivo do mês passado para ser publicado
        if velho.name not in gerados:
            velho.unlink()
            print(f"   AVISO: {velho.name} do processamento anterior apagado (não foi gerado desta vez).")
    for f in novo.iterdir():
        shutil.move(str(f), saida / f.name)
    novo.rmdir()
    print(f"\nGravado em {saida}/ ({sum(f.stat().st_size for f in saida.glob('*.json'))/1e6:.2f} MB).")
    sys.exit(0 if status == "ok" else 2)


def tratar_abertura(dfs, fatos, corte, avisos):
    """Abertura das regionais: mercado × mês × marca × segmento (sem item nem UPC), só os mercados de regras.ABERTURA.
    Mesmas exclusões da base. Confere com a base os mercados que se repetem e a soma dos canais."""
    cols = {"Markets": "nome", "Periods": "periodo_txt", "FABRICANTE": "fab_export", "MARCA": "marca", "SEGMENTO": "seg",
            "ITEM": "item", "UPC": "upc", "Vendas (KG)": "kg", "Vendas Valor": "val", "Vendas (KG) Qualquer Promo": "kg_promo"}
    d = pd.concat(dfs, ignore_index=True)
    falta = [c for c in cols if c not in d.columns]
    if falta:
        avisos.append(f"Abertura das regionais ignorada: colunas ausentes {falta}.")
        return None
    d = d[list(cols)].rename(columns=cols)
    d["nome"] = d.nome.astype(str).str.strip()
    d = d.drop_duplicates(["nome", "periodo_txt", "upc"])
    for c in ("kg", "val", "kg_promo"):
        d[c] = pd.to_numeric(d[c], errors="coerce")
    for c in ("fab_export", "marca", "seg", "item"):
        d[c] = d[c].astype(str).str.strip().str.upper()
    d = d[[regras.motivo_exclusao(m, i, k) is None for m, i, k in zip(d.marca, d.item, d.kg)]]
    d["periodo"] = d.periodo_txt.map({t: regras.periodo(t) for t in d.periodo_txt.unique()})
    d = d[(d.periodo >= fatos.periodo.min()) & (d.periodo <= corte)]
    d[["val", "kg_promo"]] = d[["val", "kg_promo"]].fillna(0)

    # 1) mercados que também estão na base check têm de dar o mesmo volume
    rep = d[d.nome.map(regras.mercado_base)]
    if len(rep):
        a = rep.assign(mercado=rep.nome.map(regras.mercado)).groupby("mercado").kg.sum()
        b = fatos.groupby("mercado").kg.sum().reindex(a.index)
        dif = ((a / b - 1) * 100).abs()
        if (dif > 0.1).any():
            avisos.append("Abertura das regionais NÃO bate com a base check em: " +
                          ", ".join(f"{m} {v:.2f}%" for m, v in dif[dif > 0.1].items()))
    fora = sorted(set(d.nome) - set(regras.ABERTURA) - set(rep.nome))
    d = d[d.nome.isin(regras.ABERTURA)]
    if d.empty:
        return None
    d["pai"] = d.nome.map(lambda n: regras.ABERTURA[n][0])
    d["grupo"] = d.nome.map(lambda n: regras.ABERTURA[n][1])

    # 2) autosserviço + cash & carry tem de fechar com a regional
    canal = d[d.grupo == "canal"].groupby("pai").kg.sum()
    tot = fatos.groupby("mercado").kg.sum().reindex(canal.index)
    dif = ((canal / tot - 1) * 100).abs()
    if (dif > 0.5).any():
        avisos.append("Abertura: autosserviço + cash & carry não fecha com a regional em: " +
                      ", ".join(f"{m} {v:.2f}%" for m, v in dif[dif > 0.5].items()))

    g = d.groupby(["nome", "periodo", "marca", "seg"], as_index=False)[["kg", "val", "kg_promo"]].sum()
    g = g[g.kg > 0]
    dims, linhas = colunar(g.rename(columns={"nome": "mercado"}), ["mercado", "periodo", "marca", "seg"],
                           ["kg", "val", "kg_promo"], {"kg": 2, "val": 1, "kg_promo": 2})
    mercados = {n: {"pai": regras.ABERTURA[n][0], "grupo": regras.ABERTURA[n][1], "rot": regras.ABERTURA[n][2]} for n in dims["mercado"]}
    print(f"   Abertura das regionais: {len(mercados)} mercados, {len(g):,} linhas (marca × segmento × mês); "
          f"{len(fora)} mercados do export fora da lista (microáreas e recortes sobrepostos)")
    return {"dims": dims, "linhas": linhas, "mercados": mercados, "grupos": regras.GRUPOS_ABERTURA, "fora": fora}


def giro_item(upc, itens, col_mercado, avisos, nome):
    """Giro (velocity) por item, a partir da "Taxa de Vendas (KG)" que a NIQ entrega por UPC.
    A taxa da NIQ é vendas ÷ (k × DP), com k igual para todos os UPCs do mesmo mercado e mês (k cresce com o tamanho do
    mercado e com o número de semanas do mês). Por isso o item fica: giro = kg do item ÷ (k × DP do item).
    Item com um UPC só: é exatamente a taxa da NIQ. Item com vários UPCs: usa o DP máximo (aproximado, como o DP)."""
    if "taxa" not in upc.columns:
        avisos.append(f"{nome}: sem a coluna Taxa de Vendas (KG); giro por item indisponível.")
        return itens
    u = upc[(upc.kg > 0) & (upc.dp > 0) & (upc.taxa > 0)]
    k = (u.kg / (u.taxa * u.dp)).groupby([u[col_mercado], u.periodo]).agg(["median", "min", "max"])
    # com DP pequeno o arredondamento do export pesa: a mediana é estável; avisa só se o miolo não for constante
    q = (u.kg / (u.taxa * u.dp))[u.dp >= 5].groupby([u[col_mercado], u.periodo]).agg(lambda x: x.quantile(0.9) / x.quantile(0.1) - 1)
    if len(q) and (q > 0.02).any():
        avisos.append(f"{nome}: a Taxa de Vendas não segue vendas ÷ (k × DP) em {int((q > 0.02).sum())} mercado × mês; conferir o giro.")
    itens = itens.merge(k["median"].rename("k_giro").reset_index(), on=[col_mercado, "periodo"], how="left")
    ok = (itens.kg > 0) & (itens.dp > 0) & (itens.k_giro > 0)
    itens["giro"] = (itens.kg / (itens.k_giro * itens.dp)).where(ok)
    return itens.drop(columns="k_giro")


def tratar_canal_itens(dfs, fatos, corte, avisos):
    """Canal por item: mercado × mês × item nos mercados de regras.ABERTURA (canal, formato, UF, RM), para o filtro Canal da aba Itens.
    Mesmas exclusões da base; só itens que existem na base principal. DN/DP = máximo entre os UPCs do item (aproximado)."""
    cols = {"Markets": "nome", "Periods": "periodo_txt", "MARCA": "marca", "ITEM": "item", "UPC": "upc",
            "Vendas (KG)": "kg", "Vendas Valor": "val", "Vendas (KG) Qualquer Promo": "kg_promo",
            "Distribuição Numerica": "dn", "Distribuição Ponderada": "dp", "Taxa de Vendas (KG)": "taxa"}
    d = pd.concat(dfs, ignore_index=True)
    falta = [c for c in cols if c not in d.columns]
    if falta:
        avisos.append(f"Canal por item ignorado: colunas ausentes {falta}.")
        return None
    d = d[list(cols)].rename(columns=cols)
    d["nome"] = d.nome.astype(str).str.strip()
    d = d[d.nome.isin(regras.ABERTURA)].drop_duplicates(["nome", "periodo_txt", "upc"])
    if d.empty:
        return None
    for c in ("kg", "val", "kg_promo", "dn", "dp", "taxa"):
        d[c] = pd.to_numeric(d[c], errors="coerce")
    for c in ("marca", "item"):
        d[c] = d[c].astype(str).str.strip().str.upper()
    d = d[[regras.motivo_exclusao(m, i, k) is None for m, i, k in zip(d.marca, d.item, d.kg)]]
    d["periodo"] = d.periodo_txt.map({t: regras.periodo(t) for t in d.periodo_txt.unique()})
    d = d[(d.periodo >= fatos.periodo.min()) & (d.periodo <= corte)]
    d[["val", "kg_promo"]] = d[["val", "kg_promo"]].fillna(0)
    fora = sorted(set(d.item) - set(fatos.item))
    if fora:
        avisos.append(f"Canal por item: {len(fora)} itens do export de abertura não existem na base check e ficaram de fora.")
        d = d[~d.item.isin(fora)]
    g = d.groupby(["nome", "periodo", "item"], as_index=False).agg({"kg": "sum", "val": "sum", "kg_promo": "sum", "dn": "max", "dp": "max"})
    g = giro_item(d, g, "nome", avisos, "abertura por item")
    g = g[g.kg > 0]
    dims, linhas = colunar(g.rename(columns={"nome": "mercado"}), ["mercado", "periodo", "item"],
                           ["kg", "val", "kg_promo", "dn", "dp"] + (["giro"] if "giro" in g.columns else []),
                           {"kg": 3, "val": 2, "kg_promo": 3, "dn": 3, "dp": 3, "giro": 5})
    print(f"   Canal por item: {len(dims['mercado'])} mercados, {len(g):,} linhas (item × mês)")
    return {"dims": dims, "linhas": linhas}


def gravar(caminho, obj):
    caminho.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
