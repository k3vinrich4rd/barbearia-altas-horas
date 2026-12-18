-- =============================================================================
-- Migração Flyway V21 · nomes dos serviços do catálogo (Fatia 25G-4, D241)
--
-- As telas finais (A04, B04, E06, F03) usam caixa de frase. A V8 e a V10 gravaram
-- outro texto. Esta migração só troca servico.nome dos seis ids oficiais, e só
-- quando o nome ainda é exatamente o oficial antigo: o que o admin já editou fica.
--
-- Não muda id, duração, preço, ativo, soma_com_outro nem descrição. "(tesoura)" e
-- "(química)" saem do nome: na home são anotação ao lado da duração, e o cadastro
-- (E06, F03) mostra o nome sem elas. O moderno continua sem somar (a V18 já ligou
-- isso pelo nome antigo). reserva_servico.nome fica congelado (V18): reserva,
-- cobrança e aviso antigos não são reescritos.
--
-- Se outro serviço já ocupa o nome novo, o índice servico_nome_uk (sem diferenciar
-- maiúsculas) recusaria o UPDATE. Esse oficial é pulado e a migração segue.
-- Rodar de novo não acha o nome antigo e não altera version nem atualizado_em.
-- A V8 e a V10 não são editadas. Nenhum dado pessoal.
-- =============================================================================

UPDATE servico AS s
SET nome = v.nome_novo,
    atualizado_em = now(),
    version = s.version + 1
FROM (VALUES
    ('6f1c2a8e-0000-4000-8000-000000000001'::uuid, 'Corte Clássico / Social',             'Corte clássico / social'),
    ('6f1c2a8e-0000-4000-8000-000000000002'::uuid, 'Corte Degradê / Fade / Navalhado',    'Degradê / fade / navalhado'),
    ('6f1c2a8e-0000-4000-8000-000000000003'::uuid, 'Corte Moderno / Visagismo (tesoura)', 'Moderno / visagismo'),
    ('6f1c2a8e-0000-4000-8000-000000000004'::uuid, 'Barba Completa / Desenhada',          'Barba completa / desenhada'),
    ('6f1c2a8e-0000-4000-8000-000000000005'::uuid, 'Acabamento (pezinho) / Sobrancelha',  'Acabamento / sobrancelha'),
    ('6f1c2a8e-0000-4000-8000-000000000006'::uuid, 'Descoloração / Platinado (química)',  'Descoloração / platinado')
) AS v(id, nome_antigo, nome_novo)
WHERE s.id = v.id
  AND s.nome = v.nome_antigo
  AND NOT EXISTS (
      SELECT 1 FROM servico o
      WHERE o.id <> s.id
        AND lower(o.nome) = lower(v.nome_novo)
  );
