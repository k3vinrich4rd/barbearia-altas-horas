package io.github.k3vinrich4rd.altashoras.admin.agenda;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import jakarta.validation.GroupSequence;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import org.jspecify.annotations.Nullable;

import io.github.k3vinrich4rd.altashoras.comum.validacao.TelefoneBr;
import tools.jackson.databind.annotation.JsonDeserialize;

/**
 * O corpo de {@code POST /admin/agendamentos}: o horário combinado fora do app que a barbearia trava no painel.
 * Desde a 25G-3 (D240, telas E13 e F07) aceita {@code whatsappCliente} opcional. Vazio ou só espaços vira ausente,
 * sem aparar o resto: o tamanho bruto (até 20) e a máscara são conferidos antes de sanitizar, como no {@code PATCH /me}.
 * O caso de uso grava só os dígitos. E-mail e CPF continuam de fora (campo extra é 400 CAMPO_DESCONHECIDO). Pelo
 * contrato o WhatsApp é texto: número JSON sem aspas é 400 JSON_MALFORMADO. Nome, observação e WhatsApp são dado
 * pessoal: o toString não os imprime (R30). Desde a 1.15.0 (D235): {@code servicoIds} (1 a 3) ou {@code servicoId}
 * (deprecated), exatamente um, conferido por {@code ListaDeServicos}.
 */
@GroupSequence({ReservaManualRequest.TamanhoBruto.class, ReservaManualRequest.CaracteresDaMascara.class,
        ReservaManualRequest.class})
record ReservaManualRequest(
        @Nullable UUID servicoId,
        @Nullable List<UUID> servicoIds,
        @NotNull(message = "obrigatório") UUID barbeiroId,
        @NotNull(message = "obrigatório") OffsetDateTime inicio,
        @Size(max = 80, message = "deve ter no máximo 80 caracteres") @Nullable String nomeCliente,
        @Size(max = 200, message = "deve ter no máximo 200 caracteres") @Nullable String observacao,
        @Size(max = TAMANHO_MAXIMO_WHATSAPP, message = "deve ter no máximo 20 caracteres", groups = TamanhoBruto.class)
        @Pattern(regexp = PADRAO_DA_MASCARA, message = "formato inválido", groups = CaracteresDaMascara.class)
        @TelefoneBr
        @JsonDeserialize(using = TextoJson.class)
        @Nullable String whatsappCliente) {

    /** O {@code maxLength} do contrato (o mesmo do {@code PATCH /me}). */
    static final int TAMANHO_MAXIMO_WHATSAPP = 20;

    /** Dígitos e a máscara ({@code ()+ .-}), nada mais. Conferido antes de tirar a máscara. */
    static final String PADRAO_DA_MASCARA = "^[0-9()+ .-]+$";

    /** Primeiro grupo: o tamanho do texto como chegou, sem sanitizar. */
    interface TamanhoBruto {
    }

    /** Segundo grupo: só os caracteres que a máscara aceita, ainda sem sanitizar. */
    interface CaracteresDaMascara {
    }

    ReservaManualRequest {
        nomeCliente = vazioViraNulo(nomeCliente);
        observacao = vazioViraNulo(observacao);
        // Em branco vira ausente. O que tem número não é aparado aqui: 21 caracteres com dígitos válidos no meio
        // já é inválido, e os espaços contam no máximo de 20.
        whatsappCliente = emBranco(whatsappCliente) ? null : whatsappCliente;
    }

    private static @Nullable String vazioViraNulo(@Nullable String texto) {
        if (texto == null) {
            return null;
        }
        String aparado = texto.strip();
        return aparado.isEmpty() ? null : aparado;
    }

    private static boolean emBranco(@Nullable String texto) {
        return texto == null || texto.isBlank();
    }

    @Override
    public String toString() {
        return "ReservaManualRequest[dados pessoais omitidos]";
    }
}
