-- =============================================================================
-- Seed do perfil dev (só entra com spring.flyway.locations incluindo db/dev).
-- NUNCA em prod. Catálogo, jornada e barbeiro reais da Barbearia Altas Horas
-- (16/11/2026, D36 e D37); nomes das telas finais desde a V21 (D241). Nenhum
-- dado pessoal de cliente.
-- Repetível (R__): roda de novo quando este arquivo muda; ON CONFLICT mantém
-- o que o admin já alterou no painel (nome, preço, ativo), exceto a duração:
-- todos os serviços duram 60 min desde 18/11/2026 (D38) e o upsert corrige
-- bancos dev que ainda tinham 30.
-- =============================================================================

INSERT INTO barbeiro (id, nome_exibicao)
VALUES ('b0000000-0000-4000-8000-000000000001', 'Eduardo Candido')
ON CONFLICT (id) DO NOTHING;

INSERT INTO servico (id, nome, duracao_min, preco_centavos) VALUES
    ('6f1c2a8e-0000-4000-8000-000000000001', 'Corte clássico / social',       60, 4500),
    ('6f1c2a8e-0000-4000-8000-000000000002', 'Degradê / fade / navalhado',    60, 5500),
    ('6f1c2a8e-0000-4000-8000-000000000003', 'Moderno / visagismo',           60, 6000),
    ('6f1c2a8e-0000-4000-8000-000000000004', 'Barba completa / desenhada',    60, 3000),
    ('6f1c2a8e-0000-4000-8000-000000000005', 'Acabamento / sobrancelha',      60, 2000),
    ('6f1c2a8e-0000-4000-8000-000000000006', 'Descoloração / platinado',      60, 8000)
ON CONFLICT (id) DO UPDATE
    SET duracao_min = EXCLUDED.duracao_min,
        version = servico.version + 1,
        atualizado_em = now()
    WHERE servico.duracao_min <> EXCLUDED.duracao_min;

-- Terça (2) a sábado (6), ISO-8601. Dois intervalos por dia: o buraco das
-- 12h00 às 13h00 é o almoço, editável pelo admin como qualquer intervalo.
INSERT INTO jornada (id, barbeiro_id, dia_semana, hora_inicio, hora_fim)
SELECT ('a1000000-0000-4000-8000-0000000000' || lpad((dia * 10 + turno)::text, 2, '0'))::uuid,
       'b0000000-0000-4000-8000-000000000001',
       dia,
       CASE turno WHEN 1 THEN time '07:00' ELSE time '13:00' END,
       CASE turno WHEN 1 THEN time '12:00' ELSE time '22:00' END
FROM generate_series(2, 6) AS dia, generate_series(1, 2) AS turno
ON CONFLICT (id) DO NOTHING;
