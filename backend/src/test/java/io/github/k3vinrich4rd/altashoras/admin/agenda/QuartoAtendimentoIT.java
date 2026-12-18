package io.github.k3vinrich4rd.altashoras.admin.agenda;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.github.k3vinrich4rd.altashoras.DadosDeTeste;
import io.github.k3vinrich4rd.altashoras.admin.PainelBase;

/**
 * Fatia 25G-2 (D239, telas E03 e F02): "4º atendimento" é a posição da reserva entre as pagas da mesma conta.
 * Não é corte grátis. A grade {@code GET /admin/agenda/dia} é o caminho que o painel abre.
 */
class QuartoAtendimentoIT extends PainelBase {

    private static final String DIA = "2026-12-01";
    private static final String NA_LISTA = "$[?(@.id == '%s')].cliente.atendimentos";
    private static final String NA_GRADE = "$.colunas[*].agendamentos[?(@.id == '%s')].cliente.atendimentos";
    private static final String CONTA_NA_GRADE = "$.colunas[*].agendamentos[?(@.id == '%s')].cliente.comConta";
    private static final String PRECO_NA_GRADE = "$.colunas[*].agendamentos[?(@.id == '%s')].precoCentavos";
    private static final String NOMES_NA_GRADE = "$.colunas[*].agendamentos[?(@.id == '%s')].servicos[*].nome";

    /** A Lúcia das telas: três pagas anteriores e duas hoje (10:00 é o 4º para o dono; 15:00 é o 5º). */
    private Cenario lucia() {
        UUID corte = DadosDeTeste.servico(jdbc, "Corte clássico", 60, 4500, true);
        UUID barba = DadosDeTeste.servico(jdbc, "Barba completa", 60, 3000, true);
        Conta barbeiroA = conta("BARBEIRO");
        Conta barbeiroB = conta("BARBEIRO");
        Conta admin = conta("ADMIN", "BARBEIRO");
        UUID profissionalA = barbeiroDaConta(barbeiroA.id());
        UUID profissionalB = barbeiroDaConta(barbeiroB.id());
        UUID lucia = cliente("Lúcia Teste", "11988880001");

        reserva(profissionalA, corte, DadosDeTeste.em(TERCA.minusWeeks(3), 10, 0), "CONCLUIDO", null, lucia, null);
        reserva(profissionalA, corte, DadosDeTeste.em(TERCA.minusWeeks(2), 10, 0), "CONFIRMADO", null, lucia, null);
        reserva(profissionalB, corte, DadosDeTeste.em(TERCA.minusWeeks(1), 10, 0), "NAO_COMPARECEU", null, lucia, null);

        OffsetDateTime asDez = as(10, 0);
        UUID hoje = reserva(profissionalA, corte, asDez, "CONFIRMADO", null, lucia, null);
        jdbc.update("UPDATE reserva SET preco_centavos = 7500, fim = ?, fim_ocupacao = ? WHERE id = ?",
                asDez.plusMinutes(120), asDez.plusMinutes(120), hoje);
        jdbc.update("""
                INSERT INTO reserva_servico (reserva_id, ordem, servico_id, nome, duracao_min, preco_centavos)
                VALUES (?, 1, ?, 'Corte clássico', 60, 4500)
                """, hoje, corte);
        jdbc.update("""
                INSERT INTO reserva_servico (reserva_id, ordem, servico_id, nome, duracao_min, preco_centavos)
                VALUES (?, 2, ?, 'Barba completa', 60, 3000)
                """, hoje, barba);
        UUID asQuinze = reserva(profissionalA, corte, as(15, 0), "CONFIRMADO", null, lucia, null);
        return new Cenario(admin, barbeiroA, profissionalA, profissionalB, lucia, hoje, asQuinze, corte);
    }

    @Test
    @DisplayName("A222: três pagas anteriores e a de hoje às 10:00 (dois serviços, R$ 75) é o 4º na grade e na lista; a das 15:00 é o 5º; uma paga na semana seguinte não muda o 4 e ela é o 6º")
    void quartoAtendimentoNaGrade() throws Exception {
        Cenario c = lucia();
        UUID futura = reserva(c.profissionalA(), c.corte(), DadosDeTeste.em(TERCA.plusWeeks(1), 10, 0),
                "CONCLUIDO", null, c.lucia(), null);

        String grade = corpo("/admin/agenda/dia?data=" + DIA, c.admin());
        String lista = corpo("/admin/agenda?data=" + DIA, c.admin());
        assertThat(numero(grade, NA_GRADE, c.asDez())).containsExactly(4);
        assertThat(numero(lista, NA_LISTA, c.asDez())).containsExactly(4);
        assertThat(numero(grade, NA_GRADE, c.asQuinze())).containsExactly(5);
        assertThat(JsonPath.<List<Boolean>>read(grade, CONTA_NA_GRADE.formatted(c.asDez()))).containsExactly(true);
        assertThat(JsonPath.<List<Integer>>read(grade, PRECO_NA_GRADE.formatted(c.asDez()))).containsExactly(7500);
        assertThat(JsonPath.<List<Integer>>read(grade,
                "$.colunas[*].agendamentos[?(@.id == '%s')].duracaoMin".formatted(c.asDez()))).containsExactly(120);
        assertThat(JsonPath.<List<String>>read(grade, NOMES_NA_GRADE.formatted(c.asDez())))
                .containsExactly("Corte clássico", "Barba completa");

        assertThat(numero(corpo("/admin/agenda?data=2026-12-08", c.admin()), NA_LISTA, c.asDez())).isEmpty();
        assertThat(numero(corpo("/admin/agenda?data=2026-12-08", c.admin()), NA_LISTA, futura)).containsExactly(6);
        assertThat(numero(corpo("/admin/agenda?data=" + DIA, c.admin()), NA_LISTA, c.asDez())).containsExactly(4);
    }

    @Test
    @DisplayName("A223: cancelada, expirada e a conta de outra pessoa não aumentam o 4; a que aguarda pagamento não soma ela; sem paga o número é nulo, nunca 0")
    void oQueNaoConta() throws Exception {
        Cenario c = lucia();
        UUID cancelada = reserva(c.profissionalA(), c.corte(), DadosDeTeste.em(TERCA.minusDays(10), 10, 0),
                "CANCELADO", null, c.lucia(), null);
        reserva(c.profissionalA(), c.corte(), DadosDeTeste.em(TERCA.minusDays(3), 10, 0), "EXPIRADO", null,
                c.lucia(), null);
        UUID outra = reserva(c.profissionalA(), c.corte(), DadosDeTeste.em(TERCA.minusDays(1), 9, 0),
                "CONCLUIDO", null, cliente("Marcos Teste", "11988880002"), null);
        UUID pendente = reserva(c.profissionalA(), c.corte(), as(16, 30), "AGUARDANDO_PAGAMENTO",
                as(9, 50).toInstant(), c.lucia(), null);
        UUID semPaga = reserva(c.profissionalA(), c.corte(), as(18, 0), "AGUARDANDO_PAGAMENTO",
                as(9, 50).toInstant(), cliente("Paulo Novo Teste", "11988880003"), null);

        String hoje = corpo("/admin/agenda?data=" + DIA, c.admin());
        assertThat(numero(hoje, NA_LISTA, c.asDez())).containsExactly(4);
        assertThat(numero(hoje, NA_LISTA, pendente)).containsExactly(5);
        assertThat(numero(hoje, NA_LISTA, semPaga)).containsExactly((Object) null);
        assertThat(JsonPath.<List<Boolean>>read(hoje, "$[?(@.id == '%s')].cliente.comConta".formatted(semPaga)))
                .containsExactly(true);
        assertThat(numero(corpo("/admin/agenda?data=2026-11-21", c.admin()), NA_LISTA, cancelada)).containsExactly(2);
        assertThat(numero(corpo("/admin/agenda?data=2026-11-30", c.admin()), NA_LISTA, outra)).containsExactly(1);
        assertThat(numero(corpo("/admin/agenda?data=" + DIA, c.admin()), NA_LISTA, c.asDez())).containsExactly(4);
    }

    @Test
    @DisplayName("A224: o ADMIN filtrando o barbeiro vê 4, o BARBEIRO vê 3, visitante e manual vêm sem conta, e a cliente não recebe o número")
    void quemVeONumero() throws Exception {
        Cenario c = lucia();
        UUID visitante = reserva(c.profissionalA(), c.corte(), as(13, 0), "CONFIRMADO", null, null, "Visitante Teste");
        UUID manual = manual(c.profissionalA(), c.corte(), as(13, 30));

        String doAdmin = corpo("/admin/agenda/dia?data=" + DIA + "&barbeiroId=" + c.profissionalA(), c.admin());
        assertThat(numero(doAdmin, NA_GRADE, c.asDez())).containsExactly(4);
        String doBarbeiro = corpo("/admin/agenda/dia?data=" + DIA, c.barbeiroA());
        assertThat(numero(doBarbeiro, NA_GRADE, c.asDez())).containsExactly(3);

        String lista = corpo("/admin/agenda?data=" + DIA, c.admin());
        assertThat(numero(lista, NA_LISTA, visitante)).containsExactly((Object) null);
        assertThat(numero(lista, NA_LISTA, manual)).containsExactly((Object) null);
        assertThat(JsonPath.<List<Boolean>>read(lista, "$[?(@.id == '%s')].cliente.comConta".formatted(visitante)))
                .containsExactly(false);
        assertThat(JsonPath.<List<Boolean>>read(lista, "$[?(@.id == '%s')].cliente.comConta".formatted(manual)))
                .containsExactly(false);

        String token = emissor.emitir(c.lucia(), List.of("CLIENTE"), 0, false).valor();
        String uma = get("/agendamentos/" + c.asDez(), token).andExpect(status().isOk()).andReturn().getResponse()
                .getContentAsString();
        String minhas = get("/me/agendamentos?tamanho=50", token).andExpect(status().isOk()).andReturn().getResponse()
                .getContentAsString();
        assertThat(uma).contains(c.asDez().toString()).doesNotContain("atendimentos").doesNotContain("comConta");
        assertThat(minhas).contains(c.asDez().toString()).doesNotContain("atendimentos").doesNotContain("comConta");
    }

    @Test
    @DisplayName("A225: atendimento feito mantém o 4, não compareceu mantém o 5, e cancelar uma paga posterior tira só ela da conta")
    void fechamentoNaoMudaOsAnteriores() throws Exception {
        Cenario c = lucia();
        UUID asDezessete = reserva(c.profissionalA(), c.corte(), as(17, 0), "CONFIRMADO", null, c.lucia(), null);
        assertThat(numero(corpo("/admin/agenda?data=" + DIA, c.admin()), NA_LISTA, asDezessete)).containsExactly(6);

        irPara(TERCA, 10, 0);
        Conta admin = comTokenNovo(c.admin(), "ADMIN", "BARBEIRO");
        patchStatus(c.asDez(), admin, corpoDeStatus("CONCLUIDO", versaoDa(c.asDez())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cliente.atendimentos").value(4))
                .andExpect(jsonPath("$.precoCentavos").value(7500));

        irPara(TERCA, 15, 0);
        admin = comTokenNovo(c.admin(), "ADMIN", "BARBEIRO");
        patchStatus(c.asQuinze(), admin, corpoDeStatus("NAO_COMPARECEU", versaoDa(c.asQuinze())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cliente.atendimentos").value(5));
        patchStatus(asDezessete, admin, corpoDeCancelamento("Cliente pediu para desmarcar", versaoDa(asDezessete)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELADO"))
                .andExpect(jsonPath("$.cliente.atendimentos").value(5));

        String lista = corpo("/admin/agenda?data=" + DIA, admin);
        assertThat(numero(lista, NA_LISTA, c.asDez())).containsExactly(4);
        assertThat(numero(lista, NA_LISTA, c.asQuinze())).containsExactly(5);
    }

    @Test
    @DisplayName("A226: duas pagas no mesmo instante, com barbeiros diferentes, recebem 1 e 2 na ordem (início, id) do banco, na lista e na grade")
    void empateDeHorario() throws Exception {
        UUID corte = DadosDeTeste.servico(jdbc, "Corte clássico", 60, 4500, true);
        Conta admin = conta("ADMIN", "BARBEIRO");
        UUID profissionalA = barbeiroDaConta(conta("BARBEIRO").id());
        UUID profissionalB = barbeiroDaConta(conta("BARBEIRO").id());
        UUID lucia = cliente("Lúcia Teste", "11988880001");
        reserva(profissionalA, corte, as(11, 0), "CONFIRMADO", null, lucia, null);
        reserva(profissionalB, corte, as(11, 0), "CONFIRMADO", null, lucia, null);
        List<UUID> ordem = jdbc.query("SELECT id FROM reserva WHERE cliente_id = ? ORDER BY inicio, id",
                (rs, n) -> rs.getObject("id", UUID.class), lucia);

        String lista = corpo("/admin/agenda?data=" + DIA, admin);
        String grade = corpo("/admin/agenda/dia?data=" + DIA, admin);
        assertThat(numero(lista, NA_LISTA, ordem.get(0))).containsExactly(1);
        assertThat(numero(lista, NA_LISTA, ordem.get(1))).containsExactly(2);
        assertThat(numero(grade, NA_GRADE, ordem.get(0))).containsExactly(1);
        assertThat(numero(grade, NA_GRADE, ordem.get(1))).containsExactly(2);
    }

    private UUID manual(UUID barbeiro, UUID servico, OffsetDateTime inicio) {
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO reserva (id, barbeiro_id, servico_id, origem, inicio, fim, fim_ocupacao, status,
                                     preco_centavos, nome_cliente)
                VALUES (?, ?, ?, 'MANUAL', ?, ?, ?, 'CONFIRMADO', 4500, 'Seu Antônio')
                """, id, barbeiro, servico, inicio, inicio.plusMinutes(30), inicio.plusMinutes(30));
        return id;
    }

    private String corpo(String rota, Conta quem) throws Exception {
        return get(rota, quem).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    private static List<Object> numero(String corpo, String filtro, UUID id) {
        return JsonPath.read(corpo, filtro.formatted(id));
    }

    private record Cenario(Conta admin, Conta barbeiroA, UUID profissionalA, UUID profissionalB, UUID lucia,
            UUID asDez, UUID asQuinze, UUID corte) {
    }
}
