# Trocar o banco da Barbearia do Aiven para o Neon (Fatia 24)

> Quem cria contas e cola segredos é **o Kevin**. Nenhuma senha vai para chat, nota ou commit.
> Tempo estimado: 30 a 40 min. Fazer num horário sem clientes (o site fica alguns minutos sem agendar).

## 0. Antes
- A Fatia 24 já está na `main` (pool que esvazia; "Manter banco ligado" com a condição `BANCO_PROVEDOR`).
- Rodar à mão o workflow **"Backup do banco"** e conferir que ficou verde (backup extra de segurança).

## 1. Criar o banco no Neon (Kevin)
1. Em https://console.neon.tech, criar o projeto **`barbearia-altas-horas`** (separado do RKF Bank).
2. Postgres **18** (se disponível; senão a versão mais alta), região **AWS us-west-2 (Oregon)**, a mesma do Render.
3. Em **Connect**, copiar a string de conexão **direta** (sem `-pooler` no host), com `sslmode=require`.

## 2. Copiar os dados do Aiven para o Neon (no PC do Kevin, com Docker)
```sh
# URLs só em variável de ambiente; nunca no histórico do terminal nem em arquivo versionado.
docker run --rm -e ORIGEM -v "$PWD":/b postgres:18-alpine sh -c 'pg_dump "$ORIGEM" -Fc --no-owner --no-acl -f /b/barbearia.dump'
docker run --rm -e DESTINO -v "$PWD":/b postgres:18-alpine sh -c 'pg_restore -d "$DESTINO" --no-owner --no-acl /b/barbearia.dump'
```
- `ORIGEM` = Service URI do Aiven · `DESTINO` = URL direta do Neon.
- Conferir no Neon (SQL Editor): `select count(*) from flyway_schema_history;` igual ao Aiven.
- Apagar `barbearia.dump` depois (tem dados de clientes).

## 3. Trocar os segredos (Kevin cola)
| Onde | Nome | Valor |
|---|---|---|
| Render → serviço da API → Environment | `DB_URL` | `jdbc:postgresql://<host-direto-neon>/<banco>?sslmode=require` |
| Render | `DB_USUARIO` / `DB_SENHA` | usuário e senha do Neon |
| GitHub → Settings → Secrets → Actions | `DB_URL_BACKUP` | a URL `postgresql://…?sslmode=require` do Neon |
| GitHub → Settings → Variables → Actions | `BANCO_PROVEDOR` | `neon` |

Salvar no Render faz um novo deploy. Esperar o `/actuator/health` responder `UP`.

## 4. Conferir (critérios V1 a V4 da spec)
Seguir o "Caso de teste ponta a ponta" da `docs/sdd/fatia-24-banco-que-acorda.md`.

## 5. Desligar o Aiven (só depois de 7 dias sem problema)
No console do Aiven, **Power off** do `altas-horas-db`. Não apagar antes de conferir um backup restaurado do Neon.

## Voltar atrás
Se algo falhar: no Render, voltar `DB_URL`, `DB_USUARIO` e `DB_SENHA` para os valores do Aiven. No GitHub, voltar `DB_URL_BACKUP` e apagar a variável `BANCO_PROVEDOR` (o "Manter banco ligado" volta a rodar). O Aiven continua com os dados até o passo 5.
