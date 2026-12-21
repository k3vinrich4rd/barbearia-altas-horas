package io.github.k3vinrich4rd.altashoras.conta.convite;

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

/** A leitura do convite entra no contrato 1.19.0 (D245): rota nova, sem código de erro novo. */
class ConsultaConviteContratoTest {

    private static final Path OPENAPI = Path.of("..", "docs", "contrato", "openapi.yaml").toAbsolutePath().normalize();

    @SuppressWarnings("unchecked")
    private static Map<String, Object> mapa(Object o, String chave) {
        Object v = o instanceof Map<?, ?> m ? m.get(chave) : null;
        assertThat(v).as("o contrato tem '" + chave + "'").isInstanceOf(Map.class);
        return (Map<String, Object>) v;
    }

    @Test
    @DisplayName("A248: o contrato é 1.19.0 e GET /auth/convite é público, com codigo na query e só o nome na resposta")
    void contratoDaLeituraDoConvite() throws IOException {
        Map<String, Object> raiz;
        try (Reader r = Files.newBufferedReader(OPENAPI, StandardCharsets.UTF_8)) {
            raiz = new Yaml().load(r);
        }
        assertThat(mapa(raiz, "info")).containsEntry("version", "1.19.0");

        Map<String, Object> caminho = mapa(mapa(raiz, "paths"), "/auth/convite");
        Map<String, Object> get = mapa(caminho, "get");
        assertThat(get).containsEntry("operationId", "consultarConvite");
        assertThat(get.get("security")).isEqualTo(List.of());
        assertThat(get.get("description").toString()).contains("Não consome");

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> parametros = (List<Map<String, Object>>) get.get("parameters");
        assertThat(parametros).hasSize(1);
        assertThat(parametros.get(0)).containsEntry("name", "codigo").containsEntry("in", "query").containsEntry("required", true);
        assertThat(mapa(parametros.get(0), "schema")).containsEntry("pattern", "^[A-Za-z0-9_-]{43}$");

        Map<String, Object> respostas = mapa(get, "responses");
        assertThat(respostas.keySet()).containsExactlyInAnyOrder("200", "400", "422", "429");
        Map<String, Object> ok = mapa(respostas, "200");
        assertThat(mapa(mapa(ok, "headers"), "Cache-Control")).containsEntry("example", "no-store");
        assertThat(mapa(mapa(mapa(ok, "content"), "application/json"), "schema"))
                .containsEntry("$ref", "#/components/schemas/ConviteConsulta");
        assertThat(mapa(respostas, "400")).containsEntry("$ref", "#/components/responses/Erro400");
        assertThat(mapa(respostas, "422")).containsEntry("$ref", "#/components/responses/Erro422");
        assertThat(mapa(respostas, "429")).containsEntry("$ref", "#/components/responses/Erro429");

        Map<String, Object> schema = mapa(mapa(mapa(raiz, "components"), "schemas"), "ConviteConsulta");
        assertThat(schema.get("required")).isEqualTo(List.of("nomeExibicao"));
        assertThat(schema).containsEntry("additionalProperties", false);
        Map<String, Object> nome = mapa(mapa(schema, "properties"), "nomeExibicao");
        assertThat(nome).containsEntry("type", "string").containsEntry("maxLength", 120).containsEntry("example", "Bianca Teste");
        assertThat(mapa(schema, "properties")).hasSize(1);

        @SuppressWarnings("unchecked")
        List<String> codigos = (List<String>) mapa(mapa(mapa(raiz, "components"), "schemas"), "CodigoErro").get("enum");
        assertThat(codigos).contains("CONVITE_INVALIDO", "VALIDACAO_INVALIDA", "LIMITE_EXCEDIDO")
                .doesNotContain("CONVITE_NAO_ENCONTRADO", "CONVITE_EXPIRADO", "CONVITE_USADO");

        assertThat(caminho).containsKey("post");
    }
}
