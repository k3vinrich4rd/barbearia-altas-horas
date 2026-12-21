package io.github.k3vinrich4rd.altashoras.agenda;

/**
 * Grupo exclusivo do serviço (V22, D245), a regra de sentido: no máximo UM serviço de cada grupo por reserva. {@link #CORTE}:
 * um corte por horário; {@link #BARBA}: um serviço de barba principal por horário. Serviço sem grupo (nulo) soma com tudo.
 * {@link #NENHUM} só existe no pedido do painel (tira o serviço do grupo); no banco e na leitura o "sem grupo" é nulo.
 */
public enum GrupoExclusivo {
    CORTE,
    BARBA,
    NENHUM
}
