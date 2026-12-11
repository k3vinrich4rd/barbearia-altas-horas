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
    @DisplayName("A31 e A34 (V18): backfill de reserva_servico pela duração ocupada, soma_com_outro (qualquer grafia) do Moderno / visagismo e durações levadas a 60 ou 120 com a original guardada, sem mexer na reserva antiga")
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
            UUID jaEraHora = UUID.randomUUID();
            velho.update("INSERT INTO servico (id, nome, duracao_min, preco_centavos) VALUES (?, 'Barba', 60, 3000)",
                    jaEraHora);
            // Outra grafia (caixa alta e acento no "í"): o UPDATE do soma_com_outro também precisa pegar.
            UUID visagismo = UUID.randomUUID();
            velho.update("INSERT INTO servico (id, nome, duracao_min, preco_centavos) VALUES (?, 'CORTE MODERNO / VISAGÍSMO', 60, 6000)",
                    visagismo);
            UUID reserva = UUID.randomUUID();
            velho.update("""
                    INSERT INTO reserva (id, barbeiro_id, servico_id, origem, inicio, fim, fim_ocupacao, status, preco_centavos)
                    VALUES (?, ?, ?, 'MANUAL', ?, ?, ?, 'CONFIRMADO', 1400)
                    """, reserva, barbeiro, meiaHora, INICIO, INICIO.plusMinutes(45), INICIO.plusMinutes(45));

            Flyway.configure().dataSource(dados).locations("classpath:db/migration").target("18").load().migrate();

            Map<String, Object> linha = velho.queryForMap(
                    "SELECT ordem, servico_id, nome, duracao_min, preco_centavos FROM reserva_servico WHERE reserva_id = ?",
                    reserva);
            assertThat(linha).containsEntry("ordem", 1).containsEntry("servico_id", meiaHora)
                    .containsEntry("nome", "Pezinho").containsEntry("duracao_min", 45)
                    .containsEntry("preco_centavos", 1400L);
            assertThat(velho.queryForObject("SELECT count(*) FROM reserva_servico", Long.class))
                    .isEqualTo(velho.queryForObject("SELECT count(*) FROM reserva", Long.class));
            // A duração da linha é a que a reserva ocupa (45 min), não a do catálogo (30). A reserva antiga fica como estava.
            assertThat(velho.queryForObject("SELECT fim FROM reserva WHERE id = ?", OffsetDateTime.class, reserva)
                    .toInstant()).isEqualTo(INICIO.plusMinutes(45).toInstant());

            assertThat(velho.queryForObject("SELECT duracao_min FROM servico WHERE id = ?", Integer.class, meiaHora))
                    .isEqualTo(60);
            assertThat(velho.queryForObject("SELECT duracao_min FROM servico WHERE id = ?", Integer.class, horaEMeia))
                    .isEqualTo(120);
            assertThat(velho.queryForObject("SELECT duracao_min FROM servico WHERE id = ?", Integer.class, tresHoras))
                    .isEqualTo(120);
            assertThat(velho.queryForList("SELECT DISTINCT duracao_min FROM servico", Integer.class))
                    .allMatch(d -> d == 60 || d == 120);

            // A duração original fica guardada, só para os serviços que a V18 alterou.
            Map<UUID, Integer> antes = new java.util.HashMap<>();
            velho.query("SELECT servico_id, duracao_min, ajustado_em FROM servico_duracao_antes_v18", rs -> {
                assertThat(rs.getObject("ajustado_em")).isNotNull();
                antes.put(rs.getObject("servico_id", UUID.class), rs.getInt("duracao_min"));
            });
            assertThat(antes).containsEntry(meiaHora, 30).containsEntry(horaEMeia, 90).containsEntry(tresHoras, 180)
                    .doesNotContainKey(jaEraHora).doesNotContainKey(visagismo);
            assertThat(antes.values()).noneMatch(d -> d == 60 || d == 120);

            List<Map<String, Object>> somam = velho.queryForList("SELECT nome, soma_com_outro FROM servico ORDER BY nome");
            assertThat(velho.queryForObject("SELECT soma_com_outro FROM servico WHERE id = ?", Boolean.class, visagismo))
                    .isFalse();
            assertThat(somam).filteredOn(s -> ((String) s.get("nome")).toLowerCase().startsWith("corte moderno"))
                    .hasSizeGreaterThanOrEqualTo(2).allMatch(s -> Boolean.FALSE.equals(s.get("soma_com_outro")));
            assertThat(somam).filteredOn(s -> !((String) s.get("nome")).toLowerCase().startsWith("corte moderno"))
                    .isNotEmpty().allMatch(s -> Boolean.TRUE.equals(s.get("soma_com_outro")));
        }
    }
}
