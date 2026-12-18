package io.github.k3vinrich4rd.altashoras.agenda;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Lê os serviços congelados das reservas (V18, {@code reserva_servico}) em lote: uma consulta para N reservas (E12). A
 * reserva sem linha em {@code reserva_servico} (gravada direto no banco, fora do caso de uso) cai no serviço do catálogo
 * com a duração que ela ocupa ({@code fim - inicio}) e o preço dela: as mesmas regras do backfill da V18.
 */
@Component
public class ServicosReservados {

    /**
     * Os nomes juntados com " + " na ordem da reserva, como expressão SQL sobre a reserva {@code r} e o serviço {@code s}
     * do JOIN de sempre ({@code s.id = r.servico_id}). Para as leituras que o contrato mostra como um texto só.
     */
    public static final String NOMES_SQL = " COALESCE((SELECT string_agg(rsv.nome, '" + ServicoReservado.SEPARADOR
            + "' ORDER BY rsv.ordem) FROM reserva_servico rsv WHERE rsv.reserva_id = r.id), s.nome) ";

    private final JdbcClient jdbc;

    ServicosReservados(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Map<UUID, List<ServicoReservado>> de(Collection<UUID> reservas) {
        if (reservas.isEmpty()) {
            return Map.of();
        }
        Map<UUID, List<ServicoReservado>> porReserva = new HashMap<>();
        jdbc.sql("""
                SELECT r.id AS reserva_id,
                       COALESCE(rs.servico_id, r.servico_id) AS servico_id,
                       COALESCE(rs.nome, s.nome) AS nome,
                       COALESCE(rs.duracao_min, GREATEST(1, (EXTRACT(EPOCH FROM (r.fim - r.inicio)) / 60)::integer)) AS duracao_min,
                       COALESCE(rs.preco_centavos, r.preco_centavos) AS preco_centavos
                FROM reserva r
                JOIN servico s ON s.id = r.servico_id
                LEFT JOIN reserva_servico rs ON rs.reserva_id = r.id
                WHERE r.id IN (:ids)
                ORDER BY r.id, rs.ordem
                """).param("ids", reservas)
                .query((RowCallbackHandler) rs -> {
                    porReserva.computeIfAbsent(rs.getObject("reserva_id", UUID.class), id -> new ArrayList<>())
                            .add(new ServicoReservado(rs.getObject("servico_id", UUID.class), rs.getString("nome"),
                                    rs.getInt("duracao_min"), rs.getLong("preco_centavos")));
                });
        return porReserva;
    }

    public List<ServicoReservado> de(UUID reserva) {
        return de(List.of(reserva)).getOrDefault(reserva, List.of());
    }

    /** Grava os serviços da reserva nova, na ordem pedida (1 a 3), na transação de quem chama. */
    public void gravar(UUID reserva, List<ServicoReservado> servicos) {
        for (int i = 0; i < servicos.size(); i++) {
            ServicoReservado servico = servicos.get(i);
            jdbc.sql("""
                    INSERT INTO reserva_servico (reserva_id, ordem, servico_id, nome, duracao_min, preco_centavos)
                    VALUES (:reserva, :ordem, :servico, :nome, :duracao, :preco)
                    """).param("reserva", reserva).param("ordem", i + 1).param("servico", servico.id())
                    .param("nome", servico.nome()).param("duracao", servico.duracaoMin())
                    .param("preco", servico.precoCentavos()).update();
        }
    }
}
