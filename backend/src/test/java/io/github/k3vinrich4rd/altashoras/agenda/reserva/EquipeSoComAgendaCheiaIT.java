package io.github.k3vinrich4rd.altashoras.agenda.reserva;

import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.as;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.corpo;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.corpoGuest;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.reservar;
import static io.github.k3vinrich4rd.altashoras.agenda.reserva.Reservas.reservarComoVisitante;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import io.github.k3vinrich4rd.altashoras.ContaDeTeste;
import io.github.k3vinrich4rd.altashoras.DadosDeTeste;
import io.github.k3vinrich4rd.altashoras.PostgresTestcontainers;
import io.github.k3vinrich4rd.altashoras.RelogioFixoDeTeste;
import io.github.k3vinrich4rd.altashoras.plataforma.EmissorDeToken;

/**
 * Fatia 25F (D244, ADR 0016): a equipe só com o dia do dono cheio, e cada dia por si. A249 a A262. Contexto próprio
 * (banco só dele): cada teste começa sem barbeiro ativo e cria o dono (o barbeiro da conta ADMIN, ADR 0013) e um
 * barbeiro da equipe, os dois com a jornada real (terça a sábado, 07h-12h e 13h-20h). Grade de 1 em 1 hora, sem
 * intervalo. "Agora" é terça 17/11/2026 08h00, salvo o teste que adianta o relógio; o dia pedido é a terça 01/12/2026.
 * Nomes e contas fictícios.
 */
@SpringBootTest(properties = "app.teste.contexto=equipe")
@AutoConfigureMockMvc
@Import({PostgresTestcontainers.class, RelogioFixoDeTeste.class})
@ExtendWith(OutputCaptureExtension.class)
class EquipeSoComAgendaCheiaIT {

    private static final String DONO_LIVRE = "EQUIPE_SO_COM_AGENDA_CHEIA";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    EmissorDeToken emissor;

    @Autowired
    RelogioFixoDeTeste.RelogioAjustavel relogio;

    private UUID contaDoDono;
    private UUID dono;
    private UUID equipe;
    private UUID corte;
    private UUID barba;

    @BeforeEach
    void dados() {
        relogio.reiniciar();
        jdbc.update("UPDATE configuracao_agenda SET granularidade_min = 60, intervalo_entre_atendimentos_min = 0, "
                + "horizonte_dias = 365 WHERE id = 1");
        // Banco só desta classe: nenhum barbeiro (nem o dono de outro teste) sobra ativo.
        jdbc.update("UPDATE barbeiro SET ativo = false");
        contaDoDono = conta("ADMIN", "BARBEIRO");
        dono = DadosDeTeste.barbeiro(jdbc, true);
        jdbc.update("UPDATE barbeiro SET usuario_id = ? WHERE id = ?", contaDoDono, dono);
        equipe = DadosDeTeste.barbeiro(jdbc, true);
        jdbc.update("UPDATE barbeiro SET usuario_id = ? WHERE id = ?", conta("BARBEIRO"), equipe);
        corte = DadosDeTeste.servico(jdbc, "Corte", 60, 4500, true);
        barba = DadosDeTeste.servico(jdbc, "Barba", 60, 3000, true);
    }

    @AfterEach
    void voltaORelogio() {
        relogio.reiniciar();
    }

    // ---- massa ------------------------------------------------------------------------------------------------------

    private UUID conta(String... papeis) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO usuario (id, nome, email, whatsapp) VALUES (?, 'Equipe Teste', ?, '11900000009')", id,
                "equipe." + id + "@exemplo.test");
        for (String papel : papeis) {
            jdbc.update("INSERT INTO usuario_papel (usuario_id, papel) VALUES (?, ?)", id, papel);
        }
        return id;
    }

    /** Reserva de visitante que ocupa [de, ate) do barbeiro: CONFIRMADO, ou AGUARDANDO_PAGAMENTO com o prazo aberto. */
    private void ocupar(UUID barbeiro, OffsetDateTime de, OffsetDateTime ate, String status) {
        boolean aguardando = "AGUARDANDO_PAGAMENTO".equals(status);
        jdbc.update("""
                INSERT INTO reserva (barbeiro_id, servico_id, origem, inicio, fim, fim_ocupacao, status, preco_centavos,
                                     expira_em, aceite_politica_versao, aceite_politica_em)
                VALUES (?, ?, 'GUEST', ?, ?, ?, ?, 4500, ?, ?, ?)
                """, barbeiro, corte, de, ate, ate, status,
                aguardando ? OffsetDateTime.ofInstant(RelogioFixoDeTeste.AGORA, ZoneOffset.UTC).plusDays(30) : null,
                aguardando ? null : 1, aguardando ? null : de.minusDays(1));
    }

    private static OffsetDateTime em(LocalDate dia, int hora) {
        return DadosDeTeste.em(dia, hora, 0);
    }

    /** O dia inteiro do barbeiro ocupado; a última hora só AGUARDANDO_PAGAMENTO (conta como ocupada, ADR 0016). */
    private void diaCheio(UUID barbeiro, LocalDate dia) {
        ocupar(barbeiro, em(dia, 7), em(dia, 12), "CONFIRMADO");
        ocupar(barbeiro, em(dia, 13), em(dia, 19), "CONFIRMADO");
        ocupar(barbeiro, em(dia, 19), em(dia, 20), "AGUARDANDO_PAGAMENTO");
    }

    private void diaCheioDoDono(LocalDate dia) {
        diaCheio(dono, dia);
    }

    /** Uma reserva por hora do expediente, no status pedido. AGUARDANDO_PAGAMENTO aqui já venceu. */
    private void cobrirExpediente(UUID barbeiro, LocalDate dia, String status) {
        for (int hora : new int[] {7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19}) {
            if ("AGUARDANDO_PAGAMENTO".equals(status)) {
                jdbc.update("""
                        INSERT INTO reserva (barbeiro_id, servico_id, origem, inicio, fim, fim_ocupacao, status,
                                             preco_centavos, expira_em)
                        VALUES (?, ?, 'GUEST', ?, ?, ?, ?, 4500, ?)
                        """, barbeiro, corte, em(dia, hora), em(dia, hora + 1), em(dia, hora + 1), status,
                        OffsetDateTime.ofInstant(RelogioFixoDeTeste.AGORA, ZoneOffset.UTC).minusDays(1));
            } else {
                ocupar(barbeiro, em(dia, hora), em(dia, hora + 1), status);
            }
        }
    }

    private void limparReservas(UUID barbeiro) {
        jdbc.update("DELETE FROM reserva WHERE barbeiro_id = ?", barbeiro);
    }

    private void folgaDoDono(LocalDate de, LocalDate ate, String tipo) {
        jdbc.update("INSERT INTO folga (barbeiro_id, inicio, fim, motivo, tipo) VALUES (?, ?, ?, 'teste', ?)", dono,
                em(de, 0), em(ate.plusDays(1), 0), tipo);
    }

    private ResultActions disponibilidade(LocalDate dia, UUID barbeiroId, UUID... servicos) throws Exception {
        var pedido = get("/disponibilidade").param("data", dia.toString())
                .param("servicoIds", String.join(",", java.util.Arrays.stream(servicos).map(UUID::toString).toList()));
        if (barbeiroId != null) {
            pedido = pedido.param("barbeiroId", barbeiroId.toString());
        }
        return mvc.perform(pedido).andExpect(status().isOk());
    }

    private String corpoDaDisponibilidade(LocalDate dia, UUID barbeiroId, UUID... servicos) throws Exception {
        return disponibilidade(dia, barbeiroId, servicos).andReturn().getResponse().getContentAsString();
    }

    private ResultActions reservarCliente(UUID barbeiro, OffsetDateTime inicio) throws Exception {
        return reservar(mvc, Reservas.clienteLogado(mvc), corpo(corte, barbeiro, inicio));
    }

    private ResultActions reservarClienteComLista(UUID barbeiro, OffsetDateTime inicio, UUID... servicos)
            throws Exception {
        String lista = String.join(", ", java.util.Arrays.stream(servicos).map(id -> "\"" + id + "\"").toList());
        return reservar(mvc, Reservas.clienteLogado(mvc), """
                { "servicoIds": [%s], "barbeiroId": "%s", "inicio": "%s" }
                """.formatted(lista, barbeiro, inicio));
    }

    private static void negadaPelaRegra(ResultActions resposta) throws Exception {
        resposta.andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.code").value(DONO_LIVRE));
    }

    private long reservasDaEquipe() {
        return jdbc.queryForObject("SELECT count(*) FROM reserva WHERE barbeiro_id = ?", Long.class, equipe);
    }

    // ---- A32: o dono com horário livre ------------------------------------------------------------------------------

    @Test
    @DisplayName("A250: com o dono livre no dia, GET /disponibilidade traz equipeLiberada=false, só o dono (dono=true) e proximoHorarioDoDono nulo; com o barbeiroId da equipe, lista vazia e 200")
    void donoLivreEscondeAEquipe() throws Exception {
        String corpo = corpoDaDisponibilidade(Reservas.TERCA, null, corte);
        assertThat((Boolean) JsonPath.read(corpo, "$.equipeLiberada")).isFalse();
        assertThat((Object) JsonPath.read(corpo, "$.proximoHorarioDoDono")).isNull();
        assertThat((List<String>) JsonPath.read(corpo, "$.barbeiros[*].barbeiroId")).containsExactly(dono.toString());
        assertThat((List<Boolean>) JsonPath.read(corpo, "$.barbeiros[*].dono")).containsExactly(true);
        assertThat((List<String>) JsonPath.read(corpo, "$.barbeiros[0].horarios")).hasSize(12);

        disponibilidade(Reservas.TERCA, equipe, corte)
                .andExpect(jsonPath("$.equipeLiberada").value(false))
                .andExpect(jsonPath("$.proximoHorarioDoDono").doesNotExist())
                .andExpect(jsonPath("$.barbeiros.length()").value(0));
        disponibilidade(Reservas.TERCA, dono, corte)
                .andExpect(jsonPath("$.barbeiros[0].dono").value(true));
    }

    @Test
    @DisplayName("A250: GET /barbeiros marca dono=true só no barbeiro da conta ADMIN; a equipe sai com dono=false")
    void rotuloDoDonoNoCatalogo() throws Exception {
        String corpo = mvc.perform(get("/barbeiros")).andExpect(status().isOk()).andReturn().getResponse()
                .getContentAsString();
        assertThat((List<Boolean>) JsonPath.read(corpo, "$[?(@.id == '" + dono + "')].dono")).containsExactly(true);
        assertThat((List<Boolean>) JsonPath.read(corpo, "$[?(@.id == '" + equipe + "')].dono")).containsExactly(false);
    }

    @Test
    @DisplayName("A251: com o dono livre, POST /agendamentos e /agendamentos/guest com a equipe → 422 EQUIPE_SO_COM_AGENDA_CHEIA sem gravar; com o dono → 201")
    void donoLivreRecusaAReservaPublicaComAEquipe() throws Exception {
        negadaPelaRegra(reservarCliente(equipe, as(10, 0)));
        negadaPelaRegra(reservarComoVisitante(mvc, ContaDeTeste.ipNovo(), corpoGuest(corte, equipe, as(10, 0))));
        assertThat(reservasDaEquipe()).isZero();

        reservarCliente(dono, as(10, 0)).andExpect(status().isCreated());
    }

    // ---- A32: o dia do dono completo --------------------------------------------------------------------------------

    @Test
    @DisplayName("A249: terça cheia libera só a terça (equipe com horários, proximo na quarta 07:00, reservas 201); a quarta, com o dono livre, continua fechada (422, nada gravado)")
    void diaCheioLiberaAEquipe() throws Exception {
        diaCheioDoDono(Reservas.TERCA);

        String corpo = corpoDaDisponibilidade(Reservas.TERCA, null, corte);
        assertThat((Boolean) JsonPath.read(corpo, "$.equipeLiberada")).isTrue();
        assertThat((String) JsonPath.read(corpo, "$.proximoHorarioDoDono")).isEqualTo("2026-12-02T07:00:00-03:00");
        assertThat((List<String>) JsonPath.read(corpo, "$.barbeiros[*].barbeiroId"))
                .containsExactlyInAnyOrder(dono.toString(), equipe.toString());
        assertThat((List<List<String>>) JsonPath.read(corpo, "$.barbeiros[?(@.dono == true)].horarios"))
                .containsExactly(List.of());
        assertThat((List<List<String>>) JsonPath.read(corpo, "$.barbeiros[?(@.dono == false)].horarios"))
                .singleElement().satisfies(h -> assertThat(h).hasSize(12));

        reservarCliente(equipe, as(10, 0)).andExpect(status().isCreated());
        reservarComoVisitante(mvc, ContaDeTeste.ipNovo(), corpoGuest(corte, equipe, as(11, 0)))
                .andExpect(status().isCreated());

        LocalDate quarta = Reservas.TERCA.plusDays(1);
        String daQuarta = corpoDaDisponibilidade(quarta, null, corte);
        assertThat((Boolean) JsonPath.read(daQuarta, "$.equipeLiberada")).isFalse();
        assertThat((Object) JsonPath.read(daQuarta, "$.proximoHorarioDoDono")).isNull();
        assertThat((List<String>) JsonPath.read(daQuarta, "$.barbeiros[*].barbeiroId")).containsExactly(dono.toString());
        assertThat((List<String>) JsonPath.read(daQuarta, "$.barbeiros[0].horarios")).isNotEmpty();

        long antes = reservasDaEquipe();
        negadaPelaRegra(reservarCliente(equipe, DadosDeTeste.em(quarta, 10, 0)));
        negadaPelaRegra(reservarComoVisitante(mvc, ContaDeTeste.ipNovo(),
                corpoGuest(corte, equipe, DadosDeTeste.em(quarta, 10, 0))));
        assertThat(reservasDaEquipe()).isEqualTo(antes);
        disponibilidade(Reservas.TERCA, null, corte).andExpect(jsonPath("$.equipeLiberada").value(true));
    }

    @Test
    @DisplayName("A252: o dono só com horas soltas: para 2 serviços (bloco de 2 h que não cabe) a equipe libera e aceita a reserva; para 1 serviço continua fechada (422)")
    void blocoDeDuasHorasQueNaoCabeLiberaAEquipe() throws Exception {
        LocalDate dia = Reservas.TERCA;
        ocupar(dono, em(dia, 7), em(dia, 9), "CONFIRMADO");
        ocupar(dono, em(dia, 10), em(dia, 12), "CONFIRMADO");
        ocupar(dono, em(dia, 13), em(dia, 15), "CONFIRMADO");
        ocupar(dono, em(dia, 16), em(dia, 20), "CONFIRMADO");

        disponibilidade(dia, null, corte, barba).andExpect(jsonPath("$.equipeLiberada").value(true));
        disponibilidade(dia, null, corte).andExpect(jsonPath("$.equipeLiberada").value(false));

        reservarClienteComLista(equipe, as(10, 0), corte, barba).andExpect(status().isCreated());
        negadaPelaRegra(reservarCliente(equipe, as(13, 0)));
    }

    @Test
    @DisplayName("A253: folga só da manhã não abre o dia; folga do dia inteiro, férias e dia sem jornada do dono liberam a equipe")
    void folgaFeriasEForaDoExpedienteLiberamAEquipe() throws Exception {
        jdbc.update("INSERT INTO folga (barbeiro_id, inicio, fim, motivo, tipo) VALUES (?, ?, ?, 'manha', 'FOLGA')", dono,
                em(Reservas.TERCA, 7), em(Reservas.TERCA, 13));
        disponibilidade(Reservas.TERCA, null, corte)
                .andExpect(jsonPath("$.equipeLiberada").value(false))
                .andExpect(jsonPath("$.barbeiros[0].horarios").value(org.hamcrest.Matchers.hasItem("2026-12-01T13:00:00-03:00")))
                .andExpect(jsonPath("$.barbeiros[0].horarios").value(org.hamcrest.Matchers.not(
                        org.hamcrest.Matchers.hasItem("2026-12-01T10:00:00-03:00"))));
        negadaPelaRegra(reservarCliente(equipe, as(10, 0)));
        negadaPelaRegra(reservarCliente(equipe, as(15, 0)));
        jdbc.update("DELETE FROM folga WHERE barbeiro_id = ?", dono);

        folgaDoDono(Reservas.TERCA, Reservas.TERCA, "FOLGA");
        disponibilidade(Reservas.TERCA, null, corte).andExpect(jsonPath("$.equipeLiberada").value(true));
        reservarCliente(equipe, as(9, 0)).andExpect(status().isCreated());

        LocalDate quarta = Reservas.TERCA.plusDays(1);
        folgaDoDono(quarta, quarta.plusDays(1), "FERIAS");
        disponibilidade(quarta, null, corte).andExpect(jsonPath("$.equipeLiberada").value(true));
        reservarCliente(equipe, DadosDeTeste.em(quarta, 9, 0)).andExpect(status().isCreated());

        // Segunda: o dono não trabalha (jornada de terça a sábado); a equipe ganha a segunda só neste teste.
        LocalDate segunda = Reservas.TERCA.minusDays(1);
        jdbc.update("INSERT INTO jornada (barbeiro_id, dia_semana, hora_inicio, hora_fim) VALUES (?, 1, '09:00', '18:00')",
                equipe);
        disponibilidade(segunda, null, corte)
                .andExpect(jsonPath("$.equipeLiberada").value(true))
                .andExpect(jsonPath("$.barbeiros[*].barbeiroId").value(org.hamcrest.Matchers.hasItem(equipe.toString())));
        reservarCliente(equipe, DadosDeTeste.em(segunda, 9, 0)).andExpect(status().isCreated());
    }

    // ---- A32: a ordem das checagens (sem oráculo, decisão 5) --------------------------------------------------------

    @Test
    @DisplayName("A254: com o dono livre, a equipe fora do expediente ou já ocupada dá 422 EQUIPE_SO_COM_AGENDA_CHEIA, nunca FORA_DO_EXPEDIENTE nem 409; com o dia do dono cheio, os códigos de sempre voltam")
    void regraDaEquipeVemAntesDaAgendaDaEquipe() throws Exception {
        ocupar(equipe, as(15, 0), as(16, 0), "CONFIRMADO");

        negadaPelaRegra(reservarCliente(equipe, as(6, 0)));
        negadaPelaRegra(reservarCliente(equipe, as(12, 0)));
        negadaPelaRegra(reservarCliente(equipe, as(15, 0)));
        negadaPelaRegra(reservarComoVisitante(mvc, ContaDeTeste.ipNovo(), corpoGuest(corte, equipe, as(6, 0))));

        // Os erros que vêm antes não mudam: barbeiro inexistente (404) e horário que já passou.
        reservarCliente(UUID.randomUUID(), as(10, 0)).andExpect(status().isNotFound());
        reservarCliente(equipe, DadosDeTeste.em(LocalDate.of(2026, 11, 16), 10, 0))
                .andExpect(jsonPath("$.code").value("ANTECEDENCIA_INSUFICIENTE"));

        diaCheioDoDono(Reservas.TERCA);
        reservarCliente(equipe, as(6, 0)).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("FORA_DO_EXPEDIENTE"));
        reservarCliente(equipe, as(15, 0)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("HORARIO_INDISPONIVEL"));
    }

    @Test
    @DisplayName("A255: com o dono livre, a equipe de folga no dia inteiro ou sem jornada no dia da semana dá 422 EQUIPE_SO_COM_AGENDA_CHEIA (nunca FORA_DO_EXPEDIENTE), no cliente e no visitante")
    void equipeSemAgendaNoDiaNaoViraOraculo() throws Exception {
        jdbc.update("INSERT INTO folga (barbeiro_id, inicio, fim, motivo, tipo) VALUES (?, ?, ?, 'teste', 'FOLGA')", equipe,
                em(Reservas.TERCA, 0), em(Reservas.TERCA.plusDays(1), 0));
        negadaPelaRegra(reservarCliente(equipe, as(10, 0)));
        negadaPelaRegra(reservarComoVisitante(mvc, ContaDeTeste.ipNovo(), corpoGuest(corte, equipe, as(10, 0))));

        // Quarta: a equipe perde a jornada do dia (só ela; o dono continua das 07h às 20h).
        LocalDate quarta = Reservas.TERCA.plusDays(1);
        jdbc.update("DELETE FROM jornada WHERE barbeiro_id = ? AND dia_semana = 3", equipe);
        negadaPelaRegra(reservarCliente(equipe, DadosDeTeste.em(quarta, 10, 0)));
        negadaPelaRegra(reservarComoVisitante(mvc, ContaDeTeste.ipNovo(),
                corpoGuest(corte, equipe, DadosDeTeste.em(quarta, 10, 0))));
        assertThat(reservasDaEquipe()).isZero();

        // Com o dia do dono cheio, os mesmos pedidos voltam a dar FORA_DO_EXPEDIENTE (a agenda da equipe só conta depois).
        diaCheioDoDono(Reservas.TERCA);
        diaCheioDoDono(quarta);
        reservarCliente(equipe, as(10, 0)).andExpect(jsonPath("$.code").value("FORA_DO_EXPEDIENTE"));
        reservarComoVisitante(mvc, ContaDeTeste.ipNovo(), corpoGuest(corte, equipe, DadosDeTeste.em(quarta, 10, 0)))
                .andExpect(jsonPath("$.code").value("FORA_DO_EXPEDIENTE"));
    }

    @Test
    @DisplayName("A251: barbeiroId ausente na reserva pública é 400 VALIDACAO_INVALIDA: não há reserva sem barbeiro que escape da regra")
    void semBarbeiroNaoEscapa() throws Exception {
        reservar(mvc, Reservas.clienteLogado(mvc), """
                { "servicoId": "%s", "inicio": "%s" }
                """.formatted(corte, as(10, 0)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDACAO_INVALIDA"));
    }

    // ---- A32: a reserva manual fica fora da regra (escolha 5) -------------------------------------------------------

    @Test
    @DisplayName("A256: POST /admin/agendamentos com a equipe e o dono livre → 201; a grade do dia mostra 10:00 LIVRE na coluna da equipe")
    void reservaManualNaoSofreARegra() throws Exception {
        String token = emissor.emitir(contaDoDono, List.of("ADMIN", "BARBEIRO"), 0, false).valor();
        String grade = mvc.perform(get("/admin/agenda/dia").param("data", Reservas.TERCA.toString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat((List<String>) JsonPath.read(grade,
                "$.colunas[?(@.barbeiroId == '" + equipe + "')].horarios[?(@.inicio == '10:00')].situacao"))
                .containsExactly("LIVRE");

        mvc.perform(post("/admin/agendamentos").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "servicoId": "%s", "barbeiroId": "%s", "inicio": "%s", "nomeCliente": "Cliente Balcao" }
                                """.formatted(corte, equipe, as(10, 0))))
                .andExpect(status().isCreated());
        assertThat(reservasDaEquipe()).isOne();
    }

    // ---- A33: o próximo horário do dono -----------------------------------------------------------------------------

    @Test
    @DisplayName("A257: dia do dono completo → proximoHorarioDoDono é o primeiro início livre dele no dia seguinte com horário (pula a quarta de férias); com o horizonte acabando no dia, nulo")
    void proximoHorarioDoDono() throws Exception {
        diaCheioDoDono(Reservas.TERCA);
        disponibilidade(Reservas.TERCA, null, corte)
                .andExpect(jsonPath("$.proximoHorarioDoDono").value("2026-12-02T07:00:00-03:00"));

        // Quarta de férias e a quinta ocupada, menos das 15h às 16h: para 1 h o próximo é quinta 15h.
        LocalDate quarta = Reservas.TERCA.plusDays(1);
        LocalDate quinta = quarta.plusDays(1);
        folgaDoDono(quarta, quarta, "FERIAS");
        ocupar(dono, em(quinta, 7), em(quinta, 12), "CONFIRMADO");
        ocupar(dono, em(quinta, 13), em(quinta, 15), "CONFIRMADO");
        ocupar(dono, em(quinta, 16), em(quinta, 20), "CONFIRMADO");
        disponibilidade(Reservas.TERCA, null, corte)
                .andExpect(jsonPath("$.proximoHorarioDoDono").value("2026-12-03T15:00:00-03:00"));
        // Para 2 h a quinta não serve (só 15h-16h está livre): o próximo é sexta 07h.
        disponibilidade(Reservas.TERCA, null, corte, barba)
                .andExpect(jsonPath("$.proximoHorarioDoDono").value("2026-12-04T07:00:00-03:00"));

        // Horizonte até 01/12 (14 dias a partir de 17/11): não há próximo horário dentro dele.
        jdbc.update("UPDATE configuracao_agenda SET horizonte_dias = 14 WHERE id = 1");
        disponibilidade(Reservas.TERCA, null, corte)
                .andExpect(jsonPath("$.equipeLiberada").value(true))
                .andExpect(jsonPath("$.proximoHorarioDoDono").doesNotExist());
    }

    @Test
    @DisplayName("A258: sem dono ativo (a conta ADMIN desativada ou o barbeiro dele desligado), a equipe está liberada e o log avisa, sem dado pessoal")
    void semDonoAtivoAEquipeEstaLiberada(CapturedOutput saida) throws Exception {
        jdbc.update("UPDATE barbeiro SET ativo = false WHERE id = ?", dono);
        disponibilidade(Reservas.TERCA, null, corte)
                .andExpect(jsonPath("$.equipeLiberada").value(true))
                .andExpect(jsonPath("$.proximoHorarioDoDono").doesNotExist())
                .andExpect(jsonPath("$.barbeiros[0].dono").value(false));
        reservarCliente(equipe, as(10, 0)).andExpect(status().isCreated());

        jdbc.update("UPDATE barbeiro SET ativo = true WHERE id = ?", dono);
        jdbc.update("UPDATE usuario SET ativo = false WHERE id = ?", contaDoDono);
        disponibilidade(Reservas.TERCA, null, corte).andExpect(jsonPath("$.equipeLiberada").value(true));

        String aviso = "Regra da equipe ligada sem dono ativo";
        assertThat(saida.getAll()).contains(aviso).doesNotContain(contaDoDono.toString()).doesNotContain(dono.toString());
    }

    @Test
    @DisplayName("A259: com dois donos, um dia cheio e o outro livre mantém a equipe fechada; os dois cheios liberam, e o próximo é o dia seguinte às 07:00")
    void doisDonos() throws Exception {
        UUID contaDoOutro = conta("ADMIN", "BARBEIRO");
        UUID outro = DadosDeTeste.barbeiro(jdbc, true);
        jdbc.update("UPDATE barbeiro SET usuario_id = ? WHERE id = ?", contaDoOutro, outro);
        diaCheioDoDono(Reservas.TERCA);

        String fechada = corpoDaDisponibilidade(Reservas.TERCA, null, corte);
        assertThat((Boolean) JsonPath.read(fechada, "$.equipeLiberada")).isFalse();
        assertThat((List<String>) JsonPath.read(fechada, "$.barbeiros[*].barbeiroId"))
                .containsExactlyInAnyOrder(dono.toString(), outro.toString());
        negadaPelaRegra(reservarCliente(equipe, as(10, 0)));

        diaCheio(outro, Reservas.TERCA);
        disponibilidade(Reservas.TERCA, null, corte)
                .andExpect(jsonPath("$.equipeLiberada").value(true))
                .andExpect(jsonPath("$.proximoHorarioDoDono").value("2026-12-02T07:00:00-03:00"))
                .andExpect(jsonPath("$.barbeiros[*].barbeiroId").value(org.hamcrest.Matchers.hasItem(equipe.toString())));
    }

    @Test
    @DisplayName("A260: cancelada, expirada, concluída, falta e pagamento vencido não enchem o dia; um único 19:00 livre mantém a equipe fechada, e fechá-lo libera")
    void oQueNaoEncheODia() throws Exception {
        for (String status : List.of("CANCELADO", "EXPIRADO", "CONCLUIDO", "NAO_COMPARECEU", "AGUARDANDO_PAGAMENTO")) {
            cobrirExpediente(dono, Reservas.TERCA, status);
            disponibilidade(Reservas.TERCA, null, corte).andExpect(jsonPath("$.equipeLiberada").value(false));
            limparReservas(dono);
        }

        for (int hora : new int[] {7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18}) {
            ocupar(dono, em(Reservas.TERCA, hora), em(Reservas.TERCA, hora + 1), "CONFIRMADO");
        }
        String corpo = corpoDaDisponibilidade(Reservas.TERCA, null, corte);
        assertThat((Boolean) JsonPath.read(corpo, "$.equipeLiberada")).isFalse();
        assertThat((List<String>) JsonPath.read(corpo, "$.barbeiros[0].horarios"))
                .containsExactly("2026-12-01T19:00:00-03:00");
        negadaPelaRegra(reservarCliente(equipe, as(10, 0)));

        ocupar(dono, em(Reservas.TERCA, 19), em(Reservas.TERCA, 20), "CONFIRMADO");
        disponibilidade(Reservas.TERCA, null, corte).andExpect(jsonPath("$.equipeLiberada").value(true));
    }

    @Test
    @DisplayName("A261: às 18:30 o 19:00 do dono ainda fecha o dia; às 19:00 o dia de hoje abre e a quarta, com o dono livre, continua fechada")
    void oQueJaPassouNesteDia() throws Exception {
        relogio.definir(DadosDeTeste.em(Reservas.TERCA, 18, 30).toInstant());
        String as1830 = corpoDaDisponibilidade(Reservas.TERCA, null, corte);
        assertThat((Boolean) JsonPath.read(as1830, "$.equipeLiberada")).isFalse();
        assertThat((List<String>) JsonPath.read(as1830, "$.barbeiros[0].horarios"))
                .containsExactly("2026-12-01T19:00:00-03:00");
        negadaPelaRegra(reservarCliente(equipe, as(19, 0)));

        relogio.definir(DadosDeTeste.em(Reservas.TERCA, 19, 0).toInstant());
        disponibilidade(Reservas.TERCA, null, corte)
                .andExpect(jsonPath("$.equipeLiberada").value(true))
                .andExpect(jsonPath("$.proximoHorarioDoDono").value("2026-12-02T07:00:00-03:00"));
        LocalDate quarta = Reservas.TERCA.plusDays(1);
        disponibilidade(quarta, null, corte).andExpect(jsonPath("$.equipeLiberada").value(false));
        negadaPelaRegra(reservarCliente(equipe, DadosDeTeste.em(quarta, 10, 0)));
        reservarCliente(equipe, as(10, 0)).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ANTECEDENCIA_INSUFICIENTE"));
    }

    @Test
    @DisplayName("A262: com o dia de hoje cheio para o dono e a equipe livre às 09:00, GET /disponibilidade/proximo devolve o dia seguinte do dono")
    void chipNaoEscolheAEquipe() throws Exception {
        LocalDate hoje = LocalDate.of(2026, 11, 17);
        diaCheioDoDono(hoje);

        String corpo = mvc.perform(get("/disponibilidade/proximo"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andReturn().getResponse().getContentAsString();
        assertThat((String) JsonPath.read(corpo, "$.horario")).isEqualTo("2026-11-18T07:00:00-03:00");
        assertThat((String) JsonPath.read(corpo, "$.barbeiroId")).isEqualTo(dono.toString());
        assertThat(corpo).doesNotContain(equipe.toString());
    }
}
