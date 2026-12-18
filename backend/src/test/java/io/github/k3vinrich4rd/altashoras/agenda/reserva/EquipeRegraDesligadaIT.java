package io.github.k3vinrich4rd.altashoras.agenda.reserva;

import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.as;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.corpo;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.corpoGuest;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.reservar;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.reservarComoVisitante;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import io.github.k3vinrich4rd.altashoras.ContaDeTeste;
import io.github.k3vinrich4rd.altashoras.DadosDeTeste;
import io.github.k3vinrich4rd.altashoras.PostgresTestcontainers;
import io.github.k3vinrich4rd.altashoras.RelogioFixoDeTeste;

/**
 * Fatia 25F (D244, A263; ADR 0016, escolha 4): com {@code app.agenda.equipe-so-com-agenda-cheia=false} a regra da equipe some sem
 * deploy de código: {@code equipeLiberada} sempre {@code true}, {@code proximoHorarioDoDono} nulo e nenhum 422
 * EQUIPE_SO_COM_AGENDA_CHEIA, mesmo com o dono livre. A disponibilidade nem lê as contas do dono ({@code barbeiros[].dono}
 * sai false); o rótulo real continua em {@code GET /barbeiros}. Contexto e banco próprios.
 */
@SpringBootTest(properties = "app.agenda.equipe-so-com-agenda-cheia=false")
@AutoConfigureMockMvc
@Import({PostgresTestcontainers.class, RelogioFixoDeTeste.class})
class EquipeRegraDesligadaIT {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    @DisplayName("A263: propriedade desligada → com o dono livre, equipeLiberada=true, a equipe aparece, proximoHorarioDoDono nulo, dono só no GET /barbeiros e a reserva pública com a equipe passa (201)")
    void regraDesligada() throws Exception {
        jdbc.update("UPDATE configuracao_agenda SET granularidade_min = 60, intervalo_entre_atendimentos_min = 0, "
                + "horizonte_dias = 365 WHERE id = 1");
        jdbc.update("UPDATE barbeiro SET ativo = false");
        UUID contaDoDono = UUID.randomUUID();
        jdbc.update("INSERT INTO usuario (id, nome, email, whatsapp) VALUES (?, 'Dono Teste', ?, '11900000009')",
                contaDoDono, "dono." + contaDoDono + "@exemplo.test");
        jdbc.update("INSERT INTO usuario_papel (usuario_id, papel) VALUES (?, 'ADMIN')", contaDoDono);
        UUID dono = DadosDeTeste.barbeiro(jdbc, true);
        jdbc.update("UPDATE barbeiro SET usuario_id = ? WHERE id = ?", contaDoDono, dono);
        UUID equipe = DadosDeTeste.barbeiro(jdbc, true);
        UUID corte = DadosDeTeste.servico(jdbc, "Corte", 60, 4500, true);

        mvc.perform(get("/disponibilidade").param("data", Reservas.TERCA.toString()).param("servicoIds", corte.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.equipeLiberada").value(true))
                .andExpect(jsonPath("$.proximoHorarioDoDono").doesNotExist())
                .andExpect(jsonPath("$.barbeiros.length()").value(2))
                .andExpect(jsonPath("$.barbeiros[?(@.barbeiroId == '" + dono + "')].dono").value(false));
        mvc.perform(get("/barbeiros")).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '" + dono + "')].dono").value(true));

        reservar(mvc, Reservas.clienteLogado(mvc), corpo(corte, equipe, as(10, 0))).andExpect(status().isCreated());
        reservarComoVisitante(mvc, ContaDeTeste.ipNovo(), corpoGuest(corte, equipe, as(11, 0)))
                .andExpect(status().isCreated());
    }
}
