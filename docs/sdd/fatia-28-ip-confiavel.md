# 📐 Spec · Fatia 28 · IP confiável: só o site informa o IP do cliente

| | |
|---|---|
| **Status** | ✅ aprovada pelo Kevin (23/12/2026) · implementada, aguardando `BFF_SEGREDO` nos painéis para valer |
| **Branch** | `feat/fatia-28-ip-confiavel` |
| **Regras** | R26 (limite de tentativas) · muda a D118 e fecha a pendência da D156 |
| **Não cobre** | captcha, bloqueio de conta, segundo fator e ataque com muitos IPs reais passando pelo site |

## 1. Objetivo

Quem chama a API direto, sem passar pelo site, não consegue mais inventar um IP novo a cada pedido para fugir do limite de tentativas.

## 2. O problema

A API acredita no primeiro IP do `X-Forwarded-For`. O endereço dela é público, e quem chama direto pode escrever o que quiser nesse cabeçalho.

| | Hoje | Depois |
|---|---|---|
| Pelo site | o site informa o IP real do cliente | igual |
| Direto na API, com IP inventado | cada IP inventado ganha mais 5 tentativas de senha **na mesma conta** | o IP inventado é ignorado: todas contam juntas |

A spec da [Fatia 8](fatia-8-deploy.md#6-riscos-e-cuidados) aceitou o risco porque "o limite por conta (login) continua valendo". Isso não se confirma no código: a chave do limite é e-mail **mais IP** (`Sessoes.entrar`), então trocar o IP também zera o limite da conta.

## 3. Decisões de desenho

| # | Pergunta | Decisão proposta | Por quê |
|---|---|---|---|
| E1 | Como a API sabe que o pedido veio do site? | O BFF manda o cabeçalho `X-Bff-Segredo`, com o valor da variável `BFF_SEGREDO`, igual na Vercel e no Render. A API compara em tempo constante. | O segredo fica só nos servidores. Os IPs de saída da Vercel mudam, então uma lista de IPs não serviria. |
| E2 | E sem o segredo certo? | A API ignora `X-Forwarded-For` e `Forwarded` (o `X-Forwarded-Proto` continua valendo). O IP vira o da conexão (o proxy do Render). | Não depende de como o Render monta a lista. Quem chama direto divide um limite só. |
| E3 | Por que não usar o último IP da lista (D-2 da Fatia 8)? | Descartado. | Para quem usa o site, o último IP é o da Vercel: todos os clientes dividiriam o mesmo limite. |
| E4 | Por que não limitar só por e-mail, sem IP? | Descartado. | Qualquer pessoa travaria a conta de outra errando a senha 5 vezes. |
| E5 | E se `BFF_SEGREDO` não estiver configurado? | A API funciona como hoje e avisa no log ao subir. | Dá para publicar o código antes de cadastrar a variável, sem derrubar o site. |

### Suposições

| Suposição | Por que não virou pergunta | O que muda se estiver errada |
|---|---|---|
| O navegador nunca chama a API direto | `API_URL` só existe no servidor do front | essas chamadas dividiriam um limite só |
| Na auditoria, uma chamada direta fica com o IP do proxy | é melhor que gravar um IP inventado | nada no limite |

## 4. Critérios de aceite

| # | Dado | Quando | Então | Teste |
|---|---|---|---|---|
| A1 | segredo configurado e pedido **sem** `X-Bff-Segredo` | 6 senhas erradas na mesma conta, cada uma com um `X-Forwarded-For` diferente | a 6ª dá `429 LIMITE_EXCEDIDO` | `IpConfiavelIT` |
| A2 | pedido com o segredo **errado** | o mesmo do A1 | a 6ª dá `429` | `IpConfiavelIT` |
| A3 | pedidos com o segredo certo | dois clientes com IPs diferentes | cada um tem o próprio limite | `IpConfiavelIT` |
| A4 | pedido sem o segredo | ação que grava auditoria | o IP inventado não é gravado | `IpConfiavelIT` |
| A5 | `BFF_SEGREDO` vazio | a API sobe | comportamento atual e um aviso no log, sem valor nenhum | `IpConfiavelTest` |
| A6 | o BFF com `BFF_SEGREDO` | qualquer rota do site chama a API | o cabeçalho vai junto | `bff-segredo.test.ts` |
| A7 | o navegador manda o próprio `X-Bff-Segredo` | o BFF encaminha o pedido | o valor do navegador é descartado | `bff-segredo.test.ts` |

## 5. Entregas

- **API:** `IpConfiavelConfig`, que troca o `ForwardedHeaderFilter` do Spring Boot por um que confere o segredo, e a propriedade `app.bff.segredo`.
- **Front:** o cabeçalho nos dois pontos que já mandam o IP (`bff/proxy.ts` e `bff/sessao.ts`).
- **Implantação:** `BFF_SEGREDO` no `render.yaml` (`sync: false`) e no guia de ativação.
- **Docs:** decisão nova que substitui a D118 e corrige o texto da Fatia 8.

## 6. Riscos e cuidados

- **Ordem para ligar:** publicar o código, cadastrar a variável na **Vercel** e publicar o site de novo; só então cadastrar no **Render**. Ao contrário, todos os clientes do site dividiriam um limite só até a Vercel ter o segredo.
- O valor é gerado e colado pelo Kevin nos dois painéis. Nunca vai para repositório, log ou chat.

## 7. Pronto quando

- [ ] os 7 critérios com teste verde no `./mvnw verify` e no `npm test`
- [ ] [checklist da PR](checklist-pr.md) completo
- [ ] conferido no ar: 6 pedidos diretos com IPs inventados terminam em `429`
