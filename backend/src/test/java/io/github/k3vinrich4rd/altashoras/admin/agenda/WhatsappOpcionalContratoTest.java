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

/** O WhatsApp opcional da reserva manual (D240) não criou campo: ele existe desde a 1.15.0. A versão subiu para 1.18.0 na 25G-6. */
class WhatsappOpcionalContratoTest {

    private static final Path OPENAPI = Path.of("..", "docs", "contrato", "openapi.yaml").toAbsolutePath().normalize();

    @SuppressWarnings("unchecked")
    private static Map<String, Object> mapa(Object o, String chave) {
        Object v = o instanceof Map<?, ?> m ? m.get(chave) : null;
        assertThat(v).as("o contrato tem '" + chave + "'").isInstanceOf(Map.class);
        return (Map<String, Object>) v;
    }

    @Test
    @DisplayName("A234: whatsappCliente segue opcional, e cadastro e visitante continuam exigindo whatsapp; a versão está em 1.18.0 desde a 25G-6")
    void contratoNaoMuda() throws IOException {
        Map<String, Object> raiz;
        try (Reader r = Files.newBufferedReader(OPENAPI, StandardCharsets.UTF_8)) {
            raiz = new Yaml().load(r);
        }
        assertThat(mapa(raiz, "info")).containsEntry("version", "1.18.0");

        Map<String, Object> schemas = mapa(mapa(raiz, "components"), "schemas");
        Map<String, Object> manual = mapa(schemas, "ReservaManualRequest");
        assertThat(manual.get("required")).asList().contains("barbeiroId", "inicio").doesNotContain("whatsappCliente");
        Map<String, Object> campo = mapa(mapa(manual, "properties"), "whatsappCliente");
        assertThat(campo).containsEntry("type", "string").containsEntry("maxLength", 20)
                .containsEntry("pattern", "^[0-9()+ .-]+$");
        assertThat(campo.get("description").toString()).contains("opcional").contains("anonimizado");

        assertThat(mapa(schemas, "CadastroRequest").get("required")).asList().contains("nome", "email", "whatsapp", "senha");

        boolean visitanteExige = false;
        for (Object ramo : (List<?>) mapa(schemas, "AgendamentoGuestRequest").get("allOf")) {
            if (ramo instanceof Map<?, ?> m && m.get("required") instanceof List<?> obrigatorios && obrigatorios.contains("whatsapp")) {
                visitanteExige = true;
            }
        }
        assertThat(visitanteExige).isTrue();
    }
}
