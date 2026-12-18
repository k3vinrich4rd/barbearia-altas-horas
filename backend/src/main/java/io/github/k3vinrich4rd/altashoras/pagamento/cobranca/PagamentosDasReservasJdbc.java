package io.github.k3vinrich4rd.altashoras.pagamento.cobranca;

import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import io.github.k3vinrich4rd.altashoras.agenda.PagamentosDasReservas;

/**
 * O pagamento responde à porta da agenda (1.15.0, D235): por reserva, a cobrança mais recente; se houver uma
 * {@code PAGA}, é ela (seguimento iii). Só método, status e {@code paga_em}: nada do pagador. Uma consulta para N reservas.
 */
@Component
class PagamentosDasReservasJdbc implements PagamentosDasReservas {

    private final JdbcClient jdbc;

    PagamentosDasReservasJdbc(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Map<UUID, Pagamento> porReserva(Collection<UUID> reservas) {
        if (reservas.isEmpty()) {
            return Map.of();
        }
        Map<UUID, Pagamento> porReserva = new HashMap<>();
        jdbc.sql("""
                SELECT DISTINCT ON (reserva_id) reserva_id, metodo, status, paga_em
                FROM cobranca
                WHERE reserva_id IN (:ids)
                ORDER BY reserva_id, (status = 'PAGA') DESC, criado_em DESC, id DESC
                """).param("ids", reservas)
                .query((RowCallbackHandler) rs -> {
                    OffsetDateTime pagaEm = rs.getObject("paga_em", OffsetDateTime.class);
                    porReserva.put(rs.getObject("reserva_id", UUID.class), new Pagamento(rs.getString("metodo"),
                            rs.getString("status"), pagaEm == null ? null : pagaEm.toInstant()));
                });
        return porReserva;
    }
}
