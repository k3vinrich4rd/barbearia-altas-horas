package io.github.k3vinrich4rd.altashoras.banco;

import static org.assertj.core.api.Assertions.assertThat;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import io.github.k3vinrich4rd.altashoras.PostgresTestcontainers;

/** A9: o perfil dev sobe com o barbeiro, o catálogo e a jornada reais (D36, D37). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Import(PostgresTestcontainers.class)
class SeedDevIT {

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    MockMvc mvc;

    @Autowired
    Clock clock;

    @Test
    @DisplayName("A28: no perfil dev, a API mostra os 22 serviços e 14 horários do Corte Degradê (60 min) numa terça (hora cheia, D222)")
    void catalogoEDisponibilidadePelaApi() throws Exception {
        mvc.perform(get("/servicos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(22))
                .andExpect(jsonPath("$[?(@.nome=='Degradê / fade / navalhado')].precoFormatado").value("R$ 55,00"));
        mvc.perform(get("/barbeiros"))
                .andExpect(jsonPath("$[0].nomeExibicao").value("Eduardo Candido"));

        // Próxima terça depois de hoje: sempre dentro do horizonte de 365 dias.
        LocalDate terca = LocalDate.now(clock).with(TemporalAdjusters.next(DayOfWeek.TUESDAY));
        mvc.perform(get("/disponibilidade")
                        .param("servicoId", "6f1c2a8e-0000-4000-8000-000000000002")
                        .param("data", terca.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.barbeiros[0].nomeExibicao").value("Eduardo Candido"))
                .andExpect(jsonPath("$.barbeiros[0].horarios.length()").value(14));
    }

    @Test
    @DisplayName("A9: 1 barbeiro, Eduardo Candido")
    void barbeiro() {
        assertThat(jdbc.queryForList("SELECT nome_exibicao FROM barbeiro", String.class))
                .containsExactly("Eduardo Candido");
    }

    @Test
    @DisplayName("A9: 22 serviços (6 oficiais + 16 da V22) com os preços em centavos em centavos; todos duram 60 min (2 slots)")
    void catalogo() {
        List<Map<String, Object>> servicos = jdbc.queryForList(
                "SELECT nome, duracao_min, preco_centavos FROM servico ORDER BY preco_centavos");
        assertThat(servicos).extracting(s -> s.get("preco_centavos"))
                .containsExactly(2000L, 3000L, 3000L, 3500L, 4000L, 4000L, 4000L, 4000L, 4000L, 4500L, 4500L, 4500L,
                        5000L, 5000L, 5500L, 6000L, 6000L, 6000L, 6000L, 8000L, 9000L, 10000L);
        assertThat(servicos).extracting(s -> s.get("duracao_min")).containsOnly(60);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM servico WHERE duracao_min = 60", Integer.class))
                .isEqualTo(22);
    }

    @Test
    @DisplayName("A9: o seed, rodando de novo sobre um banco que ainda tinha 30 min, corrige a duração para 60 sem tocar no preço nem no nome")
    void seedCorrigeDuracaoDeBancoAntigo() throws Exception {
        jdbc.update("UPDATE servico SET duracao_min = 30, nome = 'Nome alterado pelo admin' "
                + "WHERE id = '6f1c2a8e-0000-4000-8000-000000000001'");
        jdbc.update("UPDATE servico SET duracao_min = 30 WHERE id BETWEEN '6f1c2a8e-0000-4000-8000-000000000002' "
                + "AND '6f1c2a8e-0000-4000-8000-000000000006'");

        String sql;
        try (var in = getClass().getResourceAsStream("/db/dev/R__seed_dev.sql")) {
            sql = new String(in.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
        }
        jdbc.execute(sql);

        assertThat(jdbc.queryForObject("SELECT count(*) FROM servico WHERE duracao_min = 60", Integer.class))
                .isEqualTo(22);
        assertThat(jdbc.queryForObject(
                "SELECT nome FROM servico WHERE id = '6f1c2a8e-0000-4000-8000-000000000001'", String.class))
                .isEqualTo("Nome alterado pelo admin");
        jdbc.update("UPDATE servico SET nome = 'Corte clássico / social' "
                + "WHERE id = '6f1c2a8e-0000-4000-8000-000000000001'");
    }

    @Test
    @DisplayName("A9: terça a sábado, 07h-12h e 13h-22h (almoço livre); domingo e segunda fechados")
    void jornadaComAlmoco() {
        List<String> jornada = jdbc.queryForList("""
                SELECT dia_semana || ' ' || to_char(hora_inicio, 'HH24:MI') || '-' || to_char(hora_fim, 'HH24:MI')
                FROM jornada ORDER BY dia_semana, hora_inicio
                """, String.class);
        assertThat(jornada).hasSize(10)
                .startsWith("2 07:00-12:00", "2 13:00-22:00")
                .endsWith("6 07:00-12:00", "6 13:00-22:00")
                .noneMatch(j -> j.startsWith("1 ") || j.startsWith("7 "));
    }
}
