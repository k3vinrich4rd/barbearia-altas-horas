package io.github.k3vinrich4rd.altashoras.agenda.catalogo;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

import io.github.k3vinrich4rd.altashoras.DadosDeTeste;
import io.github.k3vinrich4rd.altashoras.PostgresTestcontainers;

/** P2 (desempenho JPA, D233): a busca de UM barbeiro ativo já traz as jornadas e recusa inativo e inexistente. */
@SpringBootTest
@Import(PostgresTestcontainers.class)
class BarbeiroAtivoComJornadasIT {

    @Autowired
    BarbeiroRepository barbeiros;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    @DisplayName("P2: buscarAtivoComJornadas acha o barbeiro ativo com as jornadas; inativo e inexistente voltam vazios")
    void ativoComJornadasInativoEInexistenteVazios() {
        UUID ativo = DadosDeTeste.barbeiro(jdbc, true);
        UUID inativo = DadosDeTeste.barbeiro(jdbc, false);

        Barbeiro achado = barbeiros.buscarAtivoComJornadas(ativo).orElseThrow();
        // fora de transação: se as jornadas não viessem no JOIN FETCH, isto lançaria LazyInitializationException
        assertThat(achado.getJornadas()).hasSize(10);

        assertThat(barbeiros.buscarAtivoComJornadas(inativo)).isEmpty();
        assertThat(barbeiros.buscarAtivoComJornadas(UUID.randomUUID())).isEmpty();
    }
}
