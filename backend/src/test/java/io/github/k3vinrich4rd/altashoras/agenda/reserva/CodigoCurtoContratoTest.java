package io.github.k3vinrich4rd.altashoras.agenda.reserva;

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

/** O contrato 1.16.0 (D238) e o código curto da reserva não podem se desencontrar. */
class CodigoCurtoContratoTest {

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
    @DisplayName("A215: Agendamento.codigoCurto é obrigatório, no formato K7Q-29M, e o painel e o visitante herdam; a versão está em 1.17.0 desde a 25G-5")
    void codigoCurtoNoContrato() throws IOException {
        Map<String, Object> raiz = contrato();
        assertThat(mapa(raiz, "info")).containsEntry("version", "1.17.0");

        Map<String, Object> schemas = mapa(mapa(raiz, "components"), "schemas");
        Map<String, Object> agendamento = mapa(schemas, "Agendamento");
        assertThat(agendamento.get("required")).asList().contains("codigoCurto");

        Map<String, Object> campo = mapa(mapa(agendamento, "properties"), "codigoCurto");
        assertThat(campo).containsEntry("pattern", CodigoCurto.FORMATO.pattern())
                .containsEntry("example", "K7Q-29M")
                .containsEntry("minLength", 7)
                .containsEntry("maxLength", 7);

        for (String herdeiro : List.of("AgendamentoAdmin", "AgendamentoGuest")) {
            assertThat(mapa(schemas, herdeiro).get("allOf")).asList().as(herdeiro)
                    .anySatisfy(ramo -> assertThat(ramo).isEqualTo(Map.of("$ref", "#/components/schemas/Agendamento")));
        }
    }
}
