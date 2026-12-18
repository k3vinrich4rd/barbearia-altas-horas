package io.github.k3vinrich4rd.altashoras.banco;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Fatia 25G-1 (D238): a V19 partindo da V18 num PostgreSQL só deste teste. Cada reserva antiga ganha um código curto
 * único, e a coluna fica obrigatória, com default, para o app anterior ainda inserir.
 */
class V19MigracaoIT {

    private static final OffsetDateTime INICIO = OffsetDateTime.of(2026, 12, 1, 13, 0, 0, 0, ZoneOffset.UTC);
    private static final Pattern FORMATO = Pattern.compile("^[0-9A-HJKMNP-TV-Z]{3}-[0-9A-HJKMNP-TV-Z]{3}$");

    @Test
    @DisplayName("A219: V19 preenche o código curto das reservas antigas, único e no formato, com NOT NULL, CHECK, UNIQUE e DEFAULT")
    void v19PartindoDaV18() {
        try (PostgreSQLContainer banco = new PostgreSQLContainer("postgres:18-alpine")) {
            banco.start();
            DriverManagerDataSource dados = new DriverManagerDataSource(banco.getJdbcUrl(), banco.getUsername(),
                    banco.getPassword());
            Flyway.configure().dataSource(dados).locations("classpath:db/migration").target("18").load().migrate();
            JdbcTemplate velho = new JdbcTemplate(dados);

            UUID barbeiro = ReservaSql.novoBarbeiro(velho);
            UUID servico = ReservaSql.novoServico(velho);
            Object[] primeira = ReservaSql.parametros(barbeiro, servico, INICIO, "CONFIRMADO");
            Object[] segunda = ReservaSql.parametros(barbeiro, servico, INICIO.plusHours(2), "CONFIRMADO");
            velho.update(ReservaSql.INSERIR, primeira);
            velho.update(ReservaSql.INSERIR, segunda);
            UUID idA = (UUID) primeira[0];
            UUID idB = (UUID) segunda[0];

            Flyway.configure().dataSource(dados).locations("classpath:db/migration").target("19").load().migrate();

            String codigoA = codigo(velho, idA);
            String codigoB = codigo(velho, idB);
            assertThat(codigoA).matches(FORMATO);
            assertThat(codigoB).matches(FORMATO).isNotEqualTo(codigoA);
            assertThat(velho.queryForObject(
                    "SELECT is_nullable FROM information_schema.columns WHERE table_name = 'reserva' AND column_name = 'codigo_curto'",
                    String.class)).isEqualTo("NO");
            assertThat(velho.queryForObject(
                    "SELECT column_default FROM information_schema.columns WHERE table_name = 'reserva' AND column_name = 'codigo_curto'",
                    String.class)).contains("gerar_codigo_curto_reserva");

            Object[] terceira = ReservaSql.parametros(barbeiro, servico, INICIO.plusHours(4), "CONFIRMADO");
            velho.update(ReservaSql.INSERIR, terceira);
            String codigoC = codigo(velho, (UUID) terceira[0]);
            assertThat(List.of(codigoA, codigoB, codigoC)).allMatch(c -> FORMATO.matcher(c).matches()).doesNotHaveDuplicates();

            assertThatThrownBy(() -> velho.update("UPDATE reserva SET codigo_curto = ? WHERE id = ?", codigoA, idB))
                    .isInstanceOf(DataIntegrityViolationException.class);
            assertThatThrownBy(() -> velho.update("UPDATE reserva SET codigo_curto = 'I0O-LU1' WHERE id = ?", idA))
                    .isInstanceOf(DataIntegrityViolationException.class);
            assertThat(codigo(velho, idA)).isEqualTo(codigoA);
        }
    }

    private static String codigo(JdbcTemplate jdbc, UUID id) {
        return jdbc.queryForObject("SELECT codigo_curto FROM reserva WHERE id = ?", String.class, id);
    }
}
