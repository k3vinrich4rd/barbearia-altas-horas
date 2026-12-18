package io.github.k3vinrich4rd.altashoras.admin.agenda;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.yaml.snakeyaml.Yaml;

/** O 4º atendimento (D239) não criou campo: ele já existe desde a 1.15.0. A versão subiu para 1.18.0 na 25G-6. */
class QuartoAtendimentoContratoTest {

    private static final Path OPENAPI = Path.of("..", "docs", "contrato", "openapi.yaml").toAbsolutePath().normalize();

    @SuppressWarnings("unchecked")
    private static Map<String, Object> mapa(Object o, String chave) {
        Object v = o instanceof Map<?, ?> m ? m.get(chave) : null;
        assertThat(v).as("o contrato tem '" + chave + "'").isInstanceOf(Map.class);
        return (Map<String, Object>) v;
    }

    @Test
    @DisplayName("A227: cliente.atendimentos segue inteiro a partir de 1 ou nulo, exemplo 4, sem campo de gratuidade; a versão está em 1.18.0 desde a 25G-6")
    void contratoNaoMuda() throws IOException {
        Map<String, Object> raiz;
        try (Reader r = Files.newBufferedReader(OPENAPI, StandardCharsets.UTF_8)) {
            raiz = new Yaml().load(r);
        }
        assertThat(mapa(raiz, "info")).containsEntry("version", "1.18.0");

        Map<String, Object> schemas = mapa(mapa(raiz, "components"), "schemas");
        Map<String, Object> cliente = null;
        for (Object ramo : (List<?>) mapa(schemas, "AgendamentoAdmin").get("allOf")) {
            if (ramo instanceof Map<?, ?> m && m.containsKey("properties")) {
                cliente = mapa(mapa(m, "properties"), "cliente");
            }
        }
        assertThat(cliente).isNotNull();
        assertThat(cliente.get("required")).asList().contains("nome", "comConta", "atendimentos");

        Map<String, Object> propriedades = mapa(cliente, "properties");
        assertThat(propriedades.keySet()).containsExactlyInAnyOrder("nome", "whatsapp", "comConta", "atendimentos");
        Map<String, Object> atendimentos = mapa(propriedades, "atendimentos");
        assertThat(atendimentos.get("type")).asList().containsExactly("integer", "null");
        assertThat(atendimentos).containsEntry("minimum", 1).containsEntry("example", 4);
        assertThat(atendimentos.get("description").toString()).contains("4º atendimento");
    }
}
