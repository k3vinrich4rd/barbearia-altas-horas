package io.github.k3vinrich4rd.altashoras.conta;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

import io.github.k3vinrich4rd.altashoras.ContadorDeSql;
import io.github.k3vinrich4rd.altashoras.PostgresTestcontainers;
import io.github.k3vinrich4rd.altashoras.conta.usuario.Usuario;
import io.github.k3vinrich4rd.altashoras.conta.usuario.UsuarioRepository;

/**
 * P1 (desempenho JPA, D233): os papéis do usuário são EAGER, e sem o lote o Hibernate fazia uma consulta de papéis por
 * usuário no findAllById. Com default_batch_fetch_size os papéis de todos vêm em uma consulta só.
 */
@SpringBootTest
@Import({PostgresTestcontainers.class, ContadorDeSql.class})
class IdentificadoresEmLoteIT {

    @Autowired
    Contas contas;

    @Autowired
    UsuarioRepository usuarios;

    @Test
    @DisplayName("P1: identificadoresDePessoa com 5 usuários executa no máximo 2 consultas SQL (usuários + papéis em lote)")
    void papeisEmLote() {
        List<UUID> ids = new java.util.ArrayList<>();
        for (int i = 0; i < 5; i++) {
            Usuario u = new Usuario("Pessoa Teste " + i, "lote-" + UUID.randomUUID() + "@teste.example", null, "hash",
                    Set.of("CLIENTE"), false);
            ids.add(usuarios.save(u).getId());
        }

        ContadorDeSql.limpar();
        var resultado = contas.identificadoresDePessoa(ids);
        long consultas = ContadorDeSql.total();

        assertThat(resultado).hasSize(5);
        assertThat(consultas).isLessThanOrEqualTo(2);
    }
}
