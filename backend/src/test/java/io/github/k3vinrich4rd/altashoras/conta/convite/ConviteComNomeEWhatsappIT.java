package io.github.k3vinrich4rd.altashoras.conta.convite;

import static io.github.k3vinrich4rd.altashoras.ContaDeTeste.SENHA;
import static io.github.k3vinrich4rd.altashoras.ContaDeTeste.json;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

/**
 * A297 (achado do E2E de 19/12): o contrato 1.15.0 (D235, tela E11) declara {@code nomeExibicao} e {@code whatsapp} no corpo
 * de {@code POST /auth/convite}, mas a API respondia {@code 400 CAMPO_DESCONHECIDO}. Contas e números são fictícios.
 */
class ConviteComNomeEWhatsappIT extends ConviteBase {

    private ResultActions aceitarCom(String codigo, String email, String extras) throws Exception {
        return mvc.perform(json(MockMvcRequestBuilders.post("/auth/convite"),
                "{ \"codigo\": \"%s\", \"email\": \"%s\", \"senha\": \"%s\", %s }".formatted(codigo, email, SENHA, extras)));
    }

    private String nomeDoBarbeiro(UUID barbeiro) {
        return jdbc.queryForObject("SELECT nome_exibicao FROM barbeiro WHERE id = ?", String.class, barbeiro);
    }

    private String whatsappDoBarbeiro(UUID barbeiro) {
        return jdbc.queryForObject("SELECT whatsapp FROM barbeiro WHERE id = ?", String.class, barbeiro);
    }

    @Test
    @DisplayName("A297: o aceite com nomeExibicao e whatsapp dá 204 e troca o nome e o WhatsApp (só dígitos) do barbeiro; sem eles mantém o do dono; fora da regra é 400 VALIDACAO_INVALIDA sem consumir")
    void aceitaNomeEWhatsapp() throws Exception {
        Conta dono = dono();
        UUID bianca = barbeiroSemConta();
        jdbc.update("UPDATE barbeiro SET nome_exibicao = 'Bianca Cadastro', whatsapp = '5511900000009' WHERE id = ?", bianca);
        String codigo = gerarCodigo(dono, bianca);

        aceitarCom(codigo, emailDoBarbeiro(), "\"nomeExibicao\": \"A\", \"whatsapp\": \"(11) 90000-0001\"")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDACAO_INVALIDA"));
        aceitarCom(codigo, emailDoBarbeiro(), "\"nomeExibicao\": \"Bianca Teste\", \"whatsapp\": \"12345\"")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDACAO_INVALIDA"));
        assertThat(jdbc.queryForObject("SELECT usado_em IS NULL FROM convite_conta WHERE barbeiro_id = ?", Boolean.class, bianca))
                .isTrue();
        assertThat(nomeDoBarbeiro(bianca)).isEqualTo("Bianca Cadastro");

        aceitarCom(codigo, emailDoBarbeiro(), "\"nomeExibicao\": \"  Bianca Teste  \", \"whatsapp\": \"(11) 90000-0001\"")
                .andExpect(status().isNoContent());
        assertThat(nomeDoBarbeiro(bianca)).isEqualTo("Bianca Teste");
        assertThat(whatsappDoBarbeiro(bianca)).isEqualTo("11900000001");
        assertThat(usuarioDoBarbeiro(bianca)).isNotNull();

        UUID caio = barbeiroSemConta();
        jdbc.update("UPDATE barbeiro SET nome_exibicao = 'Caio Cadastro', whatsapp = '5511900000009' WHERE id = ?", caio);
        aceitar(gerarCodigo(dono, caio), emailDoBarbeiro(), SENHA).andExpect(status().isNoContent());
        assertThat(nomeDoBarbeiro(caio)).isEqualTo("Caio Cadastro");
        assertThat(whatsappDoBarbeiro(caio)).isEqualTo("5511900000009");
    }
}
