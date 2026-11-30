# 📐 Spec · Estudos aplicados · Mockito no backend e servidor MCP sobre o RAG

| | |
|---|---|
| **Status** | aprovada pelo pedido do Kevin (30/11/2026) · implementada na branch `feature/estudos-mcp-mockito` (resultado dos testes no PR) |
| **Fatias do plano** | fora das fatias de produto: estudo aplicado (trilhas de Java e de IA do [`estudos-aplicados.md`](../estudos-aplicados.md)) |
| **Branch** | `feature/estudos-mcp-mockito` |
| **Regras** | nenhuma regra de negócio muda; só testes novos no backend e uma ferramenta de desenvolvimento |
| **Não cobre** | chamar modelo de linguagem (`ChatClient`), assistente de agendamento com `@Tool` (pós-beta), qualquer mudança em código de produção do backend |

## 1. Objetivo
1. Mostrar **teste de unidade com Mockito** (JUnit 5 + `MockitoExtension`) em classes do backend que têm colaboradores injetados e decisão própria, sem Docker.
2. Expor o RAG da documentação como **servidor MCP por stdio** com **Tool Calling** (`@Tool`), para o Claude Code consultar a documentação como ferramenta. Local, custo zero, sem chave de API.

## 2. Fora do escopo
- Código de produção do backend (nenhuma linha em `src/main` do backend).
- Trocar versão do Spring AI (a linha 2.0.2 já tem o starter de servidor MCP; ver decisão D1).
- Rodar o servidor MCP em produção: é ferramenta de dev, só no perfil `mcp`.
- Saída real de busca nos testes: as ferramentas são testadas com o `Buscador` mockado.

## 3. Decisões de desenho
| # | Pergunta | Decisão | Por quê |
|---|---|---|---|
| D1 | Qual starter MCP? | `spring-ai-starter-mcp-server` (stdio), mesma versão 2.0.2 do BOM | resolvido no Maven; não precisa de servidor web |
| D2 | Quais classes do backend? | `AvisaBarbeiroDaReserva`, `ReenvioDeAvisosPendentes`, `LimpezaDeNotificacoes` | têm colaboradores e decisão (não avisar sem conta, avisar uma vez, desistir após N tentativas, filtro de idade, retenção). `AcompanhaPrazoProrrogado` e `CancelaCobrancaDaReservaExpirada` só repassam uma chamada: testar com Mockito seria testar o Mockito |
| D3 | Como ligar o MCP sem mudar o padrão? | `application-mcp.yml` com `spring.ai.mcp.server.*`; o `RagApplication` não imprime nada no perfil `mcp` | no stdio a saída padrão é o protocolo: qualquer `println` ou log corrompe a conversa |
| D4 | O que a ferramenta devolve? | `record` com arquivo, título, linha, trecho, como achou e pontuação (structured output) | o cliente recebe JSON de formato fixo |
| D5 | Identificador inválido em `buscarPorIdentificador`? | lista vazia, sem consultar o `Buscador` | o `Buscador` cairia na busca vetorial e devolveria trechos "parecidos" para algo que não é identificador |

## 4. Critérios de aceite
| # | Dado | Quando | Então | Teste |
|---|---|---|---|---|
| EM-1 | reserva confirmada cujo barbeiro não tem conta ativa | o evento chega | nada é gravado nem enviado e o método não lança | `AvisaBarbeiroDaReservaTest` |
| EM-2 | barbeiro com conta, mas a reserva sumiu (sem dados para o aviso) | o evento chega | nenhum aviso é gravado nem enviado | `AvisaBarbeiroDaReservaTest` |
| EM-3 | aviso dessa reserva já entregue | o mesmo evento chega de novo | os canais não são chamados (avisa uma vez só) | `AvisaBarbeiroDaReservaTest` |
| EM-4 | conta ativa e um aparelho | o evento chega e o envio dá certo | o aviso leva serviço, dia e hora e tem como `tag` o id da reserva; o envio é marcado ok e o aviso entregue com o instante do `Clock` | `AvisaBarbeiroDaReservaTest` |
| EM-5 | o serviço de push diz que o aparelho não existe mais | o envio termina | a inscrição morta é apagada e não é marcada como ok | `AvisaBarbeiroDaReservaTest` |
| EM-6 | falha passageira em todos os destinos, abaixo do limite de tentativas | o evento chega | lança para o outbox reentregar e o aviso não é marcado como entregue | `AvisaBarbeiroDaReservaTest` |
| EM-7 | falha passageira e o limite de tentativas atingido | o evento chega | desiste do push sem lançar e marca o aviso como entregue (continua em Novidades) | `AvisaBarbeiroDaReservaTest` |
| EM-8 | publicações incompletas de tipos e idades diferentes | o reenvio roda | só `ReservaConfirmada` com mais de 2 minutos passa no filtro | `ReenvioDeAvisosPendentesTest` |
| EM-9 | retenção de 30 dias (avisos) e 90 dias (inscrições) | a limpeza roda numa data fixa | cada apagamento recebe o limite certo e o total é a soma | `LimpezaDeNotificacoesTest` |
| EM-10 | pergunta em linguagem natural | `buscarNaDocumentacao` é chamada | delega ao `Buscador` em modo híbrido e devolve um `record` por trecho com arquivo, linha, trecho e pontuação | `FerramentasDeDocumentacaoTest` |
| EM-11 | pergunta em branco | `buscarNaDocumentacao` é chamada | devolve lista vazia sem consultar o `Buscador` | `FerramentasDeDocumentacaoTest` |
| EM-12 | `r15` com espaços | `buscarPorIdentificador` é chamada | normaliza para `R15` e devolve o trecho exato | `FerramentasDeDocumentacaoTest` |
| EM-13 | texto que não é identificador, ou identificador que não existe | `buscarPorIdentificador` é chamada | devolve lista vazia; nunca um trecho de busca vetorial no lugar do exato | `FerramentasDeDocumentacaoTest` |
| EM-14 | trecho maior que o limite | a ferramenta devolve | o texto vem cortado, para não estourar o contexto do cliente | `FerramentasDeDocumentacaoTest` |
| EM-15 | perfil padrão × perfil `mcp` | a configuração é lida | o MCP está desligado no padrão e ligado por stdio no perfil `mcp`, com log fora da saída padrão | `PerfilMcpTest` |
| EM-16 | a classe de ferramentas com `@Tool` | o Spring AI a inspeciona | as duas ferramentas aparecem com nome e esquema de entrada, que é o que o cliente MCP enxerga | `FerramentasDeDocumentacaoTest` |

## 5. Entregas
- `backend/src/test/java/.../admin/notificacao/`: `AvisaBarbeiroDaReservaTest`, `ReenvioDeAvisosPendentesTest`, `LimpezaDeNotificacoesTest`.
- `ferramentas/rag`: dependência `spring-ai-starter-mcp-server`, `FerramentasDeDocumentacao`, `application-mcp.yml`, ajuste no `RagApplication`, testes `FerramentasDeDocumentacaoTest` e `PerfilMcpTest`.
- Docs: `docs/ia/mcp-servidor.md`, `docs/ia/mcp.exemplo.json`, `docs/estudos-aplicados.md`.

## 6. Riscos e cuidados
- Saída padrão é o canal do protocolo MCP: nada de `System.out` nem log no console no perfil `mcp`.
- O servidor depende do `rag-db` no ar e do índice criado (`indexar`); sem isso as ferramentas falham com erro do banco, e os testes de unidade seguem valendo.
- Os testes do backend não usam Testcontainers: rodam sem Docker; `ModulithTest` e `ArquiteturaTest` continuam valendo (só entram classes em `src/test`).

## 7. Pronto quando
- [x] critérios EM-1 a EM-16 com teste verde (resultado real no PR)
- [x] [checklist da PR](checklist-pr.md) completo
