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

    # corte do meta = último mês da base
    per = df.periodo.astype(str)
    if per.max() != corte:
        falhas.append(f"meta.json diz corte {corte}, mas o último mês de fatos.json é {per.max()}")
    # janela de 13 meses completa no T.BR e em cada regional lida; YTD do ano anterior (jan até o mês do corte) como aviso
    a, m = int(corte[:4]), int(corte[5:])
    janela = [f"{(a * 12 + m - 1 - k) // 12}-{(a * 12 + m - 1 - k) % 12 + 1:02d}" for k in range(13)]
    ytd_aa = [f"{a - 1}-{k:02d}" for k in range(1, m + 1)]
    mercados = sorted(df.mercado.astype(str).unique())
    if regras.MERCADO_TOTAL not in mercados:
        falhas.append(f"sem o mercado {regras.MERCADO_TOTAL} na base")
    for mk in mercados:
        tem = set(per[df.mercado.astype(str) == mk])
        if faltam := [p for p in janela if p not in tem]:
            falhas.append(f"{mk}: meses faltando na janela de 13 meses: {sorted(faltam)}")
        elif faltam := [p for p in ytd_aa if p not in tem]:
            avisos.append(f"{mk}: YTD do ano anterior incompleto (faltam {faltam}); o painel fica sem a comparação YTD")
    # categoria fora da lista: o site tem a ordem das categorias fixa (ORDEM_SEG em site/js/metricas.js) e alguns blocos ignorariam a nova
    if novos := sorted(set(df.seg.astype(str)) - set(regras.SEGMENTOS)):
        falhas.append(f"categoria nova no export: {novos}. Incluir em regras.SEGMENTOS e em ORDEM_SEG (site/js/metricas.js) antes de publicar")
    # valores
    for c in ("kg", "val", "kg_promo", "val_promo"):
        if c in df and (df[c] < 0).any():
            falhas.append(f"{c} negativo em {(df[c] < 0).sum()} linhas")
    for c in ("dn", "dp"):
        if c in df and ((df[c] < 0) | (df[c] > 100)).any():
            falhas.append(f"{c.upper()} fora de 0–100")
    if df.duplicated(["mercado", "periodo", "item"]).any():
        falhas.append("linhas duplicadas mercado × mês × item")
    # cobertura regional, recalculada da base (não do que o preparo gravou no meta)
    tot = df.assign(p=per, tbr=df.mercado.astype(str) == regras.MERCADO_TOTAL).groupby(["p", "tbr"]).kg.sum().unstack("tbr")
    if True in tot and False in tot:
        cob = (tot[False] / tot[True] * 100).round(1)
        fora = {p: float(v) for p, v in cob.items() if not 75 <= v <= 90}
        if fora:
            avisos.append(f"soma das regionais fora de 75–90% do T.BR em {fora}")
        if (cob > 100.5).any():
            falhas.append(f"soma das regionais maior que o T.BR em {[p for p, v in cob.items() if v > 100.5]}")
    # Marca × Segmento
    dist = pasta / "distrib.json"
    if dist.exists():
        j = json.loads(dist.read_text(encoding="utf-8"))
        d, L = j["dims"], j["linhas"]
        ds = pd.DataFrame({c: [d[c][i] for i in L[c]] for c in ("mercado", "periodo", "marca", "seg")})
        ds["kg_ms"] = L["kg"]
        if ds.duplicated(["mercado", "periodo", "marca", "seg"]).any():
            falhas.append("distrib.json: linhas duplicadas mercado × mês × marca × segmento (DN/DP ficaria ambíguo)")
        for c in ("dn", "dp"):
            v = pd.Series(L[c], dtype="float64")
            if ((v < 0) | (v > 100)).any():
                falhas.append(f"distrib.json: {c.upper()} fora de 0–100 em {int(((v < 0) | (v > 100)).sum())} linhas")
        if (ds.kg_ms.astype("float64") < 0).any():
            falhas.append("distrib.json: KG negativo")
        if ds.periodo.max() < corte:
            avisos.append(f"distrib.json vai só até {ds.periodo.max()} e a base até {corte}: DN/DP por marca sem o mês do corte")
        f = df.assign(**{c: df[c].astype(str) for c in ("mercado", "periodo", "marca", "seg")})
        f = f.groupby(["mercado", "periodo", "marca", "seg"], as_index=False).kg.sum()
        cmp = f.merge(ds, how="inner")
        cmp = cmp[~cmp.marca.isin(meta.get("marcas_com_item_excluido", []))]  # diferença esperada
        dif = ((cmp.kg / cmp.kg_ms - 1).abs() > 0.005).sum()
        if dif:
            avisos.append(f"{dif} combinações marca × segmento × mercado × mês com KG UPC ≠ Marca × Segmento (> 0,5%)")
    else:
        avisos.append("sem distrib.json (export Marca × Segmento): conferência cruzada de KG não feita")
    # abertura das regionais e sinais: abrem, estão no mesmo corte e não têm valor impossível
    ab = pasta / "abertura.json"
    if ab.exists():
        j = json.loads(ab.read_text(encoding="utf-8"))
        d, L = j["dims"], j["linhas"]
        if max(d["periodo"]) > corte:
            falhas.append(f"abertura.json tem mês depois do corte ({max(d['periodo'])})")
        elif max(d["periodo"]) < corte:
            avisos.append(f"abertura.json vai só até {max(d['periodo'])}: abertura da regional sem o mês do corte")
        if any(v is not None and v < 0 for c in ("kg", "val", "kg_promo") for v in L.get(c, [])):
            falhas.append("abertura.json: valor negativo")
        chave = pd.DataFrame({c: L[c] for c in ("mercado", "periodo", "marca", "seg")})
        if chave.duplicated().any():
            falhas.append("abertura.json: linhas duplicadas mercado × mês × marca × segmento")
    sn = pasta / "sinais.json"
    if sn.exists() and json.loads(sn.read_text(encoding="utf-8")).get("corte") != corte:
        falhas.append("sinais.json é de outro corte")
    # canal por item (filtro Canal da aba Itens): mesmo corte, sem duplicata, sem valor impossível, e o canal fecha com a abertura por marca
    ci = pasta / "canal_itens.json"
    if ci.exists():
        j = json.loads(ci.read_text(encoding="utf-8"))
        d, L = j["dims"], j["linhas"]
        if max(d["periodo"]) > corte:
            falhas.append(f"canal_itens.json tem mês depois do corte ({max(d['periodo'])})")
        if pd.DataFrame({c: L[c] for c in ("mercado", "periodo", "item")}).duplicated().any():
            falhas.append("canal_itens.json: linhas duplicadas mercado × mês × item")
        if any(v is not None and v < 0 for c in ("kg", "val", "kg_promo", "giro") for v in L.get(c, [])):
            falhas.append("canal_itens.json: valor negativo")
        for c in ("dn", "dp"):
            if any(v is not None and not 0 <= v <= 100 for v in L.get(c, [])):
                falhas.append(f"canal_itens.json: {c.upper()} fora de 0–100")
        fora = set(d["item"]) - set(df.item.astype(str))
        if fora:
            falhas.append(f"canal_itens.json: {len(fora)} itens que não existem em fatos.json")
        if ab.exists():
            ja = json.loads(ab.read_text(encoding="utf-8"))
            ta = pd.DataFrame({"m": [ja["dims"]["mercado"][i] for i in ja["linhas"]["mercado"]], "kg": ja["linhas"]["kg"]}).groupby("m").kg.sum()
            ti = pd.DataFrame({"m": [d["mercado"][i] for i in L["mercado"]], "kg": L["kg"]}).groupby("m").kg.sum()
            dif = ((ti.reindex(ta.index) / ta - 1).abs() > 0.005)
            if dif.any():
                falhas.append(f"canal_itens.json não fecha com abertura.json em {int(dif.sum())} mercados (> 0,5% de volume)")
    # tamanho: o que o navegador abre no login (limite 5 MB) e, à parte, o canal por item, que só é baixado quando o filtro Canal é usado na aba Itens
    mb = sum(f.stat().st_size for f in pasta.glob("*.json") if f.name != "canal_itens.json") / 1e6
    if mb > 5:
        falhas.append(f"dados com {mb:.1f} MB (> 5 MB)")
    if ci.exists() and ci.stat().st_size / 1e6 > 6:
        falhas.append(f"canal_itens.json com {ci.stat().st_size / 1e6:.1f} MB (> 6 MB)")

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
