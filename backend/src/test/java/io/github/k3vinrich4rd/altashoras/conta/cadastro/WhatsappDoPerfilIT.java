package io.github.k3vinrich4rd.altashoras.conta.cadastro;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import io.github.k3vinrich4rd.altashoras.ContaDeTeste;
import io.github.k3vinrich4rd.altashoras.ContaDeTeste.Conta;
import io.github.k3vinrich4rd.altashoras.ContaDeTeste.Sessao;
import io.github.k3vinrich4rd.altashoras.PostgresTestcontainers;
import io.github.k3vinrich4rd.altashoras.RelogioFixoDeTeste;
import io.github.k3vinrich4rd.altashoras.RelogioFixoDeTeste.RelogioAjustavel;

/**
 * D226 (contrato 1.14.0): o WhatsApp da própria conta. {@code GET /me} devolve o número; {@code PATCH /me} o troca, com a
 * identidade do token, o formato do cadastro, erros RFC 9457, tamanho bruto conferido antes de sanitizar, DTO só com
 * {@code whatsapp}, limite de 10 por hora por conta e nada do número no log.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import({PostgresTestcontainers.class, RelogioFixoDeTeste.class})
@ExtendWith(OutputCaptureExtension.class)
class WhatsappDoPerfilIT {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    RelogioAjustavel relogio;

    @AfterEach
    void relogioNoLugar() {
        relogio.reiniciar();
    }

    private ResultActions trocar(Sessao sessao, String corpo) throws Exception {
        return mvc.perform(patch("/me").header("Authorization", "Bearer " + sessao.acesso())
                .contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private static String corpo(String whatsapp) {
        return "{ \"whatsapp\": \"" + whatsapp + "\" }";
    }

    private Sessao nova(Conta conta) throws Exception {
        return ContaDeTeste.entrar(mvc, conta.email(), conta.senha());
    }

    @Test
    @DisplayName("D226: GET /me devolve o whatsapp só com dígitos, sem cache (no-store)")
    void meDevolveWhatsapp() throws Exception {
        Conta conta = ContaDeTeste.cadastrar(mvc);
        mvc.perform(get("/me").header("Authorization", "Bearer " + nova(conta).acesso()))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.whatsapp").value("11900000001"));
    }

    @Test
    @DisplayName("D226: conta sem número (WhatsApp nulo) recebe whatsapp nulo no GET /me")
    void contaSemNumero() throws Exception {
        Conta conta = ContaDeTeste.cadastrar(mvc);
        jdbc.update("UPDATE usuario SET whatsapp = NULL WHERE id = ?::uuid", conta.id());
        mvc.perform(get("/me").header("Authorization", "Bearer " + nova(conta).acesso()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.whatsapp").value((Object) null));
    }

    @Test
    @DisplayName("D226: PATCH /me com máscara grava só dígitos, devolve o perfil, no-store, e repetir o mesmo número é 200")
    void trocaComMascara() throws Exception {
        Conta conta = ContaDeTeste.cadastrar(mvc);
        Sessao sessao = nova(conta);
        trocar(sessao, corpo("(21) 98765-4321")).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.id").value(conta.id()))
                .andExpect(jsonPath("$.email").value(conta.email()))
                .andExpect(jsonPath("$.whatsapp").value("21987654321"));
        assertThat(jdbc.queryForObject("SELECT whatsapp FROM usuario WHERE id = ?::uuid", String.class, conta.id()))
                .isEqualTo("21987654321");
        trocar(sessao, corpo("(21) 98765-4321")).andExpect(status().isOk());
        trocar(sessao, corpo("+55 (21) 8765-4321")).andExpect(status().isOk())
                .andExpect(jsonPath("$.whatsapp").value("552187654321"));
        mvc.perform(get("/me").header("Authorization", "Bearer " + sessao.acesso())).andExpect(status().isOk())
                .andExpect(jsonPath("$.whatsapp").value("552187654321"));
    }

    @Test
    @DisplayName("D226: o id vem do token: trocar o número de uma conta não muda o de outra, e não existe rota com id")
    void identidadeDoToken() throws Exception {
        Conta a = ContaDeTeste.cadastrar(mvc);
        Conta b = ContaDeTeste.cadastrar(mvc);
        trocar(nova(a), corpo("(21) 98765-4321")).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT whatsapp FROM usuario WHERE id = ?::uuid", String.class, b.id()))
                .isEqualTo("11900000001");
        mvc.perform(patch("/me/" + b.id()).header("Authorization", "Bearer " + nova(a).acesso())
                .contentType(MediaType.APPLICATION_JSON).content(corpo("(21) 98765-4321")))
                .andExpect(status().is4xxClientError());
        assertThat(jdbc.queryForObject("SELECT whatsapp FROM usuario WHERE id = ?::uuid", String.class, b.id()))
                .isEqualTo("11900000001");
    }

    @Test
    @DisplayName("D226: PATCH /me sem token é 401 NAO_AUTENTICADO em problem+json")
    void semToken() throws Exception {
        mvc.perform(patch("/me").contentType(MediaType.APPLICATION_JSON).content(corpo("(21) 98765-4321")))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("NAO_AUTENTICADO"));
    }

    @Test
    @DisplayName("D226: formato igual ao do cadastro: menos de 10 e mais de 13 dígitos é 400 VALIDACAO_INVALIDA em whatsapp; 10 e 13 passam")
    void formatoDoCadastro() throws Exception {
        Conta conta = ContaDeTeste.cadastrar(mvc);
        Sessao sessao = nova(conta);
        for (String ruim : List.of("(11) 9000-001", "123", "55 11 90000-0001 12")) {
            trocar(sessao, corpo(ruim)).andExpect(status().isBadRequest())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                    .andExpect(jsonPath("$.code").value("VALIDACAO_INVALIDA"))
                    .andExpect(jsonPath("$.errors[0].field").value("whatsapp"))
                    .andExpect(jsonPath("$.errors[0].message").value("deve ter de 10 a 13 dígitos"))
                    .andExpect(jsonPath("$.traceId").isNotEmpty());
        }
        trocar(sessao, corpo("(11) 9000-0011")).andExpect(status().isOk()).andExpect(jsonPath("$.whatsapp").value("1190000011"));
        trocar(sessao, corpo("+55 (11) 9 0000-0011")).andExpect(status().isOk())
                .andExpect(jsonPath("$.whatsapp").value("5511900000011"));
        // Nada do que foi recusado mexeu no banco.
        assertThat(jdbc.queryForObject("SELECT whatsapp FROM usuario WHERE id = ?::uuid", String.class, conta.id()))
                .isEqualTo("5511900000011");
    }

    @Test
    @DisplayName("D226: o pattern do contrato (só dígitos e ()+ .-) vale antes de sanitizar: letras, símbolos e quebra de linha dão 400 VALIDACAO_INVALIDA \"formato inválido\"; toda a máscara aceita passa")
    void caracteresDaMascara() throws Exception {
        Conta conta = ContaDeTeste.cadastrar(mvc);
        Sessao sessao = nova(conta);
        for (String ruim : List.of("abc", "(11) 90000-0001 x", "11\\n90000-0001", "11/90000-0001", "<b>1190000001</b>", "1190000001;")) {
            trocar(sessao, corpo(ruim)).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("VALIDACAO_INVALIDA"))
                    .andExpect(jsonPath("$.errors.length()").value(1))
                    .andExpect(jsonPath("$.errors[0].field").value("whatsapp"))
                    .andExpect(jsonPath("$.errors[0].message").value("formato inválido"));
        }
        for (String boa : List.of("(11) 90000-0001", "+55 11 90000.0001", "11-90000-0001", "11900000001", "(11)90000-0001")) {
            trocar(sessao, corpo(boa)).andExpect(status().isOk()).andExpect(jsonPath("$.whatsapp").value(boa.replaceAll("\\D", "")));
        }
    }

    @Test
    @DisplayName("D226: número ausente, vazio, em branco ou nulo é 400 VALIDACAO_INVALIDA (não dá para apagar o número)")
    void obrigatorio() throws Exception {
        Conta conta = ContaDeTeste.cadastrar(mvc);
        Sessao sessao = nova(conta);
        for (String corpo : List.of("{}", "{ \"whatsapp\": \"\" }", "{ \"whatsapp\": \"   \" }", "{ \"whatsapp\": null }")) {
            trocar(sessao, corpo).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("VALIDACAO_INVALIDA"))
                    .andExpect(jsonPath("$.errors[0].field").value("whatsapp"));
        }
        assertThat(jdbc.queryForObject("SELECT whatsapp FROM usuario WHERE id = ?::uuid", String.class, conta.id()))
                .isEqualTo("11900000001");
    }

    @Test
    @DisplayName("D226 (a): o tamanho bruto (no máximo 20) é conferido antes de sanitizar: 21 caracteres com número válido por dentro já é 400")
    void tamanhoBruto() throws Exception {
        Conta conta = ContaDeTeste.cadastrar(mvc);
        Sessao sessao = nova(conta);
        // 21 caracteres, mas só 11 dígitos: depois de sanitizar seria válido. O tamanho bruto barra antes.
        String vinteEUm = "(21) 98765-4321" + " ".repeat(6);
        assertThat(vinteEUm).hasSize(21);
        trocar(sessao, corpo(vinteEUm)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDACAO_INVALIDA"))
                .andExpect(jsonPath("$.errors.length()").value(1))
                .andExpect(jsonPath("$.errors[0].field").value("whatsapp"))
                .andExpect(jsonPath("$.errors[0].message").value("deve ter no máximo 20 caracteres"));
        // Texto enorme: mesma resposta, sem passar pelo formato.
        trocar(sessao, corpo("9".repeat(5000))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].message").value("deve ter no máximo 20 caracteres"));
        // 20 caracteres exatos ainda passam.
        String vinte = "+55 (21) 98765-4321 ";
        assertThat(vinte).hasSize(20);
        trocar(sessao, corpo(vinte)).andExpect(status().isOk()).andExpect(jsonPath("$.whatsapp").value("5521987654321"));
    }

    @Test
    @DisplayName("D226: pelo contrato o whatsapp é string: número, booleano, objeto ou lista JSON dão 400 JSON_MALFORMADO e nada muda")
    void soTextoJson() throws Exception {
        Conta conta = ContaDeTeste.cadastrar(mvc);
        Sessao sessao = nova(conta);
        String antes = jdbc.queryForObject("SELECT whatsapp FROM usuario WHERE id = ?::uuid", String.class, conta.id());
        for (String corpo : List.of("{ \"whatsapp\": 21987654321 }", "{ \"whatsapp\": 2198765432.1 }",
                "{ \"whatsapp\": true }", "{ \"whatsapp\": { \"numero\": \"21987654321\" } }",
                "{ \"whatsapp\": [\"21987654321\"] }")) {
            trocar(sessao, corpo).andExpect(status().isBadRequest())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                    .andExpect(jsonPath("$.code").value("JSON_MALFORMADO"))
                    .andExpect(jsonPath("$.traceId").isNotEmpty());
        }
        assertThat(jdbc.queryForObject("SELECT whatsapp FROM usuario WHERE id = ?::uuid", String.class, conta.id()))
                .isEqualTo(antes);
        // O mesmo número como texto continua valendo.
        trocar(sessao, "{ \"whatsapp\": \"21987654321\" }").andExpect(status().isOk())
                .andExpect(jsonPath("$.whatsapp").value("21987654321"));
    }

    @Test
    @DisplayName("D226 (b): o corpo é um record só com whatsapp: id, email, papeis e nome dão 400 CAMPO_DESCONHECIDO e nada muda no banco")
    void campoDesconhecido() throws Exception {
        Conta conta = ContaDeTeste.cadastrar(mvc);
        Sessao sessao = nova(conta);
        String outro = "00000000-0000-4000-8000-000000000001";
        Map<String, String> antes = jdbc.queryForObject(
                "SELECT id::text AS id, nome, email, whatsapp, senha_hash, versao_credencial::text AS versao, "
                        + "(SELECT string_agg(papel, ',' ORDER BY papel) FROM usuario_papel WHERE usuario_id = usuario.id) AS papeis "
                        + "FROM usuario WHERE id = ?::uuid",
                (rs, n) -> Map.of("id", rs.getString("id"), "nome", rs.getString("nome"), "email", rs.getString("email"),
                        "whatsapp", rs.getString("whatsapp"), "senha", rs.getString("senha_hash"),
                        "versao", rs.getString("versao"), "papeis", rs.getString("papeis")),
                conta.id());

        List<String> corpos = List.of(
                "{ \"whatsapp\": \"(21) 98765-4321\", \"id\": \"" + outro + "\" }",
                "{ \"whatsapp\": \"(21) 98765-4321\", \"email\": \"invasor@exemplo.test\" }",
                "{ \"whatsapp\": \"(21) 98765-4321\", \"papeis\": [\"ADMIN\"] }",
                "{ \"whatsapp\": \"(21) 98765-4321\", \"nome\": \"Outro Nome\" }",
                "{ \"whatsapp\": \"(21) 98765-4321\", \"id\": \"" + outro + "\", \"email\": \"invasor@exemplo.test\", "
                        + "\"papeis\": [\"ADMIN\"], \"nome\": \"Outro Nome\" }",
                "{ \"id\": \"" + outro + "\", \"email\": \"invasor@exemplo.test\", \"papeis\": [\"ADMIN\"], \"nome\": \"Outro Nome\" }");
        for (String corpo : corpos) {
            trocar(sessao, corpo).andExpect(status().isBadRequest())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                    .andExpect(jsonPath("$.code").value("CAMPO_DESCONHECIDO"))
                    .andExpect(jsonPath("$.traceId").isNotEmpty());
        }

        Map<String, String> depois = jdbc.queryForObject(
                "SELECT id::text AS id, nome, email, whatsapp, senha_hash, versao_credencial::text AS versao, "
                        + "(SELECT string_agg(papel, ',' ORDER BY papel) FROM usuario_papel WHERE usuario_id = usuario.id) AS papeis "
                        + "FROM usuario WHERE id = ?::uuid",
                (rs, n) -> Map.of("id", rs.getString("id"), "nome", rs.getString("nome"), "email", rs.getString("email"),
                        "whatsapp", rs.getString("whatsapp"), "senha", rs.getString("senha_hash"),
                        "versao", rs.getString("versao"), "papeis", rs.getString("papeis")),
                conta.id());
        assertThat(depois).isEqualTo(antes);
        assertThat(depois.get("papeis")).isEqualTo("CLIENTE");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM usuario WHERE id = ?::uuid OR email = 'invasor@exemplo.test'",
                Integer.class, outro)).isZero();
    }

    @Test
    @DisplayName("D226 (c): 10 trocas por hora por conta; a 11ª é 429 LIMITE_EXCEDIDO com Retry-After, outra conta não é afetada e a janela libera")
    void limiteDeDezPorHora() throws Exception {
        Conta conta = ContaDeTeste.cadastrar(mvc);
        Conta outra = ContaDeTeste.cadastrar(mvc);
        Sessao sessao = nova(conta);
        for (int i = 0; i < 10; i++) {
            trocar(sessao, corpo("(21) 98765-43" + (10 + i))).andExpect(status().isOk());
        }
        trocar(sessao, corpo("(21) 98765-4399")).andExpect(status().isTooManyRequests())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(header().string("Retry-After", org.hamcrest.Matchers.matchesPattern("\\d+")))
                .andExpect(jsonPath("$.code").value("LIMITE_EXCEDIDO"))
                .andExpect(jsonPath("$.traceId").isNotEmpty());
        assertThat(jdbc.queryForObject("SELECT whatsapp FROM usuario WHERE id = ?::uuid", String.class, conta.id()))
                .isEqualTo("21987654319");
        long espera = Long.parseLong(trocar(sessao, corpo("(21) 98765-4399")).andExpect(status().isTooManyRequests())
                .andReturn().getResponse().getHeader("Retry-After"));
        assertThat(espera).isBetween(1L, 3600L);

        trocar(nova(outra), corpo("(21) 98765-4398")).andExpect(status().isOk());

        relogio.avancar(Duration.ofMinutes(61));
        // O token de acesso também venceu na hora que passou: entra de novo e a janela do limite já liberou.
        trocar(nova(conta), corpo("(21) 98765-4397")).andExpect(status().isOk());
    }

    @Test
    @DisplayName("D226 (d): trocar o número não deixa o número no log nem na auditoria, e o GET /me/dados (exportação) traz o número da própria conta, em no-store")
    void numeroForaDoLogEDaAuditoria(CapturedOutput saida) throws Exception {
        Conta conta = ContaDeTeste.cadastrar(mvc);
        Sessao sessao = nova(conta);
        trocar(sessao, corpo("(21) 98765-4321")).andExpect(status().isOk());
        trocar(sessao, corpo("(21) 98765")).andExpect(status().isBadRequest());
        trocar(sessao, corpo("(21) 98765-4321" + "x".repeat(30))).andExpect(status().isBadRequest());
        trocar(sessao, "{ \"whatsapp\": \"(21) 98765-4321\", \"id\": \"x\" }").andExpect(status().isBadRequest());
        mvc.perform(get("/me").header("Authorization", "Bearer " + sessao.acesso())).andExpect(status().isOk());

        assertThat(saida.getAll()).doesNotContain("21987654321").doesNotContain("98765-4321").doesNotContain("987654321")
                .doesNotContain("(21) 98765");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM auditoria_admin WHERE detalhe::text LIKE '%987654321%'",
                Integer.class)).isZero();

        mvc.perform(get("/me/dados").header("Authorization", "Bearer " + sessao.acesso())).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.conta.whatsapp").value("21987654321"));
    }

    @Test
    @DisplayName("D226: o toString do perfil e do pedido nunca imprime o número inteiro")
    void toStringSemNumero() {
        var pedido = new AtualizarWhatsappRequest("(21) 98765-4321");
        assertThat(pedido.toString()).doesNotContain("98765");
        var perfil = new io.github.k3vinrich4rd.altashoras.conta.usuario.PerfilResposta(java.util.UUID.randomUUID(), "N", "e@x.test",
                "21987654321", List.of("CLIENTE"), null, false, false);
        assertThat(perfil.toString()).doesNotContain("2198765").endsWith("4321]");
    }
}
