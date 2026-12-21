package io.github.k3vinrich4rd.altashoras.agenda.reserva;

import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.as;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.corpo;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.reservar;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.reservarComoVisitante;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import io.github.k3vinrich4rd.altashoras.ContaDeTeste;
import io.github.k3vinrich4rd.altashoras.DadosDeTeste;
import io.github.k3vinrich4rd.altashoras.PostgresTestcontainers;
import io.github.k3vinrich4rd.altashoras.RelogioFixoDeTeste;
import io.github.k3vinrich4rd.altashoras.agenda.Reservas.Resumo;
import io.github.k3vinrich4rd.altashoras.pagamento.GatewayFalsoDeTeste;
import io.github.k3vinrich4rd.altashoras.pagamento.GatewayFalsoDeTeste.GatewayFalso;
import io.github.k3vinrich4rd.altashoras.pagamento.PagamentosDeTeste;

/**
 * Fatia 25E (contrato 1.15.0, D235, ADR 0016): até 4 serviços numa reserva. A30 (a forma do pedido: exatamente um entre
 * {@code servicoId} e {@code servicoIds}, de 1 a 4, sem repetir) e A31 (somas, "soma com outro", o bloco de horas
 * seguidas na disponibilidade e na reserva, o conflito em qualquer hora do bloco e a cobrança com o valor somado). Na
 * grade de 1 em 1 hora da barbearia (V17), sem intervalo entre atendimentos. "Agora" é terça 17/11/2026 08h00; o dia de
 * teste é a terça 01/12/2026 (07h-12h e 13h-20h).
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import({PostgresTestcontainers.class, RelogioFixoDeTeste.class, GatewayFalsoDeTeste.class})
class VariosServicosIT {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    GatewayFalso gateway;

    @Autowired
    io.github.k3vinrich4rd.altashoras.agenda.Reservas reservasDaAgenda;

    private UUID barbeiro;
    private UUID corte;
    private UUID barba;
    private UUID sobrancelha;
    private UUID moderno;
    private String acesso;

    @BeforeEach
    void dados() throws Exception {
        jdbc.update("UPDATE configuracao_agenda SET granularidade_min = 60, intervalo_entre_atendimentos_min = 0, "
                + "horizonte_dias = 365 WHERE id = 1");
        gateway.reiniciar();
        barbeiro = DadosDeTeste.barbeiro(jdbc, true);
        corte = DadosDeTeste.servico(jdbc, "Corte", 60, 4500, true);
        barba = DadosDeTeste.servico(jdbc, "Barba", 60, 3000, true);
        sobrancelha = DadosDeTeste.servico(jdbc, "Sobrancelha", 60, 2000, true);
        moderno = DadosDeTeste.servico(jdbc, "Moderno", 60, 6000, true);
        jdbc.update("UPDATE servico SET soma_com_outro = false WHERE id = ?", moderno);
        acesso = Reservas.clienteLogado(mvc);
    }

    @AfterEach
    void gradeDeVolta() {
        jdbc.update("UPDATE configuracao_agenda SET granularidade_min = 60 WHERE id = 1");
    }

    private static String lista(UUID... ids) {
        return Stream.of(ids).map(id -> "\"" + id + "\"").collect(Collectors.joining(", ", "[", "]"));
    }

    private static String corpoComLista(String servicoIds, UUID barbeiro, OffsetDateTime inicio) {
        return """
                { "servicoIds": %s, "barbeiroId": "%s", "inicio": "%s" }
                """.formatted(servicoIds, barbeiro, inicio);
    }

    private ResultActions reservarLista(OffsetDateTime inicio, UUID... ids) throws Exception {
        return reservar(mvc, Reservas.clienteLogado(mvc), corpoComLista(lista(ids), barbeiro, inicio));
    }

    private ResultActions disponibilidade(String servicos) throws Exception {
        return mvc.perform(get("/disponibilidade").param("data", Reservas.TERCA.toString())
                .param("barbeiroId", barbeiro.toString()).param("servicoIds", servicos));
    }

    private List<String> horarios(String servicos) throws Exception {
        String corpo = disponibilidade(servicos).andExpect(status().isOk()).andReturn().getResponse()
                .getContentAsString();
        return JsonPath.read(corpo, "$.barbeiros[0].horarios");
    }

    private static List<String> horas(int... horas) {
        return java.util.Arrays.stream(horas).mapToObj(h -> "2026-12-01T%02d:00:00-03:00".formatted(h)).toList();
    }

    private static void erro400EmServicoIds(ResultActions resposta) throws Exception {
        resposta.andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDACAO_INVALIDA"))
                .andExpect(jsonPath("$.errors[0].field").value("servicoIds"));
    }

    // ---- A30: a forma do pedido -------------------------------------------------------------------------------------

    @Test
    @DisplayName("A30: POST /agendamentos com servicoId e servicoIds juntos, sem nenhum, lista vazia, 5 serviços ou serviço repetido → 400 VALIDACAO_INVALIDA em servicoIds, sem gravar reserva")
    void formaDoPedidoNaReserva() throws Exception {
        long antes = jdbc.queryForObject("SELECT count(*) FROM reserva WHERE barbeiro_id = ?", Long.class, barbeiro);
        UUID outro = DadosDeTeste.servico(jdbc, "Pezinho", 60, 1500, true);
        erro400EmServicoIds(reservar(mvc, acesso, """
                { "servicoId": "%s", "servicoIds": ["%s"], "barbeiroId": "%s", "inicio": "%s" }
                """.formatted(corte, corte, barbeiro, as(10, 0))));
        erro400EmServicoIds(reservar(mvc, acesso, """
                { "barbeiroId": "%s", "inicio": "%s" }
                """.formatted(barbeiro, as(10, 0))));
        erro400EmServicoIds(reservar(mvc, acesso, corpoComLista("[]", barbeiro, as(10, 0))));
        UUID quinto = DadosDeTeste.servico(jdbc, "Hidratação", 60, 4500, true);
        erro400EmServicoIds(reservar(mvc, acesso, corpoComLista(lista(corte, barba, sobrancelha, outro, quinto), barbeiro,
                as(10, 0))));
        erro400EmServicoIds(reservar(mvc, acesso, corpoComLista(lista(corte, corte), barbeiro, as(10, 0))));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM reserva WHERE barbeiro_id = ?", Long.class, barbeiro))
                .isEqualTo(antes);
    }

    @Test
    @DisplayName("A30: POST /agendamentos/guest e GET /disponibilidade seguem a mesma regra: os dois campos juntos, nenhum, 5 serviços ou repetido → 400 em servicoIds; servicoIds com 1 serviço → 201 e 200")
    void formaDoPedidoNoVisitanteENaDisponibilidade() throws Exception {
        String visitante = """
                { %s "barbeiroId": "%s", "inicio": "%s",
                  "nome": "Visitante Teste", "email": "visitante@exemplo.test", "whatsapp": "(11) 90000-0002" }
                """;
        erro400EmServicoIds(reservarComoVisitante(mvc, ContaDeTeste.ipNovo(), visitante.formatted(
                "\"servicoId\": \"" + corte + "\", \"servicoIds\": " + lista(barba) + ",", barbeiro, as(10, 0))));
        erro400EmServicoIds(reservarComoVisitante(mvc, ContaDeTeste.ipNovo(), visitante.formatted("", barbeiro,
                as(10, 0))));
        reservarComoVisitante(mvc, ContaDeTeste.ipNovo(), visitante.formatted("\"servicoIds\": " + lista(corte) + ",",
                barbeiro, as(10, 0))).andExpect(status().isCreated()).andExpect(jsonPath("$.duracaoMin").value(60));

        erro400EmServicoIds(mvc.perform(get("/disponibilidade").param("data", Reservas.TERCA.toString())
                .param("servicoId", corte.toString()).param("servicoIds", corte.toString())));
        erro400EmServicoIds(mvc.perform(get("/disponibilidade").param("data", Reservas.TERCA.toString())));
        UUID quinto = DadosDeTeste.servico(jdbc, "Hidratação", 60, 4500, true);
        erro400EmServicoIds(disponibilidade(corte + "," + barba + "," + sobrancelha + "," + moderno + "," + quinto));
        erro400EmServicoIds(disponibilidade(corte + "," + corte));
        disponibilidade(corte.toString()).andExpect(status().isOk())
                .andExpect(jsonPath("$.servicoIds[0]").value(corte.toString()));
    }

    @Test
    @DisplayName("A30: o fluxo antigo com servicoId continua valendo: 201, servico (deprecated) e servicos com um item, duracaoMin 60; GET /disponibilidade?servicoId também")
    void servicoIdAntigoContinua() throws Exception {
        String corpo = reservar(mvc, acesso, corpo(corte, barbeiro, as(10, 0)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.servico.id").value(corte.toString()))
                .andExpect(jsonPath("$.servico.duracaoMin").value(60))
                .andExpect(jsonPath("$.servicos.length()").value(1))
                .andExpect(jsonPath("$.servicos[0].id").value(corte.toString()))
                .andExpect(jsonPath("$.servicos[0].precoCentavos").value(4500))
                .andExpect(jsonPath("$.duracaoMin").value(60))
                .andExpect(jsonPath("$.precoCentavos").value(4500))
                .andExpect(jsonPath("$.fim").value("2026-12-01T11:00:00-03:00"))
                .andExpect(jsonPath("$.pagamento").isEmpty())
                .andReturn().getResponse().getContentAsString();
        assertThat((Map<String, Object>) JsonPath.read(corpo, "$")).containsKey("pagamento");

        mvc.perform(get("/disponibilidade").param("data", Reservas.TERCA.toString()).param("servicoId", corte.toString())
                        .param("barbeiroId", barbeiro.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.servicoId").value(corte.toString()))
                .andExpect(jsonPath("$.servicoIds.length()").value(1))
                .andExpect(jsonPath("$.duracaoMin").value(60))
                .andExpect(jsonPath("$.precoCentavos").value(4500));
    }

    // ---- A31: somas e "soma com outro" ------------------------------------------------------------------------------

    @Test
    @DisplayName("A31: Corte + Barba às 10:00 → 201 com 2 h (fim 12:00), R$ 75, servicos na ordem pedida e congelados no banco; servico (deprecated) é o Corte")
    void corteEBarba() throws Exception {
        String corpo = reservar(mvc, acesso, corpoComLista(lista(corte, barba), barbeiro, as(10, 0)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.duracaoMin").value(120))
                .andExpect(jsonPath("$.precoCentavos").value(7500))
                .andExpect(jsonPath("$.fim").value("2026-12-01T12:00:00-03:00"))
                .andExpect(jsonPath("$.servicos.length()").value(2))
                .andExpect(jsonPath("$.servicos[0].id").value(corte.toString()))
                .andExpect(jsonPath("$.servicos[1].id").value(barba.toString()))
                .andExpect(jsonPath("$.servicos[1].duracaoMin").value(60))
                .andExpect(jsonPath("$.servicos[1].precoCentavos").value(3000))
                .andExpect(jsonPath("$.servico.id").value(corte.toString()))
                .andExpect(jsonPath("$.servico.duracaoMin").value(60))
                .andReturn().getResponse().getContentAsString();
        UUID id = UUID.fromString(JsonPath.read(corpo, "$.id"));

        assertThat(jdbc.queryForList("SELECT servico_id FROM reserva_servico WHERE reserva_id = ? ORDER BY ordem",
                UUID.class, id)).containsExactly(corte, barba);
        assertThat(jdbc.queryForObject("SELECT preco_centavos FROM reserva WHERE id = ?", Long.class, id)).isEqualTo(7500L);

        // Congelado: o dono muda o preço do Corte depois e a reserva não muda.
        jdbc.update("UPDATE servico SET preco_centavos = 9900 WHERE id = ?", corte);
        mvc.perform(get("/agendamentos/" + id).header("Authorization", "Bearer " + acesso))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.servicos[0].precoCentavos").value(4500))
                .andExpect(jsonPath("$.precoCentavos").value(7500));

        // Onde o contrato mostra um texto só (painel de pagamentos, aviso), os nomes vêm juntados com " + ".
        Resumo resumo = reservasDaAgenda.resumos(List.of(id)).get(id);
        assertThat(resumo.servico()).startsWith("Corte ").contains(" + Barba ");
        assertThat(resumo.canceladaEm()).isNull();
        assertThat(reservasDaAgenda.paraAviso(id).orElseThrow().servico()).isEqualTo(resumo.servico());
    }

    @Test
    @DisplayName("A31: Corte + Barba + Sobrancelha às 15:00 → 201 com 3 h (fim 18:00) e R$ 95")
    void tresServicos() throws Exception {
        reservar(mvc, acesso, corpoComLista(lista(corte, barba, sobrancelha), barbeiro, as(15, 0)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.duracaoMin").value(180))
                .andExpect(jsonPath("$.precoCentavos").value(9500))
                .andExpect(jsonPath("$.fim").value("2026-12-01T18:00:00-03:00"))
                .andExpect(jsonPath("$.servicos.length()").value(3));
    }

    @Test
    @DisplayName("A31: serviço que não soma (Moderno) junto de outro → 422 SERVICO_NAO_SOMA; sozinho → 201; inativo na lista → 422 SERVICO_INATIVO; inexistente na lista → 404")
    void naoSoma() throws Exception {
        reservarLista(as(10, 0), corte, moderno)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("SERVICO_NAO_SOMA"));
        disponibilidade(moderno + "," + corte)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("SERVICO_NAO_SOMA"));
        reservarLista(as(10, 0), moderno).andExpect(status().isCreated());

        UUID inativo = DadosDeTeste.servico(jdbc, "Antigo", 60, 1000, false);
        jdbc.update("UPDATE servico SET soma_com_outro = false WHERE id = ?", inativo);
        reservarLista(as(14, 0), corte, inativo)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("SERVICO_INATIVO"));
        reservarLista(as(14, 0), corte, UUID.randomUUID())
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("RECURSO_NAO_ENCONTRADO"));
    }

    @Test
    @DisplayName("A31: GET /disponibilidade com servicoIds devolve servicoIds, servicos (com somaComOutro), duracaoMin e precoCentavos somados e os campos da regra da equipe com o valor neutro (25F)")
    void disponibilidadeSomada() throws Exception {
        disponibilidade(corte + "," + barba)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.servicoId").value(corte.toString()))
                .andExpect(jsonPath("$.servicoIds[0]").value(corte.toString()))
                .andExpect(jsonPath("$.servicoIds[1]").value(barba.toString()))
                .andExpect(jsonPath("$.servicos[1].precoFormatado").value("R$ 30,00"))
                .andExpect(jsonPath("$.servicos[0].somaComOutro").value(true))
                .andExpect(jsonPath("$.duracaoMin").value(120))
                .andExpect(jsonPath("$.precoCentavos").value(7500))
                .andExpect(jsonPath("$.equipeLiberada").value(true))
                .andExpect(jsonPath("$.proximoHorarioDoDono").isEmpty())
                .andExpect(jsonPath("$.barbeiros[0].dono").value(false));
        disponibilidade(moderno.toString()).andExpect(jsonPath("$.servicos[0].somaComOutro").value(false));
    }

    @Test
    @DisplayName("A31: com uma reserva às 09:00, o bloco de 2 h só aparece onde há 2 horas seguidas livres (07, 10 e 13 a 18, nunca atravessando o almoço nem as 20:00) e o de 3 h só à tarde (13 a 17)")
    void blocosDeHorasSeguidas() throws Exception {
        reservar(mvc, acesso, corpo(corte, barbeiro, as(9, 0))).andExpect(status().isCreated());

        assertThat(horarios(corte.toString())).isEqualTo(horas(7, 8, 10, 11, 13, 14, 15, 16, 17, 18, 19));
        assertThat(horarios(corte + "," + barba)).isEqualTo(horas(7, 10, 13, 14, 15, 16, 17, 18));
        assertThat(horarios(corte + "," + barba + "," + sobrancelha)).isEqualTo(horas(13, 14, 15, 16, 17));
    }

    @Test
    @DisplayName("A31: qualquer hora do bloco ocupada → 409 HORARIO_INDISPONIVEL; bloco que atravessa o almoço, passa das 20:00 ou cai numa folga de parte do dia → 422 FORA_DO_EXPEDIENTE")
    void conflitoEmQualquerHoraDoBloco() throws Exception {
        reservar(mvc, acesso, corpo(corte, barbeiro, as(9, 0))).andExpect(status().isCreated());

        // 08:00 + 2 h = 08:00 a 10:00: a segunda hora bate na reserva das 09:00.
        reservarLista(as(8, 0), corte, barba)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("HORARIO_INDISPONIVEL"));
        // 07:00 + 3 h: a terceira hora (09:00) está ocupada.
        reservarLista(as(7, 0), corte, barba, sobrancelha)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("HORARIO_INDISPONIVEL"));
        // 11:00 + 2 h atravessa o almoço; 19:00 + 2 h passa das 20:00.
        reservarLista(as(11, 0), corte, barba)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("FORA_DO_EXPEDIENTE"));
        reservarLista(as(19, 0), corte, barba)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("FORA_DO_EXPEDIENTE"));
        // Folga das 15:00 às 16:00: o bloco das 14:00 (14 a 16) cai nela.
        DadosDeTeste.folga(jdbc, barbeiro, as(15, 0), as(16, 0));
        reservarLista(as(14, 0), corte, barba)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("FORA_DO_EXPEDIENTE"));
        // O bloco livre continua valendo.
        reservarLista(as(10, 0), corte, barba).andExpect(status().isCreated());
    }

    @Test
    @DisplayName("A31: a cobrança Pix da reserva Corte + Barba sai com o valor somado (R$ 75) no gateway, e a reserva passa a trazer pagamento {metodo PIX, status PENDENTE, pagoEm null}")
    void cobrancaComValorSomado() throws Exception {
        String corpo = reservarComoVisitante(mvc, ContaDeTeste.ipNovo(), """
                { "servicoIds": %s, "barbeiroId": "%s", "inicio": "%s",
                  "nome": "Visitante Teste", "email": "visitante@exemplo.test", "whatsapp": "(11) 90000-0002" }
                """.formatted(lista(corte, barba), barbeiro, as(10, 0)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.precoCentavos").value(7500))
                .andReturn().getResponse().getContentAsString();
        PagamentosDeTeste.ReservaGuest reserva = new PagamentosDeTeste.ReservaGuest(JsonPath.read(corpo, "$.id"),
                JsonPath.read(corpo, "$.tokenGuest"));

        PagamentosDeTeste.cobrarComoVisitante(mvc, reserva, PagamentosDeTeste.chaveNova(),
                        PagamentosDeTeste.corpoDaCobranca(reserva.id(), "PIX", PagamentosDeTeste.CPF,
                                PagamentosDeTeste.versaoVigente(jdbc)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.valorCentavos").value(7500));
        assertThat(gateway.ultimoPedido.valorCentavos()).isEqualTo(7500L);

        mvc.perform(get("/agendamentos/guest/" + reserva.id()).header("X-Guest-Token", reserva.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pagamento.metodo").value("PIX"))
                .andExpect(jsonPath("$.pagamento.status").value("PENDENTE"))
                .andExpect(jsonPath("$.pagamento.pagoEm").isEmpty())
                .andExpect(jsonPath("$.pagamento.cpf").doesNotExist());
    }

    // ---- revisão do #219 ----------------------------------------------------------------------------------------------

    @Test
    @DisplayName("A30: servicoIds com um item null → 400 VALIDACAO_INVALIDA em servicoIds (na reserva e na de visitante)")
    void itemNuloNaLista() throws Exception {
        erro400EmServicoIds(reservar(mvc, acesso, corpoComLista("[null]", barbeiro, as(10, 0))));
        erro400EmServicoIds(reservar(mvc, acesso, corpoComLista("[\"" + corte + "\", null]", barbeiro, as(10, 0))));
        erro400EmServicoIds(reservarComoVisitante(mvc, ContaDeTeste.ipNovo(), """
                { "servicoIds": [null], "barbeiroId": "%s", "inicio": "%s",
                  "nome": "Visitante Teste", "email": "visitante@exemplo.test", "whatsapp": "(11) 90000-0002" }
                """.formatted(barbeiro, as(10, 0))));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM reserva WHERE barbeiro_id = ?", Long.class, barbeiro))
                .isZero();
    }

    @Test
    @DisplayName("A31: dois blocos que se cruzam pedidos ao mesmo tempo (14-16 e 15-17, Corte + Barba) → exatamente um 201 e um 409 HORARIO_INDISPONIVEL; fica uma reserva só")
    void blocosQueSeCruzamEmParalelo() throws Exception {
        List<String> contas = List.of(Reservas.clienteLogado(mvc), Reservas.clienteLogado(mvc));
        // 14-16 e 15-17 (o 11-13 da revisão cairia no almoço das 12h e daria 422 antes da corrida).
        List<OffsetDateTime> inicios = List.of(as(14, 0), as(15, 0));
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch largada = new CountDownLatch(1);
        List<Future<String>> resultados = new java.util.ArrayList<>();
        for (int i = 0; i < 2; i++) {
            String conta = contas.get(i);
            OffsetDateTime inicio = inicios.get(i);
            resultados.add(pool.submit(() -> {
                largada.await();
                var resposta = reservar(mvc, conta, corpoComLista(lista(corte, barba), barbeiro, inicio)).andReturn()
                        .getResponse();
                return resposta.getStatus() + " " + resposta.getContentAsString();
            }));
        }
        largada.countDown();
        List<String> respostas = new java.util.ArrayList<>();
        for (Future<String> f : resultados) {
            respostas.add(f.get());
        }
        pool.shutdown();

        assertThat(respostas.stream().map(r -> r.substring(0, 3)).sorted().toList()).as(respostas.toString())
                .containsExactly("201", "409");
        assertThat(respostas).filteredOn(r -> r.startsWith("409 ")).allMatch(r -> r.contains("HORARIO_INDISPONIVEL"));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM reserva WHERE barbeiro_id = ?", Long.class, barbeiro))
                .isEqualTo(1);
    }

    @Test
    @DisplayName("A31: o cliente B lendo a reserva do cliente A → 404, sem vazar servicos, pagamento nem atendimentos")
    void clienteNaoLeReservaDeOutro() throws Exception {
        String contaA = Reservas.clienteLogado(mvc);
        String id = JsonPath.read(reservar(mvc, contaA, corpoComLista(lista(corte, barba), barbeiro, as(10, 0)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
        String contaB = Reservas.clienteLogado(mvc);

        mvc.perform(get("/agendamentos/" + id).header(HttpHeaders.AUTHORIZATION, "Bearer " + contaB))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("RECURSO_NAO_ENCONTRADO"))
                .andExpect(jsonPath("$.id").doesNotExist())
                .andExpect(jsonPath("$.servicos").doesNotExist())
                .andExpect(jsonPath("$.pagamento").doesNotExist())
                .andExpect(jsonPath("$.atendimentos").doesNotExist());
        // O dono da reserva lê normalmente.
        mvc.perform(get("/agendamentos/" + id).header(HttpHeaders.AUTHORIZATION, "Bearer " + contaA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.servicos.length()").value(2));
    }
}
