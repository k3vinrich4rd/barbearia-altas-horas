-- =============================================================================
-- Migração Flyway V18 · Até 3 serviços por reserva e duração em horas cheias (Fatia 25E, D235, ADR 0016)
--
-- 1. reserva_servico: os serviços de cada reserva, na ordem pedida (1 a 3), CONGELADOS (nome, duração e preço como
--    estavam na hora de reservar), como o preco_centavos da reserva já era. O dono mudar o catálogo não reescreve
--    reserva nem cobrança. A reserva continua UMA linha com UM intervalo [inicio, inicio + soma): o EXCLUDE gist do
--    ADR 0003 não muda, e reserva.servico_id continua sendo o primeiro serviço (compatibilidade com quem lê a 1.14.x).
-- 2. Backfill: cada reserva que já existe ganha a linha 1 com o serviço dela. A duração é a que a reserva ocupa de fato
--    (fim - inicio) e o preço é o congelado na reserva; o nome é o do catálogo hoje (o único que se conhece).
-- 3. servico.soma_com_outro (padrão true): false = o serviço só entra sozinho. O "Moderno / visagismo" das telas E06 e
--    E07 nasce false, se existir pelo nome.
-- 4. Duração em horas cheias (D235, decisão 3): o serviço com duração fora de 60 ou 120 vai para o múltiplo de 60 mais
--    próximo, entre 60 e 120 (ex.: 30 → 60, 90 → 120, 150 → 120). Reservas antigas ficam como estão (a duração delas
--    está congelada no passo 2, feito ANTES deste). A tabela auditoria_admin exige um ator (usuario) e uma migração não
--    tem ator: a duração original de cada serviço ajustado fica em servico_duracao_antes_v18. A regra 60/120 é conferida na API
--    (ServicoRequest, 400 VALIDACAO_INVALIDA); o CHECK do banco continua de 5 a 480, que já cobre os dois valores.
-- =============================================================================

CREATE TABLE reserva_servico (
    reserva_id     uuid        NOT NULL REFERENCES reserva (id) ON DELETE CASCADE,
    ordem          smallint    NOT NULL,
    servico_id     uuid        NOT NULL REFERENCES servico (id),
    nome           varchar(80) NOT NULL,
    duracao_min    integer     NOT NULL,
    preco_centavos bigint      NOT NULL,
    CONSTRAINT reserva_servico_pk       PRIMARY KEY (reserva_id, ordem),
    CONSTRAINT reserva_servico_ordem_ck CHECK (ordem BETWEEN 1 AND 3),
    CONSTRAINT reserva_servico_dur_ck   CHECK (duracao_min > 0),
    CONSTRAINT reserva_servico_preco_ck CHECK (preco_centavos >= 0),
    CONSTRAINT reserva_servico_uk       UNIQUE (reserva_id, servico_id)
);
CREATE INDEX reserva_servico_servico_ix ON reserva_servico (servico_id);

COMMENT ON TABLE reserva_servico IS 'Serviços da reserva (1 a 3, na ordem pedida), congelados na hora de reservar (V18, D235)';

INSERT INTO reserva_servico (reserva_id, ordem, servico_id, nome, duracao_min, preco_centavos)
SELECT r.id, 1, r.servico_id, s.nome,
       GREATEST(1, (EXTRACT(EPOCH FROM (r.fim - r.inicio)) / 60)::integer),
       r.preco_centavos
FROM reserva r
JOIN servico s ON s.id = r.servico_id;

ALTER TABLE servico ADD COLUMN soma_com_outro boolean NOT NULL DEFAULT true;
COMMENT ON COLUMN servico.soma_com_outro IS 'false = só entra sozinho na reserva (422 SERVICO_NAO_SOMA numa lista de 2 ou 3; V18, D235)';

UPDATE servico
SET soma_com_outro = false, atualizado_em = now(), version = version + 1
WHERE translate(lower(nome), 'âáàãéêíóôõúç', 'aaaaeeiooouc') LIKE '%moderno%visagismo%';

-- Guarda a duração original de cada serviço que o passo 4 ajusta (só os alterados), para conferir ou desfazer à mão.
CREATE TABLE servico_duracao_antes_v18 (
    servico_id  uuid        NOT NULL PRIMARY KEY REFERENCES servico (id),
    duracao_min integer     NOT NULL,
    ajustado_em timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE servico_duracao_antes_v18 IS 'Duração de cada serviço antes do ajuste para 60/120 da V18 (D235); só os alterados';

INSERT INTO servico_duracao_antes_v18 (servico_id, duracao_min, ajustado_em)
SELECT id, duracao_min, now() FROM servico WHERE duracao_min NOT IN (60, 120);

UPDATE servico
SET duracao_min = LEAST(120, GREATEST(60, (round(duracao_min / 60.0) * 60)::integer)),
    atualizado_em = now(), version = version + 1
WHERE duracao_min NOT IN (60, 120);

-- Contagem de atendimentos do cliente no painel (PainelDaAgenda): reservas pagas anteriores do mesmo cliente.
CREATE INDEX IF NOT EXISTS reserva_cliente_status_inicio_ix ON reserva (cliente_id, status, inicio);
