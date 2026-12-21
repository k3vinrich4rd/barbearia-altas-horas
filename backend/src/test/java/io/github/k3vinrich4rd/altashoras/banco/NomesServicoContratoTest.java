package io.github.k3vinrich4rd.altashoras.banco;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.yaml.snakeyaml.Yaml;

/** Os nomes novos são dado do catálogo (D241). A 25G-4 não ganhou enum nem campo; a versão subiu para 1.19.0 na 25G-6. */
class NomesServicoContratoTest {

    private static final Path OPENAPI = Path.of("..", "docs", "contrato", "openapi.yaml").toAbsolutePath().normalize();

    @SuppressWarnings("unchecked")
    private static Map<String, Object> mapa(Object o, String chave) {
        Object v = o instanceof Map<?, ?> m ? m.get(chave) : null;
        assertThat(v).as("o contrato tem '" + chave + "'").isInstanceOf(Map.class);
        return (Map<String, Object>) v;
    }

    @Test
    @DisplayName("A238: o nome do serviço segue string livre, sem enum e sem campo novo; a versão está em 1.19.0 desde a 25G-6")
    void contratoNaoMuda() throws IOException {
        Map<String, Object> raiz;
        try (Reader r = Files.newBufferedReader(OPENAPI, StandardCharsets.UTF_8)) {
            raiz = new Yaml().load(r);
        }
        assertThat(mapa(raiz, "info")).containsEntry("version", "1.19.0");

        Map<String, Object> schemas = mapa(mapa(raiz, "components"), "schemas");
        Map<String, Object> nome = mapa(mapa(schemas, "Servico"), "properties");
        assertThat(mapa(nome, "nome")).containsEntry("type", "string").doesNotContainKey("enum");
        assertThat(mapa(schemas, "Servico").get("required")).asList()
                .containsExactly("id", "nome", "duracaoMin", "precoCentavos", "somaComOutro");

        assertThat(mapa(mapa(mapa(schemas, "ServicoDaReserva"), "properties"), "nome"))
                .containsEntry("type", "string").doesNotContainKey("enum");

        Map<String, Object> pedido = mapa(mapa(mapa(schemas, "ServicoRequest"), "properties"), "nome");
        assertThat(pedido).containsEntry("type", "string").containsEntry("minLength", 2).containsEntry("maxLength", 80)
                .doesNotContainKey("enum");
    }
}
