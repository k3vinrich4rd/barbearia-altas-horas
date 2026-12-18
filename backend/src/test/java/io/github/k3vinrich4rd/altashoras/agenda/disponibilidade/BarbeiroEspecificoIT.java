package io.github.k3vinrich4rd.altashoras.agenda.disponibilidade;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.hibernate.SessionFactory;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

import jakarta.persistence.EntityManagerFactory;

import io.github.k3vinrich4rd.altashoras.DadosDeTeste;
import io.github.k3vinrich4rd.altashoras.PostgresTestcontainers;
import io.github.k3vinrich4rd.altashoras.RelogioFixoDeTeste;
import io.github.k3vinrich4rd.altashoras.agenda.catalogo.Barbeiro;

/**
 * P2 (desempenho JPA, D233): com barbeiroId, GET /disponibilidade carrega só aquele barbeiro (não todos os ativos para
 * filtrar na memória), e barbeiro inexistente ou inativo segue dando 404 RECURSO_NAO_ENCONTRADO.
 */
@SpringBootTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
@AutoConfigureMockMvc
@Import({PostgresTestcontainers.class, RelogioFixoDeTeste.class})
class BarbeiroEspecificoIT {

    private static final String DATA = "2026-11-18"; // quarta-feira, depois do "agora" fixo (17/11)

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    EntityManagerFactory emf;

    private long barbeirosCarregadosPor(UUID servico, UUID barbeiroId) throws Exception {
        var estatisticas = emf.unwrap(SessionFactory.class).getStatistics();
        estatisticas.clear();
        mvc.perform(MockMvcRequestBuilders.get("/disponibilidade").param("servicoId", servico.toString())
                .param("data", DATA).param("barbeiroId", barbeiroId.toString())).andExpect(status().isOk())
                .andExpect(jsonPath("$.barbeiros.length()").value(1))
                .andExpect(jsonPath("$.barbeiros[0].barbeiroId").value(barbeiroId.toString()));
        return estatisticas.getEntityStatistics(Barbeiro.class.getName()).getLoadCount();
    }

    @Test
    @DisplayName("P2: consultar disponibilidade com um barbeiro específico carrega só esse barbeiro, mesmo havendo outros ativos")
    void carregaSoOBarbeiroPedido() throws Exception {
        UUID servico = DadosDeTeste.servico(jdbc, 60);
        UUID escolhido = DadosDeTeste.barbeiro(jdbc, true);
        for (int i = 0; i < 3; i++) {
            DadosDeTeste.barbeiro(jdbc, true);
        }
        assertThat(barbeirosCarregadosPor(servico, escolhido)).isEqualTo(1);
    }

    @Test
    @DisplayName("P2: barbeiro inexistente ou inativo continua dando 404 RECURSO_NAO_ENCONTRADO na disponibilidade")
    void inexistenteEInativoContinuamDando404() throws Exception {
        UUID servico = DadosDeTeste.servico(jdbc, 60);
        for (UUID barbeiro : new UUID[] {UUID.randomUUID(), DadosDeTeste.barbeiro(jdbc, false)}) {
            mvc.perform(MockMvcRequestBuilders.get("/disponibilidade").param("servicoId", servico.toString())
                    .param("data", DATA).param("barbeiroId", barbeiro.toString()))
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.code").value("RECURSO_NAO_ENCONTRADO"));
        }
    }
}
