package io.github.k3vinrich4rd.altashoras.conta.sessao;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;

import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import io.github.k3vinrich4rd.altashoras.ContaDeTeste;
import io.github.k3vinrich4rd.altashoras.PostgresTestcontainers;
import io.github.k3vinrich4rd.altashoras.comum.erro.ExcecaoDeLimite;
import io.github.k3vinrich4rd.altashoras.comum.erro.ExcecaoDeNegocio;

/** O BCrypt é lento de propósito: rodando dentro da transação, 3 logins juntos ocupariam o pool inteiro de produção. */
@SpringBootTest
@Import(PostgresTestcontainers.class)
class LoginSemSegurarBancoIT {

    @Autowired
    Sessoes sessoes;

    @MockitoSpyBean
    PasswordEncoder codificador;

    @Test
    @DisplayName("Login confere a senha fora da transação, sem segurar conexão do banco")
    void bcryptForaDaTransacao() {
        AtomicReference<Boolean> emTransacao = new AtomicReference<>();
        doAnswer(chamada -> {
            emTransacao.set(TransactionSynchronizationManager.isActualTransactionActive());
            return chamada.callRealMethod();
        }).when(codificador).matches(any(), any());

        assertThatThrownBy(() -> sessoes.entrar("ninguem@exemplo.test", "SenhaErrada123", ContaDeTeste.ipNovo()))
                .isInstanceOf(ExcecaoDeNegocio.class);

        assertThat(emTransacao.get()).isFalse();
    }

    @Test
    @DisplayName("Falha nossa no login não gasta o limite: depois de 6 falhas, a senha errada ainda dá 401, não 429")
    void falhaNossaNaoGastaOLimite() {
        String ip = ContaDeTeste.ipNovo();
        doThrow(new IllegalStateException("banco fora")).when(codificador).matches(any(), any());
        for (int i = 0; i < 6; i++) {
            assertThatThrownBy(() -> sessoes.entrar("outro@exemplo.test", "SenhaErrada123", ip))
                    .isInstanceOf(IllegalStateException.class);
        }
        doReturn(false).when(codificador).matches(any(), any());

        assertThatThrownBy(() -> sessoes.entrar("outro@exemplo.test", "SenhaErrada123", ip))
                .isInstanceOf(ExcecaoDeNegocio.class).isNotInstanceOf(ExcecaoDeLimite.class);
    }
}
