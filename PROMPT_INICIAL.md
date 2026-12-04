# Prompt inicial (colar na primeira sessão do Claude Code, dentro da pasta do projeto)

```
Este é o projeto do Painel Nielsen Enlatados ALP MI. Leia o CLAUDE.md e todos os arquivos de docs/ antes de fazer qualquer coisa.

Depois:
1. Me diga em 5 linhas o que você entendeu do objetivo, da arquitetura e da regra de hospedagem.
2. Liste as dúvidas que bloqueiam a fase 0 e a fase 1 (só as que bloqueiam).
3. Copie setup/.claude para .claude na raiz do projeto (skills /atualizar-painel e /nova-tela).
4. Comece a fase 0 do docs/05_PLANO_DE_CONSTRUCAO.md. Pare ao final da fase 0 e me mostre o resultado.

Regras: português do Brasil; não instale Node/npm; não use CDN; não faça push sem eu confirmar;
nenhum .xlsx ou a pasta entrada/ vai para o Git.
```

## Dicas de uso do Claude Code
- Uma fase por conversa. Ao fim de cada fase: "feche a fase, atualize o status no plano e faça o commit".
- Para ajustar visual: tire um print da tela, cole no Claude Code e diga o que mudar ("o ranking ficou alto demais;
  alinhe com o detalhado como no Power BI").
- Para conferir número: "me mostre como você chegou no share Friboi YTD de Fiambre no NE, com a soma de kg de cada lado".
- Se o Claude Code propuser trocar a arquitetura (React, Node, servidor), recuse: o CLAUDE.md explica por quê.
