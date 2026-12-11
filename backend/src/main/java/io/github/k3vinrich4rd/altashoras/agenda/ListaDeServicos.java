package io.github.k3vinrich4rd.altashoras.agenda;

import java.util.HashSet;
import java.util.List;
import java.util.UUID;

import org.jspecify.annotations.Nullable;

import io.github.k3vinrich4rd.altashoras.comum.erro.ExcecaoDeNegocio;

/**
 * Os serviços pedidos numa reserva ou numa consulta de disponibilidade (1.15.0, D235, ADR 0016): exatamente um entre
 * {@code servicoId} (deprecated) e {@code servicoIds} (1 a 3, sem repetir). Os dois juntos, nenhum, lista vazia, mais de
 * 3 ou repetido é {@code 400 VALIDACAO_INVALIDA} com {@code errors[].field = servicoIds} (contrato 4.15). É a primeira
 * checagem da ordem do contrato: vem antes de qualquer leitura do banco.
 */
public final class ListaDeServicos {

    public static final int MAXIMO = 3;
    private static final String CAMPO = "servicoIds";

    private ListaDeServicos() {
    }

    /** A lista na ordem pedida; o {@code servicoId} sozinho vira uma lista de um. */
    public static List<UUID> validar(@Nullable UUID servicoId, @Nullable List<UUID> servicoIds) {
        if (servicoId != null && servicoIds != null) {
            throw ExcecaoDeNegocio.campoInvalido(CAMPO, "informe só um entre servicoId e servicoIds");
        }
        if (servicoId != null) {
            return List.of(servicoId);
        }
        if (servicoIds == null) {
            throw ExcecaoDeNegocio.campoInvalido(CAMPO, "obrigatório (informe servicoIds ou servicoId)");
        }
        if (servicoIds.isEmpty() || servicoIds.size() > MAXIMO) {
            throw ExcecaoDeNegocio.campoInvalido(CAMPO, "deve ter de 1 a " + MAXIMO + " serviços");
        }
        if (servicoIds.contains(null)) {
            throw ExcecaoDeNegocio.campoInvalido(CAMPO, "não pode ter item nulo");
        }
        if (new HashSet<>(servicoIds).size() != servicoIds.size()) {
            throw ExcecaoDeNegocio.campoInvalido(CAMPO, "não pode repetir serviço");
        }
        return List.copyOf(servicoIds);
    }
}
