-- =============================================================================
-- Migração Flyway V19 · Código curto da reserva (Fatia 25G-1, D238, contrato 1.16.0)
--
-- codigo_curto é a referência humana da confirmação (telas C09 e D06, "K7Q-29M"): 3 caracteres, hífen, 3 caracteres,
-- alfabeto sem I, L, O e U (o mesmo de CodigoCurto no Java). Não é segredo e não autentica.
--
-- Rollback do app anterior: a coluna tem DEFAULT, então um INSERT que não a conhece continua válido. O código novo
-- sempre grava o valor. NOT NULL só depois do backfill. A unique reserva_codigo_curto_uk é o que decide a colisão.
-- =============================================================================

ALTER TABLE reserva ADD COLUMN codigo_curto varchar(7);

COMMENT ON COLUMN reserva.codigo_curto IS
    'Referência humana da reserva (XXX-XXX, sem I/L/O/U). Única e imutável. Não autentica (V19, D238).';

CREATE FUNCTION gerar_codigo_curto_reserva() RETURNS varchar(7)
LANGUAGE plpgsql VOLATILE AS $$
DECLARE
    alfabeto constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
    codigo varchar(7);
    i int;
    n int;
    tentativa int;
BEGIN
    n := length(alfabeto);
    FOR tentativa IN 1..20 LOOP
        codigo := '';
        FOR i IN 1..3 LOOP
            codigo := codigo || substr(alfabeto, 1 + floor(random() * n)::int, 1);
        END LOOP;
        codigo := codigo || '-';
        FOR i IN 1..3 LOOP
            codigo := codigo || substr(alfabeto, 1 + floor(random() * n)::int, 1);
        END LOOP;
        IF NOT EXISTS (SELECT 1 FROM reserva WHERE codigo_curto = codigo) THEN
            RETURN codigo;
        END IF;
    END LOOP;
    RAISE EXCEPTION 'nao foi possivel gerar codigo curto unico';
END;
$$;

COMMENT ON FUNCTION gerar_codigo_curto_reserva() IS
    'Código curto único para reserva.codigo_curto (V19, D238). O app novo gera o seu; o DEFAULT cobre o rollback.';

-- Uma linha por vez: o NOT EXISTS da função enxerga os códigos já gravados nesta transação.
DO $$
DECLARE
    rid uuid;
BEGIN
    FOR rid IN SELECT id FROM reserva WHERE codigo_curto IS NULL ORDER BY id LOOP
        UPDATE reserva SET codigo_curto = gerar_codigo_curto_reserva() WHERE id = rid;
    END LOOP;
END $$;

ALTER TABLE reserva ALTER COLUMN codigo_curto SET DEFAULT gerar_codigo_curto_reserva();
ALTER TABLE reserva ALTER COLUMN codigo_curto SET NOT NULL;

ALTER TABLE reserva ADD CONSTRAINT reserva_codigo_curto_ck
    CHECK (codigo_curto ~ '^[0-9A-HJKMNP-TV-Z]{3}-[0-9A-HJKMNP-TV-Z]{3}$');

ALTER TABLE reserva ADD CONSTRAINT reserva_codigo_curto_uk UNIQUE (codigo_curto);
