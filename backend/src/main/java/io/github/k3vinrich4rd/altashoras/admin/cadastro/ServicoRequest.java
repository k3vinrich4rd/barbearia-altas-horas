package io.github.k3vinrich4rd.altashoras.admin.cadastro;

import java.util.List;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import org.jspecify.annotations.Nullable;

import io.github.k3vinrich4rd.altashoras.agenda.CategoriaServico;
import io.github.k3vinrich4rd.altashoras.agenda.GrupoExclusivo;
import io.github.k3vinrich4rd.altashoras.comum.validacao.ValorPermitido;

/**
 * O corpo do POST de serviço (E16). Só os campos do contrato: {@code id}, {@code ativo} e {@code version} não vêm do
 * cliente (400 CAMPO_DESCONHECIDO). Preço de 1 centavo para cima (a reserva exige {@code preco_centavos > 0}) e,
 * desde a 1.15.0 (D235, decisão 3), duração em horas cheias: 60 ou 120 minutos. {@code somaComOutro} é opcional (ausente
 * = {@code true}). O nome e a descrição chegam sem espaços nas pontas.
 */
record ServicoRequest(
        @NotNull(message = "obrigatório") @Size(min = 2, max = 80, message = "deve ter de 2 a 80 caracteres") String nome,
        @Size(max = 300, message = "deve ter no máximo 300 caracteres") @Nullable String descricao,
        @NotNull(message = "obrigatório") @ValorPermitido(value = {60, 120}, message = DURACAO) Integer duracaoMin,
        @NotNull(message = "obrigatório") @Min(value = 1, message = "deve ser de pelo menos 1 centavo") Long precoCentavos,
        @Nullable Boolean somaComOutro,
        @Size(min = 1, max = 3, message = "informe de 1 a 3 categorias") @Nullable List<CategoriaServico> categorias,
        @Nullable GrupoExclusivo grupoExclusivo) {

    /** Horas cheias, de 1 h a 2 h (multipleOf 60, de 60 a 120): só dois valores. */
    static final String DURACAO = "deve ser 60 ou 120 minutos (horas cheias)";

    ServicoRequest {
        nome = nome == null ? null : nome.strip();
        descricao = limpar(descricao);
    }

    static @Nullable String limpar(@Nullable String texto) {
        if (texto == null || texto.isBlank()) {
            return null;
        }
        return texto.strip();
    }
}
