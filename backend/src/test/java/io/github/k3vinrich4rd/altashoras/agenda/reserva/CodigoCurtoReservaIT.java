package io.github.k3vinrich4rd.altashoras.agenda.reserva;

import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.corpo;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.corpoGuest;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

import io.github.k3vinrich4rd.altashoras.ContaDeTeste;
import io.github.k3vinrich4rd.altashoras.DadosDeTeste;
import io.github.k3vinrich4rd.altashoras.admin.PainelBase;

/** Código curto na criação e nas leituras (Fatia 25G-1, D238), no PostgreSQL real. */
class CodigoCurtoReservaIT extends PainelBase {

    @Test
    @DisplayName("A217: cliente, visitante e reserva manual nascem com codigoCurto no formato, distintos, e o tokenGuest continua o segredo")
    void nasceNasTresOrigens() throws Exception {
        Conta admin = conta("ADMIN", "BARBEIRO");
        UUID barbeiro = barbeiroDaConta(admin.id());
        UUID servico = DadosDeTeste.servico(jdbc, "Corte clássico", 30, 4500, true);
        Conta cliente = conta("CLIENTE");

        String doCliente = reservarCliente(cliente, servico, barbeiro, 10)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.codigoCurto").value(org.hamcrest.Matchers.matchesPattern(CodigoCurto.FORMATO.pattern())))
                .andExpect(jsonPath("$.tokenGuest").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        String doVisitante = mvc.perform(MockMvcRequestBuilders.post("/agendamentos/guest").contentType(MediaType.APPLICATION_JSON)
                .content(corpoGuest(servico, barbeiro, as(11, 0))).with(ContaDeTeste.ip(ContaDeTeste.ipNovo())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.origem").value("GUEST"))
                .andReturn().getResponse().getContentAsString();
        String manual = mvc.perform(MockMvcRequestBuilders.post("/admin/agendamentos").header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.token())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        { "servicoId": "%s", "barbeiroId": "%s", "inicio": "%s", "nomeCliente": "Lúcia Teste" }
                        """.formatted(servico, barbeiro, as(15, 0))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.origem").value("MANUAL"))
                .andReturn().getResponse().getContentAsString();

        String codigoCliente = JsonPath.read(doCliente, "$.codigoCurto");
        String codigoVisitante = JsonPath.read(doVisitante, "$.codigoCurto");
        String codigoManual = JsonPath.read(manual, "$.codigoCurto");
        assertThat(codigoCliente).matches(CodigoCurto.FORMATO);
        assertThat(codigoVisitante).matches(CodigoCurto.FORMATO);
        assertThat(codigoManual).matches(CodigoCurto.FORMATO);
        assertThat(java.util.List.of(codigoCliente, codigoVisitante, codigoManual)).doesNotHaveDuplicates();

        String idVisitante = JsonPath.read(doVisitante, "$.id");
        String idCliente = JsonPath.read(doCliente, "$.id");
        String idManual = JsonPath.read(manual, "$.id");
        String token = JsonPath.read(doVisitante, "$.tokenGuest");
        assertThat(token).startsWith("g1_").hasSizeGreaterThan(40).isNotEqualTo(codigoVisitante);
        assertThat(jdbc.queryForObject("SELECT token_hash FROM reserva_guest WHERE reserva_id = ?::uuid", String.class,
                idVisitante)).isEqualTo(TokenGuest.hash(token)).isNotEqualTo(codigoVisitante);
        assertThat(jdbc.queryForObject("SELECT codigo_curto FROM reserva WHERE id = ?::uuid", String.class, idVisitante))
                .isEqualTo(codigoVisitante);
        assertThat(jdbc.queryForObject("SELECT codigo_curto FROM reserva WHERE id = ?::uuid", String.class, idCliente))
                .isEqualTo(codigoCliente);
        assertThat(jdbc.queryForObject("SELECT codigo_curto FROM reserva WHERE id = ?::uuid", String.class, idManual))
                .isEqualTo(codigoManual);
    }

    @Test
    @DisplayName("A218: o mesmo codigoCurto volta na leitura do cliente, do visitante e do painel, e cancelar não troca")
    void estavelNasLeituras() throws Exception {
        Conta admin = conta("ADMIN", "BARBEIRO");
        UUID barbeiro = barbeiroDaConta(admin.id());
        UUID servico = DadosDeTeste.servico(jdbc, "Corte clássico", 30, 4500, true);
        Conta cliente = conta("CLIENTE");

        String criada = reservarCliente(cliente, servico, barbeiro, 10).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(criada, "$.id");
        String codigo = JsonPath.read(criada, "$.codigoCurto");

        get("/agendamentos/" + id, cliente.token()).andExpect(status().isOk())
                .andExpect(jsonPath("$.codigoCurto").value(codigo));
        get("/me/agendamentos", cliente.token()).andExpect(status().isOk())
                .andExpect(jsonPath("$.itens[0].codigoCurto").value(codigo));

        String visitante = mvc.perform(MockMvcRequestBuilders.post("/agendamentos/guest").contentType(MediaType.APPLICATION_JSON)
                .content(corpoGuest(servico, barbeiro, as(11, 0))).with(ContaDeTeste.ip(ContaDeTeste.ipNovo())))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String idVisitante = JsonPath.read(visitante, "$.id");
        String codigoVisitante = JsonPath.read(visitante, "$.codigoCurto");
        mvc.perform(MockMvcRequestBuilders.get("/agendamentos/guest/" + idVisitante)
                .header("X-Guest-Token", (String) JsonPath.read(visitante, "$.tokenGuest")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.codigoCurto").value(codigoVisitante))
                .andExpect(jsonPath("$.tokenGuest").doesNotExist());

        String agenda = get("/admin/agenda?data=2026-12-01", admin).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        List<String> naAgenda = JsonPath.read(agenda, "$[?(@.id == '" + id + "')].codigoCurto");
        assertThat(naAgenda).containsExactly(codigo);

        Number versao = JsonPath.read(criada, "$.version");
        patchStatus(UUID.fromString(id), admin, corpoDeCancelamento("cliente avisou", versao.longValue()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELADO"))
                .andExpect(jsonPath("$.codigoCurto").value(codigo));
        assertThat(jdbc.queryForObject("SELECT codigo_curto FROM reserva WHERE id = ?::uuid", String.class, id))
                .isEqualTo(codigo);
        get("/agendamentos/" + id, cliente.token()).andExpect(status().isOk())
                .andExpect(jsonPath("$.codigoCurto").value(codigo));
    }

    @Test
    @DisplayName("A221: o codigoCurto no lugar do token é 404, e o cliente não escolhe o código no corpo")
    void naoAutentica() throws Exception {
        Conta admin = conta("ADMIN", "BARBEIRO");
        UUID barbeiro = barbeiroDaConta(admin.id());
        UUID servico = DadosDeTeste.servico(jdbc, "Corte clássico", 30, 4500, true);

        String visitante = mvc.perform(MockMvcRequestBuilders.post("/agendamentos/guest").contentType(MediaType.APPLICATION_JSON)
                .content(corpoGuest(servico, barbeiro, as(11, 0))).with(ContaDeTeste.ip(ContaDeTeste.ipNovo())))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(visitante, "$.id");
        String codigo = JsonPath.read(visitante, "$.codigoCurto");

        mvc.perform(MockMvcRequestBuilders.get("/agendamentos/guest/" + id).header("X-Guest-Token", codigo))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("RECURSO_NAO_ENCONTRADO"));

        long antes = jdbc.queryForObject("SELECT count(*) FROM reserva", Long.class);
        mvc.perform(MockMvcRequestBuilders.post("/agendamentos/guest").contentType(MediaType.APPLICATION_JSON)
                .content("""
                        { "servicoId": "%s", "barbeiroId": "%s", "inicio": "%s",
                          "nome": "Visitante Teste", "email": "visitante@exemplo.test", "whatsapp": "(11) 90000-0002",
                          "codigoCurto": "K7Q-29M" }
                        """.formatted(servico, barbeiro, as(16, 0)))
                .with(ContaDeTeste.ip(ContaDeTeste.ipNovo())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("CAMPO_DESCONHECIDO"));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM reserva", Long.class)).isEqualTo(antes);
    }

    private org.springframework.test.web.servlet.ResultActions reservarCliente(Conta cliente, UUID servico, UUID barbeiro,
            int hora) throws Exception {
        return mvc.perform(MockMvcRequestBuilders.post("/agendamentos").header(HttpHeaders.AUTHORIZATION, "Bearer " + cliente.token())
                .contentType(MediaType.APPLICATION_JSON).content(corpo(servico, barbeiro, as(hora, 0))));
    }
}
