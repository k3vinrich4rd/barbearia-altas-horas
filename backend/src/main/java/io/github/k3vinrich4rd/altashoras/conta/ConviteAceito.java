package io.github.k3vinrich4rd.altashoras.conta;

import java.util.UUID;

import org.jspecify.annotations.Nullable;

/**
 * Publicado dentro da transação do aceite (Fatia 10B): a conta do barbeiro nasceu (ou ganhou o papel BARBEIRO). A agenda
 * escuta e liga o cadastro do barbeiro à conta; o painel escuta e grava a auditoria. A conta não sabe quem escuta
 * (ADR 0002). O {@code ip} só vai para a auditoria, que o apaga em 1 ano (D99). {@code nomeExibicao} e {@code whatsapp} (só dígitos) vêm do aceite (E11, D235) e, quando presentes, a
 * agenda grava no cadastro do barbeiro.
 */
public record ConviteAceito(UUID barbeiroId, UUID usuarioId, String ip, @Nullable String nomeExibicao,
        @Nullable String whatsapp) {
}
