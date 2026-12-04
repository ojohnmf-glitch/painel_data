---
name: nova-tela
description: Cria ou altera uma aba/visual do Painel Nielsen seguindo a especificação. Use quando o pedido for nova visão, gráfico ou mudança de layout.
---

# /nova-tela <descrição>

1. Achar a seção correspondente em `docs/02_ESPECIFICACAO_TELAS.md`. Se o pedido não estiver lá, escrever a especificação
   curta primeiro (o que mostra, filtros que respeita, métrica e fórmula do doc 03) e pedir ok antes de codar.
2. Cálculo em função pura em `site/js/metricas.js` (recebe recorte, devolve números); gráfico em `site/js/telas/<aba>.js`.
3. Respeitar: filtros globais; cor fixa por marca; 1 casa decimal; preço em branco se < 1 t; DN/DP nunca somados;
   rodapé de fonte; mensagem "sem venda no recorte" quando vazio.
4. Testar localmente; conferir 2 números contra o check e mostrar ao usuário quais foram.
5. Atualizar o doc 02 se o desenho mudou. Commit "tela: <aba> — <o que mudou>".
