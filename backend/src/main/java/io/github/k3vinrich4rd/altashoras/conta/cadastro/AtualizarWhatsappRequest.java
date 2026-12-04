package io.github.k3vinrich4rd.altashoras.conta.cadastro;

import jakarta.validation.GroupSequence;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.github.k3vinrich4rd.altashoras.comum.validacao.TelefoneBr;
import tools.jackson.databind.annotation.JsonDeserialize;

/**
 * O corpo de {@code PATCH /me} (D226): só o {@code whatsapp}. Não existe "id", "email", "papeis" nem "nome" aqui, e a entidade
 * nunca é o corpo (BOPLA): campo a mais é 400 CAMPO_DESCONHECIDO. A validação roda em ordem, parando no primeiro grupo que
 * falha: obrigatório, depois o tamanho bruto (até 20) e os caracteres da máscara (o {@code pattern} do contrato 1.14.1), tudo
 * ANTES de sanitizar, e só então o formato (10 a 13 dígitos, o mesmo do cadastro). Assim um texto enorme nem chega ao
 * {@code replaceAll} do formato. Pelo contrato o campo é string: número JSON sem aspas é 400 JSON_MALFORMADO, sem coerção.
 * Nunca imprime o número (R30).
 */
@GroupSequence({AtualizarWhatsappRequest.Obrigatorio.class, AtualizarWhatsappRequest.TamanhoBruto.class,
        AtualizarWhatsappRequest.CaracteresDaMascara.class, AtualizarWhatsappRequest.class})
public record AtualizarWhatsappRequest(
        @NotBlank(message = "obrigatório", groups = Obrigatorio.class)
        @Size(max = TAMANHO_MAXIMO, message = "deve ter no máximo 20 caracteres", groups = TamanhoBruto.class)
        @Pattern(regexp = PADRAO_DA_MASCARA, message = "formato inválido", groups = CaracteresDaMascara.class)
        @TelefoneBr @JsonDeserialize(using = SoTextoJson.class) String whatsapp) {

    /** O {@code maxLength} do contrato 1.14.1. */
    public static final int TAMANHO_MAXIMO = 20;

    /** O {@code pattern} do contrato 1.14.1: dígitos e a máscara ({@code ()+ .-}), nada mais. */
    public static final String PADRAO_DA_MASCARA = "^[0-9()+ .-]+$";

    /** Primeiro grupo da sequência: o campo veio, não vazio nem em branco. */
    interface Obrigatorio {
    }

    /** Segundo grupo: o tamanho do texto como chegou, sem sanitizar. */
    interface TamanhoBruto {
    }

    /** Terceiro grupo: só os caracteres que a máscara aceita, ainda sem sanitizar. */
    interface CaracteresDaMascara {
    }

    @Override
    public String toString() {
        return "AtualizarWhatsappRequest[dados pessoais omitidos]";
    }
}
