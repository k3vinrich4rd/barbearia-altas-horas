package io.github.k3vinrich4rd.altashoras.agenda.catalogo;

import io.github.k3vinrich4rd.altashoras.agenda.GrupoExclusivo;
import io.github.k3vinrich4rd.altashoras.agenda.CategoriaServico;
import java.util.List;
import java.util.UUID;

import org.jspecify.annotations.Nullable;

import io.github.k3vinrich4rd.altashoras.comum.PrecoFormatado;

/** O que o contrato mostra de um serviço. Nada de "ativo" ou "version": o que não está aqui não vaza. */
public record ServicoResumo(UUID id, String nome, int duracaoMin, long precoCentavos, String precoFormatado,
        boolean somaComOutro, List<CategoriaServico> categorias, @Nullable GrupoExclusivo grupoExclusivo) {

    public static ServicoResumo de(Servico servico) {
        return new ServicoResumo(servico.getId(), servico.getNome(), servico.getDuracaoMin(), servico.getPrecoCentavos(),
                PrecoFormatado.de(servico.getPrecoCentavos()), servico.isSomaComOutro(), servico.getCategorias(),
                servico.getGrupoExclusivo());
    }
}
