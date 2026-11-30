package io.github.k3vinrich4rd.altashoras.admin.notificacao;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.PlatformTransactionManager;

import io.github.k3vinrich4rd.altashoras.admin.notificacao.canal.AvisoParaEnvio;
import io.github.k3vinrich4rd.altashoras.admin.notificacao.canal.DestinoDoAviso.Aparelho;
import io.github.k3vinrich4rd.altashoras.agenda.ReservaConfirmada;
import io.github.k3vinrich4rd.altashoras.agenda.Reservas;
import io.github.k3vinrich4rd.altashoras.agenda.Reservas.DadosDoAviso;
import io.github.k3vinrich4rd.altashoras.conta.Contas;

/**
 * Teste de UNIDADE (Mockito, sem Docker e sem banco) da decisão do {@link AvisaBarbeiroDaReserva}: quando avisar, quando
 * não avisar e quando desistir do push. As integrações reais estão em {@code AvisaBarbeiroDaReservaIT}.
 * O {@code Clock} é fixo; o gerenciador de transações é um mock (o {@code TransactionTemplate} só chama o corpo).
 */
@ExtendWith(MockitoExtension.class)
class AvisaBarbeiroDaReservaTest {

    private static final Instant AGORA = Instant.parse("2026-11-26T12:00:00Z");
    private static final Instant INICIO = Instant.parse("2026-11-27T13:00:00Z"); // 10:00 em São Paulo
    private static final int TENTATIVAS_MAX = 5;

    @Mock Reservas reservas;
    @Mock Contas contas;
    @Mock Avisos avisos;
    @Mock Inscricoes inscricoes;
    @Mock Despachante despachante;
    @Mock PlatformTransactionManager gerenciador;

    private AvisaBarbeiroDaReserva avisador;
    private final UUID reservaId = UUID.randomUUID();
    private final UUID barbeiroId = UUID.randomUUID();
    private final UUID usuarioId = UUID.randomUUID();
    private final UUID avisoId = UUID.randomUUID();
    private final Aparelho aparelho = new Aparelho("https://push.exemplo.test/1", "p256dh", "auth");
    private final ReservaConfirmada evento = new ReservaConfirmada(reservaId, barbeiroId, INICIO);

    @BeforeEach
    void montar() {
        Clock relogio = Clock.fixed(AGORA, ZoneOffset.UTC);
        avisador = new AvisaBarbeiroDaReserva(reservas, contas, avisos, inscricoes, despachante, gerenciador, relogio,
                "America/Sao_Paulo", TENTATIVAS_MAX);
    }

    /** Conta ativa, dados da reserva, aviso ainda não entregue e um aparelho inscrito. */
    private void caminhoAteOEnvio() {
        when(reservas.contaDoBarbeiroAtivo(barbeiroId)).thenReturn(Optional.of(usuarioId));
        when(reservas.paraAviso(reservaId)).thenReturn(Optional.of(new DadosDoAviso("Corte Degradê", INICIO)));
        when(avisos.gravar(usuarioId, reservaId, "Corte Degradê", INICIO, AGORA)).thenReturn(new Avisos.Gravado(avisoId, false));
        when(inscricoes.daConta(usuarioId)).thenReturn(List.of(aparelho));
    }

    @Test
    @DisplayName("EM-1: barbeiro sem conta ativa: não grava aviso, não chama canal e não lança")
    void semContaAtiva() {
        when(reservas.contaDoBarbeiroAtivo(barbeiroId)).thenReturn(Optional.empty());

        assertThatCode(() -> avisador.aoConfirmar(evento)).doesNotThrowAnyException();

        verifyNoInteractions(avisos, inscricoes, despachante);
        verify(reservas, never()).paraAviso(any());
    }

    @Test
    @DisplayName("EM-2: conta ativa mas reserva sem dados para o aviso: nada é gravado nem enviado")
    void reservaSemDados() {
        when(reservas.contaDoBarbeiroAtivo(barbeiroId)).thenReturn(Optional.of(usuarioId));
        when(reservas.paraAviso(reservaId)).thenReturn(Optional.empty());

        avisador.aoConfirmar(evento);

        verifyNoInteractions(avisos, inscricoes, despachante);
    }

    @Test
    @DisplayName("EM-3: aviso já entregue: o mesmo evento de novo não chama os canais (avisa uma vez só)")
    void jaEntregue() {
        when(reservas.contaDoBarbeiroAtivo(barbeiroId)).thenReturn(Optional.of(usuarioId));
        when(reservas.paraAviso(reservaId)).thenReturn(Optional.of(new DadosDoAviso("Corte Degradê", INICIO)));
        when(avisos.gravar(usuarioId, reservaId, "Corte Degradê", INICIO, AGORA)).thenReturn(new Avisos.Gravado(avisoId, true));

        avisador.aoConfirmar(evento);

        verifyNoInteractions(despachante);
        verify(avisos, never()).marcarEntregue(any(), any());
        verify(inscricoes, never()).daConta(any());
    }

    @Test
    @DisplayName("EM-4: envio ok: aviso com serviço, dia e hora e tag da reserva; marca envio ok e entregue com o instante do Clock")
    void entregaComSucesso() {
        caminhoAteOEnvio();
        when(despachante.entregar(any(), any(), any(), any()))
                .thenReturn(new Despachante.Relatorio(List.of(aparelho), List.of(), false));

        avisador.aoConfirmar(evento);

        ArgumentCaptor<AvisoParaEnvio> aviso = ArgumentCaptor.forClass(AvisoParaEnvio.class);
        verify(despachante).entregar(aviso.capture(), eq(usuarioId), eq(List.of(aparelho)), any());
        assertThat(aviso.getValue().texto()).isEqualTo("Novo horário: Corte Degradê, sex 27/11 às 10:00");
        assertThat(aviso.getValue().tag()).isEqualTo(reservaId.toString());
        assertThat(aviso.getValue().texto()).doesNotContain(reservaId.toString());
        verify(inscricoes).marcarEnvioOk(aparelho.endpoint(), AGORA);
        verify(avisos).marcarEntregue(avisoId, AGORA);
        verify(avisos, never()).registrarTentativa(any());
    }

    @Test
    @DisplayName("EM-5: aparelho inválido (inscrição morta): é apagado e não é marcado como envio ok")
    void inscricaoMorta() {
        caminhoAteOEnvio();
        when(despachante.entregar(any(), any(), any(), any()))
                .thenReturn(new Despachante.Relatorio(List.of(), List.of(aparelho), false));

        avisador.aoConfirmar(evento);

        verify(inscricoes).removerMorta(aparelho.endpoint());
        verify(inscricoes, never()).marcarEnvioOk(anyString(), any());
        verify(avisos).marcarEntregue(avisoId, AGORA);
    }

    @Test
    @DisplayName("EM-6: falha passageira abaixo do limite: lança para o outbox reentregar e não marca o aviso como entregue")
    void falhaPassageira() {
        caminhoAteOEnvio();
        when(despachante.entregar(any(), any(), any(), any()))
                .thenReturn(new Despachante.Relatorio(List.of(), List.of(), true));
        when(avisos.registrarTentativa(avisoId)).thenReturn(TENTATIVAS_MAX - 1);

        assertThatThrownBy(() -> avisador.aoConfirmar(evento)).isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("pendente");

        verify(avisos).registrarTentativa(avisoId);
        verify(avisos, never()).marcarEntregue(any(), any());
    }

    @Test
    @DisplayName("EM-7: falha passageira no limite de tentativas: desiste do push sem lançar e marca o aviso como entregue")
    void desisteNoLimite() {
        caminhoAteOEnvio();
        when(despachante.entregar(any(), any(), any(), any()))
                .thenReturn(new Despachante.Relatorio(List.of(), List.of(), true));
        when(avisos.registrarTentativa(avisoId)).thenReturn(TENTATIVAS_MAX);

        assertThatCode(() -> avisador.aoConfirmar(evento)).doesNotThrowAnyException();

        verify(avisos).marcarEntregue(avisoId, AGORA);
    }
}
