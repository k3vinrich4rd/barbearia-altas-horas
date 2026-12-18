# Lições herdadas do time anterior (MEL)

Resumo das lições MEL que o time anterior de agentes acumulou e que ainda valem para a Barbearia. Uma linha por lição, com o porquê. Leia antes de começar uma fatia (implementação ou arquitetura). Lições sem conteúdo registrado no inventário não entram aqui.

## Implementação

| MEL | Lição | Por quê |
|---|---|---|
| 045 | Teste de mutação (PIT) só no pacote de domínio, com o limiar de força de mutação como catraca. | É onde estão as regras de negócio; a catraca impede que a cobertura de verdade regrida sem pesar o build inteiro. |
| 046-047 | Ao mergear a `develop` na branch, conferir colisão de números de decisão (D#) e renumerar a sua; conferir o último número em `docs/planejamento/decisoes.md` logo antes de criar uma. | Duas branches paralelas pegaram D235, D236 e D237 ao mesmo tempo; o número duplicado quebra a rastreabilidade (`buscar-contexto.sh`). |
| 042-044 | Validar nomes exatos de métodos e bibliotecas contra a fonte oficial (Maven Central, `maven-metadata.xml`, documentação) antes de citar ou usar. | Uma pesquisa de IA citou `openapi-request-validator`; o artefato real era `swagger-request-validator-mockmvc`. Nome errado só aparece no build, tarde. |
| 032-033 | Conferir a versão de qualquer referência antes de adotá-la (ex.: `git ls-remote` para a versão do MADR). | Versão citada de memória costuma estar desatualizada ou inexistente. |

## Arquitetura e contrato

| MEL | Lição | Por quê |
|---|---|---|
| 026 | Aplicar o OWASP API Top 10 ao contrato: com `allOf`, usar `unevaluatedProperties: false` (exige OpenAPI 3.1). | Sem isso o contrato aceita campos extras e abre brecha de atribuição em massa. Antes, confira se o contrato está em 3.0 ou 3.1. |
| 027 | Rodar o lint do Spectral no CI além do Redocly. | Regras de segurança do contrato viram verificação automática, não revisão de olho. |
| 028 | Campo obrigatório novo em `PUT` é quebra de contrato; para atualização parcial, usar `PATCH`. | Clientes existentes que mandam o `PUT` antigo passam a falhar. |
| 023-025 | Tabela de faixas, ledger só com IDs e hash, política única (resumo do inventário). | Evita regra duplicada em vários lugares e dado pessoal no registro de auditoria. |
| 015-016 | ADR no rascunho nunca nasce `accepted` e sem data real; o status e a data valem só no repositório, com o OK do Kevin. | Rascunho marcado como aceito já enganou quem leu o cofre como decisão final. |
| 013-014 | Todo ADR lista as consequências reais, positivas e negativas. | ADR só com ganhos não ajuda a decidir nem a revisar depois. |
