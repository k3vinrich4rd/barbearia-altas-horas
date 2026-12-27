# 🩹 Trilha curta: correção de bug

| | |
|---|---|
| 🎯 **Para que serve** | corrigir um bug pequeno sem escrever uma spec inteira, e sem perder o rastro do que aconteceu |
| ⏰ **Quando usar** | o código **não faz o que uma spec, regra ou contrato já aprovado manda** |
| 🚫 **Não serve para** | mudar regra, tela, contrato ou banco: isso é a [trilha completa](README.md) |

## Qual trilha?

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#0A0A0A','primaryTextColor':'#FFFFFF','primaryBorderColor':'#C0C0C0','lineColor':'#8A8A8A','fontFamily':'Helvetica, Arial, sans-serif'}}}%%
flowchart TD
    A[Algo está errado] --> B{Já existe R#, D#, A#<br/>ou contrato dizendo o certo?}
    B -- não --> F[📐 Trilha completa<br/>spec e OK do Kevin]
    B -- sim --> C{A correção muda regra,<br/>contrato, migração ou visual?}
    C -- sim --> F
    C -- não --> D[🩹 Trilha curta]
```

Na dúvida, trilha completa.

## Os 5 passos

1. **Sintoma:** o que acontece, o que deveria acontecer e qual identificador diz isso (`R15`, `A7`, código de erro).
2. **Causa:** o motivo no código, com arquivo e linha. Sem causa confirmada, não há correção.
3. **Teste vermelho:** um teste que reproduz o bug e **falha pelo motivo certo** antes de mexer no código. O esperado vem da regra, nunca do que o código faz hoje.
4. **Correção:** a menor mudança que deixa o teste verde, com o `verify` completo.
5. **Registro:** uma linha na tabela abaixo, no mesmo PR.

O registro guarda o **número do PR**, não o hash do commit: um commit não consegue conter o próprio hash, e o PR leva a todos eles.

## Registro

| Data | PR | Sintoma | Causa | Teste que reproduz | Regra |
|---|---|---|---|---|---|
| 23/12/2026 | [#253](https://github.com/k3vinrich4rd/barbearia-altas-horas/pull/253) | visitante com pedidos simultâneos criava mais de 3 reservas por hora no mesmo IP | `ReservarHorario` conferia o limite antes e só contava depois de reservar; agora a vaga é tomada num passo só e devolvida se a reserva não sair (os outros limites ganharam o mesmo passo único) | `ReservaGuestIT.limitePorIpComPedidosSimultaneos` | R26 |
| 23/12/2026 | [#253](https://github.com/k3vinrich4rd/barbearia-altas-horas/pull/253) | cada login segurava uma das 3 conexões de produção durante o cálculo do BCrypt | `Sessoes` abria a transação na classe inteira, e `entrar` conferia a senha dentro dela | `LoginSemSegurarBancoIT` | D12 |
| 23/12/2026 | [#253](https://github.com/k3vinrich4rd/barbearia-altas-horas/pull/253) | a memória do limite de tentativas só crescia até a API reiniciar | `LimitadorEmMemoria` esvaziava a fila da chave, mas nunca tirava a chave do mapa | `LimitadorDeTentativasTest.limpaVencidas` | ADR 0011 |

Correções anteriores a 23/12/2026 estão nas specs das fatias e em [decisoes.md](../planejamento/decisoes.md).
