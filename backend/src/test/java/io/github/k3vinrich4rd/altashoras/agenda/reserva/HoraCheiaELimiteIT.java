package io.github.k3vinrich4rd.altashoras.agenda.reserva;

import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.corpo;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.corpoGuest;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.reservar;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.reservarComoVisitante;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.postgresql.PostgreSQLContainer;

import io.github.k3vinrich4rd.altashoras.ContaDeTeste;
import io.github.k3vinrich4rd.altashoras.DadosDeTeste;
import io.github.k3vinrich4rd.altashoras.admin.PainelBase;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Fatia 18 (D222), A1 a A7: horários só em hora cheia e limite de datas para marcar. Hoje = ter 01/12/2026 às 09:30
 * (relógio do teste), então o limite de 365 dias é qua 01/12/2027. Eduardo com jornada de ter a sáb (07:00-12:00 e
 * 13:00-20:00) e um serviço de 60 min. A grade e o horizonte são os da barbearia real (60 min e 365 dias), repostos a
 * cada teste, porque a base dos testes antigos usa a grade de 30.
 */
class HoraCheiaELimiteIT extends PainelBase {

    private static final LocalDate HOJE = TERCA;
    private static final LocalDate LIMITE = HOJE.plusDays(365); // qua 01/12/2027
    private static final LocalDate DEPOIS_DO_LIMITE = HOJE.plusDays(366); // qui 02/12/2027
    private static final LocalDate ANO_3200 = LocalDate.of(3200, 1, 1);

    private UUID eduardo;
    private UUID servico;

    @BeforeEach
    void cenario() {
        eduardo = DadosDeTeste.barbeiro(jdbc, true);
        servico = DadosDeTeste.servico(jdbc, 60);
        valoresDaBarbearia();
    }

    @AfterEach
    void devolver() {
        valoresDaBarbearia();
    }

    private void valoresDaBarbearia() {
        jdbc.update("UPDATE configuracao_agenda SET granularidade_min = 60, horizonte_dias = 365, version = 0 WHERE id = 1");
    }

    private ResultActions disponibilidade(LocalDate dia) throws Exception {
        return mvc.perform(MockMvcRequestBuilders.get("/disponibilidade?servicoId=" + servico + "&barbeiroId=" + eduardo
                + "&data=" + dia));
    }

    private ResultActions manual(Conta admin, OffsetDateTime inicio) throws Exception {
        return mvc.perform(MockMvcRequestBuilders.post("/admin/agendamentos")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.token()).contentType(MediaType.APPLICATION_JSON)
                .content("{ \"servicoId\": \"" + servico + "\", \"barbeiroId\": \"" + eduardo + "\", \"inicio\": \""
                        + inicio + "\" }"));
    }

    private ResultActions configuracao(Conta admin, String horizonteDias, long version) throws Exception {
        String campo = horizonteDias == null ? "" : "\"horizonteDias\": " + horizonteDias + ",";
        return mvc.perform(MockMvcRequestBuilders.put("/admin/configuracao")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.token()).contentType(MediaType.APPLICATION_JSON)
                .content("{ \"intervaloEntreAtendimentosMin\": 0, \"granularidadeMin\": 60, " + campo
                        + " \"expiracaoPagamentoMin\": 3, \"version\": " + version + " }"));
    }

    @Test
    @DisplayName("A1: partindo da V16 com grade de 30 min e horizonte de 30 dias, a V17 deixa granularidade_min = 60 e horizonte_dias = 365 (CHECK de 7 a 730) e não mexe no resto da configuração")
    void migracaoV17() {
        try (PostgreSQLContainer banco = new PostgreSQLContainer("postgres:18-alpine")) {
            banco.start();
            DriverManagerDataSource dados = new DriverManagerDataSource(banco.getJdbcUrl(), banco.getUsername(),
                    banco.getPassword());
            Flyway.configure().dataSource(dados).locations("classpath:db/migration").target("16").load().migrate();
            JdbcTemplate velho = new JdbcTemplate(dados);
            velho.update("UPDATE configuracao_agenda SET intervalo_entre_atendimentos_min = 10, expiracao_pagamento_min = 7 WHERE id = 1");
            assertThat(velho.queryForMap("SELECT granularidade_min g, horizonte_dias h FROM configuracao_agenda"))
                    .containsEntry("g", 30).containsEntry("h", 30);

            Flyway.configure().dataSource(dados).locations("classpath:db/migration").load().migrate();

            assertThat(velho.queryForMap("""
                    SELECT granularidade_min g, horizonte_dias h, intervalo_entre_atendimentos_min i,
                           expiracao_pagamento_min e, fuso
                    FROM configuracao_agenda WHERE id = 1
                    """)).containsEntry("g", 60).containsEntry("h", 365).containsEntry("i", 10).containsEntry("e", 7)
                    .containsEntry("fuso", "America/Sao_Paulo");
            assertThatThrownBy(() -> velho.update("UPDATE configuracao_agenda SET horizonte_dias = 6 WHERE id = 1"))
                    .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("configuracao_agenda_valores_ck");
            assertThatThrownBy(() -> velho.update("UPDATE configuracao_agenda SET horizonte_dias = 731 WHERE id = 1"))
                    .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("configuracao_agenda_valores_ck");
            velho.update("UPDATE configuracao_agenda SET horizonte_dias = 730 WHERE id = 1");
        }
    }

    @Test
    @DisplayName("A2: jornada 7-12 e 13-20 e serviço de 60 min, num dia livre: os inícios são 7:00 a 11:00 e 13:00 a 19:00, nenhum :30")
    void soHoraCheia() throws Exception {
        relogio.definir(DadosDeTeste.em(HOJE, 6, 0).toInstant());
        disponibilidade(HOJE).andExpect(status().isOk())
                .andExpect(jsonPath("$.barbeiros[0].horarios", contains(
                        "2026-12-01T07:00:00-03:00", "2026-12-01T08:00:00-03:00", "2026-12-01T09:00:00-03:00",
                        "2026-12-01T10:00:00-03:00", "2026-12-01T11:00:00-03:00", "2026-12-01T13:00:00-03:00",
                        "2026-12-01T14:00:00-03:00", "2026-12-01T15:00:00-03:00", "2026-12-01T16:00:00-03:00",
                        "2026-12-01T17:00:00-03:00", "2026-12-01T18:00:00-03:00", "2026-12-01T19:00:00-03:00")));
    }

    @Test
    @DisplayName("A3: com o limite de 365 dias, a disponibilidade de hoje + 366 dá 200 com horarios vazio e a de hoje + 365 ainda tem horários; a resposta traz ultimaDataAgendavel 2027-12-01")
    void disponibilidadeDepoisDoLimite() throws Exception {
        disponibilidade(DEPOIS_DO_LIMITE).andExpect(status().isOk())
                .andExpect(jsonPath("$.barbeiros[0].horarios", empty()))
                .andExpect(jsonPath("$.ultimaDataAgendavel").value("2027-12-01"));
        disponibilidade(LIMITE).andExpect(status().isOk())
                .andExpect(jsonPath("$.barbeiros[0].horarios.length()").value(12))
                .andExpect(jsonPath("$.ultimaDataAgendavel").value("2027-12-01"));
    }

    @Test
    @DisplayName("A4: com o limite de 365 dias, o cliente reserva em hoje + 365 e recebe 201")
    void reservaNoUltimoDia() throws Exception {
        Conta cliente = conta("CLIENTE");
        reservar(mvc, cliente.token(), corpo(servico, eduardo, DadosDeTeste.em(LIMITE, 10, 0)))
                .andExpect(status().isCreated());
    }

    @Test
    @DisplayName("A5: com o limite de 365 dias, cliente, visitante e reserva manual em hoje + 366 (e no ano 3200) recebem 422 FORA_DO_HORIZONTE com 'Dá para marcar até 01/12/2027.' no detail")
    void reservaDepoisDoLimite() throws Exception {
        Conta cliente = conta("CLIENTE");
        Conta admin = comTokenNovo(conta("ADMIN", "BARBEIRO"), "ADMIN", "BARBEIRO");
        for (LocalDate dia : new LocalDate[] {DEPOIS_DO_LIMITE, ANO_3200}) {
            OffsetDateTime inicio = DadosDeTeste.em(dia, 10, 0);
            reservar(mvc, cliente.token(), corpo(servico, eduardo, inicio)).andExpect(status().isUnprocessableContent())
                    .andExpect(jsonPath("$.code").value("FORA_DO_HORIZONTE"))
                    .andExpect(jsonPath("$.detail").value("Dá para marcar até 01/12/2027."));
            reservarComoVisitante(mvc, ContaDeTeste.ipNovo(), corpoGuest(servico, eduardo, inicio))
                    .andExpect(status().isUnprocessableContent())
                    .andExpect(jsonPath("$.code").value("FORA_DO_HORIZONTE"))
                    .andExpect(jsonPath("$.detail").value("Dá para marcar até 01/12/2027."));
            manual(admin, inicio).andExpect(status().isUnprocessableContent())
                    .andExpect(jsonPath("$.code").value("FORA_DO_HORIZONTE"))
                    .andExpect(jsonPath("$.detail").value("Dá para marcar até 01/12/2027."));
        }
        assertThat(jdbc.queryForObject("SELECT count(*) FROM reserva", Integer.class)).isZero();
    }

    @Test
    @DisplayName("A6: PUT /admin/configuracao com horizonteDias 6 ou 731 dá 400 com erro no campo horizonteDias, e o valor não muda")
    void horizonteForaDoIntervalo() throws Exception {
        Conta admin = comTokenNovo(conta("ADMIN", "BARBEIRO"), "ADMIN", "BARBEIRO");
        for (String invalido : new String[] {"6", "731"}) {
            configuracao(admin, invalido, 0).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errors[0].field").value("horizonteDias"));
        }
        assertThat(jdbc.queryForObject("SELECT horizonte_dias FROM configuracao_agenda", Integer.class)).isEqualTo(365);
    }

    @Test
    @DisplayName("A7: PUT com horizonteDias 90 e depois GET devolve 90; a disponibilidade de hoje + 91 vem vazia e a reserva ali é 422 FORA_DO_HORIZONTE; PUT sem horizonteDias mantém o 90")
    void horizonteAlteradoNoPainel() throws Exception {
        Conta admin = comTokenNovo(conta("ADMIN", "BARBEIRO"), "ADMIN", "BARBEIRO");
        configuracao(admin, "90", 0).andExpect(status().isOk()).andExpect(jsonPath("$.horizonteDias").value(90));

        mvc.perform(MockMvcRequestBuilders.get("/admin/configuracao").header(HttpHeaders.AUTHORIZATION,
                "Bearer " + admin.token())).andExpect(status().isOk()).andExpect(jsonPath("$.horizonteDias").value(90));

        LocalDate maisNoventaEUm = HOJE.plusDays(91); // ter 02/03/2027
        disponibilidade(maisNoventaEUm).andExpect(status().isOk())
                .andExpect(jsonPath("$.barbeiros[0].horarios", empty()))
                .andExpect(jsonPath("$.ultimaDataAgendavel").value(HOJE.plusDays(90).toString()));
        reservar(mvc, conta("CLIENTE").token(), corpo(servico, eduardo, DadosDeTeste.em(maisNoventaEUm, 10, 0)))
                .andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.code").value("FORA_DO_HORIZONTE"));

        configuracao(admin, null, 1).andExpect(status().isOk()).andExpect(jsonPath("$.horizonteDias").value(90));
    }
}
