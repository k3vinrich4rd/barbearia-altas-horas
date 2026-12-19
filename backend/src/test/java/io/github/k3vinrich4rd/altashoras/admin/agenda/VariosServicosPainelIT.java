package io.github.k3vinrich4rd.altashoras.admin.agenda;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

import io.github.k3vinrich4rd.altashoras.DadosDeTeste;
import io.github.k3vinrich4rd.altashoras.admin.PainelBase;

/**
 * Fatia 25E (contrato 1.15.0, D235) no painel: a reserva manual com {@code servicoIds} (A30, A31) e o que a agenda do
 * painel passa a mostrar ({@code servicos}, {@code duracaoMin}, {@code pagamento}, {@code cliente.comConta} e
 * {@code cliente.atendimentos}). Massa do painel (terça 01/12/2026 às 09:30, grade de 30 min).
 */
class VariosServicosPainelIT extends PainelBase {

    private ResultActions criar(Conta quem, String corpo) throws Exception {
        return mvc.perform(MockMvcRequestBuilders.post("/admin/agendamentos").contentType(MediaType.APPLICATION_JSON)
                .content(corpo).header(HttpHeaders.AUTHORIZATION, "Bearer " + quem.token()));
    }

    private static String corpo(String servicos, UUID barbeiro, OffsetDateTime inicio) {
        return """
                { %s "barbeiroId": "%s", "inicio": "%s" }
                """.formatted(servicos, barbeiro, inicio);
    }

    @Test
    @DisplayName("A30: POST /admin/agendamentos com servicoId e servicoIds juntos, sem nenhum, 5 serviços ou repetido → 400 VALIDACAO_INVALIDA em servicoIds; o 404 do barbeiro alheio continua antes dos erros de serviço (com um serviço que existe e está inativo)")
    void formaDoPedidoNaReservaManual() throws Exception {
        Massa m = massa();
        UUID barba = DadosDeTeste.servico(jdbc, "Barba", 30, 3000, true);
        for (String servicos : List.of(
                "\"servicoId\": \"" + m.servico() + "\", \"servicoIds\": [\"" + barba + "\"],",
                "",
                "\"servicoIds\": [],",
                "\"servicoIds\": [\"" + m.servico() + "\", \"" + barba + "\", \"" + UUID.randomUUID() + "\", \""
                        + UUID.randomUUID() + "\", \"" + UUID.randomUUID() + "\"],",
                "\"servicoIds\": [\"" + barba + "\", \"" + barba + "\"],")) {
            criar(m.admin(), corpo(servicos, m.barbeiroA(), as(15, 0)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("VALIDACAO_INVALIDA"))
                    .andExpect(jsonPath("$.errors[0].field").value("servicoIds"));
        }
        // Serviço que existe e está inativo: daria 422 SERVICO_INATIVO, mas o barbeiro alheio responde 404 antes.
        UUID inativo = DadosDeTeste.servico(jdbc, "Desligado", 60, 3000, false);
        criar(m.contaA(), corpo("\"servicoIds\": [\"" + inativo + "\"],", m.barbeiroB(), as(15, 0)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("RECURSO_NAO_ENCONTRADO"));
        criar(m.contaA(), corpo("\"servicoIds\": [\"" + inativo + "\"],", m.barbeiroA(), as(15, 0)))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("SERVICO_INATIVO"));
    }

    @Test
    @DisplayName("A31: o profissional trava Corte + Barba às 15:00 para si: 201 com servicos, duracaoMin 60 (30 + 30), preço somado, sem pagamento; o bloco que bate numa reserva dá 409 e o que não soma dá 422 SERVICO_NAO_SOMA")
    void reservaManualComVariosServicos() throws Exception {
        Massa m = massa();
        UUID barba = DadosDeTeste.servico(jdbc, "Barba", 30, 3000, true);
        UUID moderno = DadosDeTeste.servico(jdbc, "Moderno", 30, 6000, true);
        jdbc.update("UPDATE servico SET soma_com_outro = false WHERE id = ?", moderno);

        criar(m.contaA(), corpo("\"servicoIds\": [\"" + m.servico() + "\", \"" + barba + "\"],", m.barbeiroA(), as(15, 0)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.servicos.length()").value(2))
                .andExpect(jsonPath("$.servicos[1].id").value(barba.toString()))
                .andExpect(jsonPath("$.duracaoMin").value(60))
                .andExpect(jsonPath("$.precoCentavos").value(7500))
                .andExpect(jsonPath("$.fim").value("2026-12-01T16:00:00-03:00"))
                .andExpect(jsonPath("$.servico.id").value(m.servico().toString()))
                .andExpect(jsonPath("$.pagamento").isEmpty())
                .andExpect(jsonPath("$.cliente.comConta").value(false))
                .andExpect(jsonPath("$.cliente.atendimentos").isEmpty());

        // 13:30 a 14:30 bate na R5? Não: R5 está CANCELADO. 08:30 a 09:30 bate na R1 (CONFIRMADO às 09:00).
        irPara(TERCA, 7, 0);
        Conta contaA = comTokenNovo(m.contaA(), "BARBEIRO");
        criar(contaA, corpo("\"servicoIds\": [\"" + m.servico() + "\", \"" + barba + "\"],", m.barbeiroA(), as(8, 30)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("HORARIO_INDISPONIVEL"));
        criar(contaA, corpo("\"servicoIds\": [\"" + moderno + "\", \"" + barba + "\"],", m.barbeiroA(), as(16, 30)))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("SERVICO_NAO_SOMA"));
    }

    @Test
    @DisplayName("A36 e A37 (1.15.0): na agenda do painel a R1 (cliente com conta, cobrança PAGA) traz pagamento {PIX, PAGA}, comConta true e o nº do atendimento; a do visitante traz comConta false e atendimentos null; toda reserva traz servicos e duracaoMin")
    void agendaDoPainelComOsCamposNovos() throws Exception {
        Massa m = massa();
        // Uma reserva paga anterior da mesma conta: a R1 vira o 2º atendimento.
        reserva(m.barbeiroA(), m.servico(), DadosDeTeste.em(TERCA.minusDays(7), 9, 0), "CONCLUIDO", null,
                m.clienteDaR1(), null);
        // Uma cancelada antes também não conta.
        reserva(m.barbeiroA(), m.servico(), DadosDeTeste.em(TERCA.minusDays(6), 9, 0), "CANCELADO", null,
                m.clienteDaR1(), null);
        // Uma paga anterior com o barbeiro B: entra no total do ADMIN, não na conta do barbeiro A.
        reserva(m.barbeiroB(), m.servico(), DadosDeTeste.em(TERCA.minusDays(5), 9, 0), "CONCLUIDO", null,
                m.clienteDaR1(), null);

        String corpo = get("/admin/agenda?data=2026-12-01", m.admin()).andExpect(status().isOk()).andReturn()
                .getResponse().getContentAsString();
        String r1 = "$[?(@.id == '" + m.r1() + "')]";
        String r2 = "$[?(@.id == '" + m.r2() + "')]";
        assertThat(JsonPath.<List<String>>read(corpo, r1 + ".pagamento.metodo")).containsExactly("PIX");
        assertThat(JsonPath.<List<String>>read(corpo, r1 + ".pagamento.status")).containsExactly("PAGA");
        assertThat(JsonPath.<List<Boolean>>read(corpo, r1 + ".cliente.comConta")).containsExactly(true);
        assertThat(JsonPath.<List<Integer>>read(corpo, r1 + ".cliente.atendimentos")).containsExactly(3);
        assertThat(JsonPath.<List<Integer>>read(corpo, r1 + ".duracaoMin")).containsExactly(30);
        assertThat(JsonPath.<List<Integer>>read(corpo, r1 + ".servicos.length()")).containsExactly(1);
        assertThat(JsonPath.<List<Boolean>>read(corpo, r2 + ".cliente.comConta")).containsExactly(false);
        assertThat(JsonPath.<List<Object>>read(corpo, r2 + ".cliente.atendimentos")).containsExactly((Object) null);
        assertThat(JsonPath.<List<Object>>read(corpo, r2 + ".pagamento")).containsExactly((Object) null);
    }

    @Test
    @DisplayName("A37 (revisão do #219): reserva não paga não soma ela mesma (só as pagas antes; null se zero), e o BARBEIRO conta só os atendimentos do cliente com ele, enquanto o ADMIN vê o total")
    void atendimentosSoPagasEPorBarbeiro() throws Exception {
        Massa m = massa();
        reserva(m.barbeiroA(), m.servico(), DadosDeTeste.em(TERCA.minusDays(7), 9, 0), "CONCLUIDO", null,
                m.clienteDaR1(), null);
        reserva(m.barbeiroB(), m.servico(), DadosDeTeste.em(TERCA.minusDays(5), 9, 0), "NAO_COMPARECEU", null,
                m.clienteDaR1(), null);
        // Pendente (ainda no prazo) da mesma conta, às 15:00 com o barbeiro A: vale as pagas antes, sem somar ela.
        UUID pendente = reserva(m.barbeiroA(), m.servico(), as(15, 0), "AGUARDANDO_PAGAMENTO", as(9, 50).toInstant(),
                m.clienteDaR1(), null);
        // Pendente de uma conta sem nenhuma paga: null, não 0 (o contrato pede mínimo 1).
        UUID semPagas = reserva(m.barbeiroA(), m.servico(), as(16, 0), "AGUARDANDO_PAGAMENTO", as(9, 50).toInstant(),
                cliente("Paulo Novo Teste", "11988880009"), null);

        String doAdmin = get("/admin/agenda?data=2026-12-01", m.admin()).andExpect(status().isOk()).andReturn()
                .getResponse().getContentAsString();
        assertThat(atendimentos(doAdmin, m.r1())).containsExactly(3);
        assertThat(atendimentos(doAdmin, pendente)).containsExactly(3);
        assertThat(atendimentos(doAdmin, semPagas)).containsExactly((Object) null);
        // R5 é CANCELADO de uma conta sem outra paga: null.
        assertThat(atendimentos(doAdmin, m.r5())).containsExactly((Object) null);

        String doBarbeiroA = get("/admin/agenda?data=2026-12-01", m.contaA()).andExpect(status().isOk()).andReturn()
                .getResponse().getContentAsString();
        assertThat(atendimentos(doBarbeiroA, m.r1())).containsExactly(2);
        assertThat(atendimentos(doBarbeiroA, pendente)).containsExactly(2);
        assertThat(atendimentos(doBarbeiroA, semPagas)).containsExactly((Object) null);
    }

    private static List<Object> atendimentos(String corpo, UUID reserva) {
        return JsonPath.read(corpo, "$[?(@.id == '" + reserva + "')].cliente.atendimentos");
    }
}
