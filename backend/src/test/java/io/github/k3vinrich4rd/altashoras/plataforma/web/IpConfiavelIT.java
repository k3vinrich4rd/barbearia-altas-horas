package io.github.k3vinrich4rd.altashoras.plataforma.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

import io.github.k3vinrich4rd.altashoras.ContaDeTeste;
import io.github.k3vinrich4rd.altashoras.DadosDeTeste;
import io.github.k3vinrich4rd.altashoras.admin.PainelBase;

/** Fatia 28: com o segredo configurado, só quem o manda (o site) informa o IP do cliente. */
@SpringBootTest(properties = {"app.teste.contexto=ip-confiavel", "server.forward-headers-strategy=framework",
        "app.bff.segredo=" + IpConfiavelIT.SEGREDO})
class IpConfiavelIT extends PainelBase {

    static final String SEGREDO = "segredo-falso-so-do-teste";

    private MockHttpServletRequestBuilder doProxy(MockHttpServletRequestBuilder pedido, String proxy, String ip, String segredo) {
        pedido.header("X-Forwarded-For", ip).with(req -> {
            req.setRemoteAddr(proxy);
            return req;
        });
        return segredo == null ? pedido : pedido.header(IpConfiavelConfig.CABECALHO, segredo);
    }

    private int senhaErrada(String email, String proxy, String ip, String segredo) throws Exception {
        return mvc.perform(doProxy(ContaDeTeste.json(MockMvcRequestBuilders.post("/auth/login"),
                ContaDeTeste.corpoDeLogin(email, "Senha-errada-123")), proxy, ip, segredo)).andReturn().getResponse().getStatus();
    }

    private void trocarDeIpNaoAjuda(String segredo) throws Exception {
        String email = ContaDeTeste.emailNovo();
        String proxy = ContaDeTeste.ipNovo();
        for (int i = 1; i <= 5; i++) {
            assertThat(senhaErrada(email, proxy, "198.51.100." + i, segredo)).isEqualTo(401);
        }
        assertThat(senhaErrada(email, proxy, "198.51.100.6", segredo)).isEqualTo(429);
    }

    @Test
    @DisplayName("A1: sem o segredo, inventar um IP por pedido não foge do limite: a 6ª senha errada dá 429")
    void semSegredo() throws Exception {
        trocarDeIpNaoAjuda(null);
    }

    @Test
    @DisplayName("A2: com o segredo errado, a 6ª senha errada também dá 429")
    void segredoErrado() throws Exception {
        trocarDeIpNaoAjuda("outro-segredo");
    }

    @Test
    @DisplayName("A3: com o segredo certo, cada cliente do site tem o próprio limite")
    void segredoCerto() throws Exception {
        String email = ContaDeTeste.emailNovo();
        String proxy = ContaDeTeste.ipNovo();
        for (int i = 0; i < 5; i++) {
            assertThat(senhaErrada(email, proxy, "203.0.113.1", SEGREDO)).isEqualTo(401);
        }
        assertThat(senhaErrada(email, proxy, "203.0.113.1", SEGREDO)).isEqualTo(429);
        assertThat(senhaErrada(email, proxy, "203.0.113.2", SEGREDO)).isEqualTo(401);
    }

    @Test
    @DisplayName("A4: sem o segredo, a auditoria grava o IP da conexão e nunca o inventado")
    void auditoria() throws Exception {
        Conta admin = conta("ADMIN", "BARBEIRO");
        UUID reserva = reserva(DadosDeTeste.barbeiro(jdbc, true), DadosDeTeste.servico(jdbc, 30), as(7, 0), "CONFIRMADO",
                null, cliente("Maria Souza Teste", "11988880001"), null);

        mvc.perform(doProxy(MockMvcRequestBuilders.patch("/admin/agendamentos/" + reserva + "/status")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.token()).contentType(MediaType.APPLICATION_JSON)
                .content(corpoDeStatus("CONCLUIDO", 0)), "10.0.0.1", "198.51.100.9", null)).andExpect(status().isOk());

        assertThat(jdbc.queryForObject("SELECT ip FROM auditoria_admin", String.class)).isEqualTo("10.0.0.1");
    }
}
