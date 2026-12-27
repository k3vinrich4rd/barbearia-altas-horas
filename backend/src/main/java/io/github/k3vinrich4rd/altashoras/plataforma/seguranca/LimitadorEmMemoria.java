package io.github.k3vinrich4rd.altashoras.plataforma.seguranca;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Stream;

import org.springframework.stereotype.Component;

import io.github.k3vinrich4rd.altashoras.plataforma.LimitadorDeTentativas;

/**
 * Janela deslizante em memória: guarda o instante de cada tentativa e descarta as que saíram da janela.
 * Limite conhecido: reiniciar a API zera os contadores (aceito no beta, uma instância só).
 */
@Component
class LimitadorEmMemoria implements LimitadorDeTentativas {

    private static final Duration INTERVALO_DA_LIMPEZA = Duration.ofMinutes(1);

    /** Imutável: a limpeza só remove a contagem que ela conferiu, nunca uma que acabou de ser trocada. */
    private record Contagem(List<Instant> instantes, Instant venceEm) {
    }

    private final Map<String, Contagem> tentativas = new ConcurrentHashMap<>();
    private final Clock clock;
    private volatile Instant proximaLimpeza = Instant.MIN;

    LimitadorEmMemoria(Clock clock) {
        this.clock = clock;
    }

    @Override
    public long tentar(String chave, int limite, Duration janela) {
        Instant agora = clock.instant();
        limparVencidas(agora);
        AtomicLong espera = new AtomicLong();
        tentativas.compute(chave, (c, atual) -> {
            Instant corte = agora.minus(janela);
            List<Instant> vivas = atual == null ? List.of()
                    : atual.instantes().stream().filter(i -> i.isAfter(corte)).toList();
            if (vivas.size() >= limite) {
                // Libera quando a tentativa mais antiga sair da janela.
                espera.set(Math.max(1, Duration.between(agora, vivas.getFirst().plus(janela)).toSeconds()));
                return new Contagem(vivas, atual.venceEm());
            }
            return new Contagem(Stream.concat(vivas.stream(), Stream.of(agora)).toList(), agora.plus(janela));
        });
        return espera.get();
    }

    @Override
    public void devolver(String chave) {
        tentativas.computeIfPresent(chave, (c, atual) -> atual.instantes().size() <= 1 ? null
                : new Contagem(atual.instantes().subList(0, atual.instantes().size() - 1), atual.venceEm()));
    }

    @Override
    public void zerar(String chave) {
        tentativas.remove(chave);
    }

    int chavesGuardadas() {
        return tentativas.size();
    }

    /** Chave que ninguém usa mais (IP que não voltou) sai do mapa: sem isto ele só cresceria até a API reiniciar. */
    private void limparVencidas(Instant agora) {
        if (agora.isBefore(proximaLimpeza)) {
            return;
        }
        proximaLimpeza = agora.plus(INTERVALO_DA_LIMPEZA);
        tentativas.values().removeIf(c -> !c.venceEm().isAfter(agora));
    }
}
