# Fatia 18 · Horários em hora cheia e limite de datas para marcar

**Status:** pedido do Kevin em 01/12/2026 (conversa com o Claude) · **Base:** `develop` · **PR:** `feat/agenda-hora-cheia-e-limite`

## Objetivo · Usuários · Fora do escopo
- **Objetivo:** (1) a agenda oferece horários só em **hora cheia** (7h, 8h, 9h…), porque todo serviço dura 60 min: quem marca às 9h libera a cadeira às 10h, então 9h30 nunca faz sentido e só cria buraco; (2) voltar a existir um **limite de quantos dias à frente** dá para marcar (padrão **365 dias**, configurável no painel), para ninguém pagar por engano um horário em 3200 (pagamento antecipado e sem devolução, e o Eduardo teria de resolver o erro); (3) um **aviso de confirmação** quando a data escolhida está a mais de 30 dias.
- **Usuários:** cliente e visitante que marcam; o Eduardo (admin), que ajusta o limite no painel.
- **Fora do escopo:** mudar a duração dos serviços; antecedência mínima (continua revogada, D197); reservas que já existem (nenhuma é mexida).

## Decisões (D222, revoga em parte a D197: o horizonte volta; a antecedência mínima continua sem existir)
1. **Hora cheia:** migração Flyway nova faz `UPDATE configuracao_agenda SET granularidade_min = 60 WHERE id = 1`. A granularidade continua configurável pelo painel (D15); 60 passa a ser o valor da barbearia. A jornada (7–12 e 13–20) já começa em hora cheia, então os inícios são 7, 8, 9, 10, 11, 13 … 19.
2. **Limite de datas:** a coluna `configuracao_agenda.horizonte_dias` (que ficou sem uso desde a V14) volta a valer. A mesma migração faz `horizonte_dias = 365`, troca o DEFAULT para 365, o COMMENT da coluna e o CHECK para `horizonte_dias BETWEEN 7 AND 730`. A regra: o **dia** do início (no fuso `America/Sao_Paulo`) tem de ser ≤ hoje + `horizonte_dias`. Fora disso:
   - a consulta de disponibilidade não devolve horários depois do limite (dia além do limite = `horarios` vazio, sem erro);
   - criar reserva (cliente, visitante e reserva manual do painel) responde **422 `FORA_DO_HORIZONTE`** (o código já existe; ajustar o `detail` para "Dá para marcar até DD/MM/AAAA." com a data-limite).
3. **Painel:** em Configuração da agenda, o campo **"Até quantos dias à frente dá para marcar"** (7 a 730) volta a ser lido e gravado: `horizonteDias` deixa de ser deprecated no `PUT` e volta na resposta do `GET` da configuração (validação 7..730 com erro por campo; ausente no `PUT` = mantém o valor atual).
4. **Front de quem marca:** a resposta pública que o calendário já consulta passa a trazer a **data-limite** (`ultimaDataAgendavel`, `date`), e o calendário/seletor de data não deixa navegar nem escolher depois dela (mês seguinte desabilitado; entrada manual de data com `max`). Datas na URL além do limite caem no último dia permitido com a mensagem "Dá para marcar até DD/MM/AAAA.".
5. **Aviso de data distante:** se o início escolhido estiver a **mais de 30 dias** de hoje, o resumo de `/agendar/dados` mostra, antes do botão Reservar, a caixa "Confira a data: **terça, 15/06/2027** (daqui a 6 meses). Depois de pagar, não há cancelamento nem devolução." e uma caixinha obrigatória "Confirmo a data". Sem marcar, Reservar fica desabilitado.
6. **Contrato:** versão menor (1.13.0): `horizonteDias` volta (GET/PUT da configuração), `ultimaDataAgendavel` novo onde o calendário lê, e o texto da D197 no contrato é atualizado. Regenerar `frontend/src/api/schema.d.ts` do jeito do projeto.

## Critérios de aceite (Dado/Quando/Então)
| # | Dado | Quando | Então | Teste |
|---|---|---|---|---|
| A1 | a migração aplicada | lê a configuração | `granularidade_min = 60` e `horizonte_dias = 365` | `HoraCheiaELimiteIT` |
| A2 | jornada 7–12 e 13–20, serviço de 60 min | consulta a disponibilidade de um dia livre | os inícios são só hora cheia (7:00 … 11:00, 13:00 … 19:00), nenhum :30 | `HoraCheiaELimiteIT` |
| A3 | limite de 365 dias | consulta a disponibilidade de hoje + 366 | `horarios` vazio, 200 | `HoraCheiaELimiteIT` |
| A4 | limite de 365 dias | cliente reserva em hoje + 365 | 201 | `HoraCheiaELimiteIT` |
| A5 | limite de 365 dias | cliente, visitante ou reserva manual em hoje + 366 (e no ano 3200) | 422 `FORA_DO_HORIZONTE` com a data-limite no `detail` | `HoraCheiaELimiteIT` |
| A6 | o admin | `PUT` da configuração com `horizonteDias` 6 ou 731 | 400 com erro no campo `horizonteDias` | `HoraCheiaELimiteIT` |
| A7 | o admin | `PUT` com `horizonteDias` 90 e depois `GET` | o `GET` devolve 90 e a disponibilidade de hoje + 91 vem vazia | `HoraCheiaELimiteIT` |
| A8 | o calendário de `/agendar` | a data-limite é 01/12/2027 | não navega para depois de dezembro/2027 e o dia 02/12/2027 não é escolhível | `agendar-limite-de-datas.test.tsx` |
| A9 | URL com `data=3200-01-01` | abre `/agendar` | cai no último dia permitido e mostra "Dá para marcar até 01/12/2027." | `agendar-limite-de-datas.test.tsx` |
| A10 | horário a 45 dias | abre `/agendar/dados` | aparece o aviso de data distante e Reservar só habilita com "Confirmo a data" marcado | `agendar-data-distante.test.tsx` |
| A11 | horário a 10 dias | abre `/agendar/dados` | sem aviso, Reservar como antes | `agendar-data-distante.test.tsx` |
| A12 | o painel | abre Configuração da agenda | o campo "Até quantos dias à frente dá para marcar" mostra 365 e salva 90 | `painel-configuracao-horizonte.test.tsx` |

## Docs a atualizar
`docs/contexto.md` (R5 e H12 voltam com o limite; H5 continua revogada), `docs/guia-testes.md`, `docs/fluxo-ponta-a-ponta.md`, `docs/como-foi-construido.md`, a decisão D222 onde ficam as D# (a D221 é da Fatia 17) e o contrato.
