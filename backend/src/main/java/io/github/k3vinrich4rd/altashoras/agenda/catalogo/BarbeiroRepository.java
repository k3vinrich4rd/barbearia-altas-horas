package io.github.k3vinrich4rd.altashoras.agenda.catalogo;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface BarbeiroRepository extends JpaRepository<Barbeiro, UUID> {

    @Query("""
            SELECT new io.github.k3vinrich4rd.altashoras.agenda.catalogo.BarbeiroNoCatalogo(b.id, b.nomeExibicao, b.whatsapp)
            FROM Barbeiro b
            WHERE b.ativo = true
            ORDER BY lower(b.nomeExibicao)
            """)
    List<BarbeiroNoCatalogo> listarAtivos();

    /**
     * Barbeiros ativos já com as jornadas, em UMA consulta (E15). Sem o JOIN FETCH, cada getJornadas() faria
     * outra consulta: o N+1. LEFT para o barbeiro sem jornada continuar na lista (E10).
     * Sem DISTINCT: desde o Hibernate 6 cada entidade já volta uma vez só, e o PostgreSQL recusa
     * SELECT DISTINCT com ORDER BY lower(...) fora da lista de colunas.
     */
    @Query("""
            SELECT b
            FROM Barbeiro b
            LEFT JOIN FETCH b.jornadas
            WHERE b.ativo = true
            ORDER BY lower(b.nomeExibicao)
            """)
    List<Barbeiro> listarAtivosComJornadas();

    /**
     * Um barbeiro ATIVO já com as jornadas, em UMA consulta (D233). Para quem já sabe qual barbeiro quer: evita carregar
     * todos os ativos só para filtrar um em memória. Inativo ou inexistente volta vazio.
     */
    @Query("""
            SELECT b
            FROM Barbeiro b
            LEFT JOIN FETCH b.jornadas
            WHERE b.id = :id AND b.ativo = true
            """)
    java.util.Optional<Barbeiro> buscarAtivoComJornadas(UUID id);

    /** Todos os barbeiros (inclusive inativos) com as jornadas, em UMA consulta, para o painel. */
    @Query("""
            SELECT b
            FROM Barbeiro b
            LEFT JOIN FETCH b.jornadas
            ORDER BY lower(b.nomeExibicao)
            """)
    List<Barbeiro> listarTodosComJornadas();

    /** O barbeiro ligado a uma conta de login (no máximo um, E18). */
    @Query("SELECT b FROM Barbeiro b WHERE b.usuarioId = :usuarioId")
    java.util.Optional<Barbeiro> findByUsuarioId(UUID usuarioId);

    @Query("SELECT count(b) > 0 FROM Barbeiro b WHERE b.usuarioId = :usuarioId")
    boolean existeComUsuario(UUID usuarioId);

    @Query("SELECT count(b) > 0 FROM Barbeiro b WHERE b.usuarioId = :usuarioId AND b.id <> :id")
    boolean existeOutroComUsuario(UUID usuarioId, UUID id);
}
