-- =============================================================================
-- Migração Flyway V17 · Horários em hora cheia e limite de datas para marcar (Fatia 18, D222)
--
-- 1. granularidade_min = 60: todo serviço dura 60 min, então quem marca às 9h libera a cadeira às 10h e 9h30 só cria
--    buraco. A granularidade continua configurável pelo painel (D15); 60 passa a ser o valor da barbearia.
-- 2. horizonte_dias volta a valer (revoga em parte a D197; a antecedência mínima continua sem uso): padrão de 365 dias,
--    de 7 a 730. O CHECK da V7 aceitava de 1 a 365, então é trocado. As reservas que já existem não são mexidas.
-- A regra é da barbearia e o pedido do dono vale para a linha única (id = 1).
-- A versão sobe para a tela do painel que estava aberta receber 409 e recarregar (a regra de qualquer alteração).
-- =============================================================================

ALTER TABLE configuracao_agenda DROP CONSTRAINT configuracao_agenda_valores_ck;
ALTER TABLE configuracao_agenda ADD CONSTRAINT configuracao_agenda_valores_ck CHECK (
    antecedencia_minima_min >= 0
    AND intervalo_entre_atendimentos_min BETWEEN 0 AND 120
    AND granularidade_min IN (5, 10, 15, 20, 30, 60)
    AND horizonte_dias BETWEEN 7 AND 730
    AND expiracao_pagamento_min BETWEEN 3 AND 60
);

ALTER TABLE configuracao_agenda ALTER COLUMN horizonte_dias SET DEFAULT 365;
COMMENT ON COLUMN configuracao_agenda.horizonte_dias IS 'Até quantos dias à frente dá para marcar (7 a 730); volta a valer na V17 (D222, revoga em parte a D197)';

UPDATE configuracao_agenda
SET granularidade_min = 60, horizonte_dias = 365, atualizado_em = now(), version = version + 1
WHERE id = 1;
