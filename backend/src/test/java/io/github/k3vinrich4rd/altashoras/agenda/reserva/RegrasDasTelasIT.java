package io.github.k3vinrich4rd.altashoras.agenda.reserva;

import static io.github.k3vinrich4rd.altashoras.pagamento.PagamentosDeTeste.corpoDaReservaGuest;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

import io.github.k3vinrich4rd.altashoras.ContaDeTeste;
import io.github.k3vinrich4rd.altashoras.DadosDeTeste;
import io.github.k3vinrich4rd.altashoras.admin.PainelBase;

/**
 * Fatia 25, A9: a regra das telas finais "horários de 1 em 1 hora, sempre em hora cheia" também vale na criação da
 * reserva, não só na disponibilidade (que a Fatia 18 já prova). Grade de 60 min, a da barbearia real.
 */
class RegrasDasTelasIT extends PainelBase {

    private UUID barbeiro;
    private UUID servico;

    @BeforeEach
    void horaCheia() {
        jdbc.update("UPDATE configuracao_agenda SET granularidade_min = 60, horizonte_dias = 365, version = 0 WHERE id = 1");
        barbeiro = DadosDeTeste.barbeiro(jdbc, true);
        servico = DadosDeTeste.servico(jdbc, 60);
    }

    @AfterEach
    void devolver() {
        jdbc.update("UPDATE configuracao_agenda SET granularidade_min = 60, horizonte_dias = 365, version = 0 WHERE id = 1");
    }

    private ResultActions reservar(int hora, int minuto) throws Exception {
        return mvc.perform(MockMvcRequestBuilders.post("/agendamentos/guest").contentType(MediaType.APPLICATION_JSON)
                .content(corpoDaReservaGuest(servico, barbeiro, as(hora, minuto)))
                .with(ContaDeTeste.ip(ContaDeTeste.ipNovo())));
    }

    private long reservasDoBarbeiro() {
        return jdbc.queryForObject("SELECT count(*) FROM reserva WHERE barbeiro_id = ?", Long.class, barbeiro);
    }

    @Test
    @DisplayName("A9: com a grade de 60 min, a reserva às 10:30 dá 422 FORA_DO_EXPEDIENTE e nada é criado; às 10:00 dá 201, com fim às 11:00")
    void soHoraCheia() throws Exception {
        reservar(10, 30).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("FORA_DO_EXPEDIENTE"));
        assertThat(reservasDoBarbeiro()).isZero();

        reservar(10, 0).andExpect(status().isCreated())
                .andExpect(jsonPath("$.inicio").value("2026-12-01T10:00:00-03:00"))
                .andExpect(jsonPath("$.fim").value("2026-12-01T11:00:00-03:00"));
        assertThat(reservasDoBarbeiro()).isEqualTo(1);
    }
}
