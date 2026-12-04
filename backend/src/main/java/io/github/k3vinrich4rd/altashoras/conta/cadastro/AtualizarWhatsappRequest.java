package io.github.k3vinrich4rd.altashoras.conta.cadastro;

import jakarta.validation.GroupSequence;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import io.github.k3vinrich4rd.altashoras.comum.validacao.TelefoneBr;

/**
 * O corpo de {@code PATCH /me} (D226): só o {@code whatsapp}. Não existe "id", "email", "papeis" nem "nome" aqui, e a entidade
 * nunca é o corpo (BOPLA): campo a mais é 400 CAMPO_DESCONHECIDO. O tamanho bruto (até 20) é conferido ANTES de sanitizar
 * (a sequência de grupos roda {@link TamanhoBruto} primeiro), então um texto enorme nem chega ao {@code replaceAll} do formato
 * (10 a 13 dígitos, o mesmo do cadastro). Nunca imprime o número (R30).
 */
@GroupSequence({AtualizarWhatsappRequest.TamanhoBruto.class, AtualizarWhatsappRequest.class})
public record AtualizarWhatsappRequest(
        @NotBlank(message = "obrigatório")
        @Size(max = 20, message = "deve ter no máximo 20 caracteres", groups = TamanhoBruto.class)
        @TelefoneBr String whatsapp) {

    /** Primeiro grupo da sequência: o tamanho do texto como chegou, sem sanitizar. */
    interface TamanhoBruto {
    }

    @Override
    public String toString() {
        return "AtualizarWhatsappRequest[dados pessoais omitidos]";
    }
}
