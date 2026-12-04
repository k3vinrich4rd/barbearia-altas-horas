package io.github.k3vinrich4rd.altashoras.conta.cadastro;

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

/**
 * O contrato (docs/contrato/openapi.yaml, 1.14.1) e a validação do {@code PATCH /me} não podem se desencontrar: o
 * {@code maxLength} e o {@code pattern} do schema são os mesmos do record, e a operação declara os status que o código devolve.
 */
class WhatsappContratoTest {

    private static final Path OPENAPI = Path.of("..", "docs", "contrato", "openapi.yaml").toAbsolutePath().normalize();

    @SuppressWarnings("unchecked")
    private static Map<String, Object> mapa(Object o, String chave) {
        Object v = o instanceof Map<?, ?> m ? m.get(chave) : null;
        assertThat(v).as("o contrato tem '" + chave + "'").isInstanceOf(Map.class);
        return (Map<String, Object>) v;
    }

    private static Map<String, Object> contrato() throws IOException {
        try (Reader r = Files.newBufferedReader(OPENAPI, StandardCharsets.UTF_8)) {
            return new Yaml().load(r);
        }
    }

    @Test
    @DisplayName("D226: o maxLength e o pattern do whatsapp no contrato 1.14.1 são os da validação do PATCH /me")
    void schemaBateComAValidacao() throws IOException {
        Map<String, Object> schema = mapa(mapa(mapa(contrato(), "components"), "schemas"), "AtualizarWhatsappRequest");
        Map<String, Object> campo = mapa(mapa(schema, "properties"), "whatsapp");
        assertThat(schema.get("additionalProperties")).isEqualTo(false);
        assertThat(campo.get("maxLength")).isEqualTo(AtualizarWhatsappRequest.TAMANHO_MAXIMO);
        assertThat(campo.get("pattern")).isEqualTo(AtualizarWhatsappRequest.PADRAO_DA_MASCARA);
        // o exemplo do contrato passa nas duas regras
        assertThat((String) campo.get("example")).hasSizeLessThanOrEqualTo(AtualizarWhatsappRequest.TAMANHO_MAXIMO)
                .matches(AtualizarWhatsappRequest.PADRAO_DA_MASCARA);
    }

    @Test
    @DisplayName("D226: o PATCH /me declara 200, 400, 401 e 429 (com Retry-After) e o corpo é só o AtualizarWhatsappRequest")
    void operacaoDeclaraOsStatus() throws IOException {
        Map<String, Object> contrato = contrato();
        Map<String, Object> patch = mapa(mapa(mapa(contrato, "paths"), "/me"), "patch");
        Map<String, Object> respostas = mapa(patch, "responses");
        assertThat(respostas).containsKeys("200", "400", "401", "429");
        assertThat(mapa(respostas, "429").get("$ref")).isEqualTo("#/components/responses/Erro429");
        Map<String, Object> erro429 = mapa(mapa(mapa(contrato, "components"), "responses"), "Erro429");
        assertThat(mapa(erro429, "headers")).containsKey("Retry-After");
        Map<String, Object> corpo = mapa(mapa(mapa(mapa(patch, "requestBody"), "content"), "application/json"), "schema");
        assertThat(corpo.get("$ref")).isEqualTo("#/components/schemas/AtualizarWhatsappRequest");
    }
}
