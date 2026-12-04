package io.github.k3vinrich4rd.altashoras.privacidade;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

/** A32: a política e o texto da caixa de marketing são públicos e versionados (E13). */
class PoliticaPrivacidadeIT extends PrivacidadeBase {

    @Test
    @DisplayName("A32: sem token, GET /politica-privacidade dá 200 com a versão vigente (a mesma do consentimento), os textos preenchidos, o canal de contato configurado e o prazo de 90 dias")
    void politicaPublica() throws Exception {
        String corpo = mvc.perform(MockMvcRequestBuilders.get("/politica-privacidade")).andExpect(status().isOk())
                .andExpect(jsonPath("$.versao").value(Consentimentos.VERSAO_DO_TEXTO))
                .andExpect(jsonPath("$.versao").value("1.3"))
                .andExpect(jsonPath("$.textoConsentimento").isNotEmpty())
                .andExpect(jsonPath("$.politica").isNotEmpty())
                .andExpect(jsonPath("$.atualizadaEm").isNotEmpty())
                .andReturn().getResponse().getContentAsString();

        String politica = JsonPath.read(corpo, "$.politica");
        assertThat(politica).contains("contato@exemplo.test").contains("90 dias").doesNotContain("{{");
        assertThat(politica).containsIgnoringCase("rascunho técnico").contains("não é parecer jurídico");
        // A estatística de alcance por região é explicada (consentimento, grupos pequenos escondidos).
        assertThat(politica).contains("legítimo interesse").contains("menos de 5");
        assertThat((String) JsonPath.read(corpo, "$.textoConsentimento")).doesNotContain("{{");
        assertThat((String) JsonPath.read(corpo, "$.atualizadaEm")).matches("\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}-03:00");
    }

    @Test
    @DisplayName("A46: GET /politica-privacidade traz a versão 1.3: o consentimento de região, \"clientes\" no lugar de \"atendimentos\", as faixas, a retenção da região, o canal de contato, o texto da caixinha de região e a data nova")
    void politicaDaFatia11() throws Exception {
        String corpo = mvc.perform(MockMvcRequestBuilders.get("/politica-privacidade")).andExpect(status().isOk())
                .andExpect(jsonPath("$.versao").value("1.3")).andExpect(jsonPath("$.textoConsentimentoRegiao").isNotEmpty())
                .andReturn().getResponse().getContentAsString();

        String politica = JsonPath.read(corpo, "$.politica");
        assertThat(politica).contains("versão 1.3").contains("consentimento, LGPD art. 7º, I").contains("caixinha").contains("clientes")
                .contains("pessoas diferentes").contains("faixas de porcentagem").contains("contato@exemplo.test")
                .contains("Retirar minha autorização de região").contains("90 dias").contains("CEP não é guardado")
                .doesNotContain("{{");
        assertThat(politica).doesNotContain("menos de 5 atendimentos").doesNotContain("é feito com base no **legítimo interesse** da própria barbearia");
        String caixinha = JsonPath.read(corpo, "$.textoConsentimentoRegiao");
        assertThat(caixinha).contains("Não guardamos o CEP").contains("Posso retirar esta autorização quando quiser");
        assertThat((String) JsonPath.read(corpo, "$.atualizadaEm")).startsWith("2026-12-04");
    }

    @Test
    @DisplayName("D226: a política 1.3 explica o pedido pelo WhatsApp sem conta (o nome não é guardado) e manda corrigir o WhatsApp em Meus dados; a 1.2 continua guardada")
    void politica13() throws Exception {
        String corpo = mvc.perform(MockMvcRequestBuilders.get("/politica-privacidade")).andExpect(status().isOk())
                .andExpect(jsonPath("$.versao").value("1.3"))
                .andReturn().getResponse().getContentAsString();
        String politica = JsonPath.read(corpo, "$.politica");
        assertThat(politica).contains("versão 1.3").contains("**Pedido pelo WhatsApp sem conta.**")
                .contains("O site não guarda nem registra esse nome.")
                .contains("- **corrigir o seu WhatsApp**: em \"Meus dados\";")
                .contains("- **corrigir outros dados ou pedir informações**: pelo canal da seção 1.")
                .doesNotContain("- **corrigir ou pedir informações**").doesNotContain("{{");
        // O parágrafo novo vem logo depois do "WhatsApp do barbeiro" e antes da lista de "O que NÃO guardamos".
        assertThat(politica.indexOf("**Pedido pelo WhatsApp sem conta.**"))
                .isGreaterThan(politica.indexOf("**WhatsApp do barbeiro e agendamento por fora do sistema.**"))
                .isLessThan(politica.indexOf("**O que NÃO guardamos:**"));

        // A versão anterior fica guardada (a prova do consentimento precisa do texto exato que a pessoa viu).
        assertThat(new org.springframework.core.io.ClassPathResource("privacidade/politica-1.2.md").exists()).isTrue();
        assertThat(new org.springframework.core.io.ClassPathResource("privacidade/consentimento-1.2.md").exists()).isTrue();
        assertThat(new org.springframework.core.io.ClassPathResource("privacidade/consentimento-regiao-1.2.md").exists()).isTrue();
    }
}
