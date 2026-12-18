package io.github.k3vinrich4rd.altashoras.banco;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Fatia 25G-3 (D240): a V20 partindo da V19 num PostgreSQL só deste teste. A coluna nasce nula, só aceita dígitos e só
 * na reserva manual. O app anterior continua inserindo sem conhecê-la.
 */
class V20MigracaoIT {

    private static final OffsetDateTime INICIO = OffsetDateTime.of(2026, 12, 1, 15, 0, 0, 0, ZoneOffset.UTC);

    @Test
    @DisplayName("A233: V20 deixa whatsapp_cliente nulo nas reservas antigas, só dígitos e só na MANUAL, e o índice da retenção inclui a coluna")
    void v20PartindoDaV19() {
        try (PostgreSQLContainer banco = new PostgreSQLContainer("postgres:18-alpine")) {
            banco.start();
            DriverManagerDataSource dados = new DriverManagerDataSource(banco.getJdbcUrl(), banco.getUsername(),
                    banco.getPassword());
            Flyway.configure().dataSource(dados).locations("classpath:db/migration").target("19").load().migrate();
            JdbcTemplate velho = new JdbcTemplate(dados);

            UUID barbeiro = ReservaSql.novoBarbeiro(velho);
            UUID servico = ReservaSql.novoServico(velho);
            Object[] antiga = ReservaSql.parametros(barbeiro, servico, INICIO, "CONFIRMADO");
            velho.update(ReservaSql.INSERIR, antiga);
            UUID idAntiga = (UUID) antiga[0];

            Flyway.configure().dataSource(dados).locations("classpath:db/migration").target("20").load().migrate();

            assertThat(velho.queryForObject(
                    "SELECT is_nullable FROM information_schema.columns WHERE table_name = 'reserva' AND column_name = 'whatsapp_cliente'",
                    String.class)).isEqualTo("YES");
            assertThat(velho.queryForObject("SELECT whatsapp_cliente FROM reserva WHERE id = ?", String.class, idAntiga)).isNull();

            Object[] semColuna = ReservaSql.parametros(barbeiro, servico, INICIO.plusHours(2), "CONFIRMADO");
            velho.update(ReservaSql.INSERIR, semColuna);
            assertThat(velho.queryForObject("SELECT whatsapp_cliente FROM reserva WHERE id = ?", String.class, semColuna[0]))
                    .isNull();

            UUID manual = UUID.randomUUID();
            velho.update("""
                    INSERT INTO reserva (id, barbeiro_id, servico_id, origem, inicio, fim, fim_ocupacao, status, preco_centavos)
                    VALUES (?, ?, ?, 'MANUAL', ?, ?, ?, 'CONFIRMADO', 5500)
                    """, manual, barbeiro, servico, INICIO.plusHours(4), INICIO.plusHours(4).plusMinutes(30),
                    INICIO.plusHours(4).plusMinutes(30));
            velho.update("UPDATE reserva SET whatsapp_cliente = '11900000002' WHERE id = ?", manual);
            velho.update("UPDATE reserva SET whatsapp_cliente = '5511900000002' WHERE id = ?", manual);
            assertThat(velho.queryForObject("SELECT whatsapp_cliente FROM reserva WHERE id = ?", String.class, manual))
                    .isEqualTo("5511900000002");

            for (String invalido : new String[] {"119000000", "11-90000-0002", "abc1234567"}) {
                assertThatThrownBy(() -> velho.update("UPDATE reserva SET whatsapp_cliente = ? WHERE id = ?", invalido, manual))
                        .as(invalido).isInstanceOf(DataIntegrityViolationException.class)
                        .hasMessageContaining("reserva_whatsapp_cliente_ck");
            }
            assertThatThrownBy(() -> velho.update("UPDATE reserva SET whatsapp_cliente = '11900000002' WHERE id = ?", idAntiga))
                    .isInstanceOf(DataIntegrityViolationException.class)
                    .hasMessageContaining("reserva_contato_manual_ck");
            assertThat(velho.queryForObject("SELECT whatsapp_cliente FROM reserva WHERE id = ?", String.class, manual))
                    .isEqualTo("5511900000002");

            String indice = velho.queryForObject("SELECT indexdef FROM pg_indexes WHERE indexname = 'reserva_manual_retencao_ix'",
                    String.class);
            assertThat(indice).contains("whatsapp_cliente").contains("nome_cliente").contains("observacao");
        }
    }
}
