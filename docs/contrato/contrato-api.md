# 📑 Contrato da API · v1.18.0

| | |
|---|---|
| 🎯 **Para que serve** | o acordo entre backend, front (BFF) e testes: rotas, papéis, payloads, status e erros |
| 👥 **Área responsável** | backend (Kevin) · arquitetura: revisão independente · consumidor: front Next.js |
| ⏰ **Quando usar** | antes de criar ou mudar endpoint, DTO, status ou código de erro; na revisão de PR |
| 🧰 **Como** | este Markdown é o acordo humano; o rascunho de máquina é o [`openapi.yaml`](openapi.yaml) (OpenAPI 3.1). Depois do código, o OpenAPI passa a ser **gerado** pelo springdoc e comparado com este documento |
| 🚫 **Não cobre** | regras de status em detalhe ([domínio](../dominio/modelo-de-dominio.md)) · tabelas ([ERD](../banco/erd.md)) |

> Status: **v1.0 proposta, 13/11/2026**, aguardando a revisão de arquitetura e do Kevin. Valores marcados **HIPÓTESE** vêm da [seção 4 do dossiê](../contexto.md#4-hipóteses-em-aberto). Todos os nomes, e-mails, telefones e CPFs dos exemplos são **fictícios** (o CPF de exemplo é só válido pelos dígitos verificadores).

## Sumário
1. [Convenções](#1-convenções)
2. [Endpoints](#2-endpoints)
3. [Requisitos por endpoint](#3-requisitos-por-endpoint)
4. [Recursos e payloads](#4-recursos-e-payloads)
5. [Erros](#5-erros)
6. [Propostas (atrás de flag ou pós-beta)](#6-propostas-atrás-de-flag-ou-pós-beta)
7. [Histórico de versões](#7-histórico-de-versões)

---

## 1. Convenções

| Tema | Regra |
|---|---|
| Base URL | beta publicado `https://altas-horas-api.onrender.com` (plano grátis: a primeira chamada depois de um tempo parado pode passar de um minuto); local `http://localhost:8080`. **Sem prefixo `/api`** no backend (o `/api` é do BFF no Next) |
| Formato | JSON UTF-8; campos em `camelCase` em português; enums em MAIÚSCULAS |
| IDs | UUID em texto |
| Dinheiro | inteiro em **centavos** (`precoCentavos: 4000` = R$ 40,00), nunca decimal (ADR 0004) |
| Data e hora | ISO-8601 **com offset** (`2026-12-01T10:00:00-03:00`); datas puras `YYYY-MM-DD` no fuso da barbearia (`America/Sao_Paulo`) |
| Autenticação | `Authorization: Bearer <accessToken>` (JWT, **HIPÓTESE H15**: 15 min). Refresh opaco, de uso único, guardado pelo BFF em cookie `HttpOnly` (ADR 0006) |
| Papéis | `CLIENTE`, `BARBEIRO`, `ADMIN`; o guest não tem conta e usa `X-Guest-Token` só na própria reserva |
| Idempotência | `X-Idempotency-Key` (UUID v4) obrigatória em `POST /pagamentos/cobrancas` (R10). A chave é guardada como SHA-256 (é aleatória, sem dado pessoal). O corpo é comparado por **HMAC-SHA256** de `reservaId` + CPF normalizado com o segredo `IDEMPOTENCIA_HMAC_SEGREDO` (variável de ambiente), nunca por SHA-256 puro, que permitiria descobrir o CPF por força bruta. Mesma chave + mesmo corpo → mesma resposta; corpo diferente → `422` |
| Concorrência | recursos do painel com `version` no corpo; versão antiga → `409 CONFLITO_DE_VERSAO` |
| Paginação | `?pagina=0&tamanho=20` (máximo 50); resposta `{ "itens": [...], "pagina": 0, "tamanho": 20, "total": 3 }` |
| Campos desconhecidos | recusados com `400 CAMPO_DESCONHECIDO` (`fail-on-unknown-properties=true`, OWASP API3) |
| CORS | só as origens de `CORS_ORIGENS` (a do BFF); headers aceitos: `Authorization`, `Content-Type`, `X-Idempotency-Key`, `X-Guest-Token`, `X-Trace-Id`; expostos: `Retry-After`, `X-Trace-Id` |
| Erros | `application/problem+json`, RFC 9457, com `code`, `traceId` e `errors[]` (ADR 0005) |
| Limites | `429 LIMITE_EXCEDIDO` com `Retry-After` (**HIPÓTESE H14**) |
| Swagger | só no perfil `dev` (`/swagger-ui.html`); em `prod`, `404` |

## 2. Endpoints

Legenda de "Quem pode": 🌐 público · 👤 `CLIENTE` · 🧾 guest com `X-Guest-Token` · ✂️ `BARBEIRO` · 🛠 `ADMIN` · 🔁 gateway (autenticação do webhook).

| Método | Rota | O que faz | Quem pode | Sucesso | Erros 9457 (`code`) | Seção |
|---|---|---|---|---|---|---|
| `GET` | `/actuator/health` | saúde da API | 🌐 | `200` | — | — |
| `GET` | `/servicos` | serviços ativos com duração e preço e `somaComOutro` (**1.15.0**) | 🌐 | `200` | — | [4.1](#41-catálogo) |
| `GET` | `/barbeiros` | barbeiros ativos, com o `whatsapp` comercial (**muda na 1.6.0**, 6D) e `dono` (**1.15.0**) | 🌐 | `200` | — | [4.1](#41-catálogo) |
| `GET` | `/disponibilidade` | horários livres de um dia e, por barbeiro, o `expediente` (aberto ou fechado e por quê, início, fim e almoço; **novo na 1.12.0**). **1.15.0:** de 1 a 3 serviços em `servicoIds` (duração e preço somados) e `equipeLiberada` | 🌐 | `200` | `400 VALIDACAO_INVALIDA`, `404 RECURSO_NAO_ENCONTRADO`, `422 ANTECEDENCIA_INSUFICIENTE` (data que já passou; **1.11.0**), `422 SERVICO_INATIVO`, `422 SERVICO_NAO_SOMA` (**1.15.0**) | [4.2](#42-disponibilidade) |
| `GET` | `/disponibilidade/proximo` | próximo horário livre do dono, numa chamada (telas A01 e B01; **1.17.0**) | 🌐 | `200` | — | [4.17](#417-próximo-horário-livre-1170-d242) |
| `GET` | `/cep/{cep}` | endereço pelo CEP (cache) | 🌐 | `200` | `400 CEP_INVALIDO`, `404 CEP_NAO_ENCONTRADO`, `503 CEP_INDISPONIVEL`, `429` | [4.3](#43-cep) |
| `POST` | `/auth/cadastro` | cria conta de cliente | 🌐 | `201` | `400 VALIDACAO_INVALIDA`, `409 EMAIL_JA_CADASTRADO`, `429` | [4.4](#44-autenticação-e-conta) |
| `GET` | `/auth/convite` | o nome copiado na emissão do convite, sem consumir (**1.18.0**, D243, tela E11) | 🌐 (10 por hora por IP, chave à parte da do POST) | `200` | `400 VALIDACAO_INVALIDA`, `422 CONVITE_INVALIDO` (o mesmo corpo do POST), `429 LIMITE_EXCEDIDO` | [4.18](#418-leitura-do-convite-1180-d243) |
| `POST` | `/auth/convite` | o barbeiro aceita o convite do dono: digita o **próprio e-mail** e cria a senha (**novo na 1.8.0**, 10B). Conta que já existe: com o token dela e sem `senha` (H32) | 🌐 (10 por hora por IP; token do cliente opcional) | `204` | `400 VALIDACAO_INVALIDA`, `400 CAMPO_DESCONHECIDO`, `422 CONVITE_INVALIDO` (uma resposta só), `429 LIMITE_EXCEDIDO` | [4.12](#412-convite-do-barbeiro-18-fatia-10b) |
| `POST` | `/auth/login` | login (cliente, barbeiro, admin) | 🌐 | `200` | `400`, `401 CREDENCIAIS_INVALIDAS`, `429 LIMITE_EXCEDIDO` | [4.4](#44-autenticação-e-conta) |
| `POST` | `/auth/refresh` | troca o refresh (rotativo) | 🌐 (com refresh) | `200` | `401 REFRESH_INVALIDO`, `401 REFRESH_REUTILIZADO` | [4.4](#44-autenticação-e-conta) |
| `POST` | `/auth/logout` | encerra a família do refresh | 🌐 (com refresh) | `204` | — | [4.4](#44-autenticação-e-conta) |
| `GET` | `/me` | meu perfil (desde a **1.14.0**, com `whatsapp`) | 👤 ✂️ 🛠 | `200` | `401` | [4.4](#44-autenticação-e-conta) |
| `PATCH` | `/me` | atualiza o WhatsApp da própria conta; o id vem do token, sem id na rota (**novo na 1.14.0**, D226; **1.14.1:** máscara na entrada e 10 por hora por conta) | 👤 ✂️ 🛠 | `200` | `400 VALIDACAO_INVALIDA`, `400 CAMPO_DESCONHECIDO`, `401`, `429 LIMITE_EXCEDIDO` (10/h por conta) | [4.4](#44-autenticação-e-conta) |
| `PUT` | `/me/senha` | troca a própria senha e encerra as outras sessões | 👤 ✂️ 🛠 | `204` | `400`, `401 CREDENCIAIS_INVALIDAS` (senha atual errada), `401 NAO_AUTENTICADO` | [4.4](#44-autenticação-e-conta) |
| `GET` | `/me/dados` | exportar meus dados (LGPD) | 👤 ✂️ 🛠 | `200` | `401`, `429` (5 por hora por conta, H22) | [4.9](#49-privacidade) |
| `DELETE` | `/me` | excluir minha conta (LGPD) | 👤 (só cliente) | `204` | `401`, `403 ACESSO_NEGADO` (admin e barbeiro sem papel de cliente não se excluem), `409 EXCLUSAO_BLOQUEADA_POR_RESERVA`, `409 USUARIO_JA_VINCULADO` (cliente que também é barbeiro ativo: o dono desliga o acesso antes, **1.8.0**) | [4.9](#49-privacidade) |
| `GET` | `/me/consentimentos` | meus consentimentos | 👤 | `200` | `401` | [4.9](#49-privacidade) |
| `PUT` | `/me/consentimentos/marketing` | aceita ou revoga marketing | 👤 | `200` | `400`, `401` | [4.9](#49-privacidade) |
| `PUT` | `/me/consentimentos/regiao` | aceita ou revoga o uso da região no alcance; **revogar apaga** a localidade do perfil e das reservas (**novo na 1.9.0**, 11A) | 👤 | `200` | `400`, `401` | [4.9](#49-privacidade) |
| `PUT` | `/me` | autoriza (CEP + `versaoTextoRegiao`) ou retira o uso da região do perfil; o CEP não é guardado (**novo na 1.9.0**, 11A) | 👤 | `200` | `400 VALIDACAO_INVALIDA`, `401` | [4.4](#44-autenticação-e-conta) |
| `GET` | `/politica-privacidade` | política de privacidade, texto da caixa de marketing e **texto da caixinha de região**, com a versão vigente (**1.2**) | 🌐 | `200` | — | [4.9](#49-privacidade) |
| `GET` | `/politica-pagamento` | texto e versão da política (sem cancelamento, remarcação ou estorno) | 🌐 | `200` | — | [4.7](#47-pagamento-100-antecipado) |
| `POST` | `/agendamentos` | reserva como cliente (`AGUARDANDO_PAGAMENTO`, 3 min); de 1 a 4 serviços em `servicoIds` (**1.15.0**; teto de 4 na **1.19.0**) | 👤 | `201` | `400`, `401`, `403`, `404`, `409 HORARIO_INDISPONIVEL`, `409 CONFLITO_CONCORRENTE`, `422 FORA_DO_EXPEDIENTE`, `422 ANTECEDENCIA_INSUFICIENTE`, `422 SERVICO_INATIVO`, `422 SERVICO_NAO_SOMA`, `422 EQUIPE_SO_COM_AGENDA_CHEIA` (**1.15.0**) | [4.5](#45-agendamentos-do-cliente) |
| `POST` | `/agendamentos/{id}/prorrogacao` | acrescenta tempo ao prazo do Pix só no último minuto; sem corpo (**novo na 1.11.0**, 14A). **1.12.0:** +2 minutos por pedido, até 10 vezes; `X-Idempotency-Key` opcional | 👤 | `201` (`200` na repetição com a mesma chave) | `400 CAMPO_DESCONHECIDO`, `401`, `404` (inclusive de outro dono e reserva manual), `409 CONFLITO_CONCORRENTE`, `422 PRORROGACAO_FORA_DA_JANELA`, `422 PRORROGACAO_ESGOTADA` (**1.12.0**), `422 RESERVA_EXPIRADA`, `422 TRANSICAO_INVALIDA` | [4.5](#45-agendamentos-do-cliente) |
| `GET` | `/me/agendamentos` | meus agendamentos (paginado) | 👤 | `200` | `401` | [4.5](#45-agendamentos-do-cliente) |
| `GET` | `/agendamentos/{id}` | um agendamento meu | 👤 | `200` | `401`, `404` (inclusive de outro dono) | [4.5](#45-agendamentos-do-cliente) |
| `GET` | `/alcance` | municípios e bairros atendidos (pessoas diferentes, k ≥ 5), só nomes e **faixas de porcentagem**, nunca número, últimos 12 meses (**1.9.0**, 11C) | 🌐 (30/min por IP) | `200` | `429` | [4.6](#46-guest) |
| `DELETE` | `/agendamentos/guest/{id}/regiao` | o visitante retira a autorização de região da reserva, com o `X-Guest-Token`; idempotente (**novo na 1.9.0**, 11A) | 🎟 (limite por IP) | `204` | `404` (token errado, ausente ou de outra reserva, mesmo corpo), `429` | [4.6](#46-guest) |
| `POST` | `/agendamentos/guest` | reserva sem conta (`AGUARDANDO_PAGAMENTO`); `cep` opcional e só vale com `autorizaRegiao = true` (**1.9.0**) | 🌐 (limite por IP) | `201` | `400` (`CEP_INVALIDO` se o `cep` tem formato errado), `404`, `409 HORARIO_INDISPONIVEL`, `409 CONFLITO_CONCORRENTE`, `422` (inclusive `SERVICO_NAO_SOMA` e `EQUIPE_SO_COM_AGENDA_CHEIA`, **1.15.0**), `429` | [4.6](#46-guest) |
| `GET` | `/agendamentos/guest/{id}` | status da reserva do guest | 🧾 | `200` | `404` (token errado também) | [4.6](#46-guest) |
| `POST` | `/agendamentos/guest/{id}/prorrogacao` | o mesmo pedido de mais tempo para o visitante, com o `X-Guest-Token` (**novo na 1.11.0**, 14A; **1.12.0:** 2 minutos, até 10 vezes) | 🧾 | `201` (`200` na repetição com a mesma chave) | `400 CAMPO_DESCONHECIDO`, `404` (token errado, ausente ou de outra reserva), `409 CONFLITO_CONCORRENTE`, `422 PRORROGACAO_FORA_DA_JANELA`, `422 PRORROGACAO_ESGOTADA` (**1.12.0**), `422 RESERVA_EXPIRADA`, `422 TRANSICAO_INVALIDA` | [4.6](#46-guest) |
| `POST` | `/pagamentos/cobrancas` | cobra 100% por Pix ou cartão de crédito (pede CPF e aceite da política) | 👤 🧾 | `201` (`200` na repetição) | `400 CPF_INVALIDO`, `400 IDEMPOTENCY_KEY_AUSENTE`, `401`, `404`, `422 ACEITE_POLITICA_OBRIGATORIO`, `422 RESERVA_EXPIRADA`, `422 IDEMPOTENCIA_CONFLITO`, `429`, `503 GATEWAY_INDISPONIVEL` | [4.7](#47-pagamento-100-antecipado) |
| `POST` | `/pagamentos/webhook` | aviso do gateway | 🔁 | `200` | `401 WEBHOOK_NAO_AUTENTICADO` | [4.8](#48-webhook) |
| `GET` | `/admin/agenda` | agenda do dia ou da semana, com nome e WhatsApp de quem vem e o status da cobrança (`AgendamentoAdmin`) | 🛠 ✂️ (só a própria, **H9**) | `200` | `400`, `401`, `403`, `404` (barbeiro inexistente, alheio ou sem vínculo) | [Painel](../admin/painel-admin.md) |
| `GET` | `/admin/agenda/mes?mes=AAAA-MM` | calendário do mês: por dia, `reservas` (as que ocupam, E14), `folga` e `expediente` (`ResumoDoMes`; **novo na 1.11.0**, 14C) | 🛠 ✂️ (só a própria) | `200` | `400 VALIDACAO_INVALIDA` (mês fora de `AAAA-MM`), `401`, `403`, `404` (barbeiro inexistente, alheio ou sem vínculo) | [Painel](../admin/painel-admin.md) |
| `GET` | `/admin/agenda/dia?data=AAAA-MM-DD` | grade do dia por horário (`LIVRE`, `OCUPADO`, `ALMOCO`, `FOLGA`) e as reservas que ocupam, uma coluna por barbeiro (`GradeDoDia`; **novo na 1.11.0**, 14C) | 🛠 ✂️ (só a própria) | `200` | `400 VALIDACAO_INVALIDA` (data inválida), `401`, `403`, `404` (igual) | [Painel](../admin/painel-admin.md) |
| `POST` | `/admin/agendamentos` | trava um horário combinado por WhatsApp, fora do app: nasce `CONFIRMADO`, `origem = MANUAL`, sem cobrança (**novo na 1.6.0**, 6D). ADMIN para qualquer barbeiro; BARBEIRO só para si | 🛠 | `201` | `400`, `401`, `403`, `404`, `409 HORARIO_INDISPONIVEL`, `409 CONFLITO_CONCORRENTE`, `422 FORA_DO_EXPEDIENTE`, `422 SERVICO_INATIVO`, `422 SERVICO_NAO_SOMA` (**1.15.0**), `422 ANTECEDENCIA_INSUFICIENTE`, `422 FORA_DO_HORIZONTE` | [4.11](#411-reserva-manual-16-fatia-6d) |
| `GET` | `/admin/minha-jornada` | o barbeiro ligado à conta de quem chama (`barbeiroId`, `nomeExibicao`) e a jornada semanal dele (`intervalos`); a agenda do BARBEIRO usa para listrar o almoço e a reserva manual para saber o próprio id (**novo na 1.7.0**, 7B) | 🛠 ✂️ | `200` | `401`, `403`, `404` (conta sem barbeiro ligado) | [Painel](../admin/painel-admin.md) |
| `PATCH` | `/admin/agendamentos/{id}/status` | conclui, marca falta (valor retido) ou cancela pela barbearia (só ADMIN cancela) | 🛠 ✂️ | `200` | `400`, `401`, `403`, `404`, `409 CONFLITO_DE_VERSAO`, `422 TRANSICAO_INVALIDA`, `422 MOTIVO_OBRIGATORIO` | [Painel](../admin/painel-admin.md) |
| `GET` `POST` | `/admin/servicos` | lista (inclusive inativos) e cria | 🛠 | `200` / `201` | `400`, `401`, `403`, `409 NOME_JA_EXISTE` | [Painel](../admin/painel-admin.md) |
| `PUT` | `/admin/servicos/{id}` | altera nome, duração, preço, ativo (preço a partir de 1 centavo) | 🛠 | `200` | `400`, `401`, `403`, `404`, `409 NOME_JA_EXISTE`, `409 CONFLITO_DE_VERSAO` | [Painel](../admin/painel-admin.md) |
| `GET` `POST` | `/admin/barbeiros` | lista (com `acesso` e `conviteExpiraEm`, **1.8.0**) e cria | 🛠 | `200` / `201` | `400`, `401`, `403`, `409 USUARIO_JA_VINCULADO` | [Painel](../admin/painel-admin.md) |
| `PUT` | `/admin/barbeiros/{id}` | altera nome, WhatsApp comercial (**novo na 1.6.0**), ativo, login vinculado | 🛠 | `200` | `400`, `401`, `403`, `404`, `409 USUARIO_JA_VINCULADO`, `409 CONFLITO_DE_VERSAO` | [Painel](../admin/painel-admin.md) |
| `POST` | `/admin/barbeiros/{id}/convite` | gera o convite de uso único, sem corpo; é também o "reenviar" (**novo na 1.8.0**, 10B) | 🛠 | `201` `{ codigo, expiraEm }` | `401`, `403`, `404`, `409 USUARIO_JA_VINCULADO` | [4.12](#412-convite-do-barbeiro-18-fatia-10b) |
| `DELETE` | `/admin/barbeiros/{id}/convite` | revoga o convite pendente (idempotente) (**novo na 1.8.0**) | 🛠 | `204` | `401`, `403`, `404` | [4.12](#412-convite-do-barbeiro-18-fatia-10b) |
| `PUT` | `/admin/barbeiros/{id}/jornada` | substitui a jornada semanal | 🛠 | `200` | `400`, `401`, `403`, `404`, `422 JORNADA_SOBREPOSTA` | [Painel](../admin/painel-admin.md) |
| `GET` | `/admin/barbeiros/{id}/folgas` | folgas e férias de hoje em diante (**novo na 1.4.0**; `tipo` e `atualizadaEm` na **1.12.0**) | 🛠 (só ADMIN) | `200` | `401`, `403`, `404` | [4.14](#414-férias-e-folgas-112-fatia-15) |
| `POST` | `/admin/barbeiros/{id}/folgas` | cria folga ou férias (`tipo`, `manterReservas` na **1.12.0**) | 🛠 (só ADMIN) | `201` `FolgaSalva` | `400`, `401`, `403`, `404`, `422 FOLGA_COM_RESERVAS` (com `conflitos[]`) | [4.14](#414-férias-e-folgas-112-fatia-15) |
| `PUT` | `/admin/barbeiros/{id}/folgas/{folgaId}` | edita folga ou férias (**novo na 1.12.0**) | 🛠 (só ADMIN) | `200` `FolgaSalva` | `400`, `401`, `403`, `404`, `422 FOLGA_COM_RESERVAS` (com `conflitos[]`) | [4.14](#414-férias-e-folgas-112-fatia-15) |
| `DELETE` | `/admin/barbeiros/{id}/folgas/{folgaId}` | remove folga ou férias | 🛠 (só ADMIN) | `204` | `401`, `403`, `404` | [4.14](#414-férias-e-folgas-112-fatia-15) |
| `GET` | `/admin/barbeiros/{id}/folgas/conflitos?inicio=&fim=` | prévia das reservas ativas que o período atingiria, sem gravar (**novo na 1.12.0**) | 🛠 (só ADMIN) | `200` `ConflitoDeFolga[]` | `400`, `401`, `403`, `404` | [4.14](#414-férias-e-folgas-112-fatia-15) |
| `GET` | `/admin/pagamentos` | pendências (sem `status`) ou cobranças por status, sem Pix, cartão, CPF nem e-mail (`CobrancaAdmin`) | 🛠 | `200` | `400`, `401`, `403` | [Painel](../admin/painel-admin.md) |
| `POST` | `/admin/pagamentos/{id}/devolucao` | registra devolução manual feita (responde `Cobranca` com `devolvidaEm`) | 🛠 | `200` | `401`, `403`, `404`, `422 TRANSICAO_INVALIDA` | [Painel](../admin/painel-admin.md) |
| `GET` | `/admin/pagamentos/eventos` | eventos do gateway em `REVISAO_MANUAL`, sem payload (**novo na 1.4.0**) | 🛠 | `200` | `400`, `401`, `403` | [Painel](../admin/painel-admin.md) |
| `POST` | `/admin/pagamentos/eventos/{id}/revisao` | marca o evento como revisado, sem reprocessar (**novo na 1.4.0**) | 🛠 | `200` | `401`, `403`, `404`, `422 TRANSICAO_INVALIDA` | [Painel](../admin/painel-admin.md) |
| `GET` `PUT` | `/admin/configuracao` | regras configuráveis da agenda (`fuso` só leitura) | 🛠 | `200` | `400`, `401`, `403`, `409 CONFLITO_DE_VERSAO` | [Painel](../admin/painel-admin.md) |
| `GET` | `/admin/auditoria` | ações do painel (paginado, sem IP) | 🛠 | `200` | `400`, `401`, `403` | [Painel](../admin/painel-admin.md) |
| `GET` | `/admin/alcance` | de onde vêm os **clientes** (pessoas diferentes) por estado, região ou município, com `nivel`, `uf` e `periodo`, k = 5 e subida de nível (**1.9.0**, 11D). ADMIN vê tudo (filtro `barbeiroId`); BARBEIRO só os clientes dele | 🛠 | `200` | `400`, `401`, `403`, `404` | [4.6](#46-guest) |
| `GET` | `/admin/notificacoes/chave-publica` | a chave pública VAPID para o navegador criar a inscrição; `{ disponivel: false }` sem VAPID (**novo na 1.10.0**, Fatia 13) | 🛠 | `200` | `401`, `403` | [4.13](#413-notificações-do-barbeiro-110-fatia-13) |
| `POST` `DELETE` | `/admin/notificacoes/inscricao` | guarda e remove o aparelho do barbeiro na **conta do token**; o `endpoint` do remover vai no corpo (**novo na 1.10.0**) | 🛠 | `204` | `400 VALIDACAO_INVALIDA`, `400 CAMPO_DESCONHECIDO`, `401`, `403` | [4.13](#413-notificações-do-barbeiro-110-fatia-13) |
| `GET` | `/admin/notificacoes` | "Novidades": os avisos da conta de quem chama, sem dado do cliente (**novo na 1.10.0**) | 🛠 | `200` | `400`, `401`, `403` | [4.13](#413-notificações-do-barbeiro-110-fatia-13) |
| `POST` | `/admin/notificacoes/marcar-lidas` | marca como lidos os avisos da conta (**novo na 1.10.0**) | 🛠 | `204` | `401`, `403` | [4.13](#413-notificações-do-barbeiro-110-fatia-13) |
| `POST` | `/admin/notificacoes/teste` | aviso de teste aos aparelhos da própria conta, 5 por hora (**novo na 1.10.0**) | 🛠 | `204` | `401`, `403`, `429 LIMITE_EXCEDIDO` | [4.13](#413-notificações-do-barbeiro-110-fatia-13) |

## 3. Requisitos por endpoint

| Rota | Dono do recurso (BOLA) | Campos que o cliente escreve (BOPLA) | Paginação | Limite de taxa (H14) | Idempotência | p95 esperado (meta, sem medição) |
|---|---|---|---|---|---|---|
| `GET /disponibilidade` | — | — | um dia por chamada | — | — | < 300 ms |
| `GET /disponibilidade/proximo` | — | — | — | — | — | < 300 ms |
| `POST /auth/login` | — | `email`, `senha` | — | 5 erros/15 min por e-mail + IP | — | — |
| `POST /auth/cadastro` | — | `nome`, `email`, `whatsapp`, `senha`, `cep?`, `aceitaMarketing`, `autorizaRegiao?`, `versaoTextoRegiao?` | — | 5/h por IP | — | — |
| `PATCH /me` | identidade do token (`sub`); sem id na rota (R23) | `whatsapp` | — | 10/h por conta | repetir o mesmo número válido é `200` com o perfil | — |
| `POST /agendamentos` | o próprio cliente (do token) | `servicoId`, `barbeiroId`, `inicio` | — | — | — (o horário já é único) | < 400 ms |
| `GET /agendamentos/{id}` | `cliente_id = sub` senão `404` | — | — | — | — | — |
| `POST /agendamentos/{id}/prorrogacao` | `cliente_id = sub` senão `404` | nenhum (sem corpo) | — | até 10 pedidos por reserva (**1.12.0**) | `X-Idempotency-Key` opcional: a mesma chave do último pedido devolve `200` com o mesmo corpo (**1.12.0**) | — |
| `POST /agendamentos/guest/{id}/prorrogacao` | hash do `X-Guest-Token` = `token_hash` senão `404` | nenhum (sem corpo) | — | até 10 pedidos por reserva (**1.12.0**) | `X-Idempotency-Key` opcional, como a rota do cliente (**1.12.0**) | — |
| `POST /agendamentos/guest` | — | `servicoId`, `barbeiroId`, `inicio`, `nome`, `email`, `whatsapp`, `cep?`, `autorizaRegiao?`, `versaoTextoRegiao?` | — | 3/h por IP | — | < 400 ms |
| `GET /alcance` | — | — | — | 30/min por IP | — | — |
| `GET /admin/alcance` | BARBEIRO só os próprios clientes (o `barbeiroId` da query vira o dele, sem sinal no corpo) | — | — | — | — | — |
| `GET /agendamentos/guest/{id}` | hash do `X-Guest-Token` = `token_hash` senão `404` | — | — | — | — | — |
| `POST /pagamentos/cobrancas` | `X-Guest-Token` da reserva | `reservaId`, `cpf` | — | 5/h por IP | **obrigatória** | depende do gateway |
| `POST /pagamentos/webhook` | autenticação do provedor | corpo do provedor (só os campos usados são lidos) | — | — | id do evento único | < 300 ms (só grava) |
| `/admin/**` | ✂️ barbeiro só o próprio `barbeiroId` (H9) | DTO por operação | máx. 50 | — | `version` | — |

## 4. Recursos e payloads

### 4.1 Catálogo

> **1.19.0 (D245):** cada serviço traz também `categorias` (ex.: `["CABELO","BARBA"]` no Acabamento / sobrancelha) e `grupoExclusivo` (`"CORTE"`, `"BARBA"` ou ausente). O catálogo oficial tem 22 serviços de 60 min; o exemplo abaixo é só o formato.

`GET /servicos` → `200`
```json
[
  { "id": "6f1c2a8e-0000-4000-8000-000000000005", "nome": "Acabamento (Pezinho) / Sobrancelha", "duracaoMin": 30, "precoCentavos": 2000, "precoFormatado": "R$ 20,00" },
  { "id": "6f1c2a8e-0000-4000-8000-000000000002", "nome": "Corte Degradê / Fade / Navalhado", "duracaoMin": 30, "precoCentavos": 5500, "precoFormatado": "R$ 55,00" }
]
```
Só os **ativos**, em ordem de nome (sem diferença de maiúsculas). `GET /barbeiros` → `200`
```json
[ { "id": "b0000000-0000-4000-8000-000000000001", "nomeExibicao": "Eduardo Candido", "whatsapp": "5511912345678" } ]
```
**WhatsApp do barbeiro (1.6.0, Fatia 6D).** `whatsapp` é o contato comercial do barbeiro, só dígitos (DDD e DDI opcional), ou `null` quando ele não cadastrou. O front monta `https://wa.me/<whatsapp>` e esconde o botão se for `null`. É contato de trabalho que o próprio barbeiro divulga, cadastrado só pelo ADMIN (`POST` e `PUT /admin/barbeiros`, com ou sem máscara; a resposta devolve só dígitos): não é dado de cliente.
As três rotas de catálogo (`/servicos`, `/barbeiros`, `/politica-pagamento`) respondem com `Cache-Control: max-age=60, public`.

### 4.2 Disponibilidade

`GET /disponibilidade?servicoId=6f1c2a8e-0000-4000-8000-000000000001&data=2026-12-01&barbeiroId=b0000000-0000-4000-8000-000000000001` (`barbeiroId` opcional: sem ele, todos os ativos)

`200`
```json
{
  "data": "2026-12-01",
  "fuso": "America/Sao_Paulo",
  "servicoId": "6f1c2a8e-0000-4000-8000-000000000001",
  "duracaoMin": 30,
  "barbeiros": [
    {
      "barbeiroId": "b0000000-0000-4000-8000-000000000001",
      "nomeExibicao": "Eduardo Candido",
      "horarios": ["2026-12-01T07:00:00-03:00", "2026-12-01T07:30:00-03:00", "2026-12-01T08:00:00-03:00"],
      "expediente": {
        "aberto": true,
        "motivoFechado": null,
        "inicio": "2026-12-01T07:00:00-03:00",
        "fim": "2026-12-01T20:00:00-03:00",
        "almoco": { "inicio": "2026-12-01T12:00:00-03:00", "fim": "2026-12-01T13:00:00-03:00" }
      }
    }
  ]
}
```
**`expediente` (novo na 1.12.0, ADR 0015):** por barbeiro, tirado da jornada e das folgas. `inicio` = início do primeiro intervalo da jornada no dia, `fim` = fim do último, `almoco` = vão entre os dois primeiros intervalos (`null` com um intervalo só). Dia fechado: `aberto: false`, `inicio`, `fim` e `almoco` `null`, e `motivoFechado` = `FORA_DO_EXPEDIENTE` (jornada sem intervalo no dia da semana, hoje domingo e segunda) ou `FECHADO` (folga ou férias cobrindo o expediente **inteiro**). O tipo (`FOLGA`/`FERIAS`) e o `motivo` da folga **nunca** aparecem aqui, só no `/admin`. Folga parcial não fecha o dia. O front mostra "Fechado" em vez de "Sem horário".

Regras: jornada − folgas − reservas que ocupam horário (ignorando `AGUARDANDO_PAGAMENTO` vencidas, R15); passos de `granularidadeMin` (H11; 60 na barbearia desde a 1.13.0, só hora cheia); só inícios **depois de agora** (1.11.0, D197: **não há** antecedência mínima); **horizonte (1.13.0, D222):** a resposta traz `ultimaDataAgendavel` (hoje + `horizonteDias`, 365 por padrão) e uma `data` depois dela responde `200` com `horarios: []`; `data` **anterior a hoje**, no fuso da barbearia → `422 ANTECEDENCIA_INSUFICIENTE` ("o horário já passou"). Um início só é oferecido se o serviço **inteiro** couber no intervalo da jornada (o de 60 min não aparece às 11h30 nem às 19h30). Serviço inexistente → `404`; inativo → `422 SERVICO_INATIVO`; `barbeiroId` inexistente ou inativo → `404`; `data` ou `servicoId` ausente ou malformado → `400 VALIDACAO_INVALIDA` com o campo em `errors[]`. Horários em ordem crescente, sempre com segundos e offset; barbeiro sem horário vem com `horarios: []`. Resposta com `Cache-Control: no-store`.

### 4.3 CEP

`GET /cep/01001000` → `200`
```json
{ "cep": "01001000", "logradouro": "Praça da Sé", "bairro": "Sé", "cidade": "São Paulo", "uf": "SP", "fonte": "VIACEP" }
```
Aceita `01001-000` ou `01001000`; outro formato → `400 CEP_INVALIDO` sem chamada externa. Os dois provedores fora → `503 CEP_INDISPONIVEL` (o cadastro **não** usa esta rota para decidir: R31). `fonte` é `VIACEP`, `BRASILAPI` ou `CACHE` (encontrado fica 7 dias em memória; inexistente, 1 hora; falha de provedor nunca fica). Limite de 30 consultas por minuto por IP (H21): passou, `429` com `Retry-After`.

### 4.4 Autenticação e conta

`POST /auth/cadastro`
```json
{ "nome": "Cliente Teste A", "email": "cliente.a@exemplo.test", "whatsapp": "(11) 90000-0001", "senha": "Senha-de-teste-123", "cep": "01001-000", "aceitaMarketing": false, "autorizaRegiao": true, "versaoTextoRegiao": "1.2" }
```
`201` + `Location: /me`
```json
{ "id": "c0000000-0000-4000-8000-00000000000a", "nome": "Cliente Teste A", "email": "cliente.a@exemplo.test", "whatsapp": "11900000001", "papeis": ["CLIENTE"], "endereco": { "cep": null, "bairro": "Sé", "cidade": "São Paulo", "uf": "SP", "completo": true }, "regiaoAutorizada": true }
```
Validações: `nome` 2–120; `email` válido e único (R24); `whatsapp` 10 a 13 dígitos depois de sanitizar; `senha` de 10 a 72 **bytes** em UTF-8 (o BCrypt corta em 72 bytes, e letra acentuada ocupa 2); `cep` opcional, 8 dígitos, **só vale com `autorizaRegiao = true`** (a caixinha de consentimento de região, desmarcada por padrão; sem ela o CEP é ignorado, nem consultado nem guardado, e **o CEP nunca é guardado**); com a caixinha, `versaoTextoRegiao` precisa ser a vigente (`400 VALIDACAO_INVALIDA` em `versaoTextoRegiao`); `aceitaMarketing` opcional, padrão `false` (R28). CEP não resolvido → sem região (R31). `endereco.cep` é `deprecated` e sempre `null` (1.9.0). Resposta **nunca** tem `senha` nem `senhaHash`.

`POST /auth/login`
```json
{ "email": "cliente.a@exemplo.test", "senha": "Senha-de-teste-123" }
```
`200`
```json
{ "accessToken": "eyJhbGciOiJIUzI1NiJ9...", "tipo": "Bearer", "expiraEmSegundos": 900, "refreshToken": "r1_9Yc...", "refreshExpiraEm": "2026-12-08T10:00:00-03:00", "usuario": { "id": "c0000000-0000-4000-8000-00000000000a", "nome": "Cliente Teste A", "papeis": ["CLIENTE"] } }
```
> O `refreshToken` vem no corpo **só para o BFF**: o Next guarda em cookie `HttpOnly` e nunca entrega ao JavaScript da página (ADR 0006). Mesmo erro (`401 CREDENCIAIS_INVALIDAS`) para e-mail inexistente e senha errada.

`POST /auth/refresh` `{ "refreshToken": "r1_9Yc..." }` → `200` com novo par. Refresh já usado → `401 REFRESH_REUTILIZADO` e a família inteira é revogada (R27).

`POST /auth/logout` `{ "refreshToken": "r1_9Yc..." }` → `204`.

`GET /me` → `200` com o mesmo formato do cadastro, mais `deveTrocarSenha`. Desde a **1.14.0 (D226)** o perfil traz `whatsapp` (só dígitos, ou `null` quando a conta não tem número, como o admin inicial).

`PATCH /me` `{ "whatsapp": "(11) 90000-0002" }` → `200` com o perfil atualizado (o número na resposta sai só com dígitos). O id vem do token (`sub`), nunca da rota nem do corpo (R23). Vale para qualquer conta autenticada (cliente, barbeiro ou admin). Na entrada, `whatsapp` aceita máscara (`pattern` `^[0-9()+ .-]+$`, `maxLength` 20); depois de sanitizar, precisa ter de 10 a 13 dígitos (a mesma regra do cadastro, que no schema do `POST /auth/cadastro` segue descrita só no texto, sem `pattern`/`maxLength`). Caracteres fora da máscara, mais de 20 caracteres, menos de 10 ou mais de 13 dígitos depois de sanitizar, ausente, vazio ou `null` → `400 VALIDACAO_INVALIDA` em `whatsapp` (`errors[].message`: "formato inválido", "deve ter de 10 a 13 dígitos" ou "obrigatório"). Campo além de `whatsapp` (`nome`, `email`, `id`, região) → `400 CAMPO_DESCONHECIDO`. Sem token → `401`. O 11º pedido na hora, na mesma conta, → `429 LIMITE_EXCEDIDO` com `Retry-After` em segundos (requisito da implementação, D226: o limite ainda não existe no backend). Não dá para apagar o número. O `PUT /me` continua **só** a região. O WhatsApp comercial do barbeiro continua em `PUT /admin/barbeiros/{id}`. Nas reservas da própria conta, o painel lê o número atual da conta; reserva de visitante guarda o número dela e não muda. Repetir o mesmo número válido devolve `200` com o perfil.

`PUT /me/senha` `{ "senhaAtual": "...", "novaSenha": "..." }` → `204`. A versão da credencial sobe e **todos** os refresh do usuário são revogados; senha atual errada → `401 CREDENCIAIS_INVALIDAS`.

**Senha inicial do admin.** O primeiro admin nasce com `deveTrocarSenha: true` (a senha veio de variável de ambiente). Enquanto for verdadeiro, `/admin/**` responde `403 TROCA_DE_SENHA_OBRIGATORIA`.

**Limites (R26).** Login: 5 erros em 15 min por e-mail + IP, e 20 por IP; cadastro: 5 por hora por IP. Passou → `429 LIMITE_EXCEDIDO` com `Retry-After` em segundos. Toda resposta `401` de rota protegida leva `WWW-Authenticate: Bearer`, e rota não declarada responde `401` para quem não está logado (negar por padrão).

### 4.5 Agendamentos do cliente

`POST /agendamentos` (👤)
```json
{ "servicoId": "6f1c2a8e-0000-4000-8000-000000000001", "barbeiroId": "b0000000-0000-4000-8000-000000000001", "inicio": "2026-12-01T10:00:00-03:00" }
```
`201` + `Location: /agendamentos/{id}`
```json
{
  "id": "a0000000-0000-4000-8000-000000000101",
  "status": "AGUARDANDO_PAGAMENTO",
  "origem": "CLIENTE",
  "servico": { "id": "6f1c2a8e-0000-4000-8000-000000000001", "nome": "Corte Degradê / Fade / Navalhado", "duracaoMin": 30 },
  "barbeiro": { "id": "b0000000-0000-4000-8000-000000000001", "nomeExibicao": "Eduardo Candido" },
  "inicio": "2026-12-01T10:00:00-03:00",
  "fim": "2026-12-01T10:30:00-03:00",
  "precoCentavos": 5500,
  "expiraEm": "2026-11-30T15:15:00-03:00"
}
```
Erros típicos: horário já ocupado (inclusive por corrida) → `409 HORARIO_INDISPONIVEL`; deadlock que persistiu depois do retry interno → `409 CONFLITO_CONCORRENTE` (o horário pode estar livre: o front **não** o esconde e pode repetir a requisição **uma vez**; vale também para o guest, ADR 0003); fora da jornada ou em folga → `422 FORA_DO_EXPEDIENTE`; `inicio` que já passou (até agora, inclusive) → `422 ANTECEDENCIA_INSUFICIENTE` (a única regra de tempo desde a 1.11.0, D197); `inicio` fora da granularidade → `400 VALIDACAO_INVALIDA`. Mandar `status` ou `precoCentavos` no corpo → `400 CAMPO_DESCONHECIDO`. O horário fica travado por 15 minutos até o pagamento (R6, R7); o próximo passo é a [cobrança](#47-pagamento-100-antecipado).

**Campo novo na 1.11.0 (`prorrogacao`)**, em todo `Agendamento` (e em `AgendamentoGuest` e `AgendamentoAdmin`): `null` para reserva manual e para reserva que não está `AGUARDANDO_PAGAMENTO` dentro do prazo; senão `{ "usada": false, "segundos": 60, "abreEm": "2026-11-30T15:14:00-03:00", "fechaEm": "2026-11-30T15:15:00-03:00" }`. A janela é `[expiraEm − 60 s, expiraEm)`, calculada no servidor. **1.12.0 (ADR 0015):** o objeto ganha `usadas`, `maximo` (10) e `restantes`, `segundos` passa a 120 e `usada` fica `deprecated` (`true` quando `usadas > 0`): `{ "usada": false, "usadas": 0, "maximo": 10, "restantes": 10, "segundos": 120, "abreEm": "…", "fechaEm": "…" }`. Com os pedidos esgotados o objeto continua, com `restantes: 0`.

**Acrescentar 1 minuto** (`POST /agendamentos/{id}/prorrogacao`, 👤, **sem corpo**) → `201` com o `Agendamento` e o `expiraEm` **60 s depois** do que estava correndo (`prorrogacao.usada = true`). A repetição devolve `200` com o mesmo corpo, **sem** somar. Ordem das checagens: `404` (não é dono, inexistente ou reserva manual) → `422 TRANSICAO_INVALIDA` (`CONFIRMADO`, `CONCLUIDO`, `NAO_COMPARECEU` ou `CANCELADO`) → `200` (já prorrogada e no prazo) → `422 RESERVA_EXPIRADA` (prazo vencido ou `EXPIRADO`: não há carência nem reabertura) → `422 PRORROGACAO_FORA_DA_JANELA` (antes do último minuto) → grava. O Pix já gerado **não muda**. Corpo com qualquer campo → `400 CAMPO_DESCONHECIDO`. Deadlock que persistiu depois do retry → `409 CONFLITO_CONCORRENTE`.

**Desde a 1.12.0 (ADR 0015, revoga a D190 e altera a D188): 2 minutos por pedido, até 10 vezes.** Cada pedido na janela soma **120 s** ao prazo que está correndo (`app.agenda.prorrogacao-pagamento: PT2M`), até `maximo` = 10 pedidos (`app.agenda.prorrogacao-maximo`; WCAG 2.2.1). A janela continua o último minuto. `X-Idempotency-Key` (UUID) **opcional**: repetir o último pedido com a mesma chave → `200` com o mesmo corpo, sem somar nem contar; sem chave, a repetição logo depois de somar cai fora da janela (`422 PRORROGACAO_FORA_DA_JANELA`; na 1.11.0 era `200`). O 11º pedido → `422 PRORROGACAO_ESGOTADA`. Ordem: `404` → `422 TRANSICAO_INVALIDA` → `200` (mesma chave) → `422 RESERVA_EXPIRADA` → `422 PRORROGACAO_ESGOTADA` → `422 PRORROGACAO_FORA_DA_JANELA` → grava. O copia e cola não muda; na criação da cobrança o gateway recebe a validade do prazo máximo possível (início do prazo + `expiracaoPagamentoMin` + `maximo` × `segundos`, hoje 23 min, calculada das propriedades); o horário continua preso pelo `expiraEm` da reserva, e o pagamento depois de expirar segue o fluxo de hoje (R14, `PAGA_APOS_EXPIRACAO`).

`GET /me/agendamentos?pagina=0&tamanho=20` → `200` página do formato acima, mais recentes primeiro.

> **Sem cancelamento e sem remarcação pelo cliente (R18).** Não existe rota para isso, de propósito: depois do pagamento de 100%, o horário é do cliente e não há estorno por desistência ou falta. Só a barbearia cancela, pelo painel, com motivo (R22).

### 4.6 Guest

`POST /agendamentos/guest` (🌐, limite por IP)
```json
{ "servicoId": "6f1c2a8e-0000-4000-8000-000000000001", "barbeiroId": "b0000000-0000-4000-8000-000000000001", "inicio": "2026-12-01T11:00:00-03:00", "nome": "Visitante Teste", "email": "visitante@exemplo.test", "whatsapp": "11900000002" }
```
`201` + `Location: /agendamentos/guest/{id}`
```json
{
  "id": "a0000000-0000-4000-8000-000000000102",
  "status": "AGUARDANDO_PAGAMENTO",
  "origem": "GUEST",
  "inicio": "2026-12-01T11:00:00-03:00",
  "fim": "2026-12-01T11:30:00-03:00",
  "precoCentavos": 5500,
  "expiraEm": "2026-11-30T15:15:00-03:00",
  "tokenGuest": "g1_Qm9..."
}
```
> O `tokenGuest` aparece **uma vez** (o banco guarda só o hash). É o que permite ao guest consultar a reserva e pagar: sem conta, sem expor a reserva a quem só tem o id. O CPF **não** é pedido aqui (R9).

**Alcance por região (Fatia 6C, 11 na 1.9.0).** O corpo aceita `cep` **opcional** (`01001000` ou `01001-000`) e a caixinha `autorizaRegiao` com `versaoTextoRegiao` (a vigente, senão `400 VALIDACAO_INVALIDA`). Formato errado do CEP: `400 CEP_INVALIDO` e nada é criado. **Sem `autorizaRegiao = true` o CEP é ignorado** (nem consultado, nem guardado). CEP inexistente ou provedor fora **nunca** impedem a reserva (R31): ela nasce sem região. O CEP nunca é guardado: a reserva guarda bairro, município, UF, o código IBGE e a versão do texto aceito. As respostas do visitante (`POST` e `GET /agendamentos/guest/{id}`) ganham `regiaoAutorizada`.

`DELETE /agendamentos/guest/{id}/regiao` com o `X-Guest-Token` da reserva → `204`: apaga a região **na hora** (LGPD art. 8º, § 5º), idempotente; token errado, ausente ou de outra reserva → o mesmo `404`. A reserva não muda.

`GET /alcance` (🌐, 30 por minuto por IP, `429` com `Retry-After`) → `200`, últimos 12 meses, cache de 1 hora no servidor. Conta **pessoas diferentes** (5 atendimentos de uma pessoa são 1 cliente). **Nunca** número, total nem contagem de pessoas: só nomes e `faixaPercentual` (a porcentagem sobre o município arredondada para baixo em múltiplos de 5, `"15"`, ou `"<5"`). Município com menos de 5 pessoas não aparece; com menos de 20, só os nomes dos bairros que passam no k (`comFaixas: false`). O "Outros bairros" só aparece com 5 ou mais, sem faixa. `bairros` (só nomes) é o formato antigo, `deprecated`:
```json
{ "atualizadoEm": "2026-11-23T08:00:00-03:00", "totalCidades": 1, "totalBairros": 2,
  "regioes": [ { "cidade": "Osasco", "uf": "SP", "codigoIbge": "3534401", "comFaixas": true, "bairros": ["Centro", "Presidente Altino"],
    "bairrosComFaixa": [ { "bairro": "Centro", "faixaPercentual": "65", "outros": false }, { "bairro": "Presidente Altino", "faixaPercentual": "20", "outros": false },
                         { "bairro": "Outros bairros", "faixaPercentual": null, "outros": true } ] } ] }
```
`GET /admin/alcance?nivel=MUNICIPIO&uf=SP&periodo=ULTIMOS_30_DIAS&barbeiroId=...` (🛠, nunca em cache) → `200`. `nivel` = `ESTADO` | `REGIAO` | `MUNICIPIO` (padrão) escolhe o que aparece nas linhas (cada uma traz o nível de baixo em `filhos`); `periodo` = `ULTIMOS_30_DIAS` (padrão) | `ULTIMOS_90_DIAS` | `ULTIMOS_12_MESES`; `de` e `ate` (dias civis) seguem aceitos, mas sem a proteção entre janelas. `barbeiroId` só vale para ADMIN: o BARBEIRO vê **sempre só os clientes dele** e a resposta não mostra que o filtro foi ignorado. Período invertido ou com mais de 366 dias, ou `nivel`/`periodo` inválidos: `400 VALIDACAO_INVALIDA`; barbeiro inexistente, inativo ou sem vínculo: `404`. Só entram reservas `CONFIRMADO` e `CONCLUIDO`; a reserva manual não conta. **k = 5** (`app.alcance.k`, nunca abaixo de 3) vale em cada recorte: o lugar com menos de 5 **sobe de nível** (bairro → município → região imediata do IBGE → UF → "Outros estados", `agrupadoEm`), nunca vira número; nenhum valor entre 1 e 4 aparece (só `abaixoDoLimite: true` com `clientes` e `percentual` nulos). `totalVisivel: false` quando a conta fecharia um número menor que k (aí o total e os percentuais somem). `percentual` é sobre o total do recorte, 1 casa decimal:
```json
{ "periodo": { "de": "2026-10-25", "ate": "2026-11-23" }, "nivel": "MUNICIPIO", "k": 5, "totalVisivel": true, "clientes": 27,
  "semRegiao": { "clientes": 0, "abaixoDoLimite": false },
  "grupos": [
    { "tipo": "MUNICIPIO", "codigo": "3534401", "nome": "Osasco", "uf": "SP", "clientes": 18, "percentual": 66.7, "abaixoDoLimite": false, "agrupadoEm": null,
      "filhos": [ { "tipo": "BAIRRO", "codigo": "3534401", "nome": "Centro", "clientes": 12, "percentual": 44.4, "abaixoDoLimite": false },
                  { "tipo": "OUTROS", "codigo": "3534401", "nome": "Outros bairros", "clientes": 6, "percentual": 22.2, "abaixoDoLimite": false } ] },
    { "tipo": "OUTROS", "codigo": "350001", "nome": "Outros municípios da região imediata de São Paulo", "uf": "SP", "clientes": 9, "percentual": 33.3,
      "abaixoDoLimite": false, "agrupadoEm": "REGIAO", "filhos": [] } ],
  "total": 27, "cidades": [] }
```
`total` e `cidades` são o formato antigo (`deprecated`). **Única exceção à regra "só acrescenta":** `semRegiao` era um número e agora é um objeto (o painel foi atualizado junto).

`GET /agendamentos/guest/{id}` com `X-Guest-Token: g1_Qm9...` → `200` com `status` atual (o front consulta a cada poucos segundos depois do Pix ou do checkout do cartão). Se a cobrança estiver `PENDENTE`, a API reconsulta o gateway (no máximo a cada 10 s) para confirmar mesmo que o webhook atrase (ADR 0007). Token errado ou ausente → `404`.

**Acrescentar 1 minuto como visitante (1.11.0):** `POST /agendamentos/guest/{id}/prorrogacao` com o `X-Guest-Token` da reserva e **sem bearer nem corpo** → as mesmas respostas da rota do cliente (`201`, `200` na repetição com a mesma `X-Idempotency-Key`, `422 PRORROGACAO_FORA_DA_JANELA`, `422 PRORROGACAO_ESGOTADA` desde a 1.12.0, `422 RESERVA_EXPIRADA`, `422 TRANSICAO_INVALIDA`). Token errado, ausente ou de outra reserva → o mesmo `404` de "não existe" (R23). A rota é pública **só para `POST`** (a lista do `SegurancaConfig`).

### 4.7 Pagamento 100% antecipado

`GET /politica-pagamento` (🌐) → `200 { "versao": 1, "texto": "Após o pagamento antecipado de 100%, não há cancelamento, remarcação ou estorno em caso de desistência ou falta." }`. O front mostra esse texto com um checkbox **desmarcado**; o botão de pagar só libera com ele marcado.

`POST /pagamentos/cobrancas` com `Authorization: Bearer` (cliente) **ou** `X-Guest-Token` (guest) e `X-Idempotency-Key: 5d0b3f8e-7c1a-4b7e-9f63-2a0d6c1e9b10`
```json
{ "reservaId": "a0000000-0000-4000-8000-000000000102", "metodo": "PIX", "cpf": "123.456.789-09", "aceitePolitica": true, "versaoPolitica": 1 }
```
`201`
```json
{
  "id": "d0000000-0000-4000-8000-000000000201",
  "reservaId": "a0000000-0000-4000-8000-000000000102",
  "status": "PENDENTE",
  "metodo": "PIX",
  "valorCentavos": 5500,
  "pix": { "copiaECola": "00020126580014br.gov.bcb.pix...", "qrCodeBase64": "iVBORw0KGgo...", "expiraEm": "2026-11-30T15:15:00-03:00" },
  "cartao": null,
  "cpfMascarado": "***.***.***-09"
}
```
Com `"metodo": "CARTAO_CREDITO"`, a resposta traz `"pix": null` e `"cartao": { "urlCheckout": "https://sandbox.asaas.com/i/...", "expiraEm": "..." }`: o front abre o checkout hospedado do gateway e **o número do cartão nunca passa pela API** (escopo PCI DSS reduzido, ADR 0007). Nos dois casos o valor é **100% do `precoCentavos`** congelado na reserva (R8). Sem `aceitePolitica: true` → `422 ACEITE_POLITICA_OBRIGATORIO`; a API grava a versão e a data do aceite na reserva.

O `cpfMascarado` aparece **só nesta resposta `201`**: ele é montado a partir do CPF que acabou de chegar no corpo, e o CPF não é guardado. Repetição com a mesma chave e o mesmo corpo → `200` com a mesma cobrança **sem** `cpfMascarado`, sem chamar o gateway de novo. A listagem do painel (`GET /admin/pagamentos`) também não traz CPF. Mesma chave e corpo diferente → `422 IDEMPOTENCIA_CONFLITO`. Reserva vencida → `422 RESERVA_EXPIRADA`. Gateway fora ou lento → `503 GATEWAY_INDISPONIVEL` (a reserva segue até expirar). O CPF é validado pelos dígitos, repassado ao gateway e **não é gravado** (ADR 0009). 

### 4.8 Webhook

`POST /pagamentos/webhook` (🔁 Asaas, header `asaas-access-token`, ADR 0007). Corpo do provedor (campos que a API lê):
```json
{ "id": "evt_teste_0001", "event": "PAYMENT_RECEIVED", "payment": { "id": "pay_teste_0001", "billingType": "PIX", "status": "RECEIVED" } }
```
Respostas: `200` sem corpo (primeira vez **e** repetição, R12); `401 WEBHOOK_NAO_AUTENTICADO` com token errado ou ausente, sem gravar nada (R11). O corpo é tratado como **sinal de mudança**: a API reconsulta a cobrança no gateway antes de marcar `PAGA` (OWASP API10). Eventos de tipos que a API não usa → `200` e registro como `IGNORADO`.

**Pagamento tardio (R14).** Se a aprovação chega depois do prazo (3 minutos, R7): com o horário ainda livre, a reserva volta de `EXPIRADO` para `CONFIRMADO` (passa pela mesma constraint do banco); com o horário já ocupado por outro cliente, a cobrança fica `PAGA_APOS_EXPIRACAO` e aparece no painel como **pendência administrativa** para tratamento manual.

### 4.9 Privacidade

`GET /me/dados` → `200` (exportação), com `Cache-Control: no-store`. Traz a conta, o **histórico inteiro** de consentimentos (do mais antigo para o mais novo) e só as reservas em que a conta é o cliente. Nunca sai hash de senha, refresh token, token de visitante, IP nem dado de outra pessoa. Limite de 5 por hora por conta (H22): passou, `429` com `Retry-After`.
```json
{ "geradoEm": "2026-12-01T10:00:00-03:00", "conta": { "nome": "Cliente Teste A", "email": "cliente.a@exemplo.test", "whatsapp": "11900000001", "regiaoAutorizada": true, "endereco": { "cep": null, "municipioIbge": "3550308", "bairro": "Sé", "cidade": "São Paulo", "uf": "SP" } }, "consentimentos": [ { "finalidade": "MARKETING_CEP", "aceito": false, "versaoTexto": "1.0", "registradoEm": "2026-11-20T09:00:00-03:00" }, { "finalidade": "REGIAO_ALCANCE", "aceito": true, "versaoTexto": "1.2", "registradoEm": "2026-11-23T09:00:00-03:00" } ], "agendamentos": [ { "id": "a0000000-0000-4000-8000-000000000101", "inicio": "2026-12-01T10:00:00-03:00", "fim": "2026-12-01T10:30:00-03:00", "status": "CONFIRMADO", "servico": "Corte Clássico", "precoCentavos": 4500, "motivoCancelamento": null } ] }
```
`DELETE /me` → `204`; só `CLIENTE` (barbeiro e admin: `403 ACESSO_NEGADO`) e sem pedir a senha no beta. Numa única transação: anonimiza a conta (o e-mail fica livre para novo cadastro), apaga os refresh tokens, cancela as reservas futuras **não pagas** e grava a revogação final do consentimento (ADR 0009). O login e o token antigo dão `401` em seguida. Com reserva futura **paga** (`CONFIRMADO`) ou cobrança aguardando devolução a exclusão é recusada com `409 EXCLUSAO_BLOQUEADA_POR_RESERVA` e nada muda: o titular combina o cancelamento com a barbearia (R14, R18) e exclui depois.

`GET /me/consentimentos` → `200` com o **estado atual** de cada finalidade (a linha mais recente); conta sem nenhum registro (o admin inicial) recebe `[]`.

`PUT /me/consentimentos/marketing` `{ "aceito": true, "versaoTexto": "1.1" }` → `200` com o consentimento registrado (cada mudança é uma linha nova, R28). `versaoTexto` precisa ser a vigente (a de `GET /politica-privacidade`): outra versão é `400 VALIDACAO_INVALIDA` com `errors[].field = versaoTexto`. Pedir o estado que já vale, na mesma versão, devolve a linha existente e não grava outra. Revogar o marketing não apaga bairro nem cidade da conta (a região é outra finalidade).

`PUT /me/consentimentos/regiao` `{ "aceito": false, "versaoTexto": "1.2" }` → `200` (finalidade `REGIAO_ALCANCE`, no molde do de marketing). **Revogar apaga** a localidade do perfil e a região de todas as reservas da conta, na mesma transação, e a pessoa passa a "sem região" no alcance. `PUT /me` `{ "cep": "06010-000", "autorizaRegiao": true, "versaoTextoRegiao": "1.2" }` autoriza e grava a região (o CEP é consultado e descartado); sem `autorizaRegiao = true`, ou sem CEP, é a mesma revogação.

`GET /politica-privacidade` (pública) → `200` `{ "versao": "1.2", "textoConsentimento": "...", "textoConsentimentoRegiao": "...", "politica": "...", "atualizadaEm": "2026-11-23T00:00:00-03:00" }`. A `versao` é a mesma que o `PUT` exige; texto novo é versão nova, e a anterior continua guardada. A política da 1.2 (Fatia 11: consentimento de região, "clientes" no lugar de "atendimentos", faixas, retenção da região, o CEP que não é guardado) é um **rascunho técnico, não é parecer jurídico**; o texto da caixinha e da política passam pela revisão jurídica antes do merge.

### 4.11 Reserva manual (1.6, Fatia 6D)

`POST /admin/agendamentos` (ADMIN ou BARBEIRO) `{ "servicoId": "...", "barbeiroId": "...", "inicio": "2026-12-01T15:00:00-03:00", "nomeCliente": "Fulano de Tal", "observacao": "combinado por WhatsApp", "whatsappCliente": "(11) 90000-0002" }` → `201` `AgendamentoAdmin` com `status = CONFIRMADO`, `origem = MANUAL`, `expiraEm = null`, `cobrancaStatus = null`, `cliente = { "nome": "Fulano de Tal", "whatsapp": "11900000002" }` e `observacao`. `nomeCliente` (até 80), `observacao` (até 200) e `whatsappCliente` são opcionais; sem nome, `cliente.nome` vem como `Sem nome`. Sem `whatsappCliente` (ou vazio), `cliente.whatsapp` fica ausente.

- **Quem:** ADMIN trava para qualquer barbeiro; BARBEIRO só para si (barbeiro alheio, inexistente ou conta sem vínculo: `404`).
- **Regras:** as da reserva do cliente (jornada, almoço, folga, granularidade, serviço ativo, constraint do banco); desde a 1.11.0 (D197) **nenhuma** reserva tem antecedência mínima; desde a 1.13.0 (D222) todas (cliente, visitante e manual) respeitam o horizonte (`422 FORA_DO_HORIZONTE`, "Dá para marcar até DD/MM/AAAA."); e o horário que já passou (início até agora, inclusive) é `422 ANTECEDENCIA_INSUFICIENTE`. Horário ocupado é `409 HORARIO_INDISPONIVEL`. Grava auditoria (`AGENDAMENTO_MANUAL_CRIADO`) na mesma transação.
- **Depois de criada:** aparece em `GET /admin/agenda`, ocupa o horário na disponibilidade e pode ser concluída ou marcada como falta (`PATCH /admin/agendamentos/{id}/status`). Só o ADMIN cancela, com motivo; como não há cobrança, nada vai para devolução.
- **Privacidade (D240, 25G-3; o campo já estava no contrato 1.15.0):** e-mail e CPF do cliente não existem (campo extra é `400 CAMPO_DESCONHECIDO`). `whatsappCliente` é opcional: vazio vira ausente; máscara aceita (até 20 caracteres, `^[0-9()+ .-]+$`); depois de sanitizar, de 10 a 13 dígitos (`400 VALIDACAO_INVALIDA` em `whatsappCliente`). Número, booleano, objeto ou lista no lugar do texto: `400 JSON_MALFORMADO`. A resposta devolve só os dígitos em `cliente.whatsapp`. O número, o nome e a observação somem 90 dias depois do fim da reserva. O cadastro da conta e a reserva de visitante continuam exigindo WhatsApp. Cliente e visitante recebem `404` ao tentar ver ou pagar essa reserva. Não conta no alcance. Pagamento por fora (dinheiro, Pix direto) não gera registro financeiro. O contrato permanece **1.16.0** (nenhum campo nem código de erro novo).

### 4.12 Convite do barbeiro (1.8, Fatia 10B)

**Quem faz o quê.** Só o **ADMIN** (o dono, "Dono/Admin" na tela) adiciona um barbeiro novo, gera o convite e o tira do sistema; só ele vê e mexe na agenda de outro barbeiro (ver, reserva manual, fechar e cancelar). O barbeiro convidado **nunca** mexe na agenda de outro, só na própria. Os papéis continuam os três de sempre (ADR 0013, opção B).

`POST /admin/barbeiros/{id}/convite` (ADMIN, **sem corpo**) → `201` com `Cache-Control: no-store`
```json
{ "codigo": "q3tD7mYb2uVn0pLwXc8sKfHrJ1aZgE5iO9vTyNdB4Mk", "expiraEm": "2026-12-03T10:00:00-03:00" }
```
O `codigo` (43 caracteres base64url, 32 bytes de `SecureRandom`) aparece **uma vez**; o banco guarda só o SHA-256. O dono entrega o link `/convite#<codigo>` por WhatsApp ou em pessoa (o código vai no fragmento, que nem o servidor nem a prévia de link recebem; abrir a página não consome). Vale 48 horas (`app.conta.convite.validade`). Emitir de novo revoga o pendente. Barbeiro que já tem acesso ativo: `409 USUARIO_JA_VINCULADO`. `DELETE` revoga e é idempotente.

`POST /auth/convite` (pública, 10 por hora por IP)
```json
{ "codigo": "q3tD7mYb2uVn0pLwXc8sKfHrJ1aZgE5iO9vTyNdB4Mk", "email": "barbeiro.novo@exemplo.test", "senha": "Senha-de-teste-123" }
```
`204`. O barbeiro digita o **próprio e-mail** e a senha (10 a 72 bytes); a conta nasce só com o papel BARBEIRO e fica ligada ao cadastro dele, e ele entra pelo login de sempre. Ordem: forma do corpo (`400`, sem tocar no banco) → limite por IP (`429`) → busca pelo hash com o relógio (`422 CONVITE_INVALIDO`, **o mesmo corpo** para código inexistente, vencido, usado, revogado, e-mail de equipe ou de conta desativada, e conta que já existe sem estar logada). **Conta de cliente que já existe (H32):** a pessoa entra no site, abre o link e aceita com o token dela, **sem** `senha` (com `senha`: `400 CAMPO_DESCONHECIDO`); o convite soma o papel BARBEIRO e nunca define nem troca a senha. Cada falha com o código certo soma uma tentativa e a 5ª revoga o convite.

**Desligar** é `PUT /admin/barbeiros/{id}` com `ativo: false`: tira o acesso e **mantém o histórico**, não apaga. O token antigo para de valer na hora, o convite pendente é revogado e o WhatsApp comercial some. Conta também de cliente (ou do dono) continua ativa; conta só de equipe é desativada e anonimizada (nome e e-mail viram lápide). Reativar sozinho não devolve o acesso: só um convite novo. `BarbeiroAdmin.acesso` (só leitura): `SEM_CONTA`, `CONVITE_PENDENTE` (com `conviteExpiraEm`), `ATIVO` ou `DESLIGADO`; o e-mail do barbeiro nunca volta.

### 4.13 Notificações do barbeiro (1.10, Fatia 13)

**O que acontece.** Quando o **pagamento confirma** a reserva (de cliente com cadastro ou de visitante), o **barbeiro daquela reserva** ganha um aviso no painel e, se tiver aparelho inscrito, uma notificação Web Push: *"Novo horário: Corte Degradê, sex 27/11 às 10:00"*. Reserva que expira sem pagar, reserva cancelada e reserva manual (R33) **não avisam**. O dono (ADMIN) **não** recebe o aviso das reservas do barbeiro convidado; ele vê tudo na agenda. O push e a lista **não levam o nome do cliente** (D173).

**Escopo.** Todas as rotas são 🛠 (ADMIN ou BARBEIRO; CLIENTE recebe `403 ACESSO_NEGADO`) e valem **só para a conta do token**: nenhuma rota recebe `usuarioId` nem `barbeiroId`, e um parâmetro desses na URL é ignorado sem sinal. Nunca em cache.

`GET /admin/notificacoes/chave-publica`
```json
{ "disponivel": true, "chavePublica": "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM" }
```
Sem o par VAPID configurado: `{ "disponivel": false }`. A chave privada nunca sai da API.

`POST /admin/notificacoes/inscricao` → `204` (idempotente por `endpoint`)
```json
{ "endpoint": "https://fcm.googleapis.com/fcm/send/exemplo", "chaves": { "p256dh": "BCVx...", "auth": "BTBZ..." } }
```
Só hosts de serviço de push, em https (`fcm.googleapis.com`, `updates.push.services.mozilla.com`, `*.push.apple.com`, `*.notify.windows.com`); outro host é `400 VALIDACAO_INVALIDA` e **nunca é chamado** (contra SSRF). O mesmo `endpoint` vindo de **outra conta** passa para ela (o aparelho é de quem entrou por último). No máximo 10 aparelhos por conta: o 11º substitui o mais antigo. `DELETE` leva `{ "endpoint": "..." }` no corpo; endpoint de outra conta ou inexistente responde `204` igual e não apaga nada.

`GET /admin/notificacoes?limite=20` (1 a 50)
```json
{ "naoLidas": 2, "itens": [ { "id": "…", "reservaId": "…", "servico": "Corte Degradê", "inicio": "2026-11-27T10:00:00-03:00", "criadoEm": "2026-11-24T09:12:03-03:00", "lido": false } ] }
```
`POST /admin/notificacoes/marcar-lidas` → `204`. `POST /admin/notificacoes/teste` → `204`; o 6º em uma hora é `429 LIMITE_EXCEDIDO` com `Retry-After`. Os avisos valem 30 dias. **Nenhum código de erro novo.**

### 4.14 Férias e folgas (1.12, Fatia 15)

[ADR 0015](../adr/0015-ferias-folgas-e-agenda-sem-limite.md) e [spec da Fatia 15](../sdd/fatia-15-ferias-folgas-e-horizonte.md). Só ADMIN (o dono, H27); `BARBEIRO` recebe `403` pela rota. `{folgaId}` de outro barbeiro: `404`.

`POST /admin/barbeiros/{id}/folgas` (ou `PUT .../folgas/{folgaId}`, mesmo corpo)
```json
{ "inicio": "2026-12-21T00:00:00-03:00", "fim": "2027-01-03T00:00:00-03:00", "tipo": "FERIAS", "motivo": "Férias de fim de ano", "manterReservas": false }
```
- `tipo`: `FOLGA` (padrão) ou `FERIAS`; os dois bloqueiam a agenda igual. `manterReservas`: opcional, padrão `false`, nunca guardado.
- Período `[inicio, fim)`: `fim` depois de `inicio` e não todo no passado, senão `400`. `motivo` até 200 caracteres, nunca em log nem auditoria.
- **Conflito** = reserva ativa (`CONFIRMADO`, ou `AGUARDANDO_PAGAMENTO` no prazo) que se sobrepõe ao período. Padrão: `422 FOLGA_COM_RESERVAS` com a extensão `conflitos[]` e nada gravado. Com `manterReservas: true`: grava, as reservas **continuam** (nada é cancelado sozinho; cancelar continua sendo do ADMIN, uma a uma) e a resposta lista as mantidas.
- Reserva já `EXPIRADO` paga depois, com o horário dentro de uma folga: **não** reconfirma; a cobrança vira `PAGA_APOS_EXPIRACAO`.
- Trava a linha do barbeiro (folga e reserva nunca passam juntas); auditoria `FOLGA_CRIADA`, `FOLGA_ALTERADA` ou `FOLGA_REMOVIDA` na mesma transação.

`201` (ou `200` no `PUT`) `FolgaSalva`
```json
{ "id": "f0000000-0000-4000-8000-000000000001", "inicio": "2026-12-21T00:00:00-03:00", "fim": "2027-01-03T00:00:00-03:00", "tipo": "FERIAS", "motivo": "Férias de fim de ano", "atualizadaEm": null, "reservasMantidas": [] }
```

`GET /admin/barbeiros/{id}/folgas/conflitos?inicio=...&fim=...` → `200` (só lê, sem trava), cada item também usado em `conflitos[]` e `reservasMantidas[]`:
```json
[ { "reservaId": "0baf3fc1-4b92-458e-baed-c07646d94692", "inicio": "2026-12-22T15:00:00-03:00", "fim": "2026-12-22T15:30:00-03:00", "servico": { "id": "6f1c2a8e-0000-4000-8000-000000000001", "nome": "Corte" }, "clienteNome": "Cliente Exemplo", "origem": "CLIENTE", "status": "CONFIRMADO" } ]
```
Sem e-mail, CPF, WhatsApp nem observação; `Cache-Control: no-store`; nunca em log (R30).

### 4.15 Vários serviços e a equipe (1.15.0, D235, ADR 0016)

**Fonte das regras:** as telas finais de 07/12/2026 ([`frontend/design/telas-versao-final/`](../../frontend/design/telas-versao-final/README.md)), que pela D234 são a referência oficial: o contrato segue cada tela e dá caminho na API a toda funcionalidade que elas mostram. A D235 está **aceita**, decidida pela arquitetura com base nas telas finais (D234); o ADR 0016 traz as cinco escolhas e o ponto aberto.

**1. Até 3 serviços por reserva** (**4 desde a 1.19.0**, D245; um corte e uma barba principal por horário, `SERVICOS_INCOMPATIVEIS`).
- `AgendamentoRequest` (cliente e visitante) e `ReservaManualRequest` (painel) ganham `servicoIds`: lista de 1 a 3 `uuid`, sem repetir. `servicoId` fica `deprecated` (sai na próxima versão maior). Os dois são opcionais e **mutuamente exclusivos, com exatamente um obrigatório** (`oneOf` no schema): os dois juntos, nenhum, lista vazia, mais de 3 ou serviço repetido é `400 VALIDACAO_INVALIDA`, com `errors[].field = servicoIds`. Quem manda só `servicoId` continua funcionando.
- `GET /disponibilidade` aceita `servicoIds` (separados por vírgula) no lugar de `servicoId`, com a mesma exclusividade.
- A reserva ocupa **horas seguidas**: a soma das `duracaoMin`, a partir do `inicio`. Custa a soma dos `precoCentavos`. A resposta traz `servicos[]` (`ServicoDaReserva`: nome, duração e preço **como estavam na hora de reservar**), `duracaoMin` e `precoCentavos` somados; `fim` = `inicio` + `duracaoMin`. O `servico` antigo fica `deprecated` e é o **primeiro** da lista. Onde o contrato mostra só o nome (`servico: string` do painel, do "meus dados" e do aviso), vêm os nomes na ordem da reserva, separados por ` + `.
- `Servico` ganha `somaComOutro` (padrão `true`; tela E06 mostra o Moderno sem "soma com outro"). O dono liga e desliga na tela E07, então `ServicoRequest.somaComOutro` é opcional: no `POST` ausente vale `true`, no `PUT` ausente **mantém** o valor de hoje. Mudar o valor vale só para as reservas novas.
- `GET /disponibilidade` devolve `servicoIds`, `servicos[]` (com `somaComOutro`), `duracaoMin` e `precoCentavos` somados, e só oferece inícios em que o bloco inteiro cabe na jornada e está livre.

**2. A equipe só aparece quando o dia do dono está completo.**
- `BarbeiroPublico.dono` (e `barbeiros[].dono` da disponibilidade): rótulo do produto, sem `usuarioId` nem papel.
- `Disponibilidade.equipeLiberada`: `true` quando **nenhum dono ativo tem horário livre** no dia para a duração pedida (agenda completa, folga, férias ou fora do expediente; dia que já passou nunca chega aqui, porque o `GET` responde antes `422 ANTECEDENCIA_INSUFICIENTE`) ou quando não há dono ativo; `false` enquanto o dono tem horário livre. Com `false`, `barbeiros` traz **só o dono**; a equipe não aparece, nem com `barbeiroId` da equipe (lista vazia, sem erro e sem `422`).
- `POST /agendamentos` e `POST /agendamentos/guest` com barbeiro da equipe enquanto o dono tem horário livre: `422 EQUIPE_SO_COM_AGENDA_CHEIA`. A **reserva manual não tem esta regra**: o profissional marca os próprios clientes (tela E13: "só aparecem os seus horários livres").

**3. Horas cheias e o próximo horário do dono.**
- `ServicoRequest.duracaoMin` (e o `PUT`, que o herda): `multipleOf: 60`, de 60 a 120 (telas E07 e F03: "Sempre em horas cheias: 1 hora, 2 horas"). Fora disso, `400 VALIDACAO_INVALIDA`. Serviço já gravado fora dessa regra precisa de migração na implementação; reservas antigas ficam como estão.
- `Disponibilidade.proximoHorarioDoDono` (C04 e D02: "O próximo horário disponível com ele é terça, 22/12, às 08:00" e o botão "Agendar com o Eduardo na terça, 22"): com `equipeLiberada = true`, o primeiro início livre do dono depois do dia, para a mesma lista de serviços, até `ultimaDataAgendavel`; `null` com `equipeLiberada = false` ou sem horário no horizonte.
- Folga e férias do dono contam como dia completo: a equipe atende.
- A chave da regra da equipe é uma propriedade do servidor (`app.agenda.equipe-so-com-agenda-cheia`, ligada por padrão), fora do contrato: nenhuma tela a mostra.

**4. Painel e dados que as telas mostram.**
- Reserva manual fora da regra da equipe (E13, F07): o painel tira os horários livres de `GET /admin/agenda/dia` (situação `LIVRE`, de hora em hora; o profissional só vê a própria coluna), procura as horas seguidas do bloco, e o `POST /admin/agendamentos` confere de novo (`409 HORARIO_INDISPONIVEL`).
- `ReservaManualRequest.whatsappCliente` (opcional, F07), que volta em `AgendamentoAdmin.cliente.whatsapp`.
- `ConviteAceiteRequest.nomeExibicao` (2 a 40) e `whatsapp`, os dois opcionais (E11: "Nome que o cliente vai ver" e "WhatsApp de atendimento"). Gravados só num aceite certo.
- `Agendamento.pagamento {metodo, status, pagoEm}`, também no `AgendamentoAdmin` (C11, D08, E03, F02: "pago com Pix", "pago às 21:14 de ontem"): a cobrança mais recente da reserva, e se houver uma `PAGA`, é ela; `null` sem cobrança. Nunca traz CPF, copia e cola nem link.
- `AgendamentoAdmin.cliente.comConta` e `cliente.atendimentos` (E03, F02: "cliente com conta · 4º atendimento"): o número desta reserva entre as reservas **pagas** da mesma conta (`CONFIRMADO` ou `CONCLUIDO`; `NAO_COMPARECEU` conta, porque foi paga e retida), em ordem de início, até esta inclusive; `AGUARDANDO_PAGAMENTO`, `EXPIRADO` e `CANCELADO` não contam; `null` para visitante e reserva manual (sem conta). Não é desconto (D239, 25G-2): dois serviços na mesma reserva contam um, e o preço não muda. O ADMIN vê o total da barbearia; o BARBEIRO, só as com ele. O cliente não recebe o campo.
- `CobrancaAdmin.reserva.canceladaEm` (E05, F04: "cancelado em 14/12").
- Nenhum código de erro novo além de `SERVICO_NAO_SOMA` e `EQUIPE_SO_COM_AGENDA_CHEIA`.

**Ponto aberto:** "dois cortes não somam" não tem campo nas telas (só a chave "Pode somar com outro serviço"); com a chave ligada, dois cortes somam.

**Códigos reaproveitados:** `400 VALIDACAO_INVALIDA`, `404 RECURSO_NAO_ENCONTRADO` (serviço, de qualquer item da lista, ou barbeiro inexistente; o `detail` não diz qual), `409 HORARIO_INDISPONIVEL` (**qualquer** hora do bloco já ocupada), `422 SERVICO_INATIVO`, `422 FORA_DO_EXPEDIENTE` (o bloco não cabe na jornada, atravessa o almoço ou cai numa folga; folga só de parte do dia, inclusive a do dono, também dá este código) e `422 ANTECEDENCIA_INSUFICIENTE`. Só entram dois códigos novos: `SERVICO_NAO_SOMA` e `EQUIPE_SO_COM_AGENDA_CHEIA`.

**Ordem das checagens nas reservas públicas:** `400` (forma e exclusividade) → `404` (serviço ou barbeiro) → `422 SERVICO_INATIVO` → `422 SERVICO_NAO_SOMA` → `422 ANTECEDENCIA_INSUFICIENTE` → `422 EQUIPE_SO_COM_AGENDA_CHEIA` → `422 FORA_DO_EXPEDIENTE` → `409 HORARIO_INDISPONIVEL`. A regra da equipe vem **antes** de tudo o que depende da agenda do barbeiro da equipe (expediente, folga e ocupação): senão a diferença entre `422 FORA_DO_EXPEDIENTE`/`409` e `422 EQUIPE_SO_COM_AGENDA_CHEIA` mostraria a agenda de quem está escondido. Na reserva manual o `404` de barbeiro alheio (R36) continua antes de qualquer erro de serviço.

**Sem vazamento.** `equipeLiberada` e `dono` não trazem dado pessoal: o primeiro sai só do `horarios` do dono, que já é público, e não revela folga, motivo nem reserva de ninguém; o segundo é um rótulo. O `422` não aceita ser usado para sondar a agenda da equipe (ordem acima), o `GET` nunca dá `422` por isso, e o `404` anti-BOLA da reserva e do barbeiro alheio não muda.

**Compatibilidade.** Os campos novos das **respostas** ("sempre enviados desde a 1.15.0") são `required` nos schemas de resposta: `Servico.somaComOutro`, `BarbeiroPublico.dono`, `Disponibilidade` (`servicoIds`, `servicos`, `precoCentavos`, `equipeLiberada`, `proximoHorarioDoDono` e `barbeiros[].dono`), `Agendamento` (`servicos`, `duracaoMin`, `pagamento`), `AgendamentoAdmin.cliente` (`comConta`, `atendimentos`) e `CobrancaAdmin.reserva.canceladaEm`. Acrescentar propriedade obrigatória a uma resposta não quebra quem lê (o `oasdiff` não a aponta como quebra) e vale para o servidor novo, que sempre as envia; o "ausente = ..." das descrições só descreve a API anterior. Nos **requests** nenhum campo novo é obrigatório (`servicoIds` é alternativa a `servicoId`, no `oneOf`), então cliente que lê a 1.14.x não quebra. **O que muda para quem lê a 1.14.x:** o `servico` (texto) das respostas do painel, do "meus dados" e do aviso passa a juntar os nomes ("Corte + Barba") quando a reserva tem vários serviços, e `Agendamento.servico` (objeto, `deprecated`) é o 1º serviço, com a `duracaoMin` só dele; quem calcula o fim da reserva deve usar `inicio` + `duracaoMin` da reserva (campo novo), nunca a do `servico`. Com um serviço só nada muda. A regra da equipe vale também para quem ainda manda `servicoId`. O `oasdiff` aponta o enum `CodigoErro` ganhando dois valores e o `duracaoMin` mais apertado no `POST /admin/servicos` e no `PUT /admin/servicos/{id}` (só o painel do dono chama as rotas; o gate compara com `--flatten-allof`, que junta os ramos do `allOf`), aceitos na D235 (`docs/contrato/oasdiff-quebras-aceitas.txt`).

### 4.16 Código curto da reserva (1.16.0, D238)

**Fonte:** as telas C09 e D06 mostram `K7Q-29M` na caixa tracejada da confirmação ("Guarde o código."). É referência humana, para a pessoa guardar e falar na barbearia. Não é senha.

- `Agendamento.codigoCurto` (e, pelo `allOf`, `AgendamentoGuest` e `AgendamentoAdmin`): 7 caracteres, `XXX-XXX`, alfabeto `0123456789ABCDEFGHJKMNPQRSTVWXYZ` (sem I, L, O, U). Obrigatório na resposta desde a 1.16.0. Exemplo: `K7Q-29M`.
- Nasce na criação da reserva de cliente, de visitante e manual. Único e imutável: status, prorrogação e anonimização não trocam o código.
- O `tokenGuest` continua sendo o acesso do visitante (mostrado uma vez; o banco guarda só o hash). Mandar o `codigoCurto` no `X-Guest-Token` é `404 RECURSO_NAO_ENCONTRADO`, igual a token errado. Não há rota de consulta por código. O campo não entra em log.
- Corpo de reserva com `codigoCurto` é `400 CAMPO_DESCONHECIDO`: o cliente não escolhe o código.
- Colisão na unique `reserva_codigo_curto_uk` (`23505`): a criação sorteia outro, até 8 vezes. A unique do token do visitante não entra nesse retry.
- Reservas anteriores à 1.16.0 recebem um código na migração V19. A coluna fica `NOT NULL` com `DEFAULT`, para um rollback do app anterior ainda inserir.

**Compatibilidade.** Campo novo obrigatório na **resposta**. Acrescentar propriedade obrigatória a uma resposta não quebra quem lê (o `oasdiff` não aponta como quebra). Nenhum campo novo de requisição e nenhum código de erro novo.

### 4.17 Próximo horário livre (1.17.0, D242)

**Fonte:** as telas A01 e B01 mostram "● Próximo horário livre: **terça, 15/12, às 10:00** →" no herói. A D237 deixou o chip de fora até o back responder numa chamada só.

`GET /disponibilidade/proximo` (sem parâmetro) → `200`, `Cache-Control: no-store`

```json
{
  "fuso": "America/Sao_Paulo",
  "horario": "2026-12-15T10:00:00-03:00",
  "duracaoMin": 60,
  "servicoId": "6f1c2a8e-0000-4000-8000-000000000001",
  "barbeiroId": "b0000000-0000-4000-8000-000000000001",
  "nomeExibicao": "Eduardo Candido"
}
```

- `horario` é o primeiro início livre de um **dono** ativo (barbeiro da conta ADMIN), a partir de agora, inclusive hoje, até a data-limite da agenda, no fuso de `configuracao_agenda`. Grade, intervalo e a regra de "depois de agora" são as de `GET /disponibilidade`.
- A duração é a do serviço ativo mais curto (empate: o menor id). No catálogo oficial os seis duram 60 min, então vale o corte …0001. Serviço inativo não entra.
- Almoço, dia sem jornada (domingo e segunda), folga, férias e reserva que ocupa horário bloqueiam. Ocupa: `CONFIRMADO`, ou `AGUARDANDO_PAGAMENTO` com o prazo aberto. `CANCELADO`, `EXPIRADO`, `CONCLUIDO` e `NAO_COMPARECEU` não ocupam.
- A equipe não entra, mesmo com um horário mais cedo. Com mais de um dono, vale o início mais cedo; empate de instante, o menor `barbeiroId`.
- Sem horário no horizonte, sem dono ativo ou dono sem jornada: `horario`, `barbeiroId` e `nomeExibicao` são `null`. Sem serviço ativo, esses três e também `duracaoMin` e `servicoId` são `null`. O `fuso` sempre vem. A home esconde o chip quando `horario` é `null`. Sempre `200`: não é `404` nem `422`.
- Não personaliza por quem chama. Não devolve WhatsApp, e-mail nem CPF. Não é o `proximoHorarioDoDono` (aquele só existe com o dia do dono já completo e começa no dia seguinte).

**Compatibilidade.** Rota nova. Quem lê a 1.16.0 não a chama. Nenhum campo de resposta antiga muda e nenhum código de erro novo entra.

### 4.18 Leitura do convite (1.18.0, D243)

**Fonte:** a tela E11 mostra "Nome que o cliente vai ver" já com "Bianca Teste". Esse nome é o que o dono cadastrou; a emissão do convite copia para `convite_conta.nome` (Fatia 10). Abrir a página continua sem chamar a API (o código fica no fragmento). Esta rota é a leitura que a tela passa a poder fazer.

`GET /auth/convite?codigo=<43 caracteres>` → `200`, `Cache-Control: no-store`

```json
{ "nomeExibicao": "Bianca Teste" }
```

- Uma chave só. Sem WhatsApp, e-mail, CPF, id do barbeiro, código, prazo nem quem gerou. Quem está logado recebe o mesmo corpo.
- O nome é a cópia da emissão. Trocar o nome do barbeiro depois não muda a resposta.
- Não consome e não altera: `usado_em`, `revogado_em` e `tentativas` ficam iguais, sem evento e sem auditoria. O `POST /auth/convite` seguinte ainda aceita.
- Ordem: forma do `codigo` (`400 VALIDACAO_INVALIDA` em `codigo`, sem banco e sem contar no limite; ausente ou em branco é "obrigatório", outro formato é "código em formato inválido") → limite por IP → busca pelo SHA-256. Inexistente, vencido, usado ou revogado: o mesmo `422 CONVITE_INVALIDO` do POST, sem dizer qual e sem somar tentativa.
- Limite: os mesmos 10 por hora (`app.limites.convite-max` e `convite-janela`), na chave `convite-leitura|{ip}`. Ler não gasta o POST e o POST não gasta a leitura. O 11º código bem formado é `429 LIMITE_EXCEDIDO` com `Retry-After`. Outro IP não é afetado.
- O código e o nome não entram no log. A `instance` do erro é `/auth/convite`, sem a query.

**Compatibilidade.** Rota nova. Quem lê a 1.17.0 não a chama. O `POST /auth/convite` não muda. Nenhum código de erro novo.

### 4.10 Regras de negócio citadas

As regras R1 a R34 ficam no [dossiê, seção 3](../contexto.md#3-regras-de-negócio), para não duplicar. Testes e PRs citam o número.

## 5. Erros

Formato (ADR 0005):
```json
{
  "type": "https://github.com/k3vinrich4rd/barbearia-altas-horas/blob/main/docs/contrato/contrato-api.md#validacao_invalida",
  "title": "Dados inválidos",
  "status": 400,
  "detail": "Um ou mais campos estão inválidos.",
  "instance": "/auth/cadastro",
  "code": "VALIDACAO_INVALIDA",
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
  "errors": [ { "field": "email", "message": "deve ser um e-mail válido" } ]
}
```
O cliente decide pelo `status` e pelo `code`, nunca pelo texto. O `type` aponta para a linha do código abaixo.

| Status | `code` | Quando | `title` |
|---|---|---|---|
| 400 | <a id="validacao_invalida"></a>`VALIDACAO_INVALIDA` | Bean Validation falhou; `errors[]` preenchido | Dados inválidos |
| 400 | <a id="json_malformado"></a>`JSON_MALFORMADO` | corpo não é JSON válido | Corpo inválido |
| 400 | <a id="campo_desconhecido"></a>`CAMPO_DESCONHECIDO` | campo que a operação não aceita (BOPLA) | Campo não permitido |
| 400 | <a id="cep_invalido"></a>`CEP_INVALIDO` | CEP sem 8 dígitos | CEP inválido |
| 400 | <a id="cpf_invalido"></a>`CPF_INVALIDO` | dígitos verificadores errados | CPF inválido |
| 400 | <a id="idempotency_key_ausente"></a>`IDEMPOTENCY_KEY_AUSENTE` | `X-Idempotency-Key` ausente ou não é UUID | Chave de idempotência obrigatória |
| 401 | <a id="nao_autenticado"></a>`NAO_AUTENTICADO` | sem token ou token inválido/vencido | Autenticação necessária |
| 401 | <a id="credenciais_invalidas"></a>`CREDENCIAIS_INVALIDAS` | e-mail ou senha errados | E-mail ou senha inválidos |
| 401 | <a id="refresh_invalido"></a>`REFRESH_INVALIDO` | refresh inexistente, vencido ou revogado | Sessão expirada |
| 401 | <a id="refresh_reutilizado"></a>`REFRESH_REUTILIZADO` | refresh já usado (família revogada) | Sessão encerrada por segurança |
| 401 | <a id="webhook_nao_autenticado"></a>`WEBHOOK_NAO_AUTENTICADO` | token/assinatura do provedor ausente ou errado | Notificação não autenticada |
| 403 | <a id="acesso_negado"></a>`ACESSO_NEGADO` | logado, mas sem o papel | Acesso negado |
| 403 | <a id="troca_de_senha_obrigatoria"></a>`TROCA_DE_SENHA_OBRIGATORIA` | admin ainda com a senha inicial chamando `/admin/**` | Troca de senha obrigatória |
| 404 | <a id="recurso_nao_encontrado"></a>`RECURSO_NAO_ENCONTRADO` | não existe **ou** não pertence a quem pede | Não encontrado |
| 404 | <a id="cep_nao_encontrado"></a>`CEP_NAO_ENCONTRADO` | CEP válido sem endereço nos provedores | CEP não encontrado |
| 404 | <a id="funcionalidade_desligada"></a>`FUNCIONALIDADE_DESLIGADA` | rota atrás de flag desligada | Não encontrado |
| 405 | <a id="metodo_nao_permitido"></a>`METODO_NAO_PERMITIDO` | método HTTP não aceito na rota | Método não permitido |
| 415 | <a id="midia_nao_suportada"></a>`MIDIA_NAO_SUPORTADA` | corpo sem `Content-Type: application/json` | Tipo de conteúdo não suportado |
| 409 | <a id="email_ja_cadastrado"></a>`EMAIL_JA_CADASTRADO` | e-mail já em uso | E-mail já cadastrado |
| 409 | <a id="horario_indisponivel"></a>`HORARIO_INDISPONIVEL` | violação da constraint `reserva_sem_sobreposicao` | Horário indisponível |
| 409 | <a id="conflito_concorrente"></a>`CONFLITO_CONCORRENTE` | deadlock (`40P01`) que persistiu depois do retry interno da transação; `detail`: "Muitas reservas ao mesmo tempo. Tente de novo." O front pode repetir **uma vez** e não esconde o horário | Conflito momentâneo |
| 409 | <a id="conflito_de_versao"></a>`CONFLITO_DE_VERSAO` | `version` desatualizada | Registro alterado por outra pessoa |
| 409 | <a id="nome_ja_existe"></a>`NOME_JA_EXISTE` | serviço com o mesmo nome | Nome já existe |
| 409 | <a id="usuario_ja_vinculado"></a>`USUARIO_JA_VINCULADO` | conta já ligada a outro barbeiro (**novo na 1.4.0**, usado pelo cadastro de barbeiros da 5B) | Conta já vinculada |
| 409 | <a id="exclusao_bloqueada_por_reserva"></a>`EXCLUSAO_BLOQUEADA_POR_RESERVA` | `DELETE /me` com reserva futura paga (**novo na 1.5.0**, Fatia 6B): combine o cancelamento com a barbearia | Exclusão bloqueada por reserva |
| 422 | <a id="fora_do_expediente"></a>`FORA_DO_EXPEDIENTE` | fora da jornada, no almoço ou em folga (inclusive parcial) | Fora do horário de atendimento |
| 422 | <a id="antecedencia_insuficiente"></a>`ANTECEDENCIA_INSUFICIENTE` | o horário já passou: `inicio` até agora (inclusive) ou `data` anterior a hoje no fuso da barbearia; desde a **1.11.0** (D197) é a única regra de tempo, e o nome do código não mudou para não quebrar o front | Horário já passou |
| 422 | <a id="fora_do_horizonte"></a>`FORA_DO_HORIZONTE` | a data do início é depois de hoje + `horizonteDias` (**voltou na 1.13.0**, D222; estava deprecated desde a 1.11.0); o `detail` traz a data-limite: "Dá para marcar até DD/MM/AAAA." | Data além do permitido |
| 422 | <a id="prorrogacao_fora_da_janela"></a>`PRORROGACAO_FORA_DA_JANELA` | pediu "mais 1 minuto" **antes** do último minuto do prazo (**novo na 1.11.0**, 14A); `detail`: "Só dá para acrescentar tempo no último minuto." | Fora da janela de prorrogação |
| 422 | <a id="prorrogacao_esgotada"></a>`PRORROGACAO_ESGOTADA` | o 11º pedido de mais tempo: a reserva já usou os `maximo` (10) pedidos (**novo na 1.12.0**, ADR 0015); `detail`: "Esta reserva já usou todos os pedidos de mais tempo." | Prorrogações esgotadas |
| 422 | <a id="aceite_politica_obrigatorio"></a>`ACEITE_POLITICA_OBRIGATORIO` | cobrança sem `aceitePolitica: true` | Aceite da política obrigatório |
| 422 | <a id="transicao_invalida"></a>`TRANSICAO_INVALIDA` | transição fora da máquina de estados | Mudança de status não permitida |
| 422 | <a id="motivo_obrigatorio"></a>`MOTIVO_OBRIGATORIO` | cancelamento pela barbearia sem motivo | Motivo obrigatório |
| 422 | <a id="reserva_expirada"></a>`RESERVA_EXPIRADA` | cobrança de reserva vencida | Reserva expirada |
| 422 | <a id="servico_inativo"></a>`SERVICO_INATIVO` | serviço ou barbeiro inativo | Serviço indisponível |
| 422 | <a id="servico_nao_soma"></a>`SERVICO_NAO_SOMA` | **1.15.0 (D235):** lista de 2 ou 3 serviços em que algum tem `somaComOutro = false`; lista de 1 serviço nunca dá este erro. Em `GET /disponibilidade`, `POST /agendamentos`, `POST /agendamentos/guest` e `POST /admin/agendamentos` | Serviço não soma com outro |
| 422 | <a id="servicos_incompativeis"></a>`SERVICOS_INCOMPATIVEIS` | **1.19.0 (D245):** a lista tem dois serviços do grupo `CORTE`, ou dois do grupo `BARBA`. O `detail` diz qual: "Escolha só um corte por horário…" ou "…só um serviço de barba principal por horário…". Os demais serviços somam. Também em `GET /disponibilidade` | Serviços incompatíveis |
| 422 | <a id="equipe_so_com_agenda_cheia"></a>`EQUIPE_SO_COM_AGENDA_CHEIA` | **1.15.0 (D235):** reserva **pública** (`POST /agendamentos` e `/agendamentos/guest`) com barbeiro que não é dono, em dia em que o dono ainda tem horário livre para a duração pedida. Nunca no `GET /disponibilidade` nem na reserva manual | Equipe ainda não liberada |
| 422 | <a id="idempotencia_conflito"></a>`IDEMPOTENCIA_CONFLITO` | mesma chave com corpo diferente | Chave de idempotência já usada |
| 422 | <a id="jornada_sobreposta"></a>`JORNADA_SOBREPOSTA` | intervalos da jornada se sobrepõem | Jornada inválida |
| 422 | <a id="folga_com_reservas"></a>`FOLGA_COM_RESERVAS` | folga sobre reservas que ocupam horário; desde a **1.12.0** traz a extensão `conflitos[]` (sem `manterReservas: true`) | Existem reservas no período |
| 422 | <a id="convite_invalido"></a>`CONVITE_INVALIDO` | `POST /auth/convite`: convite inexistente, vencido, usado, revogado, e-mail que não pode usá-lo ou conta que já existe sem login. `GET /auth/convite` (1.18.0): inexistente, vencido, usado ou revogado. **O mesmo corpo em todos os casos** (**novo na 1.8.0**) | Convite inválido |
| 429 | <a id="limite_excedido"></a>`LIMITE_EXCEDIDO` | limite de tentativas (H14), com `Retry-After` | Muitas tentativas |
| 503 | <a id="gateway_indisponivel"></a>`GATEWAY_INDISPONIVEL` | gateway fora ou lento | Pagamento indisponível no momento |
| 503 | <a id="cep_indisponivel"></a>`CEP_INDISPONIVEL` | ViaCEP e BrasilAPI fora | Consulta de CEP indisponível |
| 503 | <a id="banco_indisponivel"></a>`BANCO_INDISPONIVEL` | banco de dados fora ou lento (Fatia 8B, E10); com `Retry-After`, sem dado do banco no corpo | Agenda indisponível no momento |
| 500 | <a id="erro_interno"></a>`ERRO_INTERNO` | erro não previsto (sem detalhe técnico na resposta) | Erro interno |

## 6. Propostas (atrás de flag ou pós-beta)

Só a assinatura; não entram no beta.

| Método | Rota | O que faz | Quem pode | Situação |
|---|---|---|---|---|
| `GET` | `/auth/social/{provedor}` | inicia o login OIDC (Google, Facebook) | 🌐 | **atrás de flag** `app.features.social-login=false` → `404 FUNCIONALIDADE_DESLIGADA` |
| `GET` | `/auth/social/{provedor}/retorno` | retorno do provedor; vincula conta só com `email_verified=true` **e** prova de posse da conta local | 🌐 | **atrás de flag** |

### Quebra de contrato no CI (D229)

Além do lint do Redocly e do `ContratoExemplosDeErroTest`, o job **"Quebras do contrato contra a main (oasdiff)"** (`.github/workflows/contrato-ci.yml`) compara o `openapi.yaml` do PR com o **publicado na `main`**: `git show origin/main:docs/contrato/openapi.yaml`, depois de um `git fetch` da `main` (checkout com `fetch-depth: 0`). A base nunca é a própria branch do PR. A comparação é `oasdiff breaking <main> docs/contrato/openapi.yaml --flatten-allof --fail-on ERR --err-ignore docs/contrato/oasdiff-quebras-aceitas.txt` (o `--flatten-allof`, desde a D235, junta os ramos do `allOf` antes de comparar, para uma quebra dentro de um schema com `allOf` não sair só como aviso), com o oasdiff fixado na **1.41.0** (binário da release oficial, conferido por SHA-256, sem segredo). Para rodar local: `sh scripts/conferir-quebras-do-contrato.sh`.

**Arquivo de exceções.** `docs/contrato/oasdiff-quebras-aceitas.txt` lista as quebras aceitas, uma por linha, no formato do oasdiff (`MÉTODO /rota` + a mensagem do erro) e **cada linha cita a D###** que a justifica; o script falha se uma linha não citar, ou se a D### citada não existir como linha da tabela (`| D### |`) em `docs/planejamento/decisoes.md` (título e menção solta não valem; o caso está em `scripts/testar-conferir-quebras-do-contrato.sh`). Uma quebra nova só passa se entrar nesse arquivo no mesmo PR, com a D### e a linha "Quebra o front?" do histórico abaixo.

## 7. Histórico de versões

| Versão | Data | Mudança | Quebra o front? |
|---|---|---|---|
| 1.19.0 | 2026-12-19 | **Serviços combináveis e catálogo de 22 (D245, Fatia 27, migration V22):** `Servico` e `ServicoAdmin` ganham `categorias` (1 a 3 de `CABELO`, `BARBA`, `TRATAMENTOS`; só navegação) e `grupoExclusivo` (`CORTE`, `BARBA` ou ausente; no máximo um de cada por reserva). `ServicoRequest` aceita os dois (`NENHUM` tira do grupo; ausente mantém). Novo `422 SERVICOS_INCOMPATIVEIS`. O teto de serviços por reserva passa de 3 para 4 (`maxItems` 4). Mudança **compatível**: campos novos opcionais na resposta e limite mais largo. | 
| 1.18.0 | 2026-12-18 | **Leitura do convite (D243, Fatia 25G-6):** rota nova `GET /auth/convite?codigo=` (`ConviteConsulta`: só `nomeExibicao`). Pública, `Cache-Control: no-store`. Devolve o nome copiado na emissão e não consome o convite. Inexistente, vencido, usado ou revogado: o mesmo `422 CONVITE_INVALIDO`. Limite de 10 por hora por IP, numa chave à parte da do `POST`. Sem código de erro novo e sem mudança no `POST`. | não (só acrescenta rota) |
| 1.17.0 | 2026-12-18 | **Próximo horário livre do dono (D242, Fatia 25G-5):** rota nova `GET /disponibilidade/proximo` (`ProximoHorarioLivre`: `fuso`, `horario`, `duracaoMin`, `servicoId`, `barbeiroId`, `nomeExibicao`). Pública, sem parâmetro, sempre `200`, `Cache-Control: no-store`. O chip das telas A01 e B01 numa chamada só. Sem código de erro novo e sem mudança nas rotas que já existiam. | não (só acrescenta rota) |
| 1.16.0 | 2026-12-18 | **Código curto da reserva (D238, Fatia 25G-1):** `Agendamento.codigoCurto` (`K7Q-29M`, 3 + hífen + 3, sem I, L, O, U), obrigatório na resposta, herdado por `AgendamentoGuest` e `AgendamentoAdmin`. Referência humana; o `tokenGuest` continua o segredo do visitante. Sem rota nova e sem código de erro novo. | não (só acrescenta campo de resposta) |
| 1.15.0 | 2026-12-11 | **Até 3 serviços por reserva e equipe só com o dia do dono completo (D235, ADR 0016; decidido pela arquitetura com base nas telas finais, D234):** `AgendamentoRequest` e `ReservaManualRequest` ganham `servicoIds` (1 a 3, sem repetir) e `servicoId` fica `deprecated`, com exatamente um dos dois (`oneOf`); `GET /disponibilidade` aceita `servicoIds` e devolve `servicoIds`, `servicos[]`, `duracaoMin` e `precoCentavos` somados e `equipeLiberada`; `Servico.somaComOutro` (e `ServicoRequest.somaComOutro`, opcional); `BarbeiroPublico.dono`; `Agendamento` ganha `servicos[]` (`ServicoDaReserva`) e `duracaoMin`, e `servico` fica `deprecated`; dois códigos novos, `SERVICO_NAO_SOMA` e `EQUIPE_SO_COM_AGENDA_CHEIA` (422). Só acrescenta (campos novos na resposta, todos `required` nos schemas de resposta e opcionais nos de requisição); a única diferença que o `oasdiff` aponta contra a `main` é o enum `CodigoErro` ganhar dois valores (aceita, D235). O **comportamento** muda para quem já usa a API: com o dono livre, a equipe some da disponibilidade e a reserva pública com ela dá `422`. Também muda o que já existe: o `servico` (texto) das respostas do painel, do "meus dados" e do aviso passa a juntar os nomes, na ordem da reserva e separados por " + ", quando houver vários serviços; e `Agendamento.servico` (objeto, `deprecated`) é o **1º serviço**, com a `duracaoMin` só dele (o fim da reserva é `inicio` + `duracaoMin` **da reserva**, não a do `servico`). | não (no schema) Com as telas finais: `ServicoRequest.duracaoMin` em horas cheias (`multipleOf: 60`, 60 a 120); `Disponibilidade.proximoHorarioDoDono`; `ConviteAceiteRequest.nomeExibicao` e `whatsapp`; `ReservaManualRequest.whatsappCliente`; `Agendamento.pagamento {metodo, status, pagoEm}`; `AgendamentoAdmin.cliente.comConta` e `atendimentos`; `CobrancaAdmin.reserva.canceladaEm`; o painel usa `GET /admin/agenda/dia` para os horários livres da reserva manual; exemplos de meia hora corrigidos para 1 em 1 hora. |
| 1.14.3 | 2026-12-04 | Só documentação: o `400` do `PATCH /me` passa a citar `JSON_MALFORMADO` (exemplo RFC 9457 `whatsappNaoTexto`), devolvido quando `whatsapp` vem como número, booleano, objeto ou lista JSON, sem coerção para texto (D226). Entra o job de CI "Quebras do contrato contra a main (oasdiff)" com o arquivo de exceções (D229). | não |
| 1.14.2 | 2026-12-04 | Só documentação: o exemplo compartilhado do `Erro429` deixa de usar `instance: /me` e passa a valer para toda rota com limite; histórico da 1.14.1 e D226 corrigidos (base 1.14.0, 2 quebras aceitáveis). | não |
| 1.14.1 | 2026-12-04 | **Complemento da D226 (revisão de segurança):** `AtualizarWhatsappRequest.whatsapp` ganha `maxLength` 20 e `pattern` `^[0-9()+ .-]+$` (máscara na entrada); a normalização para 10 a 13 dígitos continua na descrição e na regra, como no cadastro. `PATCH /me` declara `429 LIMITE_EXCEDIDO` com `Retry-After` (10 pedidos por hora por conta; o limite é requisito da implementação). O cadastro não muda. Parte da 1.14.0 (#184). Contra a 1.14.0, o `oasdiff` 1.41.0 aponta 2 quebras aceitáveis no `AtualizarWhatsappRequest`: `request-property-max-length-set` e `request-property-pattern-added`. São aceitáveis porque o `PATCH /me` ainda não estava implementado nem era chamado pelo front; o `429 LIMITE_EXCEDIDO` entra como erro novo (info). | 2 quebras aceitáveis (rota ainda sem implementação nem consumidor) |
| 1.14.0 | 2026-12-04 | **WhatsApp no perfil da própria conta (D226):** `Perfil` ganha `whatsapp` opcional na resposta (`string` só com dígitos ou `null` quando a conta não tem número). Rota nova `PATCH /me` (`AtualizarWhatsappRequest`, só `whatsapp`; id do token, sem id na rota) atualiza o número da conta, com o mesmo formato do cadastro (máscara aceita; 10 a 13 dígitos depois de sanitizar). Erros: `400 VALIDACAO_INVALIDA`, `400 CAMPO_DESCONHECIDO`, `401`. O `PUT /me` continua só a região. Não quebra: campo novo opcional na resposta e operação nova. | não (só acrescenta) |
| 1.13.0 | 2026-12-01 | **Fatia 18 (D222):** horários em hora cheia (`granularidadeMin` = 60 na barbearia) e limite de datas. `horizonteDias` volta (padrão 365, de 7 a 730) no `GET`/`PUT /admin/configuracao` (ausente no `PUT` = mantém); `GET /disponibilidade` ganha `ultimaDataAgendavel` (`date`) e devolve `horarios: []` depois dele; reserva de cliente, visitante e manual depois do limite é `422 FORA_DO_HORIZONTE` com a data-limite no `detail`. A antecedência mínima continua revogada. Compatível: campo novo opcional na resposta. |
| 1.12.1 | 2026-11-27 | Correção de compatibilidade (ressalva de QA da PR #118, D206): `Folga.tipo` e `FolgaSalva.reservasMantidas` deixam de ser obrigatórios na **resposta**, porque a API de hoje ainda não os envia; ausente = `FOLGA` e lista vazia. Viram obrigatórios numa versão maior, depois de o código da Fatia 15 estar em produção | não (afrouxa a resposta) |
| 1.12.0 (proposta) | 2026-11-27 | **Fatia 15 (ADR 0015):** férias e folgas. `FolgaRequest` ganha `tipo` (`FOLGA` padrão, `FERIAS`) e `manterReservas` (só escrita); `Folga` ganha `tipo` e `atualizadaEm`; schemas novos `TipoFolga`, `FolgaSalva` (resposta do `POST` e do `PUT`, com `reservasMantidas[]`) e `ConflitoDeFolga`; rotas novas `PUT /admin/barbeiros/{id}/folgas/{folgaId}` e `GET /admin/barbeiros/{id}/folgas/conflitos`; `422 FOLGA_COM_RESERVAS` com a extensão `conflitos[]` (`Problema.conflitos`). **Disponibilidade:** `barbeiros[].expediente` (`ExpedienteDoDia`: `aberto`, `motivoFechado` só `FORA_DO_EXPEDIENTE` ou `FECHADO`, `inicio`, `fim`, `almoco`). **Prorrogação (27/11, revoga a D190 e altera a D188):** 120 s por pedido, até 10; `prorrogacao.usadas`, `maximo` e `restantes`; `usada` `deprecated`; `X-Idempotency-Key` opcional nas duas rotas; código novo `422 PRORROGACAO_ESGOTADA`. Agenda sem limite de data confirmada (D197, nada muda). `redocly lint` 2.78.0: 0 erros, 0 avisos | não (só acrescenta; campos novos opcionais na entrada). Caso de borda: a repetição **sem** chave de um pedido de mais tempo devolvia `200` e agora devolve `422 PRORROGACAO_FORA_DA_JANELA`, sem somar nos dois casos |
| 1.11.0 | 2026-11-24 | **Fatia 14C:** `GET /admin/agenda/mes` (`ResumoDoMes`) e `GET /admin/agenda/dia` (`GradeDoDia`), só leitura, mesmo escopo do `/admin/agenda` (que continua). Fatia 14A: `POST /agendamentos/{id}/prorrogacao` e `POST /agendamentos/guest/{id}/prorrogacao` ("mais 1 minuto" no Pix, uma vez, só no último minuto); campo `prorrogacao` em `Agendamento` (e `AgendamentoGuest` e `AgendamentoAdmin`); código `422 PRORROGACAO_FORA_DA_JANELA`. **Agenda sem antecedência nem horizonte (D197):** `FORA_DO_HORIZONTE` fica `deprecated`; `ANTECEDENCIA_INSUFICIENTE` passa a significar só "o horário já passou"; `antecedenciaMinimaMin` e `horizonteDias` saem da resposta de `/admin/configuracao` e ficam opcionais, `deprecated` e ignorados no `PUT` | não (acrescenta; o que sai da resposta é só configuração do painel e o front é atualizado na mesma entrega) |
| 1.10.1 | 2026-11-24 | Fatia 8B: código de erro novo `503 BANCO_INDISPONIVEL` (banco fora ou lento, com `Retry-After`, sem dado do banco); as rotas `/actuator/health/liveness` e `/readiness` são de operação e ficam fora do contrato | não (um código novo no enum; o front trata como 503 genérico) |
| 1.10.0 | 2026-11-24 | Fatia 13 (notificação ao barbeiro): `GET /admin/notificacoes/chave-publica`, `POST` e `DELETE /admin/notificacoes/inscricao`, `GET /admin/notificacoes`, `POST /admin/notificacoes/marcar-lidas` e `POST /admin/notificacoes/teste` (todas 🛠, só da conta do token); schemas `ChavePublicaPush`, `InscricaoPush`, `RemocaoDeInscricaoPush`, `Novidades` e `AvisoDoPainel`. Nenhum campo novo nos schemas existentes e nenhum código de erro novo. A versão `1.9.0` é da Fatia 11 (alcance por nível) | não (só acrescenta) |
| 1.9.0 | 2026-11-23 | Fatia 11 (alcance por nível, ADR 0014): `PUT /me` e `PUT /me/consentimentos/regiao` (consentimento `REGIAO_ALCANCE`, revogar apaga a região), `DELETE /agendamentos/guest/{id}/regiao` (o visitante retira a autorização), `autorizaRegiao` e `versaoTextoRegiao` em `POST /auth/cadastro` e `POST /agendamentos/guest` (o `cep` só vale com a caixinha e nunca é guardado), `regiaoAutorizada` no `Perfil`, na exportação e nas respostas do visitante, `municipioIbge` em `Endereco`, `textoConsentimentoRegiao` e a política **1.2**; `GET /alcance` em **faixas** (`faixaPercentual`, `bairrosComFaixa`, `codigoIbge`, `comFaixas`; `bairros` fica `deprecated`) e contando pessoas; `GET /admin/alcance` com `nivel`, `uf`, `periodo`, `k`, `totalVisivel`, `grupos` e `filhos` (`total` e `cidades` ficam `deprecated`). `endereco.cep` fica `deprecated` e sempre nulo. **Exceção à regra de só acrescentar:** `AlcancePainel.semRegiao` passou de número a objeto `{ clientes, abaixoDoLimite }` | sim, só o painel de alcance (atualizado na mesma entrega); o resto só acrescenta |
| 1.8.0 | 2026-11-23 | Fatia 10B (convite do barbeiro): `POST` e `DELETE /admin/barbeiros/{id}/convite` (só ADMIN), `POST /auth/convite` (pública, com limite por IP), código de erro `422 CONVITE_INVALIDO`, `BarbeiroAdmin.acesso` e `conviteExpiraEm` (só leitura); `DELETE /me` de cliente que também é barbeiro ativo responde `409 USUARIO_JA_VINCULADO`. Só acréscimos; os papéis, as rotas e as telas atuais continuam valendo | não (só acrescenta) |
| 1.7.1 | 2026-11-20 | Só documentação: descrição de cada tag, servidor do beta publicado, exemplos **reais** (perfil `dev`) nas respostas do fluxo principal e nos erros `400`, `401`, `403`, `404`, `409`, `422` (o `404` com a mensagem de cada rota: serviço, reserva, cobrança; o `409 COBRANCA_EM_ANDAMENTO` com exemplo); a descrição do `201` do visitante diz que o BFF tira o `tokenGuest` do corpo (D150); `400` documentado em `POST /auth/logout`; lint do Redocly com 0 avisos (exceções justificadas em `.redocly.lint-ignore.yaml`) e rodando no CI | não (nenhuma rota, campo ou status de sucesso mudou) |
| 1.7.0 (proposta) | 2026-11-18 | Fatia 7B (painel): rota nova `GET /admin/minha-jornada` (ADMIN ou BARBEIRO), a jornada do barbeiro da própria conta, para a agenda do BARBEIRO listrar o almoço (D142). Nenhum campo ou rota existente mudou | não (só acrescenta) |
| 1.6.0 (proposta) | 2026-11-18 | Fatia 6D: prazo de pagamento de 3 minutos (descrições e `expiracaoPagamentoMin` de 3 a 60); `whatsapp` em `GET /barbeiros` e em `POST` e `PUT /admin/barbeiros`; rota nova `POST /admin/agendamentos` (reserva manual) e schema `ReservaManualRequest`; `origem = MANUAL` e `observacao` em `AgendamentoAdmin`; política de privacidade e texto do consentimento na versão `1.1` | não (campos novos; o front que fixa a versão do texto em `1.0` passa a receber `400` no consentimento e deve ler a versão de `GET /politica-privacidade`) |
| 1.5.0 (proposta) | 2026-11-17 | Fatia 6B (privacidade): rota nova `GET /politica-privacidade` e schema `PoliticaPrivacidade`; `409 EXCLUSAO_BLOQUEADA_POR_RESERVA` em `DELETE /me`; `429` em `GET /me/dados` (H22); `ExportacaoDados` detalhado (`conta`, `agendamentos`); `GET /me/consentimentos` devolve o estado atual por finalidade. Fatia 6A (CEP): `GET /cep/{cep}` detalhado (erros, `fonte: CACHE`, `429` com `Retry-After`, limite de 30 por minuto por IP); `POST /auth/cadastro` passa a preencher bairro, cidade e uf quando o CEP é resolvido (nunca `404` ou `503` por causa do CEP, R31). Fatia 6C (alcance): `cep` opcional em `POST /agendamentos/guest`; rotas novas `GET /admin/alcance` (`AlcancePainel`) e `GET /alcance` (`AlcancePublico`, pública); sem subir a versão. `redocly lint` 2.78.0: 0 erros | não (campos e códigos já existiam; `cep` é opcional) |
| 1.4.0 (proposta) | 2026-11-17 | Fatia 5 (painel): `AgendamentoAdmin` e `CobrancaAdmin` (sem Pix, cartão, CPF nem e-mail); rotas novas `GET /admin/pagamentos/eventos`, `POST /admin/pagamentos/eventos/{id}/revisao` e `GET /admin/barbeiros/{id}/folgas`; `409 USUARIO_JA_VINCULADO`; `ServicoRequest.precoCentavos` a partir de **1** centavo; `PaginaAuditoria` com `detalhe` (sem IP); `ConfiguracaoAgenda` sem `fuso` na entrada; `Location` nos `201` dos cadastros | não (nenhum campo renomeado; o preço mínimo só recusa o que a reserva já recusava) |
| 1.2.0 (proposta) | 2026-11-17 | Fatia 3: `PUT /me/senha`; `deveTrocarSenha` no login e no perfil; `403 TROCA_DE_SENHA_OBRIGATORIA`; senha medida em bytes; `WWW-Authenticate: Bearer` nos `401`; limite também por IP; o cabeçalho de rastreio é `X-Trace-Id` (o texto citava `X-Trace-Id`) | não (não há front ainda) |
| 1.1.2 (proposta) | 2026-11-16 | Fatia 2: exemplos do catálogo com dados reais; `GET /disponibilidade` detalha `422 FORA_DO_HORIZONTE` para data passada, `422 SERVICO_INATIVO`, `404` de barbeiro, formato fixo dos horários e os cabeçalhos de cache | não (não há front ainda) |
| 1.1.1 (proposta) | 2026-11-16 | Fatia 1: novos códigos `405 METODO_NAO_PERMITIDO` e `415 MIDIA_NAO_SUPORTADA`, que o tratador global já devolve para erros do Spring MVC | não (códigos novos) |
| 1.1 (proposta) | 2026-11-16 | regras reais da barbearia: pagamento **100% antecipado** por Pix ou cartão de crédito para cliente e guest; cliente logado nasce `AGUARDANDO_PAGAMENTO`; aceite obrigatório da política (`aceitePolitica`, `versaoPolitica`, `GET /politica-pagamento`); **saem** cancelamento e remarcação pelo cliente (`JANELA_CANCELAMENTO_ENCERRADA` vira `ACEITE_POLITICA_OBRIGATORIO`); sai `sinalCentavos`; pagamento tardio confirma se o horário estiver livre. `redocly lint` 2.78.0: 0 erros, 14 avisos | não (não há front ainda) |
| 1.0 (proposta) | 2026-11-13 | primeira versão: catálogo, disponibilidade, CEP, auth, agendamentos, guest, cobrança, webhook, privacidade e painel admin | não (não há front ainda) |
| 1.0.2 (proposta) | 2026-11-13 | novo `409 CONFLITO_CONCORRENTE` em `POST /agendamentos`, `POST /agendamentos/guest` e remarcação (deadlock depois do retry; o front pode repetir uma vez) | não (código novo; nenhum renomeado) |
| 1.0.1 (proposta) | 2026-11-13 | revisão de arquitetura: `cpfMascarado` só no `201` da cobrança (sai da repetição `200` e do painel); `devolucaoPendente` sai de `Cobranca` (o status basta); idempotência compara o corpo por HMAC; `summary` em todas as operações do OpenAPI (`redocly lint` 2.78.0: 0 erros, 14 avisos) | não (não há front ainda) |
