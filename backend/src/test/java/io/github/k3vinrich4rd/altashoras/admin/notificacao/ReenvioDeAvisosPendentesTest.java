package io.github.k3vinrich4rd.altashoras.admin.notificacao;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;
import java.util.function.Predicate;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.modulith.events.EventPublication;
import org.springframework.modulith.events.IncompleteEventPublications;

import io.github.k3vinrich4rd.altashoras.agenda.ReservaConfirmada;

/** Teste de UNIDADE (Mockito, sem Docker): o filtro que o reenvio entrega ao outbox do Spring Modulith. */
@ExtendWith(MockitoExtension.class)
class ReenvioDeAvisosPendentesTest {

    private static final Instant AGORA = Instant.parse("2026-11-26T12:00:00Z");

    @Mock IncompleteEventPublications incompletas;
    @Captor ArgumentCaptor<Predicate<EventPublication>> filtro;

    private static EventPublication publicacao(Object evento, Instant publicadaEm) {
        EventPublication p = mock(EventPublication.class);
        lenient().when(p.getEvent()).thenReturn(evento);
        // A data só é lida quando o tipo é o certo (o filtro usa &&): por isso lenient.
        lenient().when(p.getPublicationDate()).thenReturn(publicadaEm);
        return p;
    }

    @Test
    @DisplayName("EM-8: só ReservaConfirmada com mais de 2 minutos no outbox é republicada")
    void soConfirmadaAntiga() {
        var reenvio = new ReenvioDeAvisosPendentes(incompletas, Clock.fixed(AGORA, ZoneOffset.UTC));

        reenvio.republicar();

        verify(incompletas).resubmitIncompletePublications(filtro.capture());
        var evento = new ReservaConfirmada(UUID.randomUUID(), UUID.randomUUID(), AGORA);
        assertThat(filtro.getValue().test(publicacao(evento, AGORA.minusSeconds(180)))).as("3 min: republica").isTrue();
        assertThat(filtro.getValue().test(publicacao(evento, AGORA.minusSeconds(60)))).as("1 min: ainda é a primeira entrega").isFalse();
        assertThat(filtro.getValue().test(publicacao("outro evento", AGORA.minusSeconds(600)))).as("outro tipo de evento").isFalse();
    }
}
