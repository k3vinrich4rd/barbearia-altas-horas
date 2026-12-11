# 0016. Até 3 serviços por reserva e a equipe só com a agenda do dono completa

- Status: **proposto** (arquitetura, 11/12/2026), aguarda o ok do Kevin
- Data: 2026-12-11
- Decisores: arquitetura (dona), Kevin Richard (produto)
- Ponto de partida: `develop` em `13fc778` (contrato 1.14.3)
- Relacionados: ADR 0003 (anti double booking no banco), ADR 0005 (erros RFC 9457), ADR 0013 (Dono/Admin e isolamento), ADR 0015 (expediente público), D222 (horizonte), D235 (a decisão)
- Origem: pedido do desenvolvimento no PR #209 (tabela "Regras das telas × backend"); regras das telas finais de 07/12/2026 em [`frontend/design/telas-versao-final/`](../../frontend/design/telas-versao-final/README.md)

## Contexto

As telas finais pedem duas coisas que o contrato 1.14.3 não tem:

1. **Até 3 serviços numa reserva** (C02, C03, D01, E13, F07): corte + barba = 2 horas e R$ 75; corte + barba + sobrancelha = 3 horas e R$ 95. A reserva de hoje tem um `servicoId` só. O dono também liga e desliga "Pode somar com outro serviço" (E06 e E07): o Moderno / visagismo não soma.
2. **A equipe só aparece quando o dia do dono está completo** (C04, D02, E09, F06): "Os horários do Eduardo neste dia já estão completos" e, abaixo, os barbeiros da equipe.

Não havia spec SDD nem D anterior para essas regras: a fonte são as telas e a transcrição "Como vai funcionar".

## Decisão

1. **Reserva continua uma linha com um intervalo só.** O bloco é `[inicio, inicio + soma das durações)`. O `EXCLUDE USING gist` do ADR 0003 continua valendo sem mudança, e `HORARIO_INDISPONIVEL` serve para "qualquer hora do bloco ocupada". Os serviços da reserva ficam numa lista própria, congelados (nome, duração, preço) como o `precoCentavos` já é: o dono mudar o catálogo não reescreve reserva nem cobrança.
2. **Compatibilidade por campo novo opcional.** `servicoIds` (1 a 3, sem repetir) entra ao lado de `servicoId` (`deprecated`), com exatamente um dos dois (`oneOf`). Campos novos de resposta são opcionais no schema ("sempre enviados desde a 1.15.0"), como já foi o `expediente` (ADR 0015). Só dois códigos novos, ambos `422`; o resto reaproveita `VALIDACAO_INVALIDA`, `RECURSO_NAO_ENCONTRADO`, `HORARIO_INDISPONIVEL`, `SERVICO_INATIVO` e `FORA_DO_EXPEDIENTE`.
3. **`equipeLiberada` é derivado, não guardado.** `true` quando nenhum dono ativo tem início livre no dia para a duração pedida (agenda completa, folga, férias, fora do expediente ou dia que já passou) ou quando não há dono ativo, para a barbearia nunca ficar sem ninguém para marcar. Sai só do `horarios` do dono, que já é público.
4. **A regra é do fluxo público.** `POST /agendamentos` e `/agendamentos/guest` dão `422 EQUIPE_SO_COM_AGENDA_CHEIA`. `GET /disponibilidade` nunca dá esse erro: só omite a equipe. A reserva manual do painel fica de fora: o profissional marca os próprios clientes (E13).
5. **Sem oráculo da agenda escondida.** A regra da equipe é checada antes de tudo o que depende da agenda do barbeiro da equipe (expediente, folga, ocupação). Senão a diferença entre `422 FORA_DO_EXPEDIENTE` ou `409` e `422 EQUIPE_SO_COM_AGENDA_CHEIA` mostraria a agenda de quem a tela esconde. O `404` anti-BOLA (reserva e barbeiro alheios) não muda.

## Consequências

- **Corrida.** O teste da equipe lê a agenda do dono sem travá-la. Reserva do dono em `AGUARDANDO_PAGAMENTO` conta como ocupada, então a equipe abre enquanto o prazo corre e fecha de novo se ele vence; a reserva já feita com a equipe continua valendo. É regra de produto, não invariante de dados: a garantia contra duas reservas no mesmo horário segue no banco.
- **Custo.** Cada consulta de disponibilidade calcula também o dia do dono (uma consulta a mais por chamada).
- **O comportamento muda para quem já usa a API**, mesmo sem mandar `servicoIds`: com o dono livre, a equipe some da disponibilidade e a reserva pública com ela dá `422`. Testes de integração que reservam com barbeiro da equipe precisam completar o dia do dono antes.
- **O `oasdiff` aponta** o enum `CodigoErro` ganhando dois valores em cada operação (394 linhas), aceito em `docs/contrato/oasdiff-quebras-aceitas.txt` citando a D235. Erro novo só se acrescenta (ADR 0005).

## Pontos abertos para o Kevin

1. **O que é "completo".** Aqui é "o dono não tem nenhum início livre para a duração pedida", o que inclui dia de folga ou férias dele (a equipe atende). Se for só "agenda cheia de reservas", a equipe fica fechada nas férias do dono.
2. **Próximo horário do dono.** A tela C04 mostra "O próximo horário disponível com ele é terça, 22/12, às 08:00". O contrato não tem esse dado; hoje o front teria de consultar dia a dia. Um campo opcional (por exemplo `proximoHorarioDono`) pede decisão e custo de busca até o horizonte.
3. **Duração em horas cheias.** A tela E07 diz "Sempre em horas cheias: 1 hora, 2 horas", mas `ServicoRequest.duracaoMin` aceita 5 a 480 minutos. Apertar a validação é mudança de escrita; não entrou.
4. **Chave de desligar a regra.** Como muda o comportamento da API atual, vale uma propriedade (`app.agenda.equipe-so-com-agenda-cheia`) para ligar e desligar sem deploy? Não entrou no contrato.
