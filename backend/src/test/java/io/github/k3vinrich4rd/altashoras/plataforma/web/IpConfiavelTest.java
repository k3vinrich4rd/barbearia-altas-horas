package io.github.k3vinrich4rd.altashoras.plataforma.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import jakarta.servlet.http.HttpServletRequest;

@ExtendWith(OutputCaptureExtension.class)
class IpConfiavelTest {

    private static HttpServletRequest passar(String configurado, MockHttpServletRequest pedido) throws Exception {
        MockFilterChain cadeia = new MockFilterChain();
        new IpConfiavelConfig().filtroDeIpConfiavel(configurado).getFilter()
                .doFilter(pedido, new MockHttpServletResponse(), cadeia);
        return (HttpServletRequest) cadeia.getRequest();
    }

    private static MockHttpServletRequest pedido(String cabecalho, String valor) {
        MockHttpServletRequest pedido = new MockHttpServletRequest();
        pedido.setRemoteAddr("10.0.0.1");
        pedido.addHeader(cabecalho, valor);
        pedido.addHeader("X-Forwarded-Proto", "https");
        return pedido;
    }

    @Test
    @DisplayName("A5: sem BFF_SEGREDO a API funciona como antes e avisa no log ao subir")
    void semConfiguracao(CapturedOutput saida) throws Exception {
        assertThat(passar(" ", pedido("X-Forwarded-For", "198.51.100.9")).getRemoteAddr()).isEqualTo("198.51.100.9");
        assertThat(saida).contains("BFF_SEGREDO");
    }

    @Test
    @DisplayName("A5: com BFF_SEGREDO não há aviso e o valor nunca aparece no log")
    void comConfiguracao(CapturedOutput saida) throws Exception {
        passar("valor-falso", pedido("X-Forwarded-For", "198.51.100.9"));
        assertThat(saida).doesNotContain("BFF_SEGREDO").doesNotContain("valor-falso");
    }

    @Test
    @DisplayName("A1: sem o segredo, nem X-Forwarded-For nem Forwarded mudam o IP; o https do proxy continua valendo")
    void cabecalhosForjados() throws Exception {
        for (MockHttpServletRequest pedido : new MockHttpServletRequest[] {
                pedido("X-Forwarded-For", "198.51.100.9"), pedido("Forwarded", "for=198.51.100.9")}) {
            HttpServletRequest visto = passar("valor-falso", pedido);
            assertThat(visto.getRemoteAddr()).isEqualTo("10.0.0.1");
            assertThat(visto.isSecure()).isTrue();
        }
    }
}
