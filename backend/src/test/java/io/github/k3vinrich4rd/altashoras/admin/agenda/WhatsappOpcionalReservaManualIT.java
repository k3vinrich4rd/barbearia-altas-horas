package io.github.k3vinrich4rd.altashoras.admin.agenda;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

import io.github.k3vinrich4rd.altashoras.admin.PainelBase;
import io.github.k3vinrich4rd.altashoras.agenda.PainelDaAgenda;
import io.github.k3vinrich4rd.altashoras.agenda.reserva.ReservarHorario;

/**
 * Fatia 25G-3 (D240, telas E13 e F07): o WhatsApp opcional de quem o barbeiro marca pelo painel. Não é o cadastro da
 * conta nem a reserva do visitante. Números fictícios.
 */
class WhatsappOpcionalReservaManualIT extends PainelBase {

    private static final String DIA = "2026-12-01";
    private static final String MASCARA = "(11) 90000-0002";
    private static final String DIGITOS = "11900000002";
    private static final String SO_DIGITOS = "11900000003";

    private ResultActions criar(Conta quem, String corpo) throws Exception {
        var pedido = MockMvcRequestBuilders.post("/admin/agendamentos").contentType(MediaType.APPLICATION_JSON).content(corpo);
        if (quem != null) {
            pedido = pedido.header(HttpHeaders.AUTHORIZATION, "Bearer " + quem.token());
        }
        return mvc.perform(pedido);
    }

    private String corpo(UUID servico, UUID barbeiro, OffsetDateTime inicio, String nome, String whatsapp) {
        StringBuilder b = new StringBuilder("{ \"servicoId\": \"" + servico + "\", \"barbeiroId\": \"" + barbeiro
                + "\", \"inicio\": \"" + inicio + "\"");
        if (nome != null) {
            b.append(", \"nomeCliente\": \"").append(nome).append('"');
        }
        if (whatsapp != null) {
            b.append(", \"whatsappCliente\": \"").append(whatsapp).append('"');
        }
        return b.append(" }").toString();
    }

    private long reservas() {
        return jdbc.queryForObject("SELECT count(*) FROM reserva", Long.class);
    }

    private static List<String> whatsapps(String json, String caminho, UUID id) {
        return JsonPath.read(json, caminho.formatted(id));
    }

    @Test
    @DisplayName("A228: a máscara volta só com dígitos no POST, na lista e na grade; só dígitos também grava; vazio fica ausente")
    void gravaEDevolve() throws Exception {
        Massa m = massa();

        String criada = criar(m.contaA(), corpo(m.servico(), m.barbeiroA(), as(15, 0), "Fulano de Tal", MASCARA))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.origem").value("MANUAL"))
                .andExpect(jsonPath("$.status").value("CONFIRMADO"))
                .andExpect(jsonPath("$.cliente.nome").value("Fulano de Tal"))
                .andExpect(jsonPath("$.cliente.whatsapp").value(DIGITOS))
                .andExpect(jsonPath("$.cliente.comConta").value(false))
                .andExpect(jsonPath("$.cliente.atendimentos").value(nullValue()))
                .andReturn().getResponse().getContentAsString();
        UUID id = UUID.fromString(JsonPath.read(criada, "$.id"));
        assertThat(jdbc.queryForObject("SELECT whatsapp_cliente FROM reserva WHERE id = ?", String.class, id)).isEqualTo(DIGITOS);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM reserva_guest WHERE reserva_id = ?", Long.class, id)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM cobranca WHERE reserva_id = ?", Long.class, id)).isZero();

        String lista = get("/admin/agenda?data=" + DIA, m.admin()).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String grade = get("/admin/agenda/dia?data=" + DIA, m.admin()).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(whatsapps(lista, "$[?(@.id == '%s')].cliente.whatsapp", id)).containsExactly(DIGITOS);
        assertThat(whatsapps(grade, "$.colunas[*].agendamentos[?(@.id == '%s')].cliente.whatsapp", id)).containsExactly(DIGITOS);

        criar(m.contaA(), corpo(m.servico(), m.barbeiroA(), as(15, 30), null, SO_DIGITOS))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.cliente.whatsapp").value(SO_DIGITOS))
                .andExpect(jsonPath("$.cliente.nome").value("Sem nome"));
        assertThat(jdbc.queryForObject("SELECT whatsapp_cliente FROM reserva WHERE inicio = ?", String.class, as(15, 30)))
                .isEqualTo(SO_DIGITOS);

        for (String vazio : new String[] {null, "", "   "}) {
            OffsetDateTime hora = vazio == null ? as(16, 0) : "   ".equals(vazio) ? as(16, 30) : as(17, 0);
            criar(m.contaA(), corpo(m.servico(), m.barbeiroA(), hora, null, vazio))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.cliente.whatsapp").doesNotExist());
            assertThat(jdbc.queryForObject("SELECT whatsapp_cliente FROM reserva WHERE inicio = ?", String.class, hora)).isNull();
        }
    }

    @Test
    @DisplayName("A229: máscara inválida é 400 e nada grava; cadastro e visitante sem WhatsApp continuam 400")
    void validacaoEObrigatorios() throws Exception {
        Massa m = massa();
        long antes = reservas();
        long contas = jdbc.queryForObject("SELECT count(*) FROM usuario", Long.class);

        criar(m.contaA(), corpo(m.servico(), m.barbeiroA(), as(15, 0), null, "119000000"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDACAO_INVALIDA"))
                .andExpect(jsonPath("$.errors.length()").value(1))
                .andExpect(jsonPath("$.errors[0].field").value("whatsappCliente"))
                .andExpect(jsonPath("$.errors[0].message").value("deve ter de 10 a 13 dígitos"));
        criar(m.contaA(), corpo(m.servico(), m.barbeiroA(), as(15, 0), null, "55119000000021"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("whatsappCliente"))
                .andExpect(jsonPath("$.errors[0].message").value("deve ter de 10 a 13 dígitos"));
        criar(m.contaA(), corpo(m.servico(), m.barbeiroA(), as(15, 0), null, "11-90000-000a"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].message").value("formato inválido"));
        String vinteEUm = "(21) 98765-4321" + " ".repeat(6);
        assertThat(vinteEUm).hasSize(21);
        criar(m.contaA(), corpo(m.servico(), m.barbeiroA(), as(15, 0), null, vinteEUm))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].message").value("deve ter no máximo 20 caracteres"));
        criar(m.contaA(), corpo(m.servico(), m.barbeiroA(), as(15, 0), null, "9".repeat(5000)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].message").value("deve ter no máximo 20 caracteres"));

        for (String bruto : List.of(
                "{ \"whatsappCliente\": 21987654321 }",
                "{ \"whatsappCliente\": true }",
                "{ \"whatsappCliente\": { \"numero\": \"21987654321\" } }",
                "{ \"whatsappCliente\": [\"21987654321\"] }")) {
            String corpo = "{ \"servicoId\": \"" + m.servico() + "\", \"barbeiroId\": \"" + m.barbeiroA()
                    + "\", \"inicio\": \"" + as(15, 0) + "\", " + bruto.substring(1);
            criar(m.contaA(), corpo).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("JSON_MALFORMADO"))
                    .andExpect(jsonPath("$.traceId").isNotEmpty());
        }

        for (String extra : List.of(
                "\"whatsapp\": \"11912345678\"",
                "\"email\": \"pessoa@exemplo.test\"",
                "\"cpf\": \"12345678909\"")) {
            criar(m.contaA(), corpo(m.servico(), m.barbeiroA(), as(15, 0), null, null).replace(" }", ", " + extra + " }"))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("CAMPO_DESCONHECIDO"));
        }
        assertThat(reservas()).isEqualTo(antes);

        String email = "sem.whatsapp." + UUID.randomUUID() + "@exemplo.test";
        mvc.perform(MockMvcRequestBuilders.post("/auth/cadastro").contentType(MediaType.APPLICATION_JSON).content("""
                { "nome": "Cliente Sem Whats", "email": "%s", "senha": "Senha-de-teste-123" }
                """.formatted(email))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDACAO_INVALIDA"))
                .andExpect(jsonPath("$.errors[0].field").value("whatsapp"));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM usuario WHERE email = ?", Long.class, email)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM usuario", Long.class)).isEqualTo(contas);

        mvc.perform(MockMvcRequestBuilders.post("/agendamentos/guest").contentType(MediaType.APPLICATION_JSON).content("""
                { "servicoId": "%s", "barbeiroId": "%s", "inicio": "%s", "nome": "Visitante Teste",
                  "email": "visitante.sem.%s@exemplo.test" }
                """.formatted(m.servico(), m.barbeiroA(), as(18, 0), UUID.randomUUID())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDACAO_INVALIDA"))
                .andExpect(jsonPath("$.errors[0].field").value("whatsapp"));
        assertThat(reservas()).isEqualTo(antes);
    }

    @Test
    @DisplayName("A230: ADMIN e o barbeiro da reserva veem o número; o outro barbeiro e o cliente não; conta e visitante seguem com o deles")
    void quemVe() throws Exception {
        Massa m = massa();
        String criada = criar(m.contaA(), corpo(m.servico(), m.barbeiroA(), as(15, 0), "Fulano de Tal", MASCARA))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        UUID id = UUID.fromString(JsonPath.read(criada, "$.id"));

        String doAdmin = get("/admin/agenda?data=" + DIA, m.admin()).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(doAdmin).contains("11988880001").contains("11988880002");
        assertThat(whatsapps(doAdmin, "$[?(@.id == '%s')].cliente.whatsapp", id)).containsExactly(DIGITOS);
        assertThat(whatsapps(get("/admin/agenda/dia?data=" + DIA, m.admin()).andReturn().getResponse().getContentAsString(),
                "$.colunas[*].agendamentos[?(@.id == '%s')].cliente.whatsapp", id)).containsExactly(DIGITOS);

        String doDono = get("/admin/agenda?data=" + DIA, m.contaA()).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(whatsapps(doDono, "$[?(@.id == '%s')].cliente.whatsapp", id)).containsExactly(DIGITOS);

        String doOutro = get("/admin/agenda?data=" + DIA, m.contaB()).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String gradeDoOutro = get("/admin/agenda/dia?data=" + DIA, m.contaB()).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(doOutro).doesNotContain(DIGITOS).doesNotContain(id.toString());
        assertThat(gradeDoOutro).doesNotContain(DIGITOS).doesNotContain(id.toString());

        Conta cliente = conta("CLIENTE");
        get("/agendamentos/" + id, cliente).andExpect(status().isNotFound());
        String minhas = get("/me/agendamentos", cliente).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(minhas).doesNotContain(id.toString()).doesNotContain(DIGITOS);
        mvc.perform(MockMvcRequestBuilders.get("/agendamentos/guest/" + id).header("X-Guest-Token", "x".repeat(43)))
                .andExpect(status().isNotFound());
    }

    @Test
    @ExtendWith(OutputCaptureExtension.class)
    @DisplayName("A232: log, auditoria e toString não trazem o número; o alcance também não")
    void privacidade(CapturedOutput saida) throws Exception {
        assertThat(new ReservaManualRequest(null, null, UUID.randomUUID(), as(15, 0), "Fulano de Tal", "obs", MASCARA).toString())
                .doesNotContain(DIGITOS).doesNotContain("90000").doesNotContain("Fulano");
        assertThat(new PainelDaAgenda.NovaReservaManual(List.of(UUID.randomUUID()), UUID.randomUUID(), as(15, 0),
                "Fulano de Tal", "obs", DIGITOS).toString()).doesNotContain(DIGITOS).doesNotContain("Fulano");
        assertThat(new ReservarHorario.Manual(List.of(UUID.randomUUID()), UUID.randomUUID(), as(15, 0),
                "Fulano de Tal", "obs", DIGITOS, UUID.randomUUID()).toString()).doesNotContain(DIGITOS).doesNotContain("Fulano");

        Massa m = massa();
        String criada = criar(m.contaA(), corpo(m.servico(), m.barbeiroA(), as(15, 0), "Fulano de Tal", MASCARA))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        UUID id = UUID.fromString(JsonPath.read(criada, "$.id"));
        criar(m.contaA(), corpo(m.servico(), m.barbeiroA(), as(15, 0), "Fulano de Tal", MASCARA))
                .andExpect(status().isConflict());
        criar(m.contaA(), corpo(m.servico(), m.barbeiroA(), as(15, 30), null, "123456789"))
                .andExpect(status().isBadRequest());

        String detalhe = jdbc.queryForObject("""
                SELECT detalhe::text FROM auditoria_admin
                WHERE acao = 'AGENDAMENTO_MANUAL_CRIADO' AND recurso_id = ?
                """, String.class, id);
        assertThat(detalhe).doesNotContain(DIGITOS).doesNotContain("90000").doesNotContain("Fulano");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM reserva_guest WHERE reserva_id = ?", Long.class, id)).isZero();

        String alcance = get("/admin/alcance", m.admin()).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(alcance).doesNotContain(DIGITOS).doesNotContain("90000-0002");
        assertThat(saida.getAll()).doesNotContain(DIGITOS).doesNotContain(MASCARA).doesNotContain("90000-0002")
                .doesNotContain("123456789").doesNotContain("Fulano");
    }
}
