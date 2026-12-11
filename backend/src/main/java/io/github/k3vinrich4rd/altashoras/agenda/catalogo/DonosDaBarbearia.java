package io.github.k3vinrich4rd.altashoras.agenda.catalogo;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import io.github.k3vinrich4rd.altashoras.conta.Contas;

/**
 * Quem é o dono (ADR 0013, D235): o barbeiro ligado a uma conta ATIVA com o papel ADMIN. A agenda não lê a tabela de
 * papéis: pergunta à conta ({@link Contas}) quais contas são ADMIN e cruza com o {@code usuario_id} do barbeiro. É um
 * rótulo do produto; nem o papel nem o {@code usuarioId} saem na resposta pública.
 */
@Service
public class DonosDaBarbearia {

    static final String PAPEL_DO_DONO = "ADMIN";

    private final Contas contas;
    private final BarbeiroRepository barbeiros;

    DonosDaBarbearia(Contas contas, BarbeiroRepository barbeiros) {
        this.contas = contas;
        this.barbeiros = barbeiros;
    }

    /** As contas ADMIN ativas (uma consulta). */
    @Transactional(readOnly = true)
    public Set<UUID> contasDosDonos() {
        return contas.ativasComPapel(PAPEL_DO_DONO);
    }

    /** O barbeiro é dono quando a conta dele está entre as do ADMIN. */
    public static boolean ehDono(Barbeiro barbeiro, Set<UUID> contasDosDonos) {
        return barbeiro.getUsuarioId() != null && contasDosDonos.contains(barbeiro.getUsuarioId());
    }

    /** Os donos ATIVOS, já com as jornadas (uma consulta; nenhuma quando não há conta ADMIN). */
    @Transactional(readOnly = true)
    public List<Barbeiro> ativosComJornadas(Set<UUID> contasDosDonos) {
        return contasDosDonos.isEmpty() ? List.of() : barbeiros.listarAtivosComJornadasDasContas(contasDosDonos);
    }

    /** Os ids dos donos ATIVOS, para o rótulo {@code dono} de {@code GET /barbeiros}. */
    @Transactional(readOnly = true)
    public Set<UUID> idsAtivos() {
        Set<UUID> contasDosDonos = contasDosDonos();
        return contasDosDonos.isEmpty() ? Set.of() : Set.copyOf(barbeiros.idsAtivosDasContas(contasDosDonos));
    }
}
