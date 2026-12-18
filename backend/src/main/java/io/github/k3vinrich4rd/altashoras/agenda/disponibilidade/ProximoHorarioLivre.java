package io.github.k3vinrich4rd.altashoras.agenda.disponibilidade;

import java.util.UUID;

import org.jspecify.annotations.Nullable;

/**
 * Resposta de {@code GET /disponibilidade/proximo} (1.17.0, D242). O chip da home ("terça, 15/12, às 10:00").
 * Todos os campos saem sempre: {@code null} esconde o chip, a propriedade não some.
 */
public record ProximoHorarioLivre(String fuso, @Nullable String horario, @Nullable Integer duracaoMin,
        @Nullable UUID servicoId, @Nullable UUID barbeiroId, @Nullable String nomeExibicao) {
}
