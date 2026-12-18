package io.github.k3vinrich4rd.altashoras.agenda;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Um serviço de uma reserva como estava na hora de reservar (contrato {@code ServicoDaReserva}, 1.15.0, D235): nome,
 * duração e preço congelados. A soma das durações é a duração da reserva; a soma dos preços, o valor cobrado.
 */
public record ServicoReservado(UUID id, String nome, int duracaoMin, long precoCentavos) {

    /** O separador dos nomes onde o contrato mostra só um texto (painel, "meus dados", aviso): "Corte + Barba". */
    public static final String SEPARADOR = " + ";

    public static String nomes(List<ServicoReservado> servicos) {
        return servicos.stream().map(ServicoReservado::nome).collect(Collectors.joining(SEPARADOR));
    }

    public static int duracaoMin(List<ServicoReservado> servicos) {
        return servicos.stream().mapToInt(ServicoReservado::duracaoMin).sum();
    }
}
