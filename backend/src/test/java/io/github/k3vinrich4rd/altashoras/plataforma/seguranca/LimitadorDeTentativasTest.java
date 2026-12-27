package io.github.k3vinrich4rd.altashoras.plataforma.seguranca;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.stream.IntStream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.github.k3vinrich4rd.altashoras.RelogioFixoDeTeste.RelogioAjustavel;

/** A janela deslizante, sem Spring: o relógio é adiantado na mão. */
class LimitadorDeTentativasTest {

    private static final Duration JANELA = Duration.ofMinutes(15);
    private final RelogioAjustavel relogio = new RelogioAjustavel();
    private final LimitadorEmMemoria limitador = new LimitadorEmMemoria(relogio);

    private void tentar(String chave, int vezes) {
        for (int i = 0; i < vezes; i++) {
            assertThat(limitador.tentar(chave, 5, JANELA)).isZero();
        }
    }

    @Test
    @DisplayName("A28: bloqueia depois da 5ª tentativa, informa quanto falta e libera quando a janela passa")
    void bloqueiaELibera() {
        for (int i = 0; i < 4; i++) {
            tentar("chave", 1);
            relogio.avancar(Duration.ofMinutes(1));
        }
        tentar("chave", 1);
        // A primeira tentativa foi há 4 minutos: faltam 11 para ela sair da janela. Tentar bloqueado não empurra o prazo.
        assertThat(limitador.tentar("chave", 5, JANELA)).isEqualTo(11 * 60);
        assertThat(limitador.tentar("chave", 5, JANELA)).isEqualTo(11 * 60);
        relogio.avancar(Duration.ofMinutes(11));
        assertThat(limitador.tentar("chave", 5, JANELA)).isZero();
    }

    @Test
    @DisplayName("A29: um acerto zera a contagem: 4 erros, acerto e mais 4 erros não bloqueiam")
    void acertoZera() {
        tentar("chave", 4);
        limitador.zerar("chave");
        tentar("chave", 5);
    }

    @Test
    @DisplayName("Chaves diferentes não se misturam")
    void chavesIndependentes() {
        tentar("a", 5);
        assertThat(limitador.tentar("a", 5, JANELA)).isPositive();
        assertThat(limitador.tentar("b", 5, JANELA)).isZero();
    }

    @Test
    @DisplayName("Tentativa devolvida não gasta o limite")
    void devolver() {
        tentar("chave", 5);
        limitador.devolver("chave");
        tentar("chave", 1);
        assertThat(limitador.tentar("chave", 5, JANELA)).isPositive();
        limitador.devolver("nunca-usada");
    }

    @Test
    @DisplayName("1000 tentativas simultâneas: exatamente 5 passam")
    void simultaneas() {
        long passaram = IntStream.range(0, 1000).parallel()
                .filter(i -> limitador.tentar("chave", 5, JANELA) == 0).count();
        assertThat(passaram).isEqualTo(5);
    }

    @Test
    @DisplayName("Chave vencida sai da memória; a que ainda conta fica")
    void limpaVencidas() {
        tentar("antiga", 1);
        relogio.avancar(Duration.ofMinutes(10));
        tentar("recente", 5);
        relogio.avancar(Duration.ofMinutes(5));
        tentar("nova", 1);
        assertThat(limitador.chavesGuardadas()).isEqualTo(2);
        assertThat(limitador.tentar("recente", 5, JANELA)).isPositive();
    }
}
