package io.github.k3vinrich4rd.altashoras.agenda.catalogo;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ServicoRepository extends JpaRepository<Servico, UUID> {

    /** Os ativos por nome. As categorias são uma coluna de lista (V22), que a projeção JPQL direta não monta bem: lê a entidade. */
    @Query("SELECT s FROM Servico s WHERE s.ativo = true ORDER BY lower(s.nome)")
    List<Servico> listarEntidadesAtivas();

    /** O que o contrato mostra (E15): só os campos públicos, sem "ativo" nem "version". */
    default List<ServicoResumo> listarAtivos() {
        return listarEntidadesAtivas().stream().map(ServicoResumo::de).toList();
    }

    /** Todos, inclusive inativos, para o painel. Uma consulta só. */
    @Query("SELECT s FROM Servico s ORDER BY lower(s.nome)")
    List<Servico> listarTodos();

    /** Nome já usado (sem diferença de maiúsculas, como o índice {@code servico_nome_uk}). */
    @Query("SELECT count(s) > 0 FROM Servico s WHERE lower(s.nome) = lower(:nome)")
    boolean existeComNome(String nome);

    @Query("SELECT count(s) > 0 FROM Servico s WHERE lower(s.nome) = lower(:nome) AND s.id <> :id")
    boolean existeOutroComNome(String nome, UUID id);
}
