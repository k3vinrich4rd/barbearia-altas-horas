package io.github.k3vinrich4rd.altashoras.pagamento.gateway;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.io.PrintWriter;
import java.io.StringWriter;
import java.time.Instant;
import java.util.UUID;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.classic.spi.IThrowableProxy;
import ch.qos.logback.classic.spi.ThrowableProxyUtil;
import ch.qos.logback.core.read.ListAppender;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.slf4j.LoggerFactory;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import io.github.k3vinrich4rd.altashoras.comum.valor.Cpf;
import io.github.k3vinrich4rd.altashoras.comum.valor.CpfDeTeste;

/**
 * Fatia 26, A4 (CPF fora do log) no adaptador REAL do Asaas, sem rede (MockRestServiceServer): o corpo do
 * {@code POST /customers} leva os 11 dígitos ao provedor, mas nenhuma linha de log (saída do processo e eventos do
 * logback, com a pilha das exceções) tem o CPF, nem quando o provedor responde erro 4xx ecoando o CPF. O CPF é
 * sintético ({@link CpfDeTeste}) e as asserções nunca imprimem o número. Vale para o nível INFO, o de produção: o
 * DefaultRestClient do Spring escreve o corpo da requisição em DEBUG (inclui o cpfCnpj), então esse logger não pode ser
 * posto em DEBUG em produção.
 */
@ExtendWith(OutputCaptureExtension.class)
class AsaasGatewayCpfNoLogTest {

    private static final String BASE = "https://api-sandbox.asaas.test/v3";
    private static final CpfDeTeste CPF = CpfDeTeste.com("111222333");

    private MockRestServiceServer servidor;
    private AsaasGateway gateway;
    private ListAppender<ILoggingEvent> eventos;
    private Logger raiz;
    private Logger doGateway;
    private Logger doSpringWeb;
    private Level nivelDaRaiz;
    private Level nivelDoGateway;

    @BeforeEach
    void montar() {
        RestClient.Builder construtor = RestClient.builder();
        servidor = MockRestServiceServer.bindTo(construtor).build();
        gateway = new AsaasGateway(construtor, BASE, "token-do-asaas-so-de-teste", "America/Sao_Paulo");
        raiz = (Logger) LoggerFactory.getLogger(Logger.ROOT_LOGGER_NAME);
        doGateway = (Logger) LoggerFactory.getLogger(AsaasGateway.class);
        doSpringWeb = (Logger) LoggerFactory.getLogger("org.springframework.web");
        nivelDaRaiz = raiz.getLevel();
        nivelDoGateway = doGateway.getLevel();
        // O nível de produção (Spring Boot sem logging.level: INFO). Fora de um app, o logback puro começaria em DEBUG.
        raiz.setLevel(Level.INFO);
        doGateway.setLevel(Level.INFO);
        // O appender só escuta o logger do gateway e o do cliente HTTP do Spring (onde o corpo da requisição seria logado).
        eventos = new ListAppender<>();
        eventos.start();
        doGateway.addAppender(eventos);
        doSpringWeb.addAppender(eventos);
    }

    @AfterEach
    void desmontar() {
        doGateway.detachAppender(eventos);
        doSpringWeb.detachAppender(eventos);
        eventos.stop();
        // setLevel(null) devolve a herança: o estado anterior volta mesmo quando o logger não tinha nível próprio.
        doGateway.setLevel(nivelDoGateway);
        raiz.setLevel(nivelDaRaiz);
    }

    /** O canário prova que a captura enxerga o log (appender e saída do processo); sem ele, "nada no log" seria vazio. */
    private void canario(CapturedOutput saida) {
        String marca = "canario-de-log-" + UUID.randomUUID();
        doGateway.info(marca);
        assertThat(eventos.list.stream().map(ILoggingEvent::getFormattedMessage)).as("o appender vê o log").contains(marca);
        assertThat(saida.getAll()).as("a saída do processo vê o log").contains(marca);
    }

    private static NovaCobranca pedido(MetodoPagamento metodo) {
        return new NovaCobranca(UUID.randomUUID(), metodo, 5500, Cpf.de(CPF.formatado()), "Visitante Teste",
                Instant.parse("2026-11-17T11:15:00Z"));
    }

    private static void semCpf(String onde, String texto) {
        assertThat(CPF.apareceEm(texto)).as("o CPF apareceu em: " + onde).isFalse();
    }

    /** Tudo que o logback recebeu: mensagem formatada e pilha de cada evento. */
    private String linhasDoLogback() {
        StringBuilder todas = new StringBuilder();
        for (ILoggingEvent evento : eventos.list) {
            todas.append(evento.getFormattedMessage()).append('\n');
            IThrowableProxy erro = evento.getThrowableProxy();
            if (erro != null) {
                todas.append(ThrowableProxyUtil.asString(erro)).append('\n');
            }
        }
        return todas.toString();
    }

    @Test
    @DisplayName("A4: no AsaasGateway real (Pix e cartão), o POST /customers leva os 11 dígitos ao provedor mas nenhuma linha de log tem o CPF (11 dígitos, com máscara nem os 9 primeiros)")
    void caminhoFelizNaoLogaOCpf(CapturedOutput saida) {
        for (MetodoPagamento metodo : MetodoPagamento.values()) {
            servidor.reset();
            servidor.expect(requestTo(BASE + "/customers")).andExpect(method(HttpMethod.POST))
                    .andExpect(jsonPath("$.cpfCnpj").value(CPF.digitos()))
                    .andRespond(withSuccess("{\"id\":\"cus_001\"}", MediaType.APPLICATION_JSON));
            servidor.expect(requestTo(BASE + "/payments")).andExpect(method(HttpMethod.POST))
                    .andRespond(withSuccess("""
                            {"id":"pay_001","customer":"cus_001","status":"PENDING","billingType":"%s",
                             "invoiceUrl":"https://sandbox.asaas.com/i/001"}
                            """.formatted(metodo == MetodoPagamento.PIX ? "PIX" : "CREDIT_CARD"), MediaType.APPLICATION_JSON));
            if (metodo == MetodoPagamento.PIX) {
                servidor.expect(requestTo(BASE + "/payments/pay_001/pixQrCode")).andExpect(method(HttpMethod.GET))
                        .andRespond(withSuccess("{\"encodedImage\":\"QUJD\",\"payload\":\"000201PIX\"}",
                                MediaType.APPLICATION_JSON));
            }

            gateway.criar(pedido(metodo));

            servidor.verify();
        }
        canario(saida);
        semCpf("saída do processo (caminho feliz)", saida.getAll());
        semCpf("eventos do logback (caminho feliz)", linhasDoLogback());
    }

    @Test
    @DisplayName("A4: erro 4xx do provedor que ecoa o CPF no corpo: a exceção lançada e o log (saída e logback, com a pilha) não têm o CPF")
    void erro4xxQueEcoaOCpfNaoVaza(CapturedOutput saida) {
        for (HttpStatus status : new HttpStatus[] {HttpStatus.BAD_REQUEST, HttpStatus.UNPROCESSABLE_CONTENT}) {
            servidor.reset();
            servidor.expect(requestTo(BASE + "/customers")).andExpect(method(HttpMethod.POST))
                    .andRespond(withStatus(status).contentType(MediaType.APPLICATION_JSON).body("""
                            {"errors":[{"code":"invalid_cpfCnpj","description":"O CPF %s (%s) informado para Visitante Teste é inválido"}]}
                            """.formatted(CPF.digitos(), CPF.formatado())));

            Throwable erro = catchThrowable(() -> gateway.criar(pedido(MetodoPagamento.PIX)));

            assertThat(erro).as("o erro do provedor vira indisponível").isInstanceOf(GatewayIndisponivelException.class);
            semCpf("mensagem da exceção", String.valueOf(erro.getMessage()));
            semCpf("toString da exceção", erro.toString());
            StringWriter pilha = new StringWriter();
            erro.printStackTrace(new PrintWriter(pilha));
            semCpf("pilha da exceção (com as causas)", pilha.toString());
            servidor.verify();
        }
        assertThat(eventos.list.stream().map(ILoggingEvent::getFormattedMessage)).as("o gateway logou a falha")
                .anyMatch(m -> m.contains("Gateway Asaas indispon"));
        assertThat(saida.getAll()).as("a saída do processo viu o log da falha").contains("Gateway Asaas indispon");
        canario(saida);
        semCpf("saída do processo (erro 4xx)", saida.getAll());
        semCpf("eventos do logback (erro 4xx)", linhasDoLogback());
    }

    @Test
    @DisplayName("sanidade: o detector reprova texto com o CPF formatado, só os dígitos ou os 9 primeiros, e aprova a máscara")
    void detectorReprovaTextoComCpf() {
        assertThat(CPF.apareceEm("log " + CPF.formatado())).as("formatado").isTrue();
        assertThat(CPF.apareceEm("log " + CPF.digitos())).as("só dígitos").isTrue();
        assertThat(CPF.apareceEm("log " + CPF.digitos().substring(0, 9))).as("9 primeiros").isTrue();
        assertThat(CPF.apareceEm("log ***.***.***-" + CPF.digitos().substring(9))).as("a máscara não é o CPF").isFalse();
    }
}
