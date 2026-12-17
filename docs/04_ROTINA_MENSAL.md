# Rotina mensal (≈ 10 min depois do primeiro mês)

Gatilho: saiu o export NIQ do mês (o mesmo que alimenta o Check Nielsen).

1. Salvar os exports do mês em `entrada/` (UPC "BASE CHECK", Marca × Segmento e, se houver, Nordeste).
   Pode ser o export combinado (aba Index) ou separados.
2. Preencher `scripts/ancoras.json` com 3 números do deck do check do mesmo mês: share volume Friboi YTD T.BR,
   volume do mercado YTD (t) e preço médio YTD (R$/kg).
3. No Claude Code, na pasta do projeto: `/atualizar-painel MM/AAAA`.
   O comando: lê os exports → trata → valida (doc 03 §6) → mostra o resumo (corte, linhas, exclusões, avisos, 3 âncoras ok)
   → **pede sua confirmação** → cifra com a senha do time → commit "dados: corte MM/AAAA" → push.
4. O GitHub Pages publica sozinho em 1–2 min. Abrir o link, conferir o rodapé com o corte novo e um número que você conhece.
5. Avisar o time (mensagem padrão gerada pelo comando, com 3 destaques descritivos do mês).

Se a validação falhar: o site continua com o mês anterior (nada é publicado). O comando diz o que falhou;
o caso mais comum é mudança de layout do export NIQ (coluna renomeada) — pedir ao Claude Code para ajustar `preparar_dados.py`.

Reprocessamento: a NIQ revisa meses anteriores. Como o export traz o histórico completo e o painel substitui tudo,
números de meses passados podem mudar levemente de um mês para outro. Isso fica registrado em `meta.json → avisos`
quando a diferença em algum mês passar de 0,5% no volume do T.BR (o script compara com o `fatos.json` anterior).

Voltar um mês (se publicou errado): `git revert` do último commit de dados e push — o Claude Code faz se pedir
"desfazer a última atualização do painel".

Trocar a senha (alguém saiu do time ou a senha circulou): `python scripts/cifrar.py --nova-senha`, push, e mandar a senha
nova ao time por canal separado do link. Atenção: quem já baixou o `.enc` antigo ainda pode tentar abrir com a senha antiga;
trocar a senha protege só os meses seguintes.


> Desde 08/12/2026: além de BASE CHECK e DN/DP por marca, colocar em `entrada/` os exports NORDESTE, REGIOES e SUDESTE do mesmo corte
> (alimentam a "Abertura da regional"). Sem eles o painel atualiza normalmente, só sem esse bloco.
>
> Desde 17/12/2026: se um export faltar no mês (Marca × Segmento ou os três da abertura), o `preparar_dados.py` apaga de `build/` o
> `distrib.json` / `abertura.json` do mês anterior e o `cifrar.py` apaga o `.enc` correspondente. O painel então mostra o bloco como
> indisponível, em vez de publicar DN/DP ou abertura de outro corte. Nada em claro é copiado para `site/data/` (login e senha ativos desde 15/12/2026).
