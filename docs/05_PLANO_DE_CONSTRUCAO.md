# Plano de construção

Uma fase por sessão do Claude Code. Cada fase termina com algo que funciona e um commit.
Atualize o "Status" ao fim de cada fase (o Claude Code faz isso se você pedir "fechar a fase").

| Fase | Entrega | Pronto quando | Status |
|---|---|---|---|
| 0. Esqueleto | repo, .gitignore, pastas, ECharts em `site/vendor/`, página vazia com filtros e rodapé | `python -m http.server` abre a página sem erro no console | ✓ 04/12/2026 |
| 1. Dados | `preparar_dados.py`, `regras.py`, `validar_dados.py` lendo o export real de nov/26 | JSON gerado; 3 âncoras batem com o check do corte | ✓ 04/12/2026 (corte nov/26; 3 âncoras ok) |
| 2. Overview | aba 1 completa (cartões, rankings, evolutivo, detalhado) + filtros globais | número de share Friboi YTD na tela = deck do check; filtros mudam tudo coerente | ✓ 04/12/2026 (5 números conferidos com o check de nov/26) |
| 3. Publicação | `cifrar.py` + tela de senha + GitHub Pages (doc 01, opção B) | janela anônima: sem senha não aparece número nenhum; `/data/fatos.enc` baixado é ilegível; `git log --all` não tem nenhum .json/.xlsx de dado | ◐ publicado ABERTO em 04/12/2026 (https://ojohnmf-glitch.github.io/painel_data/); senha pendente (decisão do John) |
| 4. Categorias + Regional | abas 2 e 3, sinais do mês | 5 categorias × números iguais aos slides de categoria do check | ◐ construído em 04/12/2026 (sinais.py escrito da especificação, sem o leitura.py do check-code); falta o John conferir contra os slides |
| 5. Concorrência + Evolutivos + Sobre | abas 4, 5 e 8 | decomposição do Δ valor bate com o deck | ◐ construído em 04/12/2026; decomposição conferida com o deck de ago/26 (vol −10,5 × −10,6; preço +11,8; mix −0,7) |
| 5b. Telas por pergunta | Onde agir, Itens, Preço, ponte de share e placar no Resumo; Evolutivos dentro de Categorias (doc 02 §0c) | cada pergunta do comercial tem uma tela; contas fecham (efeitos somam o Δ, ponte soma o Δ share) | ◐ construído em 04/12/2026; 2 números recalculados à parte em Python (NE·Fiambre e preço Fiambre); falta o John conferir com o check |
| 6. Rotina | `/atualizar-painel` rodado de ponta a ponta com o mês seguinte | publicado sem editar código | ○ |
| 7. Opcionais | Nordeste, Metas, Dinâmico | a pedido | ○ |

**Publicar (fase 3) antes de construir o resto** de propósito: o time vê cedo, e você descobre logo se TI/contrato barram
a hospedagem, antes de investir nas outras abas.

## Prompts prontos por fase (colar no Claude Code)

Fase 0:
> Leia o CLAUDE.md e os docs. Monte a fase 0 do plano: estrutura de pastas, .gitignore (entrada/, *.xlsx, __pycache__),
> baixe o ECharts (versão estável mais recente, arquivo echarts.min.js) para site/vendor/, crie index.html com as abas,
> a barra de filtros vazia e o rodapé. Inicialize o git e faça o primeiro commit. Me mostre como abrir localmente.

Fase 1:
> Fase 1. Os exports de nov/26 estão em entrada/. Antes de escrever o tratamento, abra os arquivos e me liste as tabelas,
> colunas e mercados encontrados e compare com o doc 03 §1. Depois escreva regras.py, preparar_dados.py e validar_dados.py.
> As âncoras de nov/26 estão em scripts/ancoras.json. Rode e me mostre o resumo da validação.

Fase 2:
> Fase 2: aba Overview conforme doc 02 §1, usando referencias/powerbi_visao_geral.png como referência de layout.
> Filtros globais conforme §0 com estado na URL. Cálculos conforme doc 03 §4 (share com denominador da categoria).
> Ao terminar, me diga 5 números da tela para eu conferir contra o check de nov/26.

Fase 3:
> Fase 3: implemente a opção B do doc 01 (cifrar.py, tela de senha, decifragem com WebCrypto). Antes do primeiro push,
> me mostre o `git status` e prove que nenhum dado em claro está no histórico. Depois me guie para criar o repositório
> e ativar o GitHub Pages servindo a pasta site/ (Settings → Pages). A senha eu digito no terminal; não a escreva em arquivo versionado.

Fases 4 e 5:
> Fase 4 (ou 5): construa as abas <nomes> conforme doc 02. Porte o motor de sinais do scripts/leitura.py do check-code
> (pasta Claude outputs\check-code) para scripts/sinais.py. Valide contra o deck do check de nov/26.

Fase 6:
> Fase 6: rode /atualizar-painel com o export de dez/26 em entrada/.
