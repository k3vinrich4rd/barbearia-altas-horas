# 0016. Até 3 serviços por reserva e a equipe só com a agenda do dono completa

- Status: **aceito**: decidido pela arquitetura com base nas telas finais (D234), em 11/12/2026
- Data: 2026-12-11
- Decisores: arquitetura
- Ponto de partida: `develop` em `057053d` (contrato 1.14.3)
- Relacionados: ADR 0003 (anti double booking no banco), ADR 0005 (erros RFC 9457), ADR 0013 (Dono/Admin e isolamento), ADR 0015 (expediente público e Pix de 3 min), D222 (horizonte), D234 (o design final prevalece), D235 (a decisão)
- Fonte: as telas finais de 07/12/2026 em [`frontend/design/telas-versao-final/`](../../frontend/design/telas-versao-final/README.md) (PDF de 63 páginas: capa, "Como vai funcionar", 6 divisórias e 55 telas). Pela D234 elas são a referência oficial: o contrato segue cada tela, e cada funcionalidade que aparece nelas precisa ter um caminho na API.

## Contexto

As telas finais pedem coisas que o contrato 1.14.3 não tem:

1. **Até 3 serviços numa reserva** ("Como vai funcionar", C02, C03, D01, E04, E13, F04, F07): corte + barba = 2 horas e R$ 75; corte + barba + sobrancelha = 3 horas e R$ 95. D01 diz "só aparecem horários com 2 horas livres seguidas". O dono liga e desliga "Pode somar com outro serviço" (E06, E07, F03): o Moderno / visagismo não soma.
2. **A equipe só aparece quando o dia do dono está completo** ("Como vai funcionar", C04, D02, E09, F06): "Os horários do Eduardo neste dia já estão completos", "O próximo horário disponível com ele é terça, 22/12, às 08:00", o botão "Agendar com o Eduardo na terça, 22" e, abaixo, os barbeiros da equipe.
3. **Horas cheias** ("Como vai funcionar", A01, A04, E07, F03): "Cada serviço dura 1 hora e começa sempre em hora cheia" e, no cadastro, "Sempre em horas cheias: 1 hora, 2 horas".
4. **Dados que as telas mostram e a API não dava:** o profissional cria o acesso com o nome que o cliente vai ver e o WhatsApp de atendimento (E11); o barbeiro marca um cliente com WhatsApp opcional (F07); "pago com Pix" e "pago às 21:14 de ontem" (C11, D08, E03, F02); "cliente com conta · 4º atendimento" (E03, F02); "cancelado em 14/12" nas pendências (E05, F04).

## Decisão

1. **Reserva continua uma linha com um intervalo só.** O bloco é `[inicio, inicio + soma das durações)`. O `EXCLUDE USING gist` do ADR 0003 continua valendo sem mudança, e `HORARIO_INDISPONIVEL` serve para "qualquer hora do bloco ocupada". Os serviços da reserva ficam numa lista própria, congelados (nome, duração, preço) como o `precoCentavos` já é: o dono mudar o catálogo não reescreve reserva nem cobrança.
2. **Compatibilidade por campo novo opcional.** `servicoIds` (1 a 3, sem repetir) entra ao lado de `servicoId` (`deprecated`), com exatamente um dos dois (`oneOf`). Campos novos de resposta são `required` no schema de resposta ("sempre enviados desde a 1.15.0"; o servidor novo sempre os envia e quem lê a 1.14.x não quebra) e opcionais nos de requisição. Só dois códigos novos, ambos `422` (`SERVICO_NAO_SOMA` e `EQUIPE_SO_COM_AGENDA_CHEIA`); o resto reaproveita `VALIDACAO_INVALIDA`, `RECURSO_NAO_ENCONTRADO`, `HORARIO_INDISPONIVEL`, `SERVICO_INATIVO` e `FORA_DO_EXPEDIENTE`.
3. **`equipeLiberada` é derivado, não guardado.** `true` quando nenhum dono ativo tem início livre no dia para a duração pedida, ou quando não há dono ativo, para a barbearia nunca ficar sem ninguém para marcar. Sai só do `horarios` do dono, que já é público.
4. **A regra é do fluxo público.** `POST /agendamentos` e `/agendamentos/guest` dão `422 EQUIPE_SO_COM_AGENDA_CHEIA`. `GET /disponibilidade` nunca dá esse erro: só omite a equipe.
5. **Sem oráculo da agenda escondida.** A regra da equipe é checada antes de tudo o que depende da agenda do barbeiro da equipe (expediente, folga, ocupação). Senão a diferença entre `422 FORA_DO_EXPEDIENTE` ou `409` e `422 EQUIPE_SO_COM_AGENDA_CHEIA` mostraria a agenda de quem a tela esconde. O `404` anti-BOLA (reserva e barbeiro alheios) não muda.
6. **Os dados das telas viram campos opcionais**, sem código de erro novo: `ConviteAceiteRequest.nomeExibicao` e `whatsapp` (E11), `ReservaManualRequest.whatsappCliente` (F07), `Agendamento.pagamento {metodo, status, pagoEm}` (C11, D08, E03, F02; vale também para `AgendamentoAdmin`), `AgendamentoAdmin.cliente.comConta` e `cliente.atendimentos` (E03, F02) e `CobrancaAdmin.reserva.canceladaEm` (E05, F04). Nenhum deles traz CPF, e-mail ou dado de outra pessoa.

### As cinco escolhas que as telas pediam

1. **Folga e férias do dono contam como dia completo.** As telas tratam só do dia "completo" (C04, D02); E08 e F05 dizem que "nesses dias, o site não mostra horários do Eduardo" e nada mandam esconder da equipe. Dia sem início livre do dono, por agenda cheia, folga, férias, fora do expediente ou dia que já passou, libera a equipe.
2. **Mostrar o próximo horário do dono.** C04 e D02 mostram o texto e o botão. `Disponibilidade.proximoHorarioDoDono` traz o primeiro início livre do dono depois do dia, para a mesma lista de serviços, até `ultimaDataAgendavel`; `null` sem nenhum ou com `equipeLiberada = false`. O servidor busca uma vez, em vez de o front pedir dia a dia.
3. **Só horas cheias, de 1 h a 2 h.** `ServicoRequest.duracaoMin` (e o `PUT`, que o herda) passa a `multipleOf: 60`, de 60 a 120, como a seleção de E07 e F03. A grade de 1 em 1 hora já vem da 1.13.0 (`granularidadeMin` 60); os exemplos do contrato que ainda mostravam meia hora foram corrigidos.
4. **A chave da regra é uma propriedade do servidor, fora do contrato.** Nenhuma tela tem chave para ligar e desligar a regra. Fica uma propriedade (`app.agenda.equipe-so-com-agenda-cheia`, ligada por padrão) para desligar sem deploy em caso de problema; desligada, `equipeLiberada` sai `true` e ninguém recebe o `422`.
5. **A reserva manual fica fora da regra.** E13 diz "Só aparecem os seus horários livres" e F07 mostra o profissional marcando o próprio cliente. O painel tira os horários livres de `GET /admin/agenda/dia` (situação `LIVRE`, de hora em hora, só a própria coluna para o profissional), procura as horas seguidas do bloco, e o `POST /admin/agendamentos` confere de novo (`409 HORARIO_INDISPONIVEL`).

## Consequências

- **Corrida.** O teste da equipe lê a agenda do dono sem travá-la. Reserva do dono em `AGUARDANDO_PAGAMENTO` conta como ocupada, então a equipe abre enquanto o prazo corre e fecha de novo se ele vence; a reserva já feita com a equipe continua valendo. É regra de produto, não invariante de dados: a garantia contra duas reservas no mesmo horário segue no banco.
- **Custo.** Cada consulta de disponibilidade calcula também o dia do dono e, quando ele está completo, procura o próximo início dele até o horizonte (uma busca por chamada, que pode parar no primeiro dia livre).
- **O comportamento muda para quem já usa a API**, mesmo sem mandar `servicoIds`: com o dono livre, a equipe some da disponibilidade e a reserva pública com ela dá `422`. Testes de integração que reservam com barbeiro da equipe precisam completar o dia do dono antes.
- **Migração da duração.** Serviço já gravado com duração fora de 60 ou 120 minutos precisa ser ajustado na implementação (por exemplo, uma migração Flyway que leva ao múltiplo de 60 mais próximo, de 60 a 120, com registro na auditoria). Reservas antigas ficam como estão, com a duração congelada.
- **O `oasdiff` aponta** o enum `CodigoErro` ganhando dois valores em cada operação (394 linhas) e o `duracaoMin` mais apertado no `POST /admin/servicos` e no `PUT /admin/servicos/{id}` (3 linhas cada; o `PUT` herda o `ServicoRequest` pelo `allOf` e só aparece com `--flatten-allof`, que o gate passou a usar), aceitos em `docs/contrato/oasdiff-quebras-aceitas.txt` citando a D235. Só o painel do dono chama essa rota. Erro novo só se acrescenta (ADR 0005).

## Ponto aberto

- **"Dois cortes não somam."** As telas só têm a chave "Pode somar com outro serviço" por serviço (E06, E07, F03); não há tipo de serviço. Com isso, dois cortes com a chave ligada (por exemplo Corte clássico + Degradê) somam. Separar por tipo pediria um campo que as telas não mostram, então não entrou: fica para quando houver tela para isso.
