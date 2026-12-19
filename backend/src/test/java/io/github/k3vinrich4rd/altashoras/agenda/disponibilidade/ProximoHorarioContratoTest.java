package io.github.k3vinrich4rd.altashoras.agenda.disponibilidade;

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

/** O chip da home entrou no contrato 1.17.0 (D242). A versão do arquivo está em 1.19.0 desde a 25G-6. */
class ProximoHorarioContratoTest {

    private static final Path OPENAPI = Path.of("..", "docs", "contrato", "openapi.yaml").toAbsolutePath().normalize();

    @SuppressWarnings("unchecked")
    private static Map<String, Object> mapa(Object o, String chave) {
        Object v = o instanceof Map<?, ?> m ? m.get(chave) : null;
        assertThat(v).as("o contrato tem '" + chave + "'").isInstanceOf(Map.class);
        return (Map<String, Object>) v;
    }

    @Test
    @DisplayName("A243: o contrato está em 1.19.0 desde a 25G-6 e GET /disponibilidade/proximo é público, sem parâmetro, com ProximoHorarioLivre")
    void contratoDoProximoHorario() throws IOException {
        Map<String, Object> raiz;
        try (Reader r = Files.newBufferedReader(OPENAPI, StandardCharsets.UTF_8)) {
            raiz = new Yaml().load(r);
        }
        assertThat(mapa(raiz, "info")).containsEntry("version", "1.19.0");

        Map<String, Object> caminho = mapa(mapa(raiz, "paths"), "/disponibilidade/proximo");
        Map<String, Object> get = mapa(caminho, "get");
        assertThat(get).containsEntry("operationId", "consultarProximoHorario");
        assertThat(get.get("security")).isEqualTo(List.of());
        assertThat(get).doesNotContainKey("parameters").doesNotContainKey("requestBody");

        Map<String, Object> ok = mapa(mapa(get, "responses"), "200");
        assertThat(mapa(get, "responses")).doesNotContainKey("400").doesNotContainKey("404").doesNotContainKey("422");
        assertThat(mapa(mapa(ok, "headers"), "Cache-Control")).containsEntry("example", "no-store");
        assertThat(mapa(mapa(mapa(ok, "content"), "application/json"), "schema"))
                .containsEntry("$ref", "#/components/schemas/ProximoHorarioLivre");

        Map<String, Object> schema = mapa(mapa(mapa(raiz, "components"), "schemas"), "ProximoHorarioLivre");
        assertThat(schema.get("required")).asList()
                .containsExactly("fuso", "horario", "duracaoMin", "servicoId", "barbeiroId", "nomeExibicao");
        Map<String, Object> props = mapa(schema, "properties");
        assertThat(mapa(props, "horario").get("type")).asList().containsExactly("string", "null");
        assertThat(mapa(props, "horario")).containsEntry("format", "date-time")
                .containsEntry("example", "2026-12-15T10:00:00-03:00");
        assertThat(mapa(props, "duracaoMin").get("type")).asList().containsExactly("integer", "null");
        assertThat(mapa(props, "servicoId").get("type")).asList().containsExactly("string", "null");
        assertThat(mapa(props, "barbeiroId").get("type")).asList().containsExactly("string", "null");
        assertThat(mapa(props, "nomeExibicao").get("type")).asList().containsExactly("string", "null");

        @SuppressWarnings("unchecked")
        Map<String, Object> exemplo = (Map<String, Object>) mapa(
                mapa(mapa(mapa(ok, "content"), "application/json"), "examples"), "tercaAsDez").get("value");
        assertThat(exemplo).containsEntry("horario", "2026-12-15T10:00:00-03:00")
                .containsEntry("fuso", "America/Sao_Paulo");
    }
}
