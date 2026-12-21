package io.github.k3vinrich4rd.altashoras.banco;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Fatia 27 (D245): a V22 partindo da V21 num PostgreSQL só deste teste. Liga o Moderno, cria o grupo do serviço, insere
 * os 7 serviços novos de forma idempotente e leva o fim da jornada de 20:00 para 22:00 sem tocar no que o Eduardo mudou.
 */
class V22MigracaoIT {

    private static final String BARBEIRO = "b0000000-0000-4000-8000-000000000001";
    private static final String V22 = "db/migration/V22__combos_e_novos_servicos.sql";

    private static UUID id(int n) {
        return UUID.fromString("6f1c2a8e-0000-4000-8000-%012d".formatted(n));
    }

    @Test
    @DisplayName("A279: V22 liga o Moderno / visagismo (soma_com_outro = true) e os outros serviços oficiais seguem somando")
    void moderno() {
        try (PostgreSQLContainer banco = new PostgreSQLContainer("postgres:18-alpine")) {
            banco.start();
            JdbcTemplate jdbc = migrarAte(banco, "21");
            assertThat(jdbc.queryForObject("SELECT soma_com_outro FROM servico WHERE id = ?", Boolean.class, id(3)))
                    .isFalse();

            migrarAte(banco, "22");

            assertThat(jdbc.queryForList("SELECT id FROM servico WHERE soma_com_outro = false", UUID.class)).isEmpty();
            assertThat(jdbc.queryForObject("SELECT nome FROM servico WHERE id = ?", String.class, id(3)))
                    .isEqualTo("Moderno / visagismo");
        }
    }

    @Test
    @DisplayName("A282: V22 cria categorias (lista, padrão CABELO) e grupo_exclusivo; os 7 cortes são CORTE; Barba completa, Barboterapia e Contorno são BARBA; Acabamento / sobrancelha está em Cabelo e em Barba; o resto soma livremente")
    void categoriasEGrupos() {
        try (PostgreSQLContainer banco = new PostgreSQLContainer("postgres:18-alpine")) {
            banco.start();
            JdbcTemplate jdbc = migrarAte(banco, "22");

            assertThat(jdbc.queryForList("SELECT id FROM servico WHERE grupo_exclusivo = 'CORTE' ORDER BY id", UUID.class))
                    .containsExactly(id(1), id(2), id(3), id(7), id(18), id(19), id(20));
            assertThat(jdbc.queryForList("SELECT id FROM servico WHERE grupo_exclusivo = 'BARBA' ORDER BY id", UUID.class))
                    .containsExactly(id(4), id(10), id(11));
            assertThat(jdbc.queryForList("SELECT c || ':' || count(*) FROM servico, unnest(categorias) AS c "
                    + "GROUP BY c ORDER BY 1", String.class)).containsExactly("BARBA:6", "CABELO:12", "TRATAMENTOS:5");
            assertThat(jdbc.queryForObject("SELECT array_to_string(categorias, ',') FROM servico WHERE id = ?",
                    String.class, id(5))).isEqualTo("CABELO,BARBA");
            assertThat(jdbc.queryForObject("SELECT array_to_string(categorias, ',') FROM servico WHERE id = ?",
                    String.class, id(6))).isEqualTo("TRATAMENTOS");
            assertThat(jdbc.queryForObject("""
                    SELECT column_default FROM information_schema.columns
                    WHERE table_name = 'servico' AND column_name = 'categorias'
                    """, String.class)).contains("CABELO");
        }
    }

    @Test
    @DisplayName("A283: V22 leva o catálogo a 22 serviços (16 novos, 60 min, ativos, somam) e sobe Barba completa para R$ 40 e Acabamento para R$ 40 só onde o preço ainda era o antigo; rodar de novo não duplica nem sobrescreve")
    void servicosNovos() throws Exception {
        try (PostgreSQLContainer banco = new PostgreSQLContainer("postgres:18-alpine")) {
            banco.start();
            JdbcTemplate jdbc = migrarAte(banco, "21");
            jdbc.update("UPDATE servico SET preco_centavos = 2500 WHERE id = ?", id(5));
            migrarAte(banco, "22");

            List<Map<String, Object>> novos = jdbc.queryForList("""
                    SELECT nome, duracao_min, preco_centavos, ativo, soma_com_outro FROM servico
                    WHERE id >= ? AND id <= ? ORDER BY id
                    """, id(7), id(22));
            assertThat(novos).extracting(l -> l.get("nome")).containsExactly("Corte infantil (até 12 anos)",
                    "Penteado / finalização", "Lavagem e massagem capilar", "Barboterapia (toalha quente)",
                    "Contorno de barba", "Pigmentação de barba", "Hidratação de barba", "Hidratação capilar",
                    "Pigmentação de cabelo", "Luzes / reflexo", "Selagem / relaxamento", "Corte na máquina", "Corte na tesoura",
                    "Cabeça raspada na navalha", "Desenho / risco no cabelo",
                    "Penteado para evento (noivo, formatura)");
            assertThat(novos).extracting(l -> ((Number) l.get("preco_centavos")).longValue())
                    .containsExactly(4000L, 3500L, 3000L, 6000L, 3000L, 5000L, 4000L, 4500L, 5000L, 10000L, 9000L, 4000L, 6000L, 4500L, 2000L, 6000L);
            assertThat(novos).allSatisfy(l -> {
                assertThat(l.get("duracao_min")).isEqualTo(60);
                assertThat(l.get("ativo")).isEqualTo(true);
                assertThat(l.get("soma_com_outro")).isEqualTo(true);
            });
            assertThat(jdbc.queryForObject("SELECT count(*) FROM servico", Integer.class)).isEqualTo(22);
            assertThat(jdbc.queryForObject("SELECT preco_centavos FROM servico WHERE id = ?", Long.class, id(4)))
                    .isEqualTo(4000L);
            assertThat(jdbc.queryForObject("SELECT preco_centavos FROM servico WHERE id = ?", Long.class, id(5)))
                    .isEqualTo(2500L);

            jdbc.update("UPDATE servico SET preco_centavos = 5500 WHERE id = ?", id(16));
            rodarV22DeNovo(banco);

            assertThat(jdbc.queryForObject("SELECT count(*) FROM servico", Integer.class)).isEqualTo(22);
            assertThat(jdbc.queryForObject("SELECT preco_centavos FROM servico WHERE id = ?", Long.class, id(16)))
                    .isEqualTo(5500L);
        }
    }

    @Test
    @DisplayName("A284: V22 leva o fim da jornada de 20:00 para 22:00 só onde estava exatamente em 20:00; a jornada que o Eduardo mudou não é tocada")
    void jornada() {
        try (PostgreSQLContainer banco = new PostgreSQLContainer("postgres:18-alpine")) {
            banco.start();
            JdbcTemplate jdbc = migrarAte(banco, "21");
            jdbc.update("UPDATE jornada SET hora_fim = time '19:00' WHERE barbeiro_id = ?::uuid AND dia_semana = 6 "
                    + "AND hora_inicio = time '13:00'", BARBEIRO);
            assertThat(jdbc.queryForObject("SELECT count(*) FROM jornada WHERE hora_fim = time '20:00'",
                    Integer.class)).isEqualTo(4);

            migrarAte(banco, "22");

            assertThat(jdbc.queryForList("""
                    SELECT dia_semana || ' ' || hora_inicio || '-' || hora_fim FROM jornada
                    WHERE barbeiro_id = ?::uuid ORDER BY dia_semana, hora_inicio
                    """, String.class, BARBEIRO)).containsExactly(
                    "2 07:00:00-12:00:00", "2 13:00:00-22:00:00", "3 07:00:00-12:00:00", "3 13:00:00-22:00:00",
                    "4 07:00:00-12:00:00", "4 13:00:00-22:00:00", "5 07:00:00-12:00:00", "5 13:00:00-22:00:00",
                    "6 07:00:00-12:00:00", "6 13:00:00-19:00:00");
        }
    }

    private static JdbcTemplate migrarAte(PostgreSQLContainer banco, String versao) {
        DriverManagerDataSource dados = new DriverManagerDataSource(banco.getJdbcUrl(), banco.getUsername(), banco.getPassword());
        Flyway.configure().dataSource(dados).locations("classpath:db/migration").target(versao).load().migrate();
        return new JdbcTemplate(dados);
    }

    private static void rodarV22DeNovo(PostgreSQLContainer banco) throws Exception {
        DriverManagerDataSource dados = new DriverManagerDataSource(banco.getJdbcUrl(), banco.getUsername(), banco.getPassword());
        try (var conexao = dados.getConnection()) {
            ScriptUtils.executeSqlScript(conexao, new ClassPathResource(V22));
        }
    }
}
