package io.github.k3vinrich4rd.altashoras.agenda.catalogo;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import io.github.k3vinrich4rd.altashoras.comum.erro.CodigoErro;
import io.github.k3vinrich4rd.altashoras.comum.erro.ExcecaoDeNegocio;

/**
 * Os serviços de um pedido já carregados, na ordem pedida (1.15.0, D235). A reserva dura a soma das durações e custa a
 * soma dos preços. A ordem das checagens é a do contrato (4.15): {@code 404} (qualquer serviço da lista; o
 * {@code detail} não diz qual) → {@code 422 SERVICO_INATIVO} → {@code 422 SERVICO_NAO_SOMA}. Entre o 404 e o inativo, quem
 * chama confere o barbeiro (o 404 dele vem junto do 404 do serviço).
 */
public record ServicosDoPedido(List<Servico> itens) {

    public ServicosDoPedido {
        itens = List.copyOf(itens);
    }

    /** Uma consulta só, para os 1 a 3 ids. Algum que não existe: 404. */
    public static ServicosDoPedido carregar(ServicoRepository repositorio, List<UUID> ids) {
        Map<UUID, Servico> porId = repositorio.findAllById(ids).stream()
                .collect(Collectors.toMap(Servico::getId, Function.identity()));
        if (!porId.keySet().containsAll(ids)) {
            throw new ExcecaoDeNegocio(CodigoErro.RECURSO_NAO_ENCONTRADO, "Serviço não encontrado.");
        }
        return new ServicosDoPedido(ids.stream().map(porId::get).toList());
    }

    /** Inativo antes de "não soma": o serviço inativo nem deveria estar na tela. */
    public ServicosDoPedido conferir() {
        if (itens.stream().anyMatch(s -> !s.isAtivo())) {
            throw new ExcecaoDeNegocio(CodigoErro.SERVICO_INATIVO);
        }
        if (itens.size() > 1 && itens.stream().anyMatch(s -> !s.isSomaComOutro())) {
            throw new ExcecaoDeNegocio(CodigoErro.SERVICO_NAO_SOMA);
        }
        return this;
    }

    public Servico primeiro() {
        return itens.getFirst();
    }

    public List<UUID> ids() {
        return itens.stream().map(Servico::getId).toList();
    }

    public int duracaoMin() {
        return itens.stream().mapToInt(Servico::getDuracaoMin).sum();
    }

    public long precoCentavos() {
        return itens.stream().mapToLong(Servico::getPrecoCentavos).sum();
    }
}
