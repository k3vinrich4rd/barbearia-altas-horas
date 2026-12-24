package io.github.k3vinrich4rd.altashoras.plataforma.web;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.Enumeration;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.web.filter.ForwardedHeaderFilter;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Fatia 28 (D248): o endereço da API é público, então qualquer um pode escrever um IP no {@code X-Forwarded-For} e fugir
 * do limite de tentativas. Só quem manda o segredo do BFF informa o IP do cliente; para os outros vale o IP da conexão.
 * Substitui o ForwardedHeaderFilter que o Spring Boot registraria com {@code forward-headers-strategy: framework}.
 */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "server.forward-headers-strategy", havingValue = "framework")
class IpConfiavelConfig {

    static final String CABECALHO = "X-Bff-Segredo";

    private static final Logger LOG = LoggerFactory.getLogger(IpConfiavelConfig.class);

    @Bean
    FilterRegistrationBean<ForwardedHeaderFilter> filtroDeIpConfiavel(@Value("${app.bff.segredo:}") String segredo) {
        if (segredo.isBlank()) {
            LOG.warn("BFF_SEGREDO não configurado: a API aceita o IP informado por qualquer chamada (Fatia 28)");
        }
        FilterRegistrationBean<ForwardedHeaderFilter> registro = new FilterRegistrationBean<>(new Filtro(segredo.strip()));
        registro.setDispatcherTypes(DispatcherType.REQUEST, DispatcherType.ASYNC, DispatcherType.ERROR);
        registro.setOrder(Ordered.HIGHEST_PRECEDENCE);
        return registro;
    }

    private static final class Filtro extends ForwardedHeaderFilter {

        private final byte[] segredo;

        Filtro(String segredo) {
            this.segredo = segredo.getBytes(StandardCharsets.UTF_8);
        }

        @Override
        protected void doFilterInternal(HttpServletRequest pedido, HttpServletResponse resposta, FilterChain cadeia)
                throws ServletException, IOException {
            super.doFilterInternal(confiavel(pedido) ? pedido : new SemIpInformado(pedido), resposta, cadeia);
        }

        private boolean confiavel(HttpServletRequest pedido) {
            String recebido = pedido.getHeader(CABECALHO);
            return segredo.length == 0 || (recebido != null
                    && MessageDigest.isEqual(segredo, recebido.getBytes(StandardCharsets.UTF_8)));
        }
    }

    /** Esconde só os cabeçalhos que dizem o IP; o {@code X-Forwarded-Proto} do proxy continua valendo. */
    private static final class SemIpInformado extends HttpServletRequestWrapper {

        SemIpInformado(HttpServletRequest pedido) {
            super(pedido);
        }

        private static boolean escondido(String nome) {
            return "X-Forwarded-For".equalsIgnoreCase(nome) || "Forwarded".equalsIgnoreCase(nome);
        }

        @Override
        public String getHeader(String nome) {
            return escondido(nome) ? null : super.getHeader(nome);
        }

        @Override
        public Enumeration<String> getHeaders(String nome) {
            return escondido(nome) ? Collections.emptyEnumeration() : super.getHeaders(nome);
        }

        @Override
        public Enumeration<String> getHeaderNames() {
            List<String> nomes = Collections.list(super.getHeaderNames());
            nomes.removeIf(SemIpInformado::escondido);
            return Collections.enumeration(nomes);
        }
    }
}
