package io.github.k3vinrich4rd.altashoras.banco;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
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
 * Fatia 25G-4 (D241): a V21 partindo da V20 num PostgreSQL só deste teste. Troca o nome dos seis serviços oficiais e
 * não mexe em preço, duração, id, no que o admin já editou, nem no nome congelado da reserva.
 */
class V21MigracaoIT {

    private static final OffsetDateTime INICIO = OffsetDateTime.of(2026, 12, 1, 13, 0, 0, 0, ZoneOffset.UTC);
    private static final UUID CLASSICO = UUID.fromString("6f1c2a8e-0000-4000-8000-000000000001");
    private static final UUID DEGRADE = UUID.fromString("6f1c2a8e-0000-4000-8000-000000000002");
    private static final UUID MODERNO = UUID.fromString("6f1c2a8e-0000-4000-8000-000000000003");
    private static final UUID BARBA = UUID.fromString("6f1c2a8e-0000-4000-8000-000000000004");
    private static final UUID ACABAMENTO = UUID.fromString("6f1c2a8e-0000-4000-8000-000000000005");
    private static final UUID PLATINADO = UUID.fromString("6f1c2a8e-0000-4000-8000-000000000006");
    private static final String V21 = "db/migration/V21__nomes_dos_servicos.sql";

    @Test
    @DisplayName("A235: V21 renomeia os seis serviços oficiais, preserva preço, duração e o nome congelado, e rodar de novo não muda nada")
    void v21PartindoDaV20() throws Exception {
        try (PostgreSQLContainer banco = new PostgreSQLContainer("postgres:18-alpine")) {
            banco.start();
            JdbcTemplate jdbc = migrarAte(banco, "20");

            Object[] reserva = ReservaSql.parametros(ReservaSql.novoBarbeiro(jdbc), CLASSICO, INICIO, "CONFIRMADO");
            jdbc.update(ReservaSql.INSERIR, reserva);
            jdbc.update("""
                    INSERT INTO reserva_servico (reserva_id, ordem, servico_id, nome, duracao_min, preco_centavos)
                    VALUES (?, 1, ?, 'Corte Clássico / Social', 60, 4500)
                    """, reserva[0], CLASSICO);

            Servico antesModerno = servico(jdbc, MODERNO);
            assertThat(antesModerno.somaComOutro()).isFalse();
            assertThat(antesModerno.version()).isEqualTo(1L);

            migrarAte(banco, "21");

            assertThat(servico(jdbc, CLASSICO)).isEqualTo(new Servico(
                    "Corte clássico / social", 60, 4500L, true, true, null, 1L));
            assertThat(servico(jdbc, DEGRADE).nome()).isEqualTo("Degradê / fade / navalhado");
            assertThat(servico(jdbc, DEGRADE).version()).isEqualTo(1L);
            assertThat(servico(jdbc, DEGRADE)).extracting(Servico::duracaoMin, Servico::precoCentavos, Servico::ativo,
                    Servico::somaComOutro, Servico::descricao).containsExactly(60, 5500L, true, true, null);
            assertThat(servico(jdbc, MODERNO)).isEqualTo(new Servico(
                    "Moderno / visagismo", 60, 6000L, true, false, null, antesModerno.version() + 1));
            assertThat(servico(jdbc, BARBA).nome()).isEqualTo("Barba completa / desenhada");
            assertThat(servico(jdbc, BARBA).precoCentavos()).isEqualTo(3000L);
            assertThat(servico(jdbc, ACABAMENTO).nome()).isEqualTo("Acabamento / sobrancelha");
            assertThat(servico(jdbc, ACABAMENTO).precoCentavos()).isEqualTo(2000L);
            assertThat(servico(jdbc, PLATINADO)).isEqualTo(new Servico(
                    "Descoloração / platinado", 60, 8000L, true, true, null, 1L));
            assertThat(jdbc.queryForObject("SELECT count(*) FROM servico", Integer.class)).isEqualTo(6);
            assertThat(jdbc.queryForList("SELECT id FROM servico ORDER BY id", UUID.class))
                    .containsExactly(CLASSICO, DEGRADE, MODERNO, BARBA, ACABAMENTO, PLATINADO);

            assertThat(jdbc.queryForObject("SELECT nome FROM reserva_servico WHERE reserva_id = ?", String.class, reserva[0]))
                    .isEqualTo("Corte Clássico / Social");
            assertThat(jdbc.queryForObject("SELECT preco_centavos FROM reserva WHERE id = ?", Long.class, reserva[0]))
                    .isEqualTo(5500L);

            Servico depois = servico(jdbc, CLASSICO);
            OffsetDateTime carimbo = jdbc.queryForObject("SELECT atualizado_em FROM servico WHERE id = ?",
                    OffsetDateTime.class, CLASSICO);
            rodarV21DeNovo(banco);
            assertThat(servico(jdbc, CLASSICO)).isEqualTo(depois);
            assertThat(jdbc.queryForObject("SELECT atualizado_em FROM servico WHERE id = ?", OffsetDateTime.class, CLASSICO))
                    .isEqualTo(carimbo);
            assertThat(servico(jdbc, MODERNO).version()).isEqualTo(antesModerno.version() + 1);
            assertThat(jdbc.queryForObject("SELECT nome FROM reserva_servico WHERE reserva_id = ?", String.class, reserva[0]))
                    .isEqualTo("Corte Clássico / Social");
        }
    }

    @Test
    @DisplayName("A236: V21 não reescreve nome que o admin mudou, não colide com nome já ocupado e não pega serviço de outro id")
    void naoSobrescreveOAdmin() {
        try (PostgreSQLContainer banco = new PostgreSQLContainer("postgres:18-alpine")) {
            banco.start();
            JdbcTemplate jdbc = migrarAte(banco, "20");

            jdbc.update("UPDATE servico SET nome = 'Social do Eduardo' WHERE id = ?", CLASSICO);
            jdbc.update("UPDATE servico SET nome = 'Barba completa / desenhada' WHERE id = ?", BARBA);
            jdbc.update("UPDATE servico SET nome = 'Pezinho especial' WHERE id = ?", ACABAMENTO);
            UUID ocupante = UUID.randomUUID();
            jdbc.update("""
                    INSERT INTO servico (id, nome, duracao_min, preco_centavos, ativo)
                    VALUES (?, 'Degradê / fade / navalhado', 120, 1111, false)
                    """, ocupante);
            UUID copiaDoAntigo = UUID.randomUUID();
            jdbc.update("""
                    INSERT INTO servico (id, nome, duracao_min, preco_centavos)
                    VALUES (?, 'Acabamento (pezinho) / Sobrancelha', 90, 999)
                    """, copiaDoAntigo);
            long versionClassico = servico(jdbc, CLASSICO).version();
            long versionDegrade = servico(jdbc, DEGRADE).version();
            long versionBarba = servico(jdbc, BARBA).version();
            long versionAcabamento = servico(jdbc, ACABAMENTO).version();

            migrarAte(banco, "21");

            assertThat(servico(jdbc, CLASSICO).nome()).isEqualTo("Social do Eduardo");
            assertThat(servico(jdbc, CLASSICO).version()).isEqualTo(versionClassico);
            assertThat(servico(jdbc, CLASSICO).precoCentavos()).isEqualTo(4500L);
            assertThat(servico(jdbc, DEGRADE).nome()).isEqualTo("Corte Degradê / Fade / Navalhado");
            assertThat(servico(jdbc, DEGRADE).version()).isEqualTo(versionDegrade);
            assertThat(servico(jdbc, DEGRADE)).extracting(Servico::duracaoMin, Servico::precoCentavos)
                    .containsExactly(60, 5500L);
            assertThat(servico(jdbc, ocupante)).extracting(Servico::nome, Servico::duracaoMin, Servico::precoCentavos, Servico::ativo)
                    .containsExactly("Degradê / fade / navalhado", 120, 1111L, false);
            assertThat(servico(jdbc, BARBA).nome()).isEqualTo("Barba completa / desenhada");
            assertThat(servico(jdbc, BARBA).version()).isEqualTo(versionBarba);
            assertThat(servico(jdbc, ACABAMENTO).nome()).isEqualTo("Pezinho especial");
            assertThat(servico(jdbc, ACABAMENTO).version()).isEqualTo(versionAcabamento);
            assertThat(servico(jdbc, copiaDoAntigo)).extracting(Servico::nome, Servico::duracaoMin, Servico::precoCentavos)
                    .containsExactly("Acabamento (pezinho) / Sobrancelha", 90, 999L);
            assertThat(servico(jdbc, MODERNO).nome()).isEqualTo("Moderno / visagismo");
            assertThat(servico(jdbc, MODERNO).somaComOutro()).isFalse();
            assertThat(servico(jdbc, MODERNO).precoCentavos()).isEqualTo(6000L);
            assertThat(servico(jdbc, PLATINADO).nome()).isEqualTo("Descoloração / platinado");
            assertThat(servico(jdbc, PLATINADO).duracaoMin()).isEqualTo(60);
            assertThat(servico(jdbc, PLATINADO).precoCentavos()).isEqualTo(8000L);
        }
    }

    private static JdbcTemplate migrarAte(PostgreSQLContainer banco, String versao) {
        DriverManagerDataSource dados = new DriverManagerDataSource(banco.getJdbcUrl(), banco.getUsername(), banco.getPassword());
        Flyway.configure().dataSource(dados).locations("classpath:db/migration").target(versao).load().migrate();
        return new JdbcTemplate(dados);
    }

    private static void rodarV21DeNovo(PostgreSQLContainer banco) throws Exception {
        DriverManagerDataSource dados = new DriverManagerDataSource(banco.getJdbcUrl(), banco.getUsername(), banco.getPassword());
        try (var conexao = dados.getConnection()) {
            ScriptUtils.executeSqlScript(conexao, new ClassPathResource(V21));
        }
    }

    private static Servico servico(JdbcTemplate jdbc, UUID id) {
        return jdbc.queryForObject("""
                SELECT nome, duracao_min, preco_centavos, ativo, soma_com_outro, descricao, version
                FROM servico WHERE id = ?
                """, (rs, n) -> new Servico(rs.getString("nome"), rs.getInt("duracao_min"), rs.getLong("preco_centavos"),
                        rs.getBoolean("ativo"), rs.getBoolean("soma_com_outro"), rs.getString("descricao"), rs.getLong("version")),
                id);
    }

    private record Servico(String nome, int duracaoMin, long precoCentavos, boolean ativo, boolean somaComOutro,
            String descricao, long version) {
    }
}
