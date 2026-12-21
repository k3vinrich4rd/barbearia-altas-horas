-- =============================================================================
-- Migração Flyway V22 · combos, categorias, grupos exclusivos e catálogo de 17 serviços (Fatia 27, D245)
--
-- Pedido do dono (Kevin): todo serviço pode somar com outro, desde que a soma faça sentido. Quem descolore também
-- corta, faz a barba e a sobrancelha. O Eduardo é especialista em corte, penteado e barba. Por isso:
--
-- 1. servico.categorias (lista com 1 a 3 de CABELO, BARBA e TRATAMENTOS, padrão {CABELO}): só navegação, as abas do site.
--    Um serviço pode estar em mais de uma aba (Acabamento / sobrancelha: Cabelo e Barba).
-- 2. servico.grupo_exclusivo (CORTE, BARBA ou nulo): regra de sentido. No máximo UM serviço de cada grupo exclusivo por
--    horário (um corte; um serviço de barba principal). O resto soma livremente. Os cortes são CORTE; Barba completa,
--    Barboterapia e Contorno de barba são BARBA.
-- 3. O "Moderno / visagismo" (id ...03) passa a somar (soma_com_outro = true). A coluna soma_com_outro continua
--    existindo: o dono ainda pode marcar um serviço que só entra sozinho.
-- 4. reserva_servico.ordem passa de 1..3 para 1..4 (limite de 4 serviços por reserva = 4 horas seguidas).
-- 5. 16 serviços novos (60 min, ativos, somam), nomes e preços iniciais que o Eduardo muda no painel. Catálogo: 22.
-- 6. Preços novos dos que já existiam, SÓ onde o preço ainda é exatamente o antigo (o que o dono mudou fica):
--    Barba completa R$ 30 -> R$ 40 e Acabamento / sobrancelha R$ 20 -> R$ 40.
-- 7. Expediente até as 22h (R6): o fim de jornada que está EXATAMENTE em 20:00 passa para 22:00 (terça a sábado fica
--    07h-12h e 13h-22h; o último horário começa às 21:00, porque o serviço dura 60 min). A jornada que o Eduardo
--    configurou de outro jeito pelo painel não é tocada.
--
-- Não destrutiva e idempotente: ADD COLUMN IF NOT EXISTS, UPDATE só do que ainda não está certo e INSERT com
-- ON CONFLICT DO NOTHING (pega o id fixo e o nome único sem diferenciar maiúsculas: serviço que o dono já criou com o
-- mesmo nome não é sobrescrito nem duplicado). Nenhuma reserva é tocada. Nenhum dado pessoal.
-- =============================================================================

ALTER TABLE servico ADD COLUMN IF NOT EXISTS categorias varchar(12)[] NOT NULL DEFAULT ARRAY['CABELO']::varchar[];
ALTER TABLE servico ADD COLUMN IF NOT EXISTS grupo_exclusivo varchar(8);
ALTER TABLE servico DROP CONSTRAINT IF EXISTS servico_categorias_ck;
ALTER TABLE servico ADD CONSTRAINT servico_categorias_ck CHECK (
    cardinality(categorias) >= 1 AND categorias <@ ARRAY['CABELO', 'BARBA', 'TRATAMENTOS']::varchar[]);
ALTER TABLE servico DROP CONSTRAINT IF EXISTS servico_grupo_exclusivo_ck;
ALTER TABLE servico ADD CONSTRAINT servico_grupo_exclusivo_ck CHECK (grupo_exclusivo IS NULL OR grupo_exclusivo IN ('CORTE', 'BARBA'));
COMMENT ON COLUMN servico.categorias IS 'Abas do site em que o serviço aparece (1 ou mais de CABELO, BARBA, TRATAMENTOS; V22, D245)';
COMMENT ON COLUMN servico.grupo_exclusivo IS 'CORTE ou BARBA = no máximo um de cada por reserva (422 SERVICOS_INCOMPATIVEIS); nulo soma com tudo (V22, D245)';

-- categorias e grupo dos 6 oficiais (só onde ainda não foram marcados)
UPDATE servico AS s
SET categorias = v.categorias, grupo_exclusivo = v.grupo, atualizado_em = now(), version = s.version + 1
FROM (VALUES
    ('6f1c2a8e-0000-4000-8000-000000000001'::uuid, ARRAY['CABELO']::varchar[],           'CORTE'),
    ('6f1c2a8e-0000-4000-8000-000000000002'::uuid, ARRAY['CABELO']::varchar[],           'CORTE'),
    ('6f1c2a8e-0000-4000-8000-000000000003'::uuid, ARRAY['CABELO']::varchar[],           'CORTE'),
    ('6f1c2a8e-0000-4000-8000-000000000004'::uuid, ARRAY['BARBA']::varchar[],            'BARBA'),
    ('6f1c2a8e-0000-4000-8000-000000000005'::uuid, ARRAY['CABELO', 'BARBA']::varchar[],  NULL),
    ('6f1c2a8e-0000-4000-8000-000000000006'::uuid, ARRAY['TRATAMENTOS']::varchar[],      NULL)
) AS v(id, categorias, grupo)
WHERE s.id = v.id
  AND (s.categorias IS DISTINCT FROM v.categorias OR s.grupo_exclusivo IS DISTINCT FROM v.grupo);

UPDATE servico
SET soma_com_outro = true, atualizado_em = now(), version = version + 1
WHERE id = '6f1c2a8e-0000-4000-8000-000000000003'
  AND soma_com_outro = false;

UPDATE servico
SET preco_centavos = 4000, atualizado_em = now(), version = version + 1
WHERE id = '6f1c2a8e-0000-4000-8000-000000000004' AND preco_centavos = 3000;

UPDATE servico
SET preco_centavos = 4000, atualizado_em = now(), version = version + 1
WHERE id = '6f1c2a8e-0000-4000-8000-000000000005' AND preco_centavos = 2000;

ALTER TABLE reserva_servico DROP CONSTRAINT IF EXISTS reserva_servico_ordem_ck;
ALTER TABLE reserva_servico ADD CONSTRAINT reserva_servico_ordem_ck CHECK (ordem BETWEEN 1 AND 4);

INSERT INTO servico (id, nome, duracao_min, preco_centavos, categorias, grupo_exclusivo) VALUES
    ('6f1c2a8e-0000-4000-8000-000000000007', 'Corte infantil (até 12 anos)',             60,  4000, ARRAY['CABELO']::varchar[],      'CORTE'),
    ('6f1c2a8e-0000-4000-8000-000000000008', 'Penteado / finalização',                   60,  3500, ARRAY['CABELO']::varchar[],      NULL),
    ('6f1c2a8e-0000-4000-8000-000000000009', 'Lavagem e massagem capilar',               60,  3000, ARRAY['CABELO']::varchar[],      NULL),
    ('6f1c2a8e-0000-4000-8000-000000000010', 'Barboterapia (toalha quente)',             60,  6000, ARRAY['BARBA']::varchar[],       'BARBA'),
    ('6f1c2a8e-0000-4000-8000-000000000011', 'Contorno de barba',                        60,  3000, ARRAY['BARBA']::varchar[],       'BARBA'),
    ('6f1c2a8e-0000-4000-8000-000000000012', 'Pigmentação de barba',                     60,  5000, ARRAY['BARBA']::varchar[],       NULL),
    ('6f1c2a8e-0000-4000-8000-000000000013', 'Hidratação de barba',                      60,  4000, ARRAY['BARBA']::varchar[],       NULL),
    ('6f1c2a8e-0000-4000-8000-000000000014', 'Hidratação capilar',                       60,  4500, ARRAY['TRATAMENTOS']::varchar[], NULL),
    ('6f1c2a8e-0000-4000-8000-000000000015', 'Pigmentação de cabelo',                    60,  5000, ARRAY['TRATAMENTOS']::varchar[], NULL),
    ('6f1c2a8e-0000-4000-8000-000000000016', 'Luzes / reflexo',                          60, 10000, ARRAY['TRATAMENTOS']::varchar[], NULL),
    ('6f1c2a8e-0000-4000-8000-000000000017', 'Selagem / relaxamento',                    60,  9000, ARRAY['TRATAMENTOS']::varchar[], NULL),
    ('6f1c2a8e-0000-4000-8000-000000000018', 'Corte na máquina',                         60,  4000, ARRAY['CABELO']::varchar[],      'CORTE'),
    ('6f1c2a8e-0000-4000-8000-000000000019', 'Corte na tesoura',                         60,  6000, ARRAY['CABELO']::varchar[],      'CORTE'),
    ('6f1c2a8e-0000-4000-8000-000000000020', 'Cabeça raspada na navalha',                60,  4500, ARRAY['CABELO']::varchar[],      'CORTE'),
    ('6f1c2a8e-0000-4000-8000-000000000021', 'Desenho / risco no cabelo',                60,  2000, ARRAY['CABELO']::varchar[],      NULL),
    ('6f1c2a8e-0000-4000-8000-000000000022', 'Penteado para evento (noivo, formatura)',  60,  6000, ARRAY['CABELO']::varchar[],      NULL)
ON CONFLICT DO NOTHING;

UPDATE jornada
SET hora_fim = time '22:00'
WHERE hora_fim = time '20:00';
