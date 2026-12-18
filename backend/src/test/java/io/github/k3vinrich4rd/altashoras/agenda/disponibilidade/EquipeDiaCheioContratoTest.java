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

/** A equipe por dia (D244) não mudou o contrato: os campos já existem desde a 1.15.0 e a versão está em 1.18.0. */
class EquipeDiaCheioContratoTest {

    private static final Path OPENAPI = Path.of("..", "docs", "contrato", "openapi.yaml").toAbsolutePath().normalize();

    @SuppressWarnings("unchecked")
    private static Map<String, Object> mapa(Object o, String chave) {
        Object v = o instanceof Map<?, ?> m ? m.get(chave) : null;
        assertThat(v).as("o contrato tem '" + chave + "'").isInstanceOf(Map.class);
        return (Map<String, Object>) v;
    }

    /** O YAML quebra a descrição no meio da frase; a comparação ignora a quebra de linha. */
    private static String texto(Object descricao) {
        return descricao.toString().replaceAll("\\s+", " ");
    }

    @Test
    @DisplayName("A264: o contrato continua 1.18.0, a regra segue por dia e a grade do painel continua fora dela, sem código de erro novo")
    void contratoNaoMuda() throws IOException {
        Map<String, Object> raiz;
        try (Reader r = Files.newBufferedReader(OPENAPI, StandardCharsets.UTF_8)) {
            raiz = new Yaml().load(r);
        }
        assertThat(mapa(raiz, "info")).containsEntry("version", "1.18.0");

        Map<String, Object> paths = mapa(raiz, "paths");
        assertThat(mapa(paths, "/disponibilidade")).containsKey("get");
        assertThat(mapa(paths, "/disponibilidade/proximo")).containsKey("get");
        String disponibilidade = mapa(mapa(paths, "/disponibilidade"), "get").get("description").toString();
        assertThat(disponibilidade).contains("equipeLiberada").contains("o dia do dono está completo");

        String grade = mapa(mapa(paths, "/admin/agenda/dia"), "get").get("description").toString();
        assertThat(grade).contains("não vale aqui");

        Map<String, Object> schemas = mapa(mapa(raiz, "components"), "schemas");
        Map<String, Object> disp = mapa(schemas, "Disponibilidade");
        assertThat(disp.get("required")).asList().contains("equipeLiberada", "proximoHorarioDoDono");
        Map<String, Object> props = mapa(disp, "properties");
        assertThat(mapa(props, "equipeLiberada")).containsEntry("type", "boolean");
        assertThat(texto(mapa(props, "equipeLiberada").get("description"))).contains("neste dia");
        assertThat(texto(mapa(props, "proximoHorarioDoDono").get("description"))).contains("depois deste dia");

        @SuppressWarnings("unchecked")
        List<String> codigos = (List<String>) mapa(schemas, "CodigoErro").get("enum");
        assertThat(codigos).contains("EQUIPE_SO_COM_AGENDA_CHEIA")
                .doesNotContain("DIA_CHEIO", "EQUIPE_LIBERADA", "DIA_DO_DONO_CHEIO");
    }
}
