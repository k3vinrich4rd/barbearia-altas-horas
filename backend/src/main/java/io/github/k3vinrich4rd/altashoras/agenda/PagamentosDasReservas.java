package io.github.k3vinrich4rd.altashoras.agenda;

import java.time.Instant;
import java.util.Collection;
import java.util.Map;
import java.util.UUID;

import org.jspecify.annotations.Nullable;

/**
 * Porta que a agenda chama para mostrar "pago com Pix" e "pago às 21:14" na reserva (1.15.0, D235; contrato
 * {@code PagamentoDaReserva}). A interface mora na agenda e quem implementa é o pagamento, como no
 * {@link ConciliadorDePagamento}: a agenda não depende do pagamento (ADR 0002). Sem o módulo de pagamento, a reserva sai
 * com {@code pagamento = null}.
 */
public interface PagamentosDasReservas {

    /** O resumo do pagamento, sem dado do pagador: nunca CPF, copia e cola nem link. */
    record Pagamento(String metodo, String status, @Nullable Instant pagoEm) {
    }

    /**
     * Para cada reserva com cobrança: a cobrança mais recente; se houver uma {@code PAGA}, é ela (D235, seguimento iii).
     * Em lote: uma consulta para N reservas. Reserva sem cobrança fica fora do mapa.
     */
    Map<UUID, Pagamento> porReserva(Collection<UUID> reservas);
}
