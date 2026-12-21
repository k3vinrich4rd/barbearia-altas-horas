package io.github.k3vinrich4rd.altashoras.agenda.reserva;

import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.as;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.reservar;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.OffsetDateTime;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import io.github.k3vinrich4rd.altashoras.DadosDeTeste;
import io.github.k3vinrich4rd.altashoras.PostgresTestcontainers;
import io.github.k3vinrich4rd.altashoras.RelogioFixoDeTeste;
import io.github.k3vinrich4rd.altashoras.pagamento.GatewayFalsoDeTeste;
import io.github.k3vinrich4rd.altashoras.pagamento.GatewayFalsoDeTeste.GatewayFalso;

/**
 * Fatia 27 (D245): serviços combináveis com no máximo UM corte e UMA barba principal por horário e até 4 serviços (4 horas seguidas).
 * Dia de teste: terça 01/12/2026, jornada de teste 07h-12h e 13h-20h, grade de 1 em 1 hora.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import({PostgresTestcontainers.class, RelogioFixoDeTeste.class, GatewayFalsoDeTeste.class})
class CombosIT {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    GatewayFalso gateway;

    private UUID barbeiro;
    private UUID classico;
    private UUID degrade;
    private UUID moderno;
    private UUID barba;
    private UUID barboterapia;
    private UUID pigmentoDeBarba;
    private UUID acabamento;
    private UUID descoloracao;

    @BeforeEach
    void dados() throws Exception {
        jdbc.update("UPDATE configuracao_agenda SET granularidade_min = 60, intervalo_entre_atendimentos_min = 0, "
                + "horizonte_dias = 365 WHERE id = 1");
        gateway.reiniciar();
        barbeiro = DadosDeTeste.barbeiro(jdbc, true);
        classico = comGrupo("Corte clássico", 4500, "CABELO", "CORTE");
        degrade = comGrupo("Degradê", 5500, "CABELO", "CORTE");
        moderno = comGrupo("Moderno", 6000, "CABELO", "CORTE");
        barba = comGrupo("Barba", 4000, "BARBA", "BARBA");
        barboterapia = comGrupo("Barboterapia", 6000, "BARBA", "BARBA");
        pigmentoDeBarba = comGrupo("Pigmentação de barba", 5000, "BARBA", null);
        acabamento = comGrupo("Acabamento", 4000, "CABELO,BARBA", null);
        descoloracao = comGrupo("Descoloração", 8000, "TRATAMENTOS", null);
    }

    private UUID comGrupo(String nome, long preco, String categorias, String grupoExclusivo) {
        UUID id = DadosDeTeste.servico(jdbc, nome, 60, preco, true);
        jdbc.update("UPDATE servico SET categorias = string_to_array(?, ',')::varchar[], grupo_exclusivo = ? WHERE id = ?",
                categorias, grupoExclusivo, id);
        return id;
    }

    private static String lista(UUID... ids) {
        return Stream.of(ids).map(id -> "\"" + id + "\"").collect(Collectors.joining(", ", "[", "]"));
    }

    private ResultActions reservarLista(OffsetDateTime inicio, UUID... ids) throws Exception {
        return reservar(mvc, Reservas.clienteLogado(mvc), """
                { "servicoIds": %s, "barbeiroId": "%s", "inicio": "%s" }
                """.formatted(lista(ids), barbeiro, inicio));
    }

    @Test
    @DisplayName("A280: dois cortes ou duas barbas principais na mesma reserva ou na disponibilidade → 422 SERVICOS_INCOMPATIVEIS com mensagem em português; nada é gravado")
    void doisCortes() throws Exception {
        long antes = jdbc.queryForObject("SELECT count(*) FROM reserva WHERE barbeiro_id = ?", Long.class, barbeiro);
        reservarLista(as(10, 0), classico, degrade)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("SERVICOS_INCOMPATIVEIS"))
                .andExpect(jsonPath("$.detail").value("Escolha só um corte por horário. Os outros serviços somam com ele."));
        reservarLista(as(10, 0), classico, barba, moderno)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("SERVICOS_INCOMPATIVEIS"));
        reservarLista(as(10, 0), barba, barboterapia)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("SERVICOS_INCOMPATIVEIS"))
                .andExpect(jsonPath("$.detail").value("Escolha só um serviço de barba principal por horário. Os outros serviços somam com ele."));
        mvc.perform(get("/disponibilidade").param("data", Reservas.TERCA.toString())
                .param("barbeiroId", barbeiro.toString()).param("servicoIds", classico + "," + degrade))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("SERVICOS_INCOMPATIVEIS"));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM reserva WHERE barbeiro_id = ?", Long.class, barbeiro))
                .isEqualTo(antes);
    }

    @Test
    @DisplayName("A281: Descoloração + Corte clássico + Barba + Acabamento (4 serviços) → 201 com 4 h seguidas e R$ 205; o Moderno soma com a barba e a pigmentação de barba soma com a barba principal; 5 serviços → 400")
    void quatroServicos() throws Exception {
        reservarLista(as(8, 0), descoloracao, classico, barba, acabamento)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.duracaoMin").value(240))
                .andExpect(jsonPath("$.precoCentavos").value(20500))
                .andExpect(jsonPath("$.fim").value("2026-12-01T12:00:00-03:00"))
                .andExpect(jsonPath("$.servicos.length()").value(4));
        assertThat(jdbc.queryForList("SELECT ordem FROM reserva_servico rs JOIN reserva r ON r.id = rs.reserva_id "
                + "WHERE r.barbeiro_id = ? ORDER BY ordem", Integer.class, barbeiro)).containsExactly(1, 2, 3, 4);

        reservarLista(as(14, 0), moderno, barba, pigmentoDeBarba).andExpect(status().isCreated())
                .andExpect(jsonPath("$.duracaoMin").value(180));

        UUID quinto = DadosDeTeste.servico(jdbc, "Hidratação", 60, 4500, true);
        reservarLista(as(15, 0), descoloracao, classico, barba, acabamento, quinto)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDACAO_INVALIDA"))
                .andExpect(jsonPath("$.errors[0].field").value("servicoIds"));
    }

    @Test
    @DisplayName("A282: GET /servicos expõe as categorias (lista) e o grupo exclusivo de cada serviço (o grupo vem nulo no serviço que soma com tudo)")
    void catalogoExpoeOGrupo() throws Exception {
        mvc.perform(get("/servicos")).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '" + classico + "')].grupoExclusivo").value("CORTE"))
                .andExpect(jsonPath("$[?(@.id == '" + classico + "')].categorias[0]").value("CABELO"))
                .andExpect(jsonPath("$[?(@.id == '" + barba + "')].grupoExclusivo").value("BARBA"))
                .andExpect(jsonPath("$[?(@.id == '" + acabamento + "')].categorias[0]").value("CABELO"))
                .andExpect(jsonPath("$[?(@.id == '" + acabamento + "')].categorias[1]").value("BARBA"));
    }
}
