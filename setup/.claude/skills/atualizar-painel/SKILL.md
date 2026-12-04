---
name: atualizar-painel
description: Atualiza o Painel Nielsen com o export NIQ do mês. Use com /atualizar-painel MM/AAAA quando houver exports novos em entrada/.
---

# /atualizar-painel MM/AAAA

1. Conferir pré-requisitos: exports em `entrada/` (listar arquivos e datas); `scripts/ancoras.json` com o corte MM/AAAA.
   Se as âncoras forem de outro mês, parar e pedir os 3 números do deck do check (share Friboi YTD, volume mercado YTD, preço médio YTD).
2. `python scripts/preparar_dados.py --corte MM/AAAA` (grava em pasta temporária).
3. `python scripts/validar_dados.py` — se falhar, parar, explicar a falha em linguagem de negócio e sugerir a correção. Não publicar.
4. Mostrar o resumo: corte; meses na base; linhas e kg excluídos; avisos (marca nova, reprocessamento > 0,5%, cobertura regional);
   as 3 âncoras (painel × check); 3 destaques descritivos do mês tirados de `sinais.json` (sem causa).
5. Pedir confirmação explícita para publicar.
6. Com o "ok": `python scripts/cifrar.py` (senha de `PAINEL_SENHA` ou `.senha_painel`; nunca pedir no chat) gera `site/data/*.enc`; testar `python -m http.server 8000 --directory site` (abrir e checar console),
   commit "dados: corte MM/AAAA", push para `main`.
7. Entregar a mensagem para o time (até 5 linhas): link, corte, 3 destaques, lembrete "uso interno, não encaminhar". A senha nunca vai na mesma mensagem do link.

Pré-voo antes do push: releia as regras de dado do CLAUDE.md e confirme no `git status` que o commit só tem `site/data/*.enc` e código — nenhum .xlsx, .json de dado, `build/`, `entrada/` ou `.senha_painel`.
