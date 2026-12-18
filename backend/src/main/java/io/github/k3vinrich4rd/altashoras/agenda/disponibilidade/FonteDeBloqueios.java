package io.github.k3vinrich4rd.altashoras.agenda.disponibilidade;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import io.github.k3vinrich4rd.altashoras.agenda.disponibilidade.CalculadoraDeHorarios.Bloqueio;

/**
 * Porta de saída (arquitetura hexagonal, ADR 0011): o caso de uso pergunta "o que bloqueia a agenda neste
 * período?" sem saber de onde vem a resposta. Hoje o adaptador é SQL (BloqueiosJdbc); nos testes do caso de uso
 * pode ser uma lista em memória.
 */
public interface FonteDeBloqueios {

    /**
     * Folgas e reservas que ocupam horário e tocam [inicio, fim), por barbeiro. Ocupa: CONFIRMADO, ou
     * AGUARDANDO_PAGAMENTO com o prazo ainda aberto em {@code agora} (R15).
     */
    Map<UUID, List<Bloqueio>> noPeriodo(Instant inicio, Instant fim, Instant agora);

    /**
     * O mesmo de {@link #noPeriodo(Instant, Instant, Instant)}, só dos barbeiros pedidos (D235): a regra da equipe lê
     * a agenda do dono, às vezes por semanas, sem trazer as reservas da equipe.
     */
    Map<UUID, List<Bloqueio>> noPeriodo(Instant inicio, Instant fim, Instant agora, Collection<UUID> barbeiros);

    /** Só as folgas que tocam [inicio, fim), por barbeiro. A reserva usa isto (E1): a disputa com outras reservas
     * é da constraint do banco, não de uma consulta que pode estar velha. */
    Map<UUID, List<Bloqueio>> folgasNoPeriodo(Instant inicio, Instant fim);
}
