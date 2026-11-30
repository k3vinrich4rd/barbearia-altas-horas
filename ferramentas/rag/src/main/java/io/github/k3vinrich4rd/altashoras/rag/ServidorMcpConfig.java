package io.github.k3vinrich4rd.altashoras.rag;

import org.springframework.ai.tool.ToolCallbackProvider;
import org.springframework.ai.tool.method.MethodToolCallbackProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/** Registra as ferramentas no servidor MCP. Só existe no perfil {@code mcp}: sem ele a ferramenta se comporta como antes. */
@Configuration
@Profile("mcp")
class ServidorMcpConfig {

    @Bean
    ToolCallbackProvider ferramentasDeDocumentacao(Buscador buscador) {
        return MethodToolCallbackProvider.builder().toolObjects(new FerramentasDeDocumentacao(buscador)).build();
    }
}
