# 🔌 Servidor MCP da documentação (Tool Calling sobre o RAG)

| | |
|---|---|
| 🎯 **Para que serve** | deixar o Claude Code (ou outro cliente MCP) **consultar a documentação do projeto como ferramenta**, em vez de eu colar trechos no prompt |
| 🧰 **Feito com** | Spring AI 2.0.2 · `spring-ai-starter-mcp-server` (stdio) · `@Tool` · o [`Buscador`](../../ferramentas/rag/src/main/java/io/github/k3vinrich4rd/altashoras/rag/Buscador.java) do [RAG](rag-vetorial.md) |
| 💸 **Custo** | zero: roda na minha máquina, sem chave de API e sem serviço pago; o texto não sai dela |
| 🚫 **Não é** | parte da API da barbearia nem recurso de produção: é ferramenta de desenvolvimento, só no perfil `mcp` |
| 📐 **Spec** | [`estudos-mcp-e-mockito.md`](../sdd/estudos-mcp-e-mockito.md) (critérios EM-10 a EM-16) |

## Os três conceitos, em uma figura

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#0A0A0A','primaryTextColor':'#FFFFFF','primaryBorderColor':'#C0C0C0','lineColor':'#8A8A8A','fontFamily':'Helvetica, Arial, sans-serif'}}}%%
flowchart LR
    C[Claude Code<br/>cliente MCP] -- "stdin: JSON-RPC<br/>tools/call" --> S[Servidor MCP<br/>Spring AI, perfil mcp]
    S -- "stdout: resultado em JSON" --> C
    S --> F["FerramentasDeDocumentacao<br/>@Tool"]
    F --> B[Buscador<br/>híbrido]
    B --> PG[(pgvector<br/>rag-db)]
```

- **Tool Calling**: o modelo recebe a lista de ferramentas (nome, descrição, esquema dos parâmetros) e **decide** chamar uma; quem executa é o código, e o resultado volta para a conversa. O `@Tool` do Spring AI transforma o método Java nessa descrição.
- **MCP (Model Context Protocol)**: o padrão para o cliente descobrir e chamar ferramentas de qualquer servidor, sem integração feita à mão. Aqui o transporte é **stdio**: o cliente abre o processo e conversa pela entrada e saída padrão.
- **Structured output**: o retorno é um `record` (`TrechoDaDocumentacao`), serializado em JSON de formato fixo, não texto solto.

## As ferramentas

| Ferramenta | Parâmetro | O que faz | Devolve |
|---|---|---|---|
| `buscarNaDocumentacao` | `pergunta` (português) | busca por **significado** (vetor) e, se a pergunta for um código, a busca exata do `Buscador`; até 5 trechos | lista de `TrechoDaDocumentacao`; vazia se a pergunta estiver em branco |
| `buscarPorIdentificador` | `id`: `R15`, `D40`, `A7`, `HORARIO_INDISPONIVEL`, `ADR 0011` (aceita minúscula e espaços) | busca **exata**: primeiro o trecho que define o identificador, depois os que mais o citam | lista de `TrechoDaDocumentacao`; vazia se não é identificador ou não existe (nunca um trecho "parecido") |

`TrechoDaDocumentacao`: `arquivo`, `titulo`, `linha`, `trecho` (cortado em 800 caracteres), `como` (`exata` ou `vetor`) e `pontuacao` (cosseno; `null` na busca exata).

Por que duas ferramentas e não uma: para o modelo de embeddings, `R15` e `R16` são quase o mesmo texto (medido em [`rag-vetorial.md`](rag-vetorial.md): o vetor sozinho errou todos os identificadores). Com a descrição de cada ferramenta o cliente escolhe a certa.

## Ligar no Claude Code

1. Banco e índice (uma vez; precisa do Docker):
   ```bash
   docker compose --profile rag up -d rag-db
   cd ferramentas/rag
   ./mvnw -q spring-boot:run -Dspring-boot.run.arguments=indexar
   ./mvnw -q -DskipTests package          # gera target/altas-horas-rag-0.1.0-SNAPSHOT.jar
   ```
2. Copie [`docs/ia/mcp.exemplo.json`](mcp.exemplo.json) para o `.mcp.json` **na raiz do seu clone** (ou rode `claude mcp add` com o mesmo comando). Os caminhos são relativos à raiz do repositório; o Claude Code abre o servidor com essa pasta como diretório de trabalho.
3. Abra o Claude Code na raiz, rode `/mcp` e confira que `altas-horas-documentacao` está conectado. Pergunte, por exemplo: "use a ferramenta para dizer o que é a regra R15".

O `.mcp.json` fica fora do Git no seu clone se você preferir (cada máquina tem o seu); o exemplo não tem caminho pessoal nem segredo.

## Por que um jar e não `./mvnw spring-boot:run`

No stdio a **saída padrão é o protocolo**. O Maven escreve nela (avisos, progresso), e isso corromperia a conversa. Por isso o perfil `mcp`:

- liga o servidor (`spring.ai.mcp.server.enabled=true`, `stdio=true`); no uso normal (`indexar`, `buscar`, `avaliar`) ele fica **desligado** em `application.yml`;
- desliga o log do console (`logging.threshold.console=OFF`) e grava em `ferramentas/rag/.cache/mcp.log`;
- faz o `RagApplication` não imprimir nada (a linha de comando "uso: ..." só vale fora do perfil).

## Se um dia uma ferramenta puder escrever

As ferramentas de hoje **só leem**. Uma que mude dado não pode executar direto: ela cria uma ação pendente, uma pessoa aprova e o backend valida de novo antes de executar ([D247](../planejamento/decisoes.md)).

## O que foi testado e o que não foi

| Verificação | Resultado |
|---|---|
| Testes de unidade das ferramentas com o `Buscador` mockado (EM-10 a EM-14, EM-16) | rodam sem banco; números no PR |
| Perfil: MCP desligado no padrão e ligado só em `mcp` (EM-15) | teste de configuração |
| Servidor de pé com o `rag-db` no ar e uma chamada `tools/call` real | **não verificado nesta entrega**: o Docker não estava no ar na máquina onde foi escrito. Ao subir o banco, confira com `/mcp` e uma pergunta, e registre aqui a saída real |

Sem o `rag-db`, o servidor falha na partida (a `VectorStore` precisa do banco) e a causa fica em `ferramentas/rag/.cache/mcp.log`.
