package io.github.k3vinrich4rd.altashoras.agenda.disponibilidade;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.util.Map;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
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
 * Fatia 25G-5 (D242, contrato 1.17.0): o chip "Próximo horário livre" da home. Contexto próprio. O dono é o Eduardo do
 * catálogo (terça a sábado, 07h–12h e 13h–20h) ligado a uma conta ADMIN. "Terça, 15/12, às 10:00" é 15/12/2026, terça.
 */
@SpringBootTest(properties = "app.teste.contexto=proximo-horario")
@AutoConfigureMockMvc
@Import({PostgresTestcontainers.class, RelogioFixoDeTeste.class})
class ProximoHorarioLivreIT {

    private static final UUID EDUARDO = UUID.fromString("b0000000-0000-4000-8000-000000000001");
    private static final UUID CORTE = UUID.fromString("6f1c2a8e-0000-4000-8000-000000000001");
    private static final UUID CURTO_A = UUID.fromString("6f1c2a8e-0000-4000-8000-0000000000a1");
    private static final UUID CURTO_B = UUID.fromString("6f1c2a8e-0000-4000-8000-0000000000a2");
    private static final UUID DONO_MENOR = UUID.fromString("a0000000-0000-4000-8000-000000000001");
    private static final UUID DONO_MAIOR = UUID.fromString("c0000000-0000-4000-8000-000000000001");
    private static final String WHATSAPP_DO_DONO = "11996941689";
    private static final String WHATSAPP_DO_CLIENTE = "11900000001";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    RelogioFixoDeTeste.RelogioAjustavel relogio;

    private Instant agora;

    @BeforeEach
    void limpa() {
        jdbc.update("UPDATE configuracao_agenda SET granularidade_min = 60, intervalo_entre_atendimentos_min = 0, "
                + "horizonte_dias = 365 WHERE id = 1");
        jdbc.update("DELETE FROM reserva");
        jdbc.update("DELETE FROM folga");
        jdbc.update("DELETE FROM jornada WHERE barbeiro_id <> ?", EDUARDO);
        jdbc.update("DELETE FROM barbeiro WHERE id <> ?", EDUARDO);
        jdbc.update("UPDATE barbeiro SET ativo = true, usuario_id = NULL WHERE id = ?", EDUARDO);
        jdbc.update("DELETE FROM servico WHERE nome LIKE 'Curto %'");
        jdbc.update("UPDATE servico SET ativo = true, duracao_min = 60");
        garantirJornada(EDUARDO);
        relogio.reiniciar();
    }

    @AfterEach
    void voltaORelogio() {
        relogio.reiniciar();
    }

    @Test
    @DisplayName("A239: terça 15/12/2026 09:30, dono livre → 10:00 do Eduardo, 60 min, corte; anônimo e cliente iguais; sem WhatsApp, e-mail nem CPF")
    void oExemploDaHome() throws Exception {
        ligarEduardo();
        agora(2026, 12, 15, 9, 30);

        String anonimo = corpo();
        assertThat(anonimo).contains("\"horario\":\"2026-12-15T10:00:00-03:00\"");
        Map<String, Object> json = JsonPath.read(anonimo, "$");
        assertThat(json.get("fuso")).isEqualTo("America/Sao_Paulo");
        assertThat(numero(json, "duracaoMin")).isEqualTo(60);
        assertThat(json.get("servicoId")).isEqualTo(CORTE.toString());
        assertThat(json.get("barbeiroId")).isEqualTo(EDUARDO.toString());
        assertThat(json.get("nomeExibicao")).isEqualTo("Eduardo Candido");
        assertThat(anonimo).doesNotContain(WHATSAPP_DO_DONO).doesNotContain("whatsapp").doesNotContain("email")
                .doesNotContain("cpf");

        var cliente = ContaDeTeste.cadastrar(mvc);
        String token = ContaDeTeste.entrar(mvc, cliente.email(), cliente.senha()).acesso();
        String logado = mvc.perform(get("/disponibilidade/proximo").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<String>read(logado, "$.horario")).isEqualTo("2026-12-15T10:00:00-03:00");
        assertThat(logado).doesNotContain(WHATSAPP_DO_CLIENTE).doesNotContain(cliente.email())
                .doesNotContain(WHATSAPP_DO_DONO).doesNotContain("@exemplo.test");
    }

    @Test
    @DisplayName("A240: domingo pula para terça 07:00; ocupado e almoço empurram; vencido e status que não ocupa não empurram; folga de manhã e férias pulam o dia")
    void expedienteEBloqueio() throws Exception {
        ligarEduardo();

        agora(2026, 12, 13, 10, 0);
        assertThat(horario()).isEqualTo("2026-12-15T07:00:00-03:00");

        agora(2026, 12, 15, 9, 30);
        ocupar(EDUARDO, em(2026, 12, 15, 10), em(2026, 12, 15, 11), "CONFIRMADO", null);
        assertThat(horario()).isEqualTo("2026-12-15T11:00:00-03:00");
        ocupar(EDUARDO, em(2026, 12, 15, 11), em(2026, 12, 15, 12), "AGUARDANDO_PAGAMENTO", agora.plusSeconds(3600));
        assertThat(horario()).isEqualTo("2026-12-15T13:00:00-03:00");

        jdbc.update("DELETE FROM reserva");
        ocupar(EDUARDO, em(2026, 12, 15, 10), em(2026, 12, 15, 11), "AGUARDANDO_PAGAMENTO", agora.minusSeconds(60));
        ocupar(EDUARDO, em(2026, 12, 15, 10), em(2026, 12, 15, 11), "CANCELADO", null);
        ocupar(EDUARDO, em(2026, 12, 15, 10), em(2026, 12, 15, 11), "EXPIRADO", null);
        ocupar(EDUARDO, em(2026, 12, 15, 10), em(2026, 12, 15, 11), "CONCLUIDO", null);
        ocupar(EDUARDO, em(2026, 12, 15, 10), em(2026, 12, 15, 11), "NAO_COMPARECEU", null);
        assertThat(horario()).isEqualTo("2026-12-15T10:00:00-03:00");

        jdbc.update("DELETE FROM reserva");
        agora(2026, 12, 15, 6, 0);
        folga(EDUARDO, em(2026, 12, 15, 7), em(2026, 12, 15, 13), "FOLGA");
        assertThat(horario()).isEqualTo("2026-12-15T13:00:00-03:00");

        jdbc.update("DELETE FROM folga");
        agora(2026, 12, 13, 10, 0);
        folga(EDUARDO, em(2026, 12, 15, 0), em(2026, 12, 17, 0), "FERIAS");
        assertThat(horario()).isEqualTo("2026-12-17T07:00:00-03:00");
    }

    @Test
    @DisplayName("A241: a equipe não entra; empate de donos fica com o menor id; sem jornada, inativo, sem dono ou horizonte fechado o horário é nulo; sem serviço, o resto também")
    void soODonoEQuandoNaoHa() throws Exception {
        ligarEduardo();
        UUID equipe = novoBarbeiro(UUID.randomUUID(), "Equipe Livre", false);
        agora(2026, 12, 15, 9, 30);
        folga(EDUARDO, em(2026, 12, 15, 7), em(2026, 12, 15, 13), "FOLGA");
        Map<String, Object> daTarde = json();
        assertThat(daTarde.get("horario")).isEqualTo("2026-12-15T13:00:00-03:00");
        assertThat(daTarde.get("barbeiroId")).isEqualTo(EDUARDO.toString()).isNotEqualTo(equipe.toString());

        jdbc.update("DELETE FROM folga");
        jdbc.update("UPDATE barbeiro SET ativo = false, usuario_id = NULL WHERE id = ?", EDUARDO);
        novoBarbeiro(DONO_MENOR, "Dono Cedo", true);
        novoBarbeiro(DONO_MAIOR, "Dono Tarde", true);
        Map<String, Object> empate = json();
        assertThat(empate.get("horario")).isEqualTo("2026-12-15T10:00:00-03:00");
        assertThat(empate.get("barbeiroId")).isEqualTo(DONO_MENOR.toString());
        assertThat(empate.get("nomeExibicao")).isEqualTo("Dono Cedo");

        jdbc.update("UPDATE barbeiro SET ativo = false, usuario_id = NULL WHERE id <> ?", EDUARDO);
        jdbc.update("UPDATE barbeiro SET ativo = true WHERE id = ?", EDUARDO);
        ligarEduardo();
        jdbc.update("DELETE FROM jornada WHERE barbeiro_id = ?", EDUARDO);
        assertSemHorario(60, CORTE);

        garantirJornada(EDUARDO);
        jdbc.update("UPDATE barbeiro SET ativo = false WHERE id = ?", EDUARDO);
        assertSemHorario(60, CORTE);

        jdbc.update("UPDATE barbeiro SET ativo = true, usuario_id = NULL WHERE id = ?", EDUARDO);
        assertSemHorario(60, CORTE);

        ligarEduardo();
        jdbc.update("UPDATE configuracao_agenda SET horizonte_dias = 7 WHERE id = 1");
        folga(EDUARDO, em(2026, 12, 15, 0), em(2026, 12, 23, 0), "FOLGA");
        assertSemHorario(60, CORTE);

        jdbc.update("UPDATE servico SET ativo = false");
        Map<String, Object> semServico = json();
        assertThat(semServico.get("fuso")).isEqualTo("America/Sao_Paulo");
        assertThat(semServico.get("horario")).isNull();
        assertThat(semServico.get("duracaoMin")).isNull();
        assertThat(semServico.get("servicoId")).isNull();
        assertThat(semServico.get("barbeiroId")).isNull();
        assertThat(semServico.get("nomeExibicao")).isNull();
        assertThat(semServico).containsKeys("fuso", "horario", "duracaoMin", "servicoId", "barbeiroId", "nomeExibicao");
    }

    @Test
    @DisplayName("A242: duração do serviço ativo mais curto (empate no menor id); inativo não conta; intervalo e grade vêm da configuração")
    void duracaoEGradeDoBanco() throws Exception {
        ligarEduardo();
        curto(CURTO_A, "Curto A");
        curto(CURTO_B, "Curto B");
        agora(2026, 12, 15, 9, 30);
        ocupar(EDUARDO, em(2026, 12, 15, 10, 30), em(2026, 12, 15, 11), "CONFIRMADO", null);

        Map<String, Object> curto = json();
        assertThat(curto.get("horario")).isEqualTo("2026-12-15T10:00:00-03:00");
        assertThat(numero(curto, "duracaoMin")).isEqualTo(30);
        assertThat(curto.get("servicoId")).isEqualTo(CURTO_A.toString());

        jdbc.update("UPDATE servico SET ativo = false WHERE id IN (?, ?)", CURTO_A, CURTO_B);
        Map<String, Object> deUmaHora = json();
        assertThat(deUmaHora.get("horario")).isEqualTo("2026-12-15T11:00:00-03:00");
        assertThat(numero(deUmaHora, "duracaoMin")).isEqualTo(60);
        assertThat(deUmaHora.get("servicoId")).isEqualTo(CORTE.toString());

        jdbc.update("DELETE FROM reserva");
        jdbc.update("UPDATE configuracao_agenda SET intervalo_entre_atendimentos_min = 60 WHERE id = 1");
        agora(2026, 12, 15, 10, 10);
        assertThat(horario()).isEqualTo("2026-12-15T13:00:00-03:00");

        jdbc.update("UPDATE configuracao_agenda SET intervalo_entre_atendimentos_min = 0, granularidade_min = 30 WHERE id = 1");
        assertThat(horario()).isEqualTo("2026-12-15T10:30:00-03:00");
    }

    private void assertSemHorario(int duracao, UUID servico) throws Exception {
        Map<String, Object> json = json();
        assertThat(json.get("fuso")).isEqualTo("America/Sao_Paulo");
        assertThat(json.get("horario")).isNull();
        assertThat(json.get("barbeiroId")).isNull();
        assertThat(json.get("nomeExibicao")).isNull();
        assertThat(numero(json, "duracaoMin")).isEqualTo(duracao);
        assertThat(json.get("servicoId")).isEqualTo(servico.toString());
        assertThat(corpo().replace(" ", "")).contains("\"horario\":null");
    }

    private String horario() throws Exception {
        return JsonPath.read(corpo(), "$.horario");
    }

    private Map<String, Object> json() throws Exception {
        return JsonPath.read(corpo(), "$");
    }

    private String corpo() throws Exception {
        return mvc.perform(get("/disponibilidade/proximo"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andReturn().getResponse().getContentAsString();
    }

    private void agora(int ano, int mes, int dia, int hora, int minuto) {
        agora = ZonedDateTime.of(ano, mes, dia, hora, minuto, 0, 0, RelogioFixoDeTeste.FUSO).toInstant();
        relogio.definir(agora);
    }

    private static OffsetDateTime em(int ano, int mes, int dia, int hora) {
        return em(ano, mes, dia, hora, 0);
    }

    private static OffsetDateTime em(int ano, int mes, int dia, int hora, int minuto) {
        return DadosDeTeste.em(LocalDate.of(ano, mes, dia), hora, minuto);
    }

    private void ligarEduardo() {
        UUID conta = contaAdmin();
        jdbc.update("UPDATE barbeiro SET usuario_id = ?, ativo = true WHERE id = ?", conta, EDUARDO);
    }

    private UUID contaAdmin() {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO usuario (id, nome, email) VALUES (?, 'Dono Teste', ?)", id,
                "dono." + id + "@exemplo.test");
        jdbc.update("INSERT INTO usuario_papel (usuario_id, papel) VALUES (?, 'ADMIN')", id);
        jdbc.update("INSERT INTO usuario_papel (usuario_id, papel) VALUES (?, 'BARBEIRO')", id);
        return id;
    }

    private UUID novoBarbeiro(UUID id, String nome, boolean dono) {
        jdbc.update("INSERT INTO barbeiro (id, nome_exibicao, ativo) VALUES (?, ?, true)", id, nome);
        garantirJornada(id);
        if (dono) {
            jdbc.update("UPDATE barbeiro SET usuario_id = ? WHERE id = ?", contaAdmin(), id);
        }
        return id;
    }

    private void garantirJornada(UUID barbeiro) {
        Integer quantas = jdbc.queryForObject("SELECT count(*) FROM jornada WHERE barbeiro_id = ?", Integer.class,
                barbeiro);
        if (quantas != null && quantas > 0) {
            return;
        }
        for (int dia = 2; dia <= 6; dia++) {
            jdbc.update("INSERT INTO jornada (barbeiro_id, dia_semana, hora_inicio, hora_fim) VALUES (?, ?, ?, ?)",
                    barbeiro, dia, LocalTime.of(7, 0), LocalTime.of(12, 0));
            jdbc.update("INSERT INTO jornada (barbeiro_id, dia_semana, hora_inicio, hora_fim) VALUES (?, ?, ?, ?)",
                    barbeiro, dia, LocalTime.of(13, 0), LocalTime.of(20, 0));
        }
    }

    private void curto(UUID id, String nome) {
        jdbc.update("INSERT INTO servico (id, nome, duracao_min, preco_centavos, ativo) VALUES (?, ?, 30, 1500, true)",
                id, nome + " " + id);
    }

    private void ocupar(UUID barbeiro, OffsetDateTime de, OffsetDateTime ate, String status, Instant expiraEm) {
        boolean aguardando = "AGUARDANDO_PAGAMENTO".equals(status);
        boolean pago = "CONFIRMADO".equals(status) || "CONCLUIDO".equals(status) || "NAO_COMPARECEU".equals(status);
        jdbc.update("""
                INSERT INTO reserva (barbeiro_id, servico_id, origem, inicio, fim, fim_ocupacao, status, preco_centavos,
                                     expira_em, aceite_politica_versao, aceite_politica_em)
                VALUES (?, ?, 'GUEST', ?, ?, ?, ?, 4500, ?, ?, ?)
                """, barbeiro, CORTE, de, ate, ate, status,
                aguardando ? OffsetDateTime.ofInstant(expiraEm, ZoneOffset.UTC) : null,
                pago ? 1 : null, pago ? de.minusDays(1) : null);
    }

    private void folga(UUID barbeiro, OffsetDateTime inicio, OffsetDateTime fim, String tipo) {
        jdbc.update("INSERT INTO folga (barbeiro_id, inicio, fim, motivo, tipo) VALUES (?, ?, ?, 'teste', ?)",
                barbeiro, inicio, fim, tipo);
    }

    private static Integer numero(Map<String, Object> json, String campo) {
        Object valor = json.get(campo);
        return valor == null ? null : ((Number) valor).intValue();
    }
}
