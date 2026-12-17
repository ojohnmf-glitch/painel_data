"""Sinais do mês (doc 03 §5): frases descritivas por categoria, mesmos limiares do Check Nielsen.
Nunca causais: preço, promoção, DP e DN são sinais associados ao volume. Grava <pasta>/sinais.json.

Uso: python scripts/sinais.py [pasta]   (padrão: build/; preparar_dados.py chama sozinho)
Portado da especificação; se o scripts/leitura.py do check-code aparecer, conferir os padrões contra ele.
"""
import json
import sys
from pathlib import Path

import pandas as pd

sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, str(Path(__file__).resolve().parent))
import regras  # noqa: E402
from validar_dados import carregar_fatos  # noqa: E402

LIM = {"dp": 3.0, "dn": 2.0, "preco_pct": 8.0, "promo_pp": 5.0, "share_mes_pp": 1.5, "share_ytd_pp": 1.0}
RODAPE = "Sinais associados, não causa. Qualquer causa = [hipótese a validar com comercial/supply]."


def num(x, d=1):
    return f"{x:+.{d}f}".replace(".", ",").replace("-", "−")


def gerar(pasta):
    pasta = Path(pasta)
    meta = json.loads((pasta / "meta.json").read_text(encoding="utf-8"))
    corte = meta["corte"]
    df = carregar_fatos(pasta)
    for c in ("mercado", "periodo", "fab", "marca", "seg"):
        df[c] = df[c].astype(str)
    ano, mm = int(corte[:4]), int(corte[5:])
    ytd = [f"{ano}-{k:02d}" for k in range(1, mm + 1)]
    ytd0 = [f"{ano - 1}-{k:02d}" for k in range(1, mm + 1)]
    aa = f"{ano - 1}-{mm:02d}"
    janela = sorted(df.periodo.unique())[-13:]
    dist = None
    if (pasta / "distrib.json").exists():
        j = json.loads((pasta / "distrib.json").read_text(encoding="utf-8"))
        d, L = j["dims"], j["linhas"]
        dist = pd.DataFrame({c: [d[c][i] for i in L[c]] for c in ("mercado", "periodo", "marca", "seg")})
        dist["dn"], dist["dp"] = L["dn"], L["dp"]
        dist = dist[dist.mercado == regras.MERCADO_TOTAL]

    tbr = df[df.mercado == regras.MERCADO_TOTAL]
    saida = {"corte": corte, "rodape": RODAPE, "limiares": LIM, "categorias": {}}
    for seg in sorted(tbr.seg.unique()):
        x = tbr[tbr.seg == seg]
        nome = regras.SEGMENTOS.get(seg, seg)
        frases = []  # (peso, texto)

        def soma(per, por=None):
            y = x[x.periodo.isin(per)]
            return y.groupby(por)[["kg", "val", "kg_promo"]].sum() if por else y[["kg", "val", "kg_promo"]].sum()

        cat1, cat0 = soma(ytd), soma(ytd0)
        if cat1.kg <= 0 or cat0.kg <= 0:
            continue
        m1, m0 = soma(ytd, "marca"), soma(ytd0, "marca")
        mk = m1.join(m0, lsuffix="1", rsuffix="0", how="outer").fillna(0)
        mk["sh1"], mk["sh0"] = mk.kg1 / cat1.kg * 100, mk.kg0 / cat0.kg * 100
        mk["dsh"] = mk.sh1 - mk.sh0
        dpc = (cat1.val / cat1.kg) / (cat0.val / cat0.kg) * 100 - 100
        mk["dpreco"] = (mk.val1 / mk.kg1) / (mk.val0 / mk.kg0) * 100 - 100
        mk["dpromo"] = (mk.kg_promo1 / mk.kg1 - mk.kg_promo0 / mk.kg0) * 100
        mk["fab"] = [regras.fabricante("", m) if m in regras.MARCAS_FRIBOI else x.loc[x.marca == m, "fab"].iat[0] for m in mk.index]
        dvol = (cat1.kg / cat0.kg - 1) * 100
        if dist is not None:
            dd = dist[(dist.seg == seg)].set_index(["periodo", "marca"])
            for k in ("dp", "dn"):
                mk[f"d{k}"] = [dd[k].get((corte, m), float("nan")) - dd[k].get((aa, m), float("nan")) for m in mk.index]
                mk[k] = [dd[k].get((corte, m), float("nan")) for m in mk.index]
        relevantes = mk[(mk.sh1 >= 1) | (mk.sh0 >= 1)]

        for m, r in relevantes.iterrows():
            if r.dsh >= LIM["share_ytd_pp"] and r.get("ddp", 0) >= LIM["dp"]:
                frases.append((abs(r.dsh), f"{m} ganha share ({num(r.dsh)} pp YTD) com expansão de distribuição (DP {num(r.ddp)} pts vs {aa[5:]}/{aa[2:4]})."))
            elif r.dsh <= -LIM["share_ytd_pp"] and r.dpreco - dpc >= LIM["preco_pct"]:
                frases.append((abs(r.dsh), f"{m} perde share ({num(r.dsh)} pp YTD) com repasse acima da categoria (preço {num(r.dpreco)}% vs {num(dpc)}% da categoria)."))
            elif r.dsh <= -LIM["share_ytd_pp"] and r.get("ddp", 0) <= -LIM["dp"]:
                frases.append((abs(r.dsh), f"{m} perde share ({num(r.dsh)} pp YTD) com DP em queda ({num(r.ddp)} pts)."))
            elif abs(r.dsh) >= LIM["share_ytd_pp"] and abs(r.dpromo) >= LIM["promo_pp"]:
                frases.append((abs(r.dsh) * 0.9, f"{m} {'ganha' if r.dsh > 0 else 'perde'} share ({num(r.dsh)} pp YTD) com {'mais' if r.dpromo > 0 else 'menos'} volume em promoção ({num(r.dpromo)} pp)."))

        fri = relevantes[relevantes.fab == "FRIBOI"]
        perde, ganha = fri[fri.dsh <= -LIM["share_ytd_pp"]], fri[fri.dsh >= LIM["share_ytd_pp"]]
        if len(perde) and len(ganha):
            p, g = perde.dsh.idxmin(), ganha.dsh.idxmax()
            tf = mk[mk.fab == "FRIBOI"]
            saldo = tf.kg1.sum() / cat1.kg * 100 - tf.kg0.sum() / cat0.kg * 100
            # só os dois movimentos e o saldo do fabricante: dizer que um "compensa" o outro é conclusão que os números nem sempre sustentam
            frases.append((abs(perde.dsh.min()) + 0.5, f"Troca interna Friboi: {p} perde {num(perde.dsh.min())} pp e {g} ganha {num(ganha.dsh.max())} pp; share do fabricante Friboi {num(saldo)} pp YTD."))
        fsh1 = mk[mk.fab == "FRIBOI"].kg1.sum() / cat1.kg * 100
        fsh0 = mk[mk.fab == "FRIBOI"].kg0.sum() / cat0.kg * 100
        if dvol > 0 and fsh1 - fsh0 <= -LIM["share_ytd_pp"]:
            frases.append((abs(fsh1 - fsh0) + 1, f"Mercado de {nome} em alta ({num(dvol)}% volume YTD) e Friboi perdendo share ({num(fsh1 - fsh0)} pp)."))

        # share mensal Friboi: corte vs mesmo mês AA, e máximo/mínimo da janela de 13 meses
        mes = x[x.periodo.isin(janela)].groupby("periodo").apply(lambda y: y[y.fab == "FRIBOI"].kg.sum() / y.kg.sum() * 100 if y.kg.sum() else float("nan"), include_groups=False)
        if corte in mes and aa in x.periodo.values:
            ya = x[x.periodo == aa]
            sh_aa = ya[ya.fab == "FRIBOI"].kg.sum() / ya.kg.sum() * 100
            dm = mes[corte] - sh_aa
            if abs(dm) >= LIM["share_mes_pp"]:
                frases.append((abs(dm) * 0.8, f"Share Friboi no mês {num(dm)} pp vs {aa[5:]}/{aa[2:4]} ({mes[corte]:.1f}%)".replace(".", ",") + "."))
            if mes[corte] >= mes.max() - 1e-9:
                frases.append((0.7, f"Share Friboi no mês é o máximo dos últimos 13 meses ({mes[corte]:.1f}%).".replace(".", ",", 1)))
            elif mes[corte] <= mes.min() + 1e-9:
                frases.append((0.7, f"Share Friboi no mês é o mínimo dos últimos 13 meses ({mes[corte]:.1f}%).".replace(".", ",", 1)))

        # região melhor e pior (Δpp share Friboi YTD)
        rg = df[(df.seg == seg) & (df.mercado != regras.MERCADO_TOTAL)]
        def sh(per):
            y = rg[rg.periodo.isin(per)]
            t = y.groupby("mercado").kg.sum()
            return y[y.fab == "FRIBOI"].groupby("mercado").kg.sum().reindex(t.index, fill_value=0) / t * 100
        dreg = (sh(ytd) - sh(ytd0)).dropna()
        if len(dreg) >= 2:
            mx, mn = dreg.idxmax(), dreg.idxmin()
            if dreg[mn] <= -LIM["share_ytd_pp"] or dreg[mx] >= LIM["share_ytd_pp"]:
                frases.append((0.6, f"Regiões: melhor {mx} ({num(dreg[mx])} pp), pior {mn} ({num(dreg[mn])} pp) no share Friboi YTD."))

        frases.sort(key=lambda t: -t[0])
        vistos, final = set(), []
        for _, t in frases:
            if t not in vistos:
                vistos.add(t)
                final.append(t)
        saida["categorias"][seg] = final[:4]

    (pasta / "sinais.json").write_text(json.dumps(saida, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return saida


if __name__ == "__main__":
    s = gerar(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "build")
    for seg, fr in s["categorias"].items():
        print(f"\n{seg}:")
        for f in fr:
            print("  -", f)
