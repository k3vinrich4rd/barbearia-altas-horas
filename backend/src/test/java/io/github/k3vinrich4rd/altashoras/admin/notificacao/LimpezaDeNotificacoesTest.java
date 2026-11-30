package io.github.k3vinrich4rd.altashoras.admin.notificacao;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.time.Instant;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.PlatformTransactionManager;

/** Teste de UNIDADE (Mockito, sem Docker): a retenção da notificação (LGPD) calcula os limites a partir do instante recebido. */
@ExtendWith(MockitoExtension.class)
class LimpezaDeNotificacoesTest {

    private static final Instant AGORA = Instant.parse("2026-11-26T03:00:00Z");

    @Mock Avisos avisos;
    @Mock Inscricoes inscricoes;
    @Mock PlatformTransactionManager gerenciador;

    @Test
    @DisplayName("EM-9: avisos com 30 dias e inscrições com 90 dias: cada apagamento recebe o limite certo e o total é a soma")
    void limitesESoma() {
        var parametros = new ParametrosDeNotificacao("", "", "", "https://site.exemplo.test", "fcm.googleapis.com", false, 30, 90, 5,
                Duration.ofHours(1));
        var limpeza = new LimpezaDeNotificacoes(avisos, inscricoes, parametros, gerenciador);
        ArgumentCaptor<Instant> limiteDosAvisos = ArgumentCaptor.forClass(Instant.class);
        ArgumentCaptor<Instant> limiteDasInscricoes = ArgumentCaptor.forClass(Instant.class);
        when(avisos.apagarCriadosAntesDe(limiteDosAvisos.capture())).thenReturn(4);
        when(inscricoes.apagarSemUsoDesde(limiteDasInscricoes.capture())).thenReturn(2);

        int total = limpeza.executar(AGORA);

        assertThat(total).isEqualTo(6);
        assertThat(limiteDosAvisos.getValue()).isEqualTo(AGORA.minus(Duration.ofDays(30)));
        assertThat(limiteDasInscricoes.getValue()).isEqualTo(AGORA.minus(Duration.ofDays(90)));
        verify(avisos).apagarCriadosAntesDe(AGORA.minus(Duration.ofDays(30)));
    }
}
