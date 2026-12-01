package io.github.k3vinrich4rd.altashoras.agenda.disponibilidade;

import java.util.List;
import java.util.UUID;

/**
 * Resposta de GET /disponibilidade. Datas já como texto no formato do contrato (E7). {@code ultimaDataAgendavel}
 * (1.13.0, D222): a data-limite para marcar, que o calendário de /agendar usa para não deixar escolher além dela.
 */
public record DisponibilidadeResposta(String data, String fuso, UUID servicoId, int duracaoMin,
        List<HorariosDoBarbeiro> barbeiros, String ultimaDataAgendavel) {

    /** {@code expediente} desde a 1.12.0: sempre enviado, por barbeiro (E16). */
    public record HorariosDoBarbeiro(UUID barbeiroId, String nomeExibicao, List<String> horarios,
            ExpedienteDoDia expediente) {
    }
}
