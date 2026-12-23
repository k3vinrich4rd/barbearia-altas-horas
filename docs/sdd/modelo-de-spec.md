# 📐 Spec · Fatia N · <título>

| | |
|---|---|
| **Status** | rascunho · aguarda aprovação · aprovada (data) · implementada (data, resultado do verify) |
| **Fatias do plano** | S.. / F.. |
| **Branch** | `feat/fatia-N-<assunto>` |
| **Regras** | R.. (links para o [dossiê](../contexto.md#3-regras-de-negócio)) |
| **Não cobre** | o que fica para outra fatia, com o número dela |

## 1. Objetivo
Uma ou duas frases: o que o usuário (cliente, barbeiro, visitante) consegue fazer depois desta fatia.

## 2. Contrato
| Método | Rota | Quem | Sucesso | Erros |
|---|---|---|---|---|

Mudança no contrato? Versão nova no histórico do [contrato](../contrato/contrato-api.md#7-histórico-de-versões).

## 3. Decisões de desenho
| # | Pergunta | Decisão | Por quê |
|---|---|---|---|

### Suposições
O que a spec assumiu sem perguntar. O OK do Kevin vale também para esta lista; se estiver vazia, escreva "nenhuma".

| Suposição | Por que não virou pergunta | O que muda se estiver errada |
|---|---|---|

## 4. Critérios de aceite
| # | Dado | Quando | Então | Teste |
|---|---|---|---|---|

## 5. Entregas
Arquivos e classes, por módulo.

## 6. Riscos e cuidados

## 7. Pronto quando
- [ ] todos os critérios com teste verde no `./mvnw verify`
- [ ] [checklist da PR](checklist-pr.md) completo
