package io.github.k3vinrich4rd.altashoras.rag;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Properties;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.config.YamlPropertiesFactoryBean;
import org.springframework.core.io.ClassPathResource;

/** O servidor MCP não pode mudar o comportamento padrão da ferramenta: desligado no padrão, ligado por stdio só no perfil mcp. */
class PerfilMcpTest {

    private static Properties ler(String arquivo) {
        var fabrica = new YamlPropertiesFactoryBean();
        fabrica.setResources(new ClassPathResource(arquivo));
        return fabrica.getObject();
    }

    @Test
    @DisplayName("EM-15: MCP desligado no application.yml; ligado por stdio no application-mcp.yml, com o log fora da saída padrão")
    void soNoPerfilMcp() {
        Properties padrao = ler("application.yml");
        Properties mcp = ler("application-mcp.yml");

        assertThat(padrao.getProperty("spring.ai.mcp.server.enabled")).isEqualTo("false");
        assertThat(padrao.getProperty("spring.ai.mcp.server.stdio")).isNull();

        assertThat(mcp.getProperty("spring.ai.mcp.server.enabled")).isEqualTo("true");
        assertThat(mcp.getProperty("spring.ai.mcp.server.stdio")).isEqualTo("true");
        // Console desligado e log em arquivo: nada de log na saída padrão, que é o protocolo.
        assertThat(mcp.getProperty("logging.threshold.console")).isEqualToIgnoringCase("OFF");
        assertThat(mcp.getProperty("logging.file.name")).isNotBlank();
    }
}
