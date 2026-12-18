package io.github.k3vinrich4rd.altashoras.agenda.catalogo;

import java.util.UUID;

import io.github.k3vinrich4rd.altashoras.comum.PrecoFormatado;

/** O que o contrato mostra de um serviço. Nada de "ativo" ou "version": o que não está aqui não vaza. */
public record ServicoResumo(UUID id, String nome, int duracaoMin, long precoCentavos, String precoFormatado,
        boolean somaComOutro) {

    /** Construtor usado pela projeção JPQL (SELECT new ...), que não conhece o preço formatado. */
    public ServicoResumo(UUID id, String nome, int duracaoMin, long precoCentavos, boolean somaComOutro) {
        this(id, nome, duracaoMin, precoCentavos, PrecoFormatado.de(precoCentavos), somaComOutro);
    }

    public static ServicoResumo de(Servico servico) {
        return new ServicoResumo(servico.getId(), servico.getNome(), servico.getDuracaoMin(), servico.getPrecoCentavos(),
                servico.isSomaComOutro());
    }
}
