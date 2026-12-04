"""Valida o JSON tratado (doc 03 §6). Falha = não publica.

Uso: python scripts/validar_dados.py [pasta]   (padrão: build/)
Saída: 0 = ok; 1 = falha; 2 = pendente (âncoras do check não preenchidas).
"""
import json
import sys
from pathlib import Path

import pandas as pd

sys.stdout.reconfigure(encoding="utf-8")
RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
import regras  # noqa: E402


def carregar_fatos(pasta):
    j = json.loads((pasta / "fatos.json").read_text(encoding="utf-8"))
    d, L, A = j["dims"], j["linhas"], j["item_attr"]
    df = pd.DataFrame({k: v for k, v in L.items()})
    for c in ("mercado", "periodo", "item"):
        df[c] = pd.Categorical.from_codes(df[c], d[c])
    for c in ("fab", "marca", "seg"):
        df[c] = pd.Categorical.from_codes([A[c][i] for i in L["item"]], d[c])
    return df


def indicadores_ytd(df, corte):
    """Share volume Friboi, volume do mercado (t) e preço médio (R$/kg) — YTD, T.BR, todas as categorias."""
    ano = corte[:4]
    x = df[(df.mercado == regras.MERCADO_TOTAL) & (df.periodo.astype(str) >= f"{ano}-01") & (df.periodo.astype(str) <= corte)]
    kg, val = x.kg.sum(), x.val.sum()
    return {
        "share_volume_friboi_ytd_pct": x.loc[x.fab == "FRIBOI", "kg"].sum() / kg * 100,
        "volume_mercado_ytd_t": kg / 1000,
        "preco_medio_ytd_rs_kg": val / kg,
    }


def validar(pasta=RAIZ / "build"):
    pasta = Path(pasta)
    falhas, avisos = [], []
    meta = json.loads((pasta / "meta.json").read_text(encoding="utf-8"))
    corte = meta["corte"]
    df = carregar_fatos(pasta)
    print(f"\n== Validação (corte {corte})")

    # janela de 13 meses completa no T.BR
    a, m = int(corte[:4]), int(corte[5:])
    janela = [f"{(a * 12 + m - 1 - k) // 12}-{(a * 12 + m - 1 - k) % 12 + 1:02d}" for k in range(13)]
    tem = set(df.loc[df.mercado == regras.MERCADO_TOTAL, "periodo"].astype(str))
    if faltam := [p for p in janela if p not in tem]:
        falhas.append(f"meses faltando na janela de 13 meses: {faltam}")
    # valores
    for c in ("kg", "val", "kg_promo", "val_promo"):
        if c in df and (df[c] < 0).any():
            falhas.append(f"{c} negativo em {(df[c] < 0).sum()} linhas")
    for c in ("dn", "dp"):
        if c in df and ((df[c] < 0) | (df[c] > 100)).any():
            falhas.append(f"{c.upper()} fora de 0–100")
    if df.duplicated(["mercado", "periodo", "item"]).any():
        falhas.append("linhas duplicadas mercado × mês × item")
    # cobertura regional
    cob = meta.get("cobertura_regional_pct", {})
    fora = {p: v for p, v in cob.items() if not 75 <= v <= 90}
    if fora:
        avisos.append(f"soma das 7 regionais fora de 75–90% do T.BR em {fora}")
    # Marca × Segmento
    dist = pasta / "distrib.json"
    if dist.exists():
        j = json.loads(dist.read_text(encoding="utf-8"))
        d, L = j["dims"], j["linhas"]
        ds = pd.DataFrame({c: [d[c][i] for i in L[c]] for c in ("mercado", "periodo", "marca", "seg")})
        ds["kg_ms"] = L["kg"]
        f = df.assign(**{c: df[c].astype(str) for c in ("mercado", "periodo", "marca", "seg")})
        f = f.groupby(["mercado", "periodo", "marca", "seg"], as_index=False).kg.sum()
        cmp = f.merge(ds, how="inner")
        cmp = cmp[~cmp.marca.isin(meta.get("marcas_com_item_excluido", []))]  # diferença esperada
        dif = ((cmp.kg / cmp.kg_ms - 1).abs() > 0.005).sum()
        if dif:
            avisos.append(f"{dif} combinações marca × segmento × mercado × mês com KG UPC ≠ Marca × Segmento (> 0,5%)")
    else:
        avisos.append("sem distrib.json (export Marca × Segmento): conferência cruzada de KG não feita")
    # tamanho
    mb = sum(f.stat().st_size for f in pasta.glob("*.json")) / 1e6
    if mb > 5:
        falhas.append(f"dados com {mb:.1f} MB (> 5 MB)")

    # âncoras com o check
    arq = RAIZ / "scripts" / "ancoras.json"
    if not arq.exists():
        arq = RAIZ / "scripts" / "ancoras.exemplo.json"
        avisos.append("scripts/ancoras.json não existe: copie ancoras.exemplo.json e preencha com o deck do check")
    anc = json.loads(arq.read_text(encoding="utf-8"))
    mm, aaaa = anc["corte"].split("/")
    calc = indicadores_ytd(df, corte)
    tol = anc["tolerancia"]
    pendente = False
    print(f"   Âncoras (T.BR, YTD jan–{corte[5:]}/{corte[2:4]}):")
    if f"{aaaa}-{int(mm):02d}" != corte:
        falhas.append(f"ancoras.json é do corte {anc['corte']}, a base é {corte}")
    regras_tol = {"share_volume_friboi_ytd_pct": ("pp", tol["share_pp"]),
                  "volume_mercado_ytd_t": ("%", tol["volume_pct"]),
                  "preco_medio_ytd_rs_kg": ("%", tol["preco_pct"])}
    for k, (tipo, t) in regras_tol.items():
        ref, v = anc.get(k), calc[k]
        if ref is None:
            pendente = True
            print(f"     {k}: painel {v:,.2f} · check PENDENTE")
            continue
        dif = v - ref if tipo == "pp" else (v / ref - 1) * 100
        ok = abs(dif) <= t
        print(f"     {k}: painel {v:,.2f} · check {ref:,.2f} · dif {dif:+.2f} {tipo} {'ok' if ok else 'FORA'}")
        if not ok:
            falhas.append(f"âncora {k} fora da tolerância ({dif:+.2f} {tipo})")

    for a_ in avisos:
        print("   AVISO:", a_)
    for f_ in falhas:
        print("   FALHA:", f_)
    print(f"   Tamanho dos dados: {mb:.2f} MB")
    status = "falha" if falhas else ("pendente" if pendente else "ok")
    print(f"   Resultado: {status.upper()}" + (" (preencher scripts/ancoras.json; não publicar)" if status == "pendente" else ""))
    return status


if __name__ == "__main__":
    s = validar(sys.argv[1] if len(sys.argv) > 1 else RAIZ / "build")
    sys.exit({"ok": 0, "falha": 1, "pendente": 2}[s])
