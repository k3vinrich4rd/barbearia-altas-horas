package io.github.k3vinrich4rd.altashoras.plataforma.implantacao;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * Fatia 24 · banco que dorme e acorda sozinho. Confere, nos arquivos do repositório, o que deixa o banco grátis
 * dormir quando ninguém usa e acordar no próximo acesso: o pool não segura conexão parada, o "Manter banco ligado"
 * para depois da troca para o Neon e o passo a passo da troca existe.
 */
class BancoQueAcorda24Test {

    private static Path raiz() {
        Path p = Path.of("").toAbsolutePath();
        while (p != null && !Files.exists(p.resolve("render.yaml"))) {
            p = p.getParent();
        }
        assertThat(p).as("render.yaml na raiz do repositório").isNotNull();
        return p;
    }

    private static String ler(String relativo) throws IOException {
        return Files.readString(raiz().resolve(relativo));
    }

    @Test
    @DisplayName("A1: no perfil prod o pool esvazia quando ocioso (minimum-idle 0, idle-timeout 60 s) e não cutuca o banco (keepalive-time 0)")
    void poolNaoSeguraOBancoAcordado() throws IOException {
        String prod = ler("backend/src/main/resources/application-prod.yml");
        assertThat(prod).contains("maximum-pool-size: 3")
                .contains("minimum-idle: 0")
                .contains("idle-timeout: 60000")
                .contains("keepalive-time: 0")
                .doesNotContain("keepalive-time: 120000")
                .doesNotContain("minimum-idle: 1");
    }

    @Test
    @DisplayName("A2: o 'Manter banco ligado' só roda enquanto o banco não é o Neon (variável BANCO_PROVEDOR)")
    void manterBancoParaNoNeon() throws IOException {
        String wf = ler(".github/workflows/manter-banco.yml");
        assertThat(wf).contains("if: github.repository == 'k3vinrich4rd/barbearia-altas-horas' && vars.BANCO_PROVEDOR != 'neon'");
    }

    @Test
    @DisplayName("A3: o passo a passo da troca para o Neon existe e cobre backup, região, segredos, variável e volta atrás")
    void passoAPassoDaTroca() throws IOException {
        String guia = ler("docs/planejamento/trocar-banco-para-neon.md");
        assertThat(guia).contains("pg_dump").contains("pg_restore")
                .contains("us-west-2")
                .contains("DB_URL").contains("DB_URL_BACKUP")
                .contains("BANCO_PROVEDOR")
                .contains("Voltar atrás");
    }
}
