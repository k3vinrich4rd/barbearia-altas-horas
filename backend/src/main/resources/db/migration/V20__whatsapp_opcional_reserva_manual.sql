-- =============================================================================
-- Migração Flyway V20 · WhatsApp opcional na reserva manual (Fatia 25G-3, D240)
--
-- O contrato 1.15.0 já aceita whatsappCliente em POST /admin/agendamentos (telas E13 e F07).
-- A coluna guarda só os dígitos. Nula: reserva antiga e pedido sem número ficam sem WhatsApp.
-- Só existe na origem MANUAL (o mesmo CHECK de nome e observação). A retenção zera junto com eles.
--
-- Rollback do app anterior: a coluna é nula e não tem DEFAULT obrigatório. Um INSERT que não a
-- conhece continua válido e o valor fica nulo. A V7 não é editada.
-- =============================================================================

ALTER TABLE reserva
    ADD COLUMN whatsapp_cliente varchar(13),
    ADD CONSTRAINT reserva_whatsapp_cliente_ck CHECK (whatsapp_cliente IS NULL OR whatsapp_cliente ~ '^[0-9]{10,13}$');

COMMENT ON COLUMN reserva.whatsapp_cliente IS
    'WhatsApp opcional de quem a barbearia marcou na reserva manual (só dígitos). Dado pessoal, zerado na retenção (V20, D240).';

ALTER TABLE reserva DROP CONSTRAINT reserva_contato_manual_ck;
ALTER TABLE reserva ADD CONSTRAINT reserva_contato_manual_ck CHECK (
    origem = 'MANUAL' OR (nome_cliente IS NULL AND observacao IS NULL AND whatsapp_cliente IS NULL)
);

-- A retenção procura também quem só tem o número (sem nome nem observação).
DROP INDEX reserva_manual_retencao_ix;
CREATE INDEX reserva_manual_retencao_ix ON reserva (fim)
    WHERE origem = 'MANUAL' AND (nome_cliente IS NOT NULL OR observacao IS NOT NULL OR whatsapp_cliente IS NOT NULL);
