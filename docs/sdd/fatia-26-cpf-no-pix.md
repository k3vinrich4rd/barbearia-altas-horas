# 📐 Spec · Fatia 26 · CPF só no pagamento (Pix ou cartão), nunca guardado (e as regras das telas finais)

| | |
|---|---|
| **Status** | aceita em 10/12/2026 (OK do Kevin); D-7 confirmada pela mesa de 11/12 com a referência oficial do provedor |
| **Base** | `develop` |
| **Branch** | `feature/cpf-no-pix` |
| **Regras** | R9 (CPF só no pagamento, nunca gravado), R30 (nada pessoal em log), ADR 0009, D236 |
| **Telas** | `frontend/design/telas-versao-final/` C05 e D03 (`CPF (O BANCO PEDE PARA O PIX)`), C06/D04 (Pix com 3 minutos), C07/D05 (Mais 2 minutos) |
| **Não cobre** | o campo de CPF na tela (é da pessoa dona da tela; o `Pagamento.tsx` já manda o `cpf`); até 3 serviços por agendamento e a equipe só com o dia do dono completo (precisam de contrato novo, ver §6) |

## 1. Objetivo
Provar com testes que o CPF pedido na etapa do pagamento (Pix ou cartão) é validado pela classe `Cpf`, vai direto ao provedor de pagamento e **nunca** fica no sistema: nem no banco, nem em entidade, cache, sessão, auditoria, evento, log, e-mail, aviso ao barbeiro ou resposta do painel. A política de privacidade ganha a versão 1.4 com a frase do CPF. As regras das telas finais são conferidas contra o backend.

## 2. Contrato
Nenhuma mudança. O `POST /pagamentos/cobrancas` (contrato 1.14.3) já tem `cpf` (obrigatório, `writeOnly`, "validado, repassado ao gateway e não gravado"), o `201` já devolve só o `cpfMascarado` (`***.***.***-DD`) e o erro já existe (`400 CPF_INVALIDO`). O `GET /politica-privacidade` só muda o conteúdo (`versao` passa a `1.4`).

## 3. Decisões de desenho
| # | Pergunta | Decisão | Por quê |
|---|---|---|---|
| D-1 | Onde provar que o CPF não fica no banco? | Varrer **todas** as tabelas do schema da aplicação, incluindo `flyway_schema_history`, `event_publication` e `auditoria_admin`, com `row_to_json`, depois de gerar o pagamento, repetir o pedido, errar o CPF e pagar. | Uma tabela nova que guardasse o CPF falharia o teste sem ninguém lembrar de incluí-la. |
| D-2 | O que conta como "o CPF"? | Os 11 dígitos, o formato `000.000.000-00` e os 9 primeiros dígitos. O `cpfMascarado` (`***.***.***-DD`) só pode aparecer no `201` da criação. O `hash_corpo` da idempotência é um HMAC com segredo (D17); ele não é o CPF e não deixa recuperá-lo. | É o que a R9 e o ADR 0009 já dizem. |
| D-3 | Como provar que nenhuma classe guarda o CPF? | ArchUnit: nenhuma entidade JPA, evento publicado ou classe fora de uma lista curta tem campo do tipo `Cpf` ou com "cpf" no nome. Os portadores aceitos são `CobrancaRequest.cpf` (entrada), `NovaCobranca.cpf` (a caminho do gateway) e `CobrancaResposta.cpfMascarado` (só a máscara). O módulo de pagamento também não usa `@Cacheable` nem `HttpSession`. | A regra vale para código futuro, não só para o de hoje. |
| D-4 | E o WhatsApp? | O backend não envia mensagem de WhatsApp: o aviso ao barbeiro sai por Web Push e e-mail, e o WhatsApp é só o link `wa.me` montado no navegador. O teste do front confere que, depois de gerar o pagamento (Pix ou cartão), o CPF não fica na tela, em link de WhatsApp nem no armazenamento do navegador. | Cobre o único caminho em que o WhatsApp encosta no fluxo do Pix. |
| D-5 | A política 1.4 pede novo consentimento? | **Não.** O padrão do projeto (a 1.3 foi igual) é pedir consentimento só para o que tem base legal de consentimento (marketing e região). O CPF no pagamento tem base de **execução do contrato**, então a 1.4 só informa. Os textos das caixinhas 1.4 são cópias dos 1.3, e os registros antigos continuam com a versão que a pessoa aceitou. | LGPD art. 7º, V: o dado é necessário para cobrar o serviço pedido. |
| D-6 | CPF de teste | Gerado no próprio teste a partir de uma sequência óbvia (`111222333`, `999888777`), com o dígito verificador calculado (`CpfDeTeste`). As asserções usam mensagens próprias e nunca imprimem o número. | Regra do projeto: nenhum CPF real em teste, e nenhum CPF em log de teste. |
| D-7 | E o CPF no cartão? | **Fica**, com as mesmas garantias do Pix (decisão do Kevin em 10/12/2026: manter "somente se necessário e recomendado"). O `AsaasGateway` cria o cliente no provedor com `POST /customers` e `cpfCnpj` antes de criar a cobrança, tanto no Pix quanto no cartão (`CREDIT_CARD`, pago na fatura do provedor, pelo `invoiceUrl`). A referência oficial do provedor marca `cpfCnpj` como **required** em "Criar novo cliente" (https://docs.asaas.com/reference/criar-novo-cliente). Os testes A1, A2 e A4 a A7 rodam para os dois métodos. A política 1.4 diz "o CPF é usado só para gerar o pagamento (Pix ou cartão) e é enviado ao provedor de pagamento; não guardamos". | O cartão usa o mesmo caminho do Pix até o provedor, e o provedor exige o CPF do cliente. |

## 4. Critérios de aceite
| # | Dado | Quando | Então | Teste |
|---|---|---|---|---|
| A1 | uma reserva aguardando pagamento | o pagamento (Pix e cartão, cada um no seu caso) é pedido com um CPF válido, com ou sem máscara, e depois com dígito errado ou com 11 dígitos iguais | o válido dá `201`, o provedor recebe só os 11 dígitos e a resposta traz só o `cpfMascarado`; os inválidos dão `400 CPF_INVALIDO` e o provedor não é chamado | `CpfNoPixIT` |
| A2 | o fluxo completo, no Pix e no cartão: pagamento gerado, pedido repetido, CPF errado e pagamento confirmado pelo webhook | o teste varre todas as tabelas do schema e o histórico do Flyway | nenhuma linha tem o CPF (11 dígitos, com máscara ou os 9 primeiros) | `CpfNoPixIT` |
| A3 | o código de produção | o ArchUnit olha entidades, eventos e campos | nenhuma entidade JPA nem evento tem campo de CPF; só os 3 portadores da D-3 têm; o módulo de pagamento não usa cache nem sessão HTTP | `CpfNuncaGuardadoTest` |
| A4 | o mesmo fluxo do A2 | a saída do processo é capturada | o CPF não aparece no log, nem nos caminhos de erro | `CpfNoPixIT` |
| A5 | um barbeiro com conta e aparelho inscrito | a reserva paga (Pix ou cartão) gera o aviso | o aviso (Web Push) e o e-mail montado pelo `EmailCanal` não têm o CPF | `CpfNoPixIT` |
| A6 | o fluxo pago | o dono (ADMIN) e o barbeiro abrem a agenda (dia, semana, mês), os pagamentos, os eventos, a auditoria e os avisos; o cliente lê a reserva | nenhuma resposta tem o CPF nem o `cpfMascarado` | `CpfNoPixIT` |
| A7 | a tela de pagamento | a pessoa digita o CPF e gera o pagamento (Pix ou cartão) | o CPF some do campo, não fica no texto da tela, em link de WhatsApp nem no `localStorage`/`sessionStorage` | `pagamento-cpf-nao-fica.test.tsx` |
| A8 | a política vigente | alguém lê `GET /politica-privacidade` | a versão é a 1.4, o texto traz exatamente "o CPF é usado só para gerar o pagamento (Pix ou cartão) e é enviado ao provedor de pagamento; não guardamos", com a base legal "execução do contrato", e os arquivos 1.3 continuam guardados | `PoliticaPrivacidadeIT` |
| A9 | a grade de 60 min (hora cheia) | o cliente pede 10:30 e depois 10:00 | 10:30 dá `422 FORA_DO_EXPEDIENTE` e nada é criado; 10:00 dá `201` com fim às 11:00 | `RegrasDasTelasIT` |
| A10 | o formatador do WhatsApp | recebe `null` ou `undefined` | devolve texto vazio, sem `TypeError` | `whatsapp-formatador.test.tsx` |

## 5. Regras das telas finais × backend
| Regra (README das telas) | Situação | Prova |
|---|---|---|
| Grade de 1 em 1 hora, sempre em hora cheia | ok com teste novo | `HoraCheiaELimiteIT` (A1 e A2 da Fatia 18: grade 60 e só :00 na disponibilidade) e o A9 desta fatia (reserva às :30 recusada) |
| Até 3 serviços por agendamento, cada um com 1 h | **faltando** (precisa de contrato) | hoje a reserva tem um `servicoId` só; ver §6 |
| 6 serviços, com Descoloração/platinado a R$ 80 | ok | V8 (5 serviços) e V10 (`Descoloração / Platinado (química)`, 60 min, 8000 centavos): `V8CatalogoInicialIT` e `V10ServicoDescoloracaoPlatinadoIT` |
| Pix com 3 min e "Mais 2 minutos" até 10 vezes | ok | `CobrancaIT` A22 (`pix.expiraEm` = criação + 3 min), `ProrrogacaoDoPagamentoIT` A1 (+120 s), A37 (10º pedido) e A38 (11º dá `422 PRORROGACAO_ESGOTADA`) |
| A equipe só aparece quando o dia do dono está completo | **faltando** (precisa de contrato) | `GET /barbeiros` e `GET /disponibilidade` não dizem quem é o dono; ver §6 |
| Cada barbeiro vê só a própria agenda | ok | `IsolamentoEntreBarbeirosIT`, `ConviteContaExistenteIT` A24 e `MinhaJornadaIT` A61 |

## 6. Fica para o contrato (proposta, não implementada)
Duas regras das telas mudam o contrato, que é de outra pessoa, e ficam fora desta fatia. A proposta de diff do OpenAPI segue no PR.
- **Até 3 serviços:** `servicoIds` (1 a 3, sem repetição) na criação da reserva e na disponibilidade, `servicos[]` e a duração somada na resposta, e o campo `somaComOutro` no serviço (a tela E06 mostra o Moderno sem "soma com outro").
- **Equipe só com o dono cheio:** `dono` no barbeiro público e `equipeLiberada` na disponibilidade do dia, e `422 EQUIPE_SO_COM_AGENDA_CHEIA` na reserva com a equipe enquanto o dono tem horário livre.

## 7. Entregas
- Testes: `CpfNoPixIT`, `CpfNuncaGuardadoTest`, `CpfDeTeste`, `RegrasDasTelasIT`, `PoliticaPrivacidadeIT` (A8), `pagamento-cpf-nao-fica.test.tsx` e `whatsapp-formatador.test.tsx` (A10).
- Política: `politica-1.4.md` e as caixinhas `consentimento-1.4.md` e `consentimento-regiao-1.4.md` (cópias das 1.3). `Consentimentos.VERSAO_DO_TEXTO = "1.4"`. Os arquivos 1.3 ficam.
- Front: `formatarWhatsapp` aceita `null` e `undefined`.
- CI: `sh scripts/conferir-spec.sh 26 --exigir` no `backend-ci.yml` (o script lê também os testes do front).

## 8. Pronto quando
- [ ] A1 a A10 com teste verde (`./mvnw verify` e Vitest)
- [ ] `sh scripts/conferir-spec.sh 26 --exigir` sem exceção
- [ ] [checklist da PR](checklist-pr.md) completo
