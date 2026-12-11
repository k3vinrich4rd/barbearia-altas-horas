package io.github.k3vinrich4rd.altashoras.banco;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Fatia 25E (D235, ADR 0016): a V18 partindo da V17 num PostgreSQL só deste teste. Cada reserva antiga ganha a linha 1
 * em reserva_servico com o serviço dela (duração que ocupa, preço congelado), o "Moderno / visagismo" deixa de somar e a
 * duração fora de 60/120 vai para o múltiplo de 60 mais próximo, de 60 a 120. A reserva continua uma linha só.
 */
class V18MigracaoIT {

    private static final OffsetDateTime INICIO = OffsetDateTime.of(2026, 12, 1, 13, 0, 0, 0, ZoneOffset.UTC);

    @Test
    @DisplayName("A31 e A34 (V18): backfill de reserva_servico, soma_com_outro do Moderno / visagismo e durações levadas a 60 ou 120, sem mexer na reserva antiga")
    void v18PartindoDaV17() {
        try (PostgreSQLContainer banco = new PostgreSQLContainer("postgres:18-alpine")) {
            banco.start();
            DriverManagerDataSource dados = new DriverManagerDataSource(banco.getJdbcUrl(), banco.getUsername(),
                    banco.getPassword());
            Flyway.configure().dataSource(dados).locations("classpath:db/migration").target("17").load().migrate();
            JdbcTemplate velho = new JdbcTemplate(dados);

            UUID barbeiro = ReservaSql.novoBarbeiro(velho);
            UUID meiaHora = UUID.randomUUID();
            UUID horaEMeia = UUID.randomUUID();
            UUID tresHoras = UUID.randomUUID();
            velho.update("INSERT INTO servico (id, nome, duracao_min, preco_centavos) VALUES (?, 'Pezinho', 30, 1500)",
                    meiaHora);
            velho.update("INSERT INTO servico (id, nome, duracao_min, preco_centavos) VALUES (?, 'Química', 90, 9000)",
                    horaEMeia);
            velho.update("INSERT INTO servico (id, nome, duracao_min, preco_centavos) VALUES (?, 'Dia de noivo', 180, 20000)",
                    tresHoras);
            UUID reserva = UUID.randomUUID();
            velho.update("""
                    INSERT INTO reserva (id, barbeiro_id, servico_id, origem, inicio, fim, fim_ocupacao, status, preco_centavos)
                    VALUES (?, ?, ?, 'MANUAL', ?, ?, ?, 'CONFIRMADO', 1400)
                    """, reserva, barbeiro, meiaHora, INICIO, INICIO.plusMinutes(30), INICIO.plusMinutes(30));

            Flyway.configure().dataSource(dados).locations("classpath:db/migration").target("18").load().migrate();

            Map<String, Object> linha = velho.queryForMap(
                    "SELECT ordem, servico_id, nome, duracao_min, preco_centavos FROM reserva_servico WHERE reserva_id = ?",
                    reserva);
            assertThat(linha).containsEntry("ordem", 1).containsEntry("servico_id", meiaHora)
                    .containsEntry("nome", "Pezinho").containsEntry("duracao_min", 30)
                    .containsEntry("preco_centavos", 1400L);
            assertThat(velho.queryForObject("SELECT count(*) FROM reserva_servico", Long.class))
                    .isEqualTo(velho.queryForObject("SELECT count(*) FROM reserva", Long.class));
            // A reserva antiga fica como estava (30 min, R$ 14), mesmo com o serviço passando a 60 min.
            assertThat(velho.queryForObject("SELECT fim FROM reserva WHERE id = ?", OffsetDateTime.class, reserva)
                    .toInstant()).isEqualTo(INICIO.plusMinutes(30).toInstant());

            assertThat(velho.queryForObject("SELECT duracao_min FROM servico WHERE id = ?", Integer.class, meiaHora))
                    .isEqualTo(60);
            assertThat(velho.queryForObject("SELECT duracao_min FROM servico WHERE id = ?", Integer.class, horaEMeia))
                    .isEqualTo(120);
            assertThat(velho.queryForObject("SELECT duracao_min FROM servico WHERE id = ?", Integer.class, tresHoras))
                    .isEqualTo(120);
            assertThat(velho.queryForList("SELECT DISTINCT duracao_min FROM servico", Integer.class))
                    .allMatch(d -> d == 60 || d == 120);

            List<Map<String, Object>> somam = velho.queryForList("SELECT nome, soma_com_outro FROM servico ORDER BY nome");
            assertThat(somam).filteredOn(s -> ((String) s.get("nome")).startsWith("Corte Moderno"))
                    .singleElement().extracting(s -> s.get("soma_com_outro")).isEqualTo(false);
            assertThat(somam).filteredOn(s -> !((String) s.get("nome")).startsWith("Corte Moderno"))
                    .isNotEmpty().allMatch(s -> Boolean.TRUE.equals(s.get("soma_com_outro")));
        }
    }
}
