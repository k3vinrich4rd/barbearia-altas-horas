package io.github.k3vinrich4rd.altashoras.conta.convite;

import static io.github.k3vinrich4rd.altashoras.ContaDeTeste.SENHA;
import static io.github.k3vinrich4rd.altashoras.ContaDeTeste.ip;
import static io.github.k3vinrich4rd.altashoras.ContaDeTeste.ipNovo;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

/**
 * Fatia 25G-6 (D243, contrato 1.18.0): o GET do convite devolve o nome copiado na emissão e não consome. O código só
 * vive na variável do teste e na query do pedido; contas e números são fictícios.
 */
@ExtendWith(OutputCaptureExtension.class)
class ConsultaDoConviteIT extends ConviteBase {

    private static final String NOME = "Bianca Teste";
    private static final String OUTRO_NOME = "Caio Teste";
    private static final String WHATSAPP = "5511900000001";
    private static final String SEM_TRACE = "\"traceId\":\"[0-9a-f]+\",?";

    private void nomeEWhatsapp(UUID barbeiro, String nome) {
        jdbc.update("UPDATE barbeiro SET nome_exibicao = ?, whatsapp = ? WHERE id = ?", nome, WHATSAPP, barbeiro);
    }

    private Map<String, Object> linha(UUID barbeiro) {
        return jdbc.queryForMap("""
                SELECT nome, token_hash, expira_em, usado_em, revogado_em, tentativas, criado_por, criado_em
                FROM convite_conta WHERE barbeiro_id = ?
                """, barbeiro);
    }

    private ResultActions ler(String codigo, String endereco) throws Exception {
        var pedido = MockMvcRequestBuilders.get("/auth/convite").with(ip(endereco));
        if (codigo != null) {
            pedido.param("codigo", codigo);
        }
        return mvc.perform(pedido);
    }

    private String corpo(ResultActions resposta) throws Exception {
        return resposta.andReturn().getResponse().getContentAsString();
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> json(String corpo) {
        return JsonPath.read(corpo, "$");
    }

    private void soONome(String corpo, String nome, String codigo, UUID barbeiro) {
        assertThat(json(corpo).keySet()).containsExactly("nomeExibicao");
        assertThat(json(corpo)).containsEntry("nomeExibicao", nome);
        assertThat(corpo).doesNotContain(WHATSAPP).doesNotContain("11900000009").doesNotContain("@")
                .doesNotContain(codigo).doesNotContain(barbeiro.toString())
                .doesNotContain("whatsapp").doesNotContain("email").doesNotContain("cpf")
                .doesNotContain("barbeiroId").doesNotContain("expiraEm");
    }

    @Test
    @DisplayName("A244: GET /auth/convite devolve só o nome copiado na emissão, com no-store, e o POST seguinte ainda aceita")
    void devolveONomeSemConsumir() throws Exception {
        Conta dono = dono();
        UUID bianca = barbeiroSemConta();
        nomeEWhatsapp(bianca, NOME);
        String codigo = gerarCodigo(dono, bianca);
        jdbc.update("UPDATE barbeiro SET nome_exibicao = ? WHERE id = ?", "Nome Trocado Depois", bianca);
        Map<String, Object> antes = linha(bianca);
        int auditorias = jdbc.queryForObject("SELECT count(*) FROM auditoria_admin", Integer.class);

        String anonimo = corpo(ler(codigo, ipNovo()).andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-store")));
        soONome(anonimo, NOME, codigo, bianca);

        Conta cliente = conta("CLIENTE");
        String logado = corpo(mvc.perform(MockMvcRequestBuilders.get("/auth/convite").param("codigo", codigo)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + cliente.token()).with(ip(ipNovo())))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-store")));
        assertThat(logado).isEqualTo(anonimo);

        assertThat(linha(bianca)).isEqualTo(antes);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM auditoria_admin", Integer.class)).isEqualTo(auditorias);

        UUID caio = barbeiroSemConta();
        nomeEWhatsapp(caio, OUTRO_NOME);
        String codigoDoCaio = gerarCodigo(dono, caio);
        soONome(corpo(ler(codigoDoCaio, ipNovo()).andExpect(status().isOk())), OUTRO_NOME, codigoDoCaio, caio);

        aceitar(codigo, emailDoBarbeiro(), SENHA).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("SELECT usado_em IS NOT NULL FROM convite_conta WHERE barbeiro_id = ?", Boolean.class, bianca))
                .isTrue();
    }

    @Test
    @DisplayName("A245: usado, vencido, revogado e inventado dão o mesmo 422, e seis leituras não revogam nem somam tentativa")
    void invalidoNaoMudaALinha() throws Exception {
        Conta dono = dono();
        UUID valido = barbeiroSemConta();
        nomeEWhatsapp(valido, NOME);
        String codigoValido = gerarCodigo(dono, valido);
        Map<String, Object> antesDoValido = linha(valido);
        String ipDaLeitura = ipNovo();
        for (int i = 0; i < 6; i++) {
            ler(codigoValido, ipDaLeitura).andExpect(status().isOk()).andExpect(jsonPath("$.nomeExibicao").value(NOME));
        }
        assertThat(linha(valido)).isEqualTo(antesDoValido);
        assertThat(jdbc.queryForObject("SELECT tentativas FROM convite_conta WHERE barbeiro_id = ?", Integer.class, valido)).isZero();
        aceitar(codigoValido, emailDoBarbeiro(), SENHA).andExpect(status().isNoContent());

        UUID usado = barbeiroSemConta();
        String codigoUsado = gerarCodigo(dono, usado);
        aceitar(codigoUsado, emailDoBarbeiro(), SENHA).andExpect(status().isNoContent());
        UUID revogado = barbeiroSemConta();
        String codigoRevogado = gerarCodigo(dono, revogado);
        revogar(dono, revogado).andExpect(status().isNoContent());
        UUID vencido = barbeiroSemConta();
        nomeEWhatsapp(vencido, NOME);
        String codigoVencido = gerarCodigo(dono, vencido);

        Map<String, Object> linhaUsado = linha(usado);
        Map<String, Object> linhaRevogado = linha(revogado);
        Map<String, Object> linhaVencido = linha(vencido);
        relogio.avancar(Duration.ofHours(48));
        String inventado = CodigoDeConvite.gerar();

        List<String> corpos = new ArrayList<>();
        corpos.add(erro(codigoUsado));
        corpos.add(erro(codigoRevogado));
        corpos.add(erro(codigoVencido));
        corpos.add(erro(inventado));

        assertThat(corpos).containsOnly(corpos.get(0));
        assertThat(corpos.get(0)).contains("CONVITE_INVALIDO").contains("Convite inválido")
                .contains("Este convite não vale mais ou não pode ser usado aqui.")
                .doesNotContain(codigoUsado).doesNotContain(codigoRevogado).doesNotContain(codigoVencido)
                .doesNotContain(inventado).doesNotContain(NOME);
        assertThat(linha(usado)).isEqualTo(linhaUsado);
        assertThat(linha(revogado)).isEqualTo(linhaRevogado);
        assertThat(linha(vencido)).isEqualTo(linhaVencido);
        for (UUID id : List.of(usado, revogado, vencido)) {
            assertThat(jdbc.queryForObject("SELECT tentativas FROM convite_conta WHERE barbeiro_id = ?", Integer.class, id)).isZero();
        }
    }

    private String erro(String codigo) throws Exception {
        return ler(codigo, ipNovo()).andExpect(status().isUnprocessableEntity())
                .andReturn().getResponse().getContentAsString().replaceAll(SEM_TRACE, "");
    }

    @Test
    @DisplayName("A246: forma inválida é 400 sem contar, e o 11º código bem formado é 429 sem gastar o limite do POST")
    void limiteEForma() throws Exception {
        Conta dono = dono();
        UUID barbeiro = barbeiroSemConta();
        nomeEWhatsapp(barbeiro, NOME);
        String codigo = gerarCodigo(dono, barbeiro);
        Map<String, Object> antes = linha(barbeiro);

        for (String ruim : new String[] {null, "", "   ", "curto", "a".repeat(42), "a".repeat(44), "+" + "a".repeat(42)}) {
            String mensagem = ruim == null || ruim.isBlank() ? "obrigatório" : "código em formato inválido";
            String corpo = corpo(ler(ruim, ipNovo()).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("VALIDACAO_INVALIDA"))
                    .andExpect(jsonPath("$.errors[0].field").value("codigo"))
                    .andExpect(jsonPath("$.errors[0].message").value(mensagem)));
            if (ruim != null && !ruim.isBlank()) {
                assertThat(corpo).doesNotContain(ruim);
            }
        }
        assertThat(linha(barbeiro)).isEqualTo(antes);

        String ipMalformado = ipNovo();
        for (int i = 0; i < 11; i++) {
            ler("curto", ipMalformado).andExpect(status().isBadRequest());
        }
        ler(CodigoDeConvite.gerar(), ipMalformado).andExpect(status().isUnprocessableEntity());
        assertThat(linha(barbeiro)).isEqualTo(antes);

        String atacante = ipNovo();
        for (int i = 0; i < 10; i++) {
            ler(CodigoDeConvite.gerar(), atacante).andExpect(status().isUnprocessableEntity());
        }
        for (int i = 0; i < 2; i++) {
            ler(CodigoDeConvite.gerar(), atacante).andExpect(status().isTooManyRequests())
                    .andExpect(jsonPath("$.code").value("LIMITE_EXCEDIDO"))
                    .andExpect(header().exists(HttpHeaders.RETRY_AFTER));
        }
        ler(CodigoDeConvite.gerar(), ipNovo()).andExpect(status().isUnprocessableEntity());
        ler(codigo, atacante).andExpect(status().isTooManyRequests());

        mvc.perform(MockMvcRequestBuilders.post("/auth/convite").contentType(MediaType.APPLICATION_JSON).with(ip(atacante))
                .content(corpoDeAceite(codigo, emailDoBarbeiro(), SENHA))).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("SELECT usado_em IS NOT NULL FROM convite_conta WHERE barbeiro_id = ?", Boolean.class, barbeiro))
                .isTrue();
    }

    @Test
    @DisplayName("A247: ler o convite não deixa código, nome, WhatsApp nem e-mail no log nem na auditoria")
    void nadaNoLog(CapturedOutput saida) throws Exception {
        Conta dono = dono();
        UUID barbeiro = barbeiroSemConta();
        nomeEWhatsapp(barbeiro, NOME);
        String codigo = gerarCodigo(dono, barbeiro);
        String email = jdbc.queryForObject("SELECT email FROM usuario WHERE id = ?", String.class, dono.id());
        int auditorias = jdbc.queryForObject("SELECT count(*) FROM auditoria_admin", Integer.class);

        String ok = corpo(ler(codigo, ipNovo()).andExpect(status().isOk()));
        String inventado = CodigoDeConvite.gerar();
        String erro = corpo(ler(inventado, ipNovo()).andExpect(status().isUnprocessableEntity()));

        assertThat(ok).contains(NOME);
        assertThat(erro).doesNotContain(inventado).doesNotContain(NOME).doesNotContain(codigo);
        for (String proibido : new String[] {codigo, inventado, NOME, WHATSAPP, email}) {
            assertThat(saida.getAll()).doesNotContain(proibido);
        }
        assertThat(jdbc.queryForObject("SELECT count(*) FROM auditoria_admin", Integer.class)).isEqualTo(auditorias);
        String auditoria = jdbc.queryForList("SELECT detalhe::text FROM auditoria_admin", String.class).toString();
        assertThat(auditoria).doesNotContain(codigo).doesNotContain(NOME).doesNotContain(WHATSAPP);
    }
}
