package io.github.k3vinrich4rd.altashoras.agenda.disponibilidade;

import java.util.List;
import java.util.UUID;

import org.jspecify.annotations.Nullable;

import io.github.k3vinrich4rd.altashoras.agenda.catalogo.ServicoResumo;

/**
 * Resposta de GET /disponibilidade. Datas já como texto no formato do contrato (E7). {@code ultimaDataAgendavel}
 * (1.13.0, D222): a data-limite para marcar, que o calendário de /agendar usa para não deixar escolher além dela.
 * Desde a 1.15.0 (D235): {@code servicoIds} e {@code servicos} na ordem pedida, {@code duracaoMin} e
 * {@code precoCentavos} somados; {@code servicoId} (deprecated) é o primeiro. {@code equipeLiberada},
 * {@code proximoHorarioDoDono} e {@code barbeiros[].dono} são da regra da equipe (Fatia 25F).
 */
public record DisponibilidadeResposta(String data, String fuso, String ultimaDataAgendavel, UUID servicoId,
        List<UUID> servicoIds, List<ServicoResumo> servicos, int duracaoMin, long precoCentavos, boolean equipeLiberada,
        @Nullable String proximoHorarioDoDono, List<HorariosDoBarbeiro> barbeiros) {

    /** {@code expediente} desde a 1.12.0: sempre enviado, por barbeiro (E16). {@code dono} desde a 1.15.0. */
    public record HorariosDoBarbeiro(UUID barbeiroId, String nomeExibicao, boolean dono, List<String> horarios,
            ExpedienteDoDia expediente) {
    }
}
