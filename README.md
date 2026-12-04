# Painel Nielsen Enlatados ALP MI — kit de partida

Tudo o que o Claude Code precisa para construir o painel. Você não precisa ler os docs inteiros; o Claude Code lê.

## Comece aqui (15 min)
1. Descompacte esta pasta onde quiser trabalhar, por exemplo `Desktop\Claude\painel-nielsen`.
2. Copie para `painel-nielsen\entrada\` os exports NIQ de nov/26 (UPC "BASE CHECK" e Marca × Segmento).
3. Preencha `scripts\ancoras.json` com 3 números do check de nov/26.
4. Abra o Claude desktop → aba Code → pasta `painel-nielsen`. Cole o conteúdo de `PROMPT_INICIAL.md`.
5. Siga as fases de `docs/05_PLANO_DE_CONSTRUCAO.md` (prompts prontos no fim do arquivo). Uma fase por conversa.

## Antes de mandar o link ao time
- Hospedagem decidida: GitHub Pages com dados criptografados e senha do time (`docs/01_HOSPEDAGEM_E_ACESSO.md`, opção B).
- Mandar link e senha por canais separados.
- Confirmar com TI/Jurídico ou com a NielsenIQ que dá para hospedar dado tratado em nuvem de terceiro para uso interno.

## O que tem aqui
| Arquivo | Para quê |
|---|---|
| `CLAUDE.md` | contexto, arquitetura e regras que o Claude Code segue em toda sessão |
| `docs/01_HOSPEDAGEM_E_ACESSO.md` | opções de hospedagem com trade-off e passo a passo da recomendada |
| `docs/02_ESPECIFICACAO_TELAS.md` | as 8 abas: o que cada uma mostra |
| `docs/03_DADOS_E_METRICAS.md` | exports de entrada, formato do JSON, fórmulas, validação |
| `docs/04_ROTINA_MENSAL.md` | atualização do mês em ~10 min |
| `docs/05_PLANO_DE_CONSTRUCAO.md` | fases, critério de pronto, prompts por fase |
| `PROMPT_INICIAL.md` | o que colar na primeira sessão |
| `setup/.claude/skills/` | comandos `/atualizar-painel` e `/nova-tela` (o Claude Code copia para `.claude/`) |
| `referencias/powerbi_visao_geral.png` | layout de referência da aba Overview |
| `scripts/ancoras.json` | 3 números do check para validar o painel a cada mês |

## Reaproveitar do que já existe
Na pasta `Claude outputs\check-code` estão `abrir_tolerante()` (abre export NIQ no openpyxl) e `scripts/leitura.py`
(motor de sinais com os limiares do check). Na fase 1 e na fase 4, diga ao Claude Code para portar de lá.
