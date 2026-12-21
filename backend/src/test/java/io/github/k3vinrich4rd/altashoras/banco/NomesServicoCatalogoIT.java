package io.github.k3vinrich4rd.altashoras.banco;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultMatcher;

import io.github.k3vinrich4rd.altashoras.PostgresTestcontainers;

/** A237 da Fatia 25G-4 (D241): o catálogo público mostra os nomes das telas finais, com o preço e a duração de sempre. */
@SpringBootTest(properties = "teste.contexto=v21-nomes-servico")
@AutoConfigureMockMvc
@Import(PostgresTestcontainers.class)
class NomesServicoCatalogoIT {

    @Autowired
    MockMvc mvc;

    @Test
    @DisplayName("A237: GET /servicos devolve os nomes das telas (os 6 oficiais entre os 22 da V22), com o id, 60 min e o preço de sempre, e sem os nomes antigos")
    void catalogoPublico() throws Exception {
        mvc.perform(get("/servicos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(22))
                .andExpect(jsonPath("$[?(@.duracaoMin != 60)]").isEmpty())
                .andExpect(linha("6f1c2a8e-0000-4000-8000-000000000001", "Corte clássico / social", 4500, true))
                .andExpect(linha("6f1c2a8e-0000-4000-8000-000000000002", "Degradê / fade / navalhado", 5500, true))
                .andExpect(linha("6f1c2a8e-0000-4000-8000-000000000003", "Moderno / visagismo", 6000, true))
                .andExpect(linha("6f1c2a8e-0000-4000-8000-000000000004", "Barba completa / desenhada", 4000, true))
                .andExpect(linha("6f1c2a8e-0000-4000-8000-000000000005", "Acabamento / sobrancelha", 4000, true))
                .andExpect(linha("6f1c2a8e-0000-4000-8000-000000000006", "Descoloração / platinado", 8000, true))
                .andExpect(jsonPath("$[?(@.nome=='Degradê / fade / navalhado')].precoFormatado").value("R$ 55,00"))
                .andExpect(jsonPath("$[?(@.nome=='Corte Clássico / Social')]").isEmpty())
                .andExpect(jsonPath("$[?(@.nome=='Corte Degradê / Fade / Navalhado')]").isEmpty())
                .andExpect(jsonPath("$[?(@.nome=='Corte Moderno / Visagismo (tesoura)')]").isEmpty())
                .andExpect(jsonPath("$[?(@.nome=='Barba Completa / Desenhada')]").isEmpty())
                .andExpect(jsonPath("$[?(@.nome=='Acabamento (pezinho) / Sobrancelha')]").isEmpty())
                .andExpect(jsonPath("$[?(@.nome=='Descoloração / Platinado (química)')]").isEmpty());
    }

    private static ResultMatcher linha(String id, String nome, int preco, boolean soma) {
        return result -> {
            jsonPath("$[?(@.id=='" + id + "')].nome").value(nome).match(result);
            jsonPath("$[?(@.id=='" + id + "')].precoCentavos").value(preco).match(result);
            jsonPath("$[?(@.id=='" + id + "')].somaComOutro").value(soma).match(result);
        };
    }
}
