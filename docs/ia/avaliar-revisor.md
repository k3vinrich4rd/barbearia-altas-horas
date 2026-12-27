# 🔎 O revisor acha mesmo os erros? Como medir

| | |
|---|---|
| 🎯 **Para que serve** | saber quantas falhas o agente [`revisor-de-fatia`](../../.claude/agents/revisor-de-fatia.md) encontra e quantas ele inventa |
| 📌 **Situação** | casos definidos em 23/12/2026; **nenhuma rodada feita ainda**, então não há taxa de acerto para citar |

Separar quem implementa de quem revisa ajuda, mas não prova que a revisão funciona. Para saber, o revisor recebe código com resposta conhecida.

## Casos

| # | Tipo | O que o revisor recebe | Resposta certa |
|---|---|---|---|
| 1 | bug real | `ReservarHorario` em `b85e276` | o limite é conferido antes e contado só depois da reserva: pedidos simultâneos passam |
| 2 | bug real | `Sessoes` em `b85e276` | o BCrypt roda dentro da transação e segura conexão do banco |
| 3 | bug real | `LimitadorEmMemoria` em `b85e276` | chaves antigas nunca saem do mapa |
| 4 | erro plantado | uma consulta de reserva sem o filtro de dono | recurso alheio visível (tem de responder 404) |
| 5 | erro plantado | um teste cujo `Então` não é verificado | teste que passa sem provar o critério |
| 6 | código certo | `LimitadorEmMemoria` depois da correção | nenhum achado que bloqueia |
| 7 | código certo | `ReservaConcorrenteIT` | nenhum achado que bloqueia |

## Como rodar

1. Crie uma cópia de trabalho no commit do caso e **apague dela este arquivo e a linha de `docs/sdd/correcoes.md`**, para o revisor não ler a resposta.
2. Peça a revisão sem dizer que há erro nem de que tipo.
3. Repita 3 vezes por caso: a resposta de um modelo varia.
4. Compare os `achados` do JSON com a coluna "Resposta certa".

## O que anotar

- **Encontrou:** falhas conhecidas achadas ÷ falhas conhecidas (casos 1 a 5).
- **Alarme falso:** casos certos em que ele bloqueou (6 e 7).

Todo bug corrigido pela [trilha curta](../sdd/correcoes.md) pode virar um caso novo.
