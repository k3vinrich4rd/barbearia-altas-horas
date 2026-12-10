# 📐 Spec · Desempenho do JPA · consultas em lote

| | |
|---|---|
| **Status** | aprovada pelo Kevin em 10/12/2026 ("aplique as correções") · implementada em 10/12/2026 (resultado do verify na PR) |
| **Fatias do plano** | melhoria transversal, sem fatia numerada |
| **Branch** | `perf/jpa-consultas-em-lote` |
| **Regras** | nenhuma regra de negócio muda (E10 e E15 da Fatia 8B seguem valendo) |
| **Decisão** | D233 |
| **Não cobre** | trocar o EAGER dos papéis; paginação; cache de segundo nível |

## 1. Objetivo
Tirar dois desperdícios de consulta que a auditoria de JPA achou, sem mudar nenhum comportamento visível: o N+1 dos papéis dos usuários e o carregamento de todos os barbeiros ativos para usar um só.

## 2. Contrato
Sem mudança: mesmas rotas, mesmos erros e mesmos códigos.

## 3. Decisões de desenho
| # | Pergunta | Decisão | Por quê |
|---|---|---|---|
| 1 | Trocar `Usuario.papeis` de EAGER para LAZY? | Não. Fica EAGER e ganha `hibernate.default_batch_fetch_size: 50` | os papéis são lidos em toda sessão e token; o lote basta para tirar o N+1 |
| 2 | Como buscar um barbeiro com as jornadas? | `BarbeiroRepository.buscarAtivoComJornadas(UUID)` com `LEFT JOIN FETCH` e `ativo = true` | mesma forma de `listarAtivosComJornadas`; o LEFT mantém o barbeiro sem jornada (E10) |
| 3 | E se não achar? | Mesmo erro de hoje: `RECURSO_NAO_ENCONTRADO` ("Barbeiro não encontrado.") | inexistente e inativo já davam o mesmo erro |
| 4 | Expõe algo novo entre módulos? | Não: o repositório é do próprio módulo `agenda` | Spring Modulith segue verde |

## 4. Critérios de aceite
| # | Dado | Quando | Então | Teste |
|---|---|---|---|---|
| P1 | 5 usuários cadastrados | `identificadoresDePessoa` recebe os 5 ids | executa no máximo 2 consultas SQL (usuários + papéis em lote) | `IdentificadoresEmLoteIT` |
| P2 | vários barbeiros ativos, um inativo | consultar disponibilidade (ou reservar) com um barbeiro específico | busca só esse barbeiro, com as jornadas, em uma consulta; inexistente ou inativo continua com `RECURSO_NAO_ENCONTRADO` | `BarbeiroAtivoComJornadasIT`, `BarbeiroEspecificoIT` e os testes existentes de disponibilidade e reserva |

## 5. Entregas
- `application.yml`: `default_batch_fetch_size: 50`.
- `agenda/catalogo/BarbeiroRepository`: `buscarAtivoComJornadas`.
- `agenda/disponibilidade/ConsultaDisponibilidade` e `agenda/reserva/ReservarHorario`: usam a busca nova.
- Testes P1 e P2; D233; linha em `como-foi-construido.md`.

## 6. Riscos e cuidados
- O lote muda só o número de consultas, não o resultado: os testes existentes (disponibilidade, reserva, painel) precisam seguir verdes.
- `ReservarHorario` sempre tem o `barbeiroId` (`@NotNull` no pedido), então usa a busca direta.

## 7. Pronto quando
- [x] P1 e P2 com teste verde no `./mvnw verify`
- [x] [checklist da PR](checklist-pr.md) completo
