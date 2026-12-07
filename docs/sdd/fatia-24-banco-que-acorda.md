# Fatia 24 · Banco que dorme e acorda sozinho (fim dos avisos de memória do Aiven)

| | |
|---|---|
| **Status** | proposta em 07/12/2026 · aguardando o OK do Kevin para a troca (a parte de código não muda nada no ar) |
| **Base** | `develop` |
| **Decisão** | D232: o banco grátis não precisa ficar ligado; ele dorme quando ninguém usa e acorda sozinho no próximo acesso |
| **Não cobre** | o banco do RKF Bank (outro repositório). **Junto, para o CI voltar a passar:** o A29 de push (Fatia 21) usava o `now()` do banco com o relógio fixo da aplicação e o A10 do E2E (Fatia 20) usava o dia fixo 05/12/2026; os dois venceram com a data real e agora usam a mesma fonte de tempo |

## 1. Problema
- O PostgreSQL grátis do Aiven (`altas-horas-db`, 1 CPU, 1 GB de RAM) mandou **13 avisos "running low on memory"** entre 21/11 e 06/12/2026. O processo do banco foi interrompido pelo OOM, ou seja, quedas curtas em produção.
- Para o Aiven não desligar o banco por inatividade, o workflow **"Manter banco ligado"** faz `select 1` duas vezes por dia. O pool de produção também mantém 1 conexão aberta e faz `keepalive` a cada 2 min.
- O Kevin não quer o banco sempre ligado: quer que ele **ligue quando alguém acessar**.

## 2. Decisão (D232)
| Opção | Acorda sozinho? | Memória | Custo | Veredito |
|---|---|---|---|---|
| Ficar no Aiven grátis | não: desligado, só liga à mão no console | 1 GB fixo, com OOM | 0 | ❌ |
| Aiven pago | — | maior | mensal | ❌ (regra: sempre grátis) |
| **Neon grátis** | **sim: dorme após 5 min sem uso e acorda em centenas de ms** | 0,25 CU (~1 GB) com autoscaling até 2 CU (~8 GB) | 0 (100 CU-hora/mês por projeto, 1 GB por projeto, até 100 projetos) | ✅ |

Fontes oficiais (consultadas em 07/12/2026): https://neon.com/docs/introduction/plans · https://neon.com/docs/introduction/scale-to-zero · https://neon.com/docs/connect/connection-pooling. Pesquisa feita pelo Gemini e conferida pelo Claude.

**Escolha:** Neon grátis, na região **AWS us-west-2 (Oregon)**, a mesma do Render. Usar o endpoint **direto** (sem `-pooler`): o pool tem 3 conexões e o Flyway precisa de sessão. É um projeto Neon separado do RKF Bank.

**Por que o pool muda:** com `minimum-idle: 0`, `idle-timeout: 60000` e `keepalive-time: 0`, nenhuma conexão parada fica "cutucando" o banco. A documentação do Neon não diz se uma conexão ociosa impede a suspensão; esvaziar o pool elimina a dúvida. A mesma mudança alivia a memória do Aiven enquanto a troca não acontece.

## 3. Critérios de aceite

| # | Onde | Critério | Teste |
|---|---|---|---|
| A1 | perfil prod | O pool tem até 3 conexões, esvazia quando ocioso (`minimum-idle: 0`, `idle-timeout: 60000`) e não faz keepalive (`keepalive-time: 0`). | `BancoQueAcorda24Test` · `PoolProdIT` |
| A2 | workflow | O "Manter banco ligado" só roda enquanto a variável do repositório `BANCO_PROVEDOR` não for `neon`. | `BancoQueAcorda24Test` |
| A3 | docs | O passo a passo da troca cobre o backup (`pg_dump`/`pg_restore`), a região, os segredos `DB_URL` e `DB_URL_BACKUP`, a variável `BANCO_PROVEDOR` e como voltar atrás. | `BancoQueAcorda24Test` |

### Conferidos no ar depois da troca (V#, fora do `conferir-spec`)
| # | Critério |
|---|---|
| V1 | Sem acesso por mais de 5 min, o compute do Neon aparece como **Idle** no console. |
| V2 | O primeiro acesso depois disso agenda normalmente. A espera extra do banco fica abaixo de 2 s (o "acordar" do Render é à parte). |
| V3 | Nenhum aviso de memória por 7 dias seguidos. |
| V4 | O backup diário continua funcionando contra o Neon, e o "Manter banco ligado" aparece como pulado. |

## 4. Caso de teste ponta a ponta (depois da troca)
1. Abrir o site, agendar como cliente com a conta de teste e cancelar (dados de teste).
2. Esperar 6 min sem acesso → no console do Neon, compute **Idle** (V1).
3. Abrir o site de novo e repetir o agendamento → funciona (V2). Anotar o tempo.
4. Rodar à mão o workflow "Backup do banco" → verde (V4).
5. Acompanhar o e-mail por 7 dias (V3).
