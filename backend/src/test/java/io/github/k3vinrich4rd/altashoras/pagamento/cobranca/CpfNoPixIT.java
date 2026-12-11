package io.github.k3vinrich4rd.altashoras.pagamento.cobranca;

import static io.github.k3vinrich4rd.altashoras.pagamento.PagamentosDeTeste.TOKEN_DO_WEBHOOK;
import static io.github.k3vinrich4rd.altashoras.pagamento.PagamentosDeTeste.as;
import static io.github.k3vinrich4rd.altashoras.pagamento.PagamentosDeTeste.chaveNova;
import static io.github.k3vinrich4rd.altashoras.pagamento.PagamentosDeTeste.cobrarComoVisitante;
import static io.github.k3vinrich4rd.altashoras.pagamento.PagamentosDeTeste.corpoDaCobranca;
import static io.github.k3vinrich4rd.altashoras.pagamento.PagamentosDeTeste.corpoDoWebhook;
import static io.github.k3vinrich4rd.altashoras.pagamento.PagamentosDeTeste.enviarWebhook;
import static io.github.k3vinrich4rd.altashoras.pagamento.PagamentosDeTeste.esperar;
import static io.github.k3vinrich4rd.altashoras.pagamento.PagamentosDeTeste.idDoProvedor;
import static io.github.k3vinrich4rd.altashoras.pagamento.PagamentosDeTeste.reservarComoVisitante;
import static io.github.k3vinrich4rd.altashoras.pagamento.PagamentosDeTeste.statusDaReserva;
import static io.github.k3vinrich4rd.altashoras.pagamento.PagamentosDeTeste.versaoVigente;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;

import io.github.k3vinrich4rd.altashoras.DadosDeTeste;
import io.github.k3vinrich4rd.altashoras.PostgresTestcontainers;
import io.github.k3vinrich4rd.altashoras.RelogioFixoDeTeste;
import io.github.k3vinrich4rd.altashoras.RelogioFixoDeTeste.RelogioAjustavel;
import io.github.k3vinrich4rd.altashoras.admin.notificacao.CanaisFalsos;
import io.github.k3vinrich4rd.altashoras.admin.notificacao.CanalFalso;
import io.github.k3vinrich4rd.altashoras.admin.notificacao.canal.AvisoParaEnvio;
import io.github.k3vinrich4rd.altashoras.admin.notificacao.canal.Canal;
import io.github.k3vinrich4rd.altashoras.admin.notificacao.canal.DestinoDoAviso;
import io.github.k3vinrich4rd.altashoras.admin.notificacao.canal.EmailCanal;
import io.github.k3vinrich4rd.altashoras.admin.notificacao.canal.ResultadoDoEnvio;
import io.github.k3vinrich4rd.altashoras.comum.valor.CpfDeTeste;
import io.github.k3vinrich4rd.altashoras.pagamento.GatewayFalsoDeTeste;
import io.github.k3vinrich4rd.altashoras.pagamento.GatewayFalsoDeTeste.GatewayFalso;
import io.github.k3vinrich4rd.altashoras.pagamento.PagamentosDeTeste.ReservaGuest;
import io.github.k3vinrich4rd.altashoras.plataforma.EmissorDeToken;

/**
 * Fatia 26 (R9, R30, ADR 0009): o CPF pedido no pagamento (Pix ou cartão) é validado pela classe Cpf, vai só ao provedor de pagamento e não
 * fica em lugar nenhum: banco (todas as tabelas e o histórico do Flyway), log, aviso ao barbeiro, e-mail nem respostas
 * do painel. O CPF é sintético ({@link CpfDeTeste}) e as asserções nunca imprimem o número: em caso de falha, a mensagem
 * diz só onde ele apareceu.
 */
@SpringBootTest(properties = "app.teste.contexto=cpf-no-pix")
@AutoConfigureMockMvc
@Import({PostgresTestcontainers.class, RelogioFixoDeTeste.class, GatewayFalsoDeTeste.class, CanaisFalsos.class})
@ExtendWith(OutputCaptureExtension.class)
class CpfNoPixIT {

    private static final CpfDeTeste CPF = CpfDeTeste.com("111222333");
    private static final CpfDeTeste OUTRO_CPF = CpfDeTeste.com("999888777");

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    GatewayFalso gateway;

    @Autowired
    RelogioAjustavel relogio;

    @Autowired
    EmissorDeToken emissor;

    @Autowired
    @Qualifier("falsoWebPush")
    CanalFalso falsoWebPush;

    @Autowired
    @Qualifier("falsoEmail")
    CanalFalso falsoEmail;

    private UUID barbeiro;
    private UUID servico;

    /** O barbeiro da reserva tem conta própria (BARBEIRO) e um aparelho inscrito; o dono é uma conta ADMIN. */
    private record Contas(UUID barbeiroUsuario, String barbeiroToken, String donoToken) {
    }

    @BeforeEach
    void dados() {
        gateway.reiniciar();
        assertThat(falsoWebPush).as("Web Push e e-mail são beans diferentes").isNotSameAs(falsoEmail);
        assertThat(falsoWebPush.canal()).isEqualTo(Canal.WEBPUSH);
        assertThat(falsoEmail.canal()).isEqualTo(Canal.EMAIL);
        falsoWebPush.limpar();
        falsoEmail.limpar();
        barbeiro = DadosDeTeste.barbeiro(jdbc, true);
        servico = DadosDeTeste.servico(jdbc, 60);
    }

    @AfterEach
    void voltarRelogio() {
        relogio.reiniciar();
    }

    private Contas contas() {
        UUID usuarioDoBarbeiro = usuario("BARBEIRO");
        jdbc.update("UPDATE barbeiro SET usuario_id = ? WHERE id = ?", usuarioDoBarbeiro, barbeiro);
        jdbc.update("""
                INSERT INTO inscricao_push (id, usuario_id, endpoint, chave_p256dh, chave_auth, criada_em)
                VALUES (?, ?, ?, 'chave-p256dh-de-teste', 'chave-auth-de-teste', now())
                """, UUID.randomUUID(), usuarioDoBarbeiro, "https://fcm.googleapis.com/fcm/send/cpf-" + UUID.randomUUID());
        UUID dono = usuario("ADMIN");
        return new Contas(usuarioDoBarbeiro, token(usuarioDoBarbeiro, "BARBEIRO"), token(dono, "ADMIN"));
    }

    private UUID usuario(String papel) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO usuario (id, nome, email, whatsapp) VALUES (?, 'Equipe Teste', ?, '11900000009')", id,
                "equipe." + id + "@exemplo.test");
        jdbc.update("INSERT INTO usuario_papel (usuario_id, papel) VALUES (?, ?)", id, papel);
        return id;
    }

    private String token(UUID usuario, String papel) {
        return emissor.emitir(usuario, List.of(papel), 0, false).valor();
    }

    /**
     * O fluxo do A2 e do A4: pagamento (Pix ou cartão) com a máscara, a mesma chave de novo, um CPF errado e o pagamento
     * pelo webhook.
     */
    private ReservaGuest pagar(String metodo) throws Exception {
        ReservaGuest reserva = reservarComoVisitante(mvc, barbeiro, servico, as(10, 0));
        int versao = versaoVigente(jdbc);
        String chave = chaveNova();
        assertThat(cobrarComoVisitante(mvc, reserva, chave, corpoDaCobranca(reserva.id(), metodo, CPF.formatado(), versao))
                .andReturn().getResponse().getStatus()).isEqualTo(201);
        // Repetição idempotente (200): sem o CPF e, pela D-2, sem o cpfMascarado (a máscara só vai no 201 da criação).
        MockHttpServletResponse repeticao = cobrarComoVisitante(mvc, reserva, chave,
                corpoDaCobranca(reserva.id(), metodo, CPF.formatado(), versao)).andReturn().getResponse();
        assertThat(repeticao.getStatus()).isEqualTo(200);
        semCpf("resposta do replay idempotente (200)", repeticao.getContentAsString());
        assertThat(repeticao.getContentAsString()).as("o replay não traz cpfMascarado (D-2)").doesNotContain("cpfMascarado")
                .doesNotContain("***.***.***-");
        MockHttpServletResponse invalido = cobrarComoVisitante(mvc, reserva, chaveNova(),
                corpoDaCobranca(reserva.id(), metodo, CPF.comDigitoErrado(), versao)).andReturn().getResponse();
        assertThat(invalido.getStatus()).isEqualTo(400);
        assertThat((String) JsonPath.read(invalido.getContentAsString(), "$.code")).isEqualTo("CPF_INVALIDO");
        semCpf("resposta do 400 CPF_INVALIDO", invalido.getContentAsString());

        String idNoProvedor = idDoProvedor(jdbc, reserva.id());
        gateway.marcarPago(idNoProvedor);
        enviarWebhook(mvc, TOKEN_DO_WEBHOOK, corpoDoWebhook("evt_" + UUID.randomUUID(), "PAYMENT_RECEIVED", idNoProvedor));
        esperar(() -> "CONFIRMADO".equals(statusDaReserva(jdbc, reserva.id())));
        // O aviso ao barbeiro (AvisaBarbeiroDaReserva.aoConfirmar) é assíncrono (outbox do Spring Modulith). Só varre tabelas
        // e log depois de um efeito observável: a publicação do ReservaConfirmada existe E nenhuma ficou pendente (esperar só
        // "pendentes = 0" passaria antes de a publicação ser gravada).
        esperar(() -> jdbc.queryForObject("SELECT count(*) FROM event_publication WHERE event_type LIKE '%ReservaConfirmada'",
                Long.class) > 0
                && jdbc.queryForObject("SELECT count(*) FROM event_publication WHERE completion_date IS NULL",
                        Long.class) == 0);
        return reserva;
    }

    private static void semCpf(String onde, String texto) {
        assertThat(CPF.apareceEm(texto)).as("o CPF apareceu em: " + onde).isFalse();
    }

    @ParameterizedTest(name = "A1: {0}")
    @ValueSource(strings = {"PIX", "CARTAO_CREDITO"})
    @DisplayName("A1: no Pix e no cartão, CPF válido com ou sem máscara dá 201, o provedor recebe só os 11 dígitos e a resposta só o cpfMascarado; dígito errado ou 11 iguais dão 400 CPF_INVALIDO sem chamar o provedor")
    void cpfValidadoEEnviadoAoProvedor(String metodo) throws Exception {
        int versao = versaoVigente(jdbc);
        ReservaGuest comMascara = reservarComoVisitante(mvc, barbeiro, servico, as(10, 0));
        MockHttpServletResponse resposta = cobrarComoVisitante(mvc, comMascara, chaveNova(),
                corpoDaCobranca(comMascara.id(), metodo, CPF.formatado(), versao)).andReturn().getResponse();
        assertThat(resposta.getStatus()).isEqualTo(201);
        assertThat(CPF.digitos().equals(gateway.ultimoPedido.cpf().digitos()))
                .as("o provedor recebe os 11 dígitos, sem máscara").isTrue();
        String corpo = resposta.getContentAsString();
        assertThat((String) JsonPath.read(corpo, "$.cpfMascarado")).isEqualTo("***.***.***-" + CPF.digitos().substring(9));
        assertThat((String) JsonPath.read(corpo, "$.metodo")).isEqualTo(metodo);
        semCpf("resposta do 201", corpo);

        ReservaGuest semMascara = reservarComoVisitante(mvc, barbeiro, servico, as(11, 0));
        assertThat(cobrarComoVisitante(mvc, semMascara, chaveNova(),
                corpoDaCobranca(semMascara.id(), metodo, OUTRO_CPF.digitos(), versao)).andReturn().getResponse().getStatus())
                .isEqualTo(201);
        assertThat(OUTRO_CPF.digitos().equals(gateway.ultimoPedido.cpf().digitos())).as("CPF sem máscara").isTrue();

        int chamadas = gateway.chamadasDeCriar.get();
        ReservaGuest invalida = reservarComoVisitante(mvc, barbeiro, servico, as(13, 0));
        for (String errado : List.of(CPF.comDigitoErrado(), "111.111.111-11", "123")) {
            MockHttpServletResponse erro = cobrarComoVisitante(mvc, invalida, chaveNova(),
                    corpoDaCobranca(invalida.id(), metodo, errado, versao)).andReturn().getResponse();
            assertThat(erro.getStatus()).isEqualTo(400);
            assertThat((String) JsonPath.read(erro.getContentAsString(), "$.code")).isEqualTo("CPF_INVALIDO");
        }
        assertThat(gateway.chamadasDeCriar.get()).as("CPF inválido não chega ao provedor").isEqualTo(chamadas);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM cobranca WHERE reserva_id = ?::uuid", Long.class, invalida.id()))
                .isZero();
    }

    @ParameterizedTest(name = "A2: {0}")
    @ValueSource(strings = {"PIX", "CARTAO_CREDITO"})
    @DisplayName("A2: depois do pagamento (Pix ou cartão), do pedido repetido, do CPF errado e do pagamento, nenhuma tabela do schema nem o histórico do Flyway tem o CPF")
    void nenhumaTabelaGuardaOCpf(String metodo) throws Exception {
        contas();
        pagar(metodo);

        List<String> tabelas = jdbc.queryForList("""
                SELECT table_name FROM information_schema.tables
                WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' ORDER BY table_name
                """, String.class);
        assertThat(tabelas).contains("cobranca", "reserva", "reserva_guest", "event_publication", "auditoria_admin",
                "aviso_barbeiro", "flyway_schema_history");
        for (String tabela : tabelas) {
            String linhas = jdbc.queryForObject(
                    "SELECT coalesce(string_agg(row_to_json(t)::text, ' '), '') FROM \"" + tabela.replace("\"", "") + "\" t",
                    String.class);
            semCpf("tabela " + tabela, linhas);
        }
        // O pagamento passou mesmo pelo banco: a cobrança está lá, paga, e o hash da idempotência não é o CPF (D17).
        assertThat(jdbc.queryForObject("SELECT count(*) FROM cobranca c JOIN reserva r ON r.id = c.reserva_id "
                + "WHERE r.barbeiro_id = ? AND c.status = 'PAGA'", Long.class, barbeiro)).isEqualTo(1);
    }

    @ParameterizedTest(name = "A4: {0}")
    @ValueSource(strings = {"PIX", "CARTAO_CREDITO"})
    @DisplayName("A4: o mesmo fluxo (Pix ou cartão), com os caminhos de erro, não deixa o CPF no log (11 dígitos, com máscara nem os 9 primeiros)")
    void nadaNoLog(String metodo, CapturedOutput saida) throws Exception {
        contas();
        pagar(metodo);
        // O CPF de 11 dígitos iguais e o corpo malformado passam pelos caminhos de erro que mais escrevem no log.
        ReservaGuest outra = reservarComoVisitante(mvc, barbeiro, servico, as(13, 0));
        cobrarComoVisitante(mvc, outra, chaveNova(), "{ \"reservaId\": \"" + outra.id() + "\", \"cpf\": \"" + CPF.formatado());
        cobrarComoVisitante(mvc, outra, chaveNova(), corpoDaCobranca(outra.id(), metodo, CPF.formatado(), 999));

        semCpf("log", saida.getAll());
    }

    @ParameterizedTest(name = "A5: {0}")
    @ValueSource(strings = {"PIX", "CARTAO_CREDITO"})
    @DisplayName("A5: a reserva paga (Pix ou cartão) avisa o barbeiro; o aviso do Web Push e o e-mail montado pelo EmailCanal não têm o CPF")
    void avisoEEmailSemCpf(String metodo) throws Exception {
        contas();
        pagar(metodo);
        esperar(() -> !falsoWebPush.envios().isEmpty());

        List<String> enviados = new ArrayList<>();
        EmailCanal email = new EmailCanal("avisos@exemplo.test",
                (remetente, destinatario, assunto, texto) -> enviados.add(assunto + "\n" + texto));
        for (CanalFalso.Envio envio : falsoWebPush.envios()) {
            AvisoParaEnvio aviso = envio.aviso();
            semCpf("aviso do Web Push", aviso.titulo() + " " + aviso.texto() + " " + aviso.link() + " " + aviso.tag());
            assertThat(email.enviar(aviso, new DestinoDoAviso(envio.destino().usuarioId(), null, "barbeiro@exemplo.test")))
                    .isEqualTo(ResultadoDoEnvio.ENVIADO);
        }
        assertThat(enviados).isNotEmpty();
        enviados.forEach(texto -> semCpf("e-mail ao barbeiro", texto));
        falsoEmail.envios().forEach(envio -> semCpf("e-mail (canal falso)", envio.aviso().texto()));
    }

    @ParameterizedTest(name = "A6: {0}")
    @ValueSource(strings = {"PIX", "CARTAO_CREDITO"})
    @DisplayName("A6: dono e barbeiro abrem agenda (dia, semana, mês), pagamentos, eventos, auditoria e avisos, e o visitante lê a reserva: nenhuma resposta tem o CPF nem o cpfMascarado")
    void painelSemCpf(String metodo) throws Exception {
        Contas contas = contas();
        ReservaGuest reserva = pagar(metodo);
        esperar(() -> !falsoWebPush.envios().isEmpty());
        String mascarado = "***.***.***-" + CPF.digitos().substring(9);

        List<String> doDono = List.of("/admin/agenda?data=2026-12-01", "/admin/agenda?data=2026-12-01&visao=SEMANA",
                "/admin/agenda/dia?data=2026-12-01", "/admin/agenda/mes?mes=2026-12", "/admin/pagamentos",
                "/admin/pagamentos?status=PAGA", "/admin/pagamentos/eventos", "/admin/auditoria");
        List<String> doBarbeiro = List.of("/admin/agenda?data=2026-12-01", "/admin/agenda/dia?data=2026-12-01",
                "/admin/agenda/mes?mes=2026-12", "/admin/notificacoes");
        String agendaDoDono = null;
        for (String rota : doDono) {
            MockHttpServletResponse r = mvc.perform(get(rota).header(HttpHeaders.AUTHORIZATION, "Bearer " + contas.donoToken()))
                    .andReturn().getResponse();
            assertThat(r.getStatus()).as("dono em " + rota).isEqualTo(200);
            semCpf("painel do dono " + rota, r.getContentAsString());
            assertThat(r.getContentAsString()).as("cpfMascarado no painel do dono " + rota).doesNotContain(mascarado)
                    .doesNotContainIgnoringCase("cpf");
            if (agendaDoDono == null) {
                agendaDoDono = r.getContentAsString();
            }
        }
        assertThat(agendaDoDono).as("a reserva paga aparece na agenda do dono").contains(reserva.id());
        for (String rota : doBarbeiro) {
            MockHttpServletResponse r = mvc.perform(get(rota).header(HttpHeaders.AUTHORIZATION,
                    "Bearer " + contas.barbeiroToken())).andReturn().getResponse();
            assertThat(r.getStatus()).as("barbeiro em " + rota).isEqualTo(200);
            semCpf("painel do barbeiro " + rota, r.getContentAsString());
            assertThat(r.getContentAsString()).doesNotContain(mascarado).doesNotContainIgnoringCase("cpf");
        }
        MockHttpServletResponse doVisitante = mvc.perform(get("/agendamentos/guest/" + reserva.id())
                .header("X-Guest-Token", reserva.token())).andReturn().getResponse();
        assertThat(doVisitante.getStatus()).isEqualTo(200);
        semCpf("reserva do visitante", doVisitante.getContentAsString());
        assertThat(doVisitante.getContentAsString()).doesNotContain(mascarado);
    }
}
