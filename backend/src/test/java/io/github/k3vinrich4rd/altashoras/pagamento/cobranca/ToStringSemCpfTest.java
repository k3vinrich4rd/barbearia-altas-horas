package io.github.k3vinrich4rd.altashoras.pagamento.cobranca;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.github.k3vinrich4rd.altashoras.comum.valor.Cpf;
import io.github.k3vinrich4rd.altashoras.comum.valor.CpfDeTeste;
import io.github.k3vinrich4rd.altashoras.pagamento.gateway.MetodoPagamento;
import io.github.k3vinrich4rd.altashoras.pagamento.gateway.NovaCobranca;

/**
 * Fatia 26, A4 (CPF fora do log) e R30: os três portadores do CPF (D-3) não o mostram no {@code toString()}, que é o que
 * um log ou uma mensagem de exceção imprimiria sem querer. O CPF é sintético ({@link CpfDeTeste}) e a asserção não o imprime.
 */
class ToStringSemCpfTest {

    private static final CpfDeTeste CPF = CpfDeTeste.com("111222333");

    private static void semCpf(String onde, String texto) {
        assertThat(CPF.apareceEm(texto)).as("o CPF apareceu no toString de " + onde).isFalse();
    }

    @Test
    @DisplayName("A4: o toString() de Cpf, NovaCobranca e CobrancaRequest não tem os 11 dígitos, a máscara completa nem os 9 primeiros")
    void toStringNaoMostraOCpf() {
        semCpf("Cpf", Cpf.de(CPF.formatado()).toString());
        semCpf("Cpf sem máscara", Cpf.de(CPF.digitos()).toString());
        semCpf("NovaCobranca", new NovaCobranca(UUID.randomUUID(), MetodoPagamento.PIX, 5500, Cpf.de(CPF.formatado()),
                "Visitante Teste", Instant.parse("2026-11-17T11:15:00Z")).toString());
        semCpf("CobrancaRequest", new CobrancaRequest(UUID.randomUUID(), MetodoPagamento.PIX, CPF.formatado(), true, 4)
                .toString());
        semCpf("CobrancaRequest sem máscara", new CobrancaRequest(UUID.randomUUID(), MetodoPagamento.CARTAO_CREDITO,
                CPF.digitos(), true, 4).toString());
    }

    @Test
    @DisplayName("sanidade: o detector reprova texto com o CPF formatado, só os dígitos ou os 9 primeiros, e aprova a máscara")
    void detectorReprovaTextoComCpf() {
        assertThat(CPF.apareceEm("x " + CPF.formatado() + " y")).as("formatado").isTrue();
        assertThat(CPF.apareceEm("x " + CPF.digitos() + " y")).as("só dígitos").isTrue();
        assertThat(CPF.apareceEm("x " + CPF.digitos().substring(0, 9) + " y")).as("9 primeiros").isTrue();
        assertThat(CPF.apareceEm("***.***.***-" + CPF.digitos().substring(9))).as("a máscara não é o CPF").isFalse();
    }
}
