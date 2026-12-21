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
 * O corpo do PUT de serviço: o {@link ServicoRequest} mais {@code ativo} e a {@code version} que a tela viu. O PUT
 * substitui os campos (a descrição omitida limpa a descrição). Quem tira o serviço de cena usa {@code ativo = false}:
 * não existe DELETE (E16). {@code somaComOutro} ausente mantém o valor de hoje (D235): não volta para {@code true}.
 */
record ServicoAlteracaoRequest(
        @NotNull(message = "obrigatório") @Size(min = 2, max = 80, message = "deve ter de 2 a 80 caracteres") String nome,
        @Size(max = 300, message = "deve ter no máximo 300 caracteres") @Nullable String descricao,
        @NotNull(message = "obrigatório") @ValorPermitido(value = {60, 120}, message = ServicoRequest.DURACAO) Integer duracaoMin,
        @NotNull(message = "obrigatório") @Min(value = 1, message = "deve ser de pelo menos 1 centavo") Long precoCentavos,
        @NotNull(message = "obrigatório") Boolean ativo,
        @NotNull(message = "obrigatório") Long version,
        @Nullable Boolean somaComOutro,
        @Size(min = 1, max = 3, message = "informe de 1 a 3 categorias") @Nullable List<CategoriaServico> categorias,
        @Nullable GrupoExclusivo grupoExclusivo) {

    ServicoAlteracaoRequest {
        nome = nome == null ? null : nome.strip();
        descricao = ServicoRequest.limpar(descricao);
    }
}
