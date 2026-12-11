package io.github.k3vinrich4rd.altashoras.admin.cadastro;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

import io.github.k3vinrich4rd.altashoras.admin.CadastrosBase;

/**
 * Fatia 25E (contrato 1.15.0, D235, decisão 3): a duração do serviço em horas cheias (A34) e o "Pode somar com outro
 * serviço" do cadastro (A31, telas E06, E07 e F03).
 */
class ServicoHorasCheiasIT extends CadastrosBase {

    private static String novo(String nome, int duracaoMin, String extra) {
        return """
                { "nome": "%s", "duracaoMin": %d, "precoCentavos": 4500 %s }
                """.formatted(nome, duracaoMin, extra);
    }

    @Test
    @DisplayName("A34: POST /admin/servicos com duracaoMin 30, 90, 180, 0 ou 45 → 400 VALIDACAO_INVALIDA em duracaoMin; 60 e 120 → 201")
    void soHorasCheias() throws Exception {
        Conta admin = admin();
        for (int duracao : new int[] {30, 90, 180, 0, 45}) {
            postJson("/admin/servicos", admin, novo("Serviço " + duracao, duracao, ""))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("VALIDACAO_INVALIDA"))
                    .andExpect(jsonPath("$.errors[0].field").value("duracaoMin"));
        }
        postJson("/admin/servicos", admin, novo("Uma hora", 60, "")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.duracaoMin").value(60));
        postJson("/admin/servicos", admin, novo("Duas horas", 120, "")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.duracaoMin").value(120));
    }

    @Test
    @DisplayName("A34: PUT /admin/servicos/{id} herda a regra: duracaoMin 90 → 400 em duracaoMin")
    void putHerdaARegra() throws Exception {
        Conta admin = admin();
        String id = idDe(postJson("/admin/servicos", admin, novo("Corte", 60, "")));
        put("/admin/servicos/" + id, admin, """
                { "nome": "Corte", "duracaoMin": 90, "precoCentavos": 4500, "ativo": true, "version": 0 }
                """).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("duracaoMin"));
    }

    @Test
    @DisplayName("A31: somaComOutro ausente no POST vale true; false fica false; o PUT sem o campo mantém o valor de hoje e com o campo troca; GET /servicos e GET /admin/servicos mostram o campo")
    void somaComOutro() throws Exception {
        Conta admin = admin();
        postJson("/admin/servicos", admin, novo("Corte", 60, "")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.somaComOutro").value(true));
        String id = idDe(postJson("/admin/servicos", admin, novo("Moderno / visagismo", 60, ", \"somaComOutro\": false"))
                .andExpect(jsonPath("$.somaComOutro").value(false)));

        put("/admin/servicos/" + id, admin, """
                { "nome": "Moderno / visagismo", "duracaoMin": 60, "precoCentavos": 6000, "ativo": true, "version": 0 }
                """).andExpect(status().isOk()).andExpect(jsonPath("$.somaComOutro").value(false))
                .andExpect(jsonPath("$.precoCentavos").value(6000));
        put("/admin/servicos/" + id, admin, """
                { "nome": "Moderno / visagismo", "duracaoMin": 60, "precoCentavos": 6000, "ativo": true, "version": 1,
                  "somaComOutro": true }
                """).andExpect(status().isOk()).andExpect(jsonPath("$.somaComOutro").value(true));

        mvc.perform(MockMvcRequestBuilders.get("/servicos")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].somaComOutro").isBoolean());
        get("/admin/servicos", admin).andExpect(status().isOk()).andExpect(jsonPath("$[0].somaComOutro").isBoolean());
    }
}
