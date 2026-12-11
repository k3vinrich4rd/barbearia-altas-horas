package io.github.k3vinrich4rd.altashoras.agenda.reserva;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import org.jspecify.annotations.Nullable;

import io.github.k3vinrich4rd.altashoras.agenda.ListaDeServicos;
import io.github.k3vinrich4rd.altashoras.comum.validacao.TelefoneBr;

/**
 * Os corpos aceitos. Só os campos do contrato: mandar {@code status}, {@code precoCentavos} ou {@code clienteId}
 * é 400 CAMPO_DESCONHECIDO (A7). O preço e o dono nunca vêm do cliente. O {@code cep} do visitante é opcional, só
 * vale com {@code autorizaRegiao = true} (Fatia 11) e o formato é conferido no caso de uso (400 CEP_INVALIDO, como em
 * {@code GET /cep}), não aqui. Desde a 1.15.0 (D235) o serviço vem em {@code servicoIds} (1 a 3) ou no
 * {@code servicoId} deprecated, exatamente um dos dois: quem confere é {@link ListaDeServicos} (400 em {@code servicoIds}).
 */
final class Pedidos {

    private Pedidos() {
    }

    record Reserva(
            @Nullable UUID servicoId,
            @Nullable List<UUID> servicoIds,
            @NotNull(message = "obrigatório") UUID barbeiroId,
            @NotNull(message = "obrigatório") OffsetDateTime inicio) {

        /** Os serviços pedidos, na ordem; o {@code servicoId} sozinho vira uma lista de um (400 se a forma está errada). */
        List<UUID> servicos() {
            return ListaDeServicos.validar(servicoId, servicoIds);
        }
    }

    record ReservaGuest(
            @Nullable UUID servicoId,
            @Nullable List<UUID> servicoIds,
            @NotNull(message = "obrigatório") UUID barbeiroId,
            @NotNull(message = "obrigatório") OffsetDateTime inicio,
            @NotBlank(message = "obrigatório") @Size(min = 2, max = 120, message = "deve ter de 2 a 120 caracteres") String nome,
            @NotBlank(message = "obrigatório") @Email(message = "deve ser um e-mail válido") @Size(max = 254) String email,
            @NotBlank(message = "obrigatório") @TelefoneBr String whatsapp,
            @Nullable String cep,
            @Nullable Boolean autorizaRegiao,
            @Nullable @Size(max = 20, message = "deve ter no máximo 20 caracteres") String versaoTextoRegiao) {

        Reserva horario() {
            return new Reserva(servicoId, servicoIds, barbeiroId, inicio);
        }

        /** Nunca imprime os dados de contato (R30). */
        @Override
        public String toString() {
            return "ReservaGuest[dados pessoais omitidos]";
        }
    }
}
