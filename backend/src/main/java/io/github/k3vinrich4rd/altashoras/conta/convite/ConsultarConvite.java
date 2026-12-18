package io.github.k3vinrich4rd.altashoras.conta.convite;

import java.time.Clock;
import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import io.github.k3vinrich4rd.altashoras.comum.erro.CodigoErro;
import io.github.k3vinrich4rd.altashoras.comum.erro.ExcecaoDeLimite;
import io.github.k3vinrich4rd.altashoras.comum.erro.ExcecaoDeNegocio;
import io.github.k3vinrich4rd.altashoras.plataforma.LimitadorDeTentativas;

/**
 * Ler o nome do convite sem consumi-lo (Fatia 25G-6, D243). A forma do código já foi conferida, sem banco e sem contar.
 * Aqui vêm o limite por IP (chave à parte da do aceite) e só então a busca pelo SHA-256. Não há {@code UPDATE}, não soma
 * tentativa e não publica evento. Inexistente, vencido, usado ou revogado é o mesmo {@code 422 CONVITE_INVALIDO}.
 */
@Service
class ConsultarConvite {

    /** Não é a chave do POST ({@code convite|}). Ler não gasta o limite de aceitar, nem o contrário. */
    static final String PREFIXO = "convite-leitura|";

    private final ConvitesDeConta convites;
    private final LimitadorDeTentativas limitador;
    private final Clock clock;
    private final int limite;
    private final Duration janela;

    ConsultarConvite(ConvitesDeConta convites, LimitadorDeTentativas limitador, Clock clock,
            @Value("${app.limites.convite-max:10}") int limite,
            @Value("${app.limites.convite-janela:1h}") Duration janela) {
        this.convites = convites;
        this.limitador = limitador;
        this.clock = clock;
        this.limite = limite;
        this.janela = janela;
    }

    /** {@code codigo} já está no formato de 43 caracteres. O nome que volta é a cópia da emissão, não o do cadastro de agora. */
    ConviteConsulta consultar(String codigo, String ip) {
        String chave = PREFIXO + ip;
        long bloqueado = limitador.segundosBloqueado(chave, limite, janela);
        if (bloqueado > 0) {
            throw new ExcecaoDeLimite(bloqueado);
        }
        limitador.registrar(chave, janela);
        String nome = convites.nomeSeAindaVale(CodigoDeConvite.hash(codigo), clock.instant())
                .orElseThrow(() -> new ExcecaoDeNegocio(CodigoErro.CONVITE_INVALIDO));
        return new ConviteConsulta(nome);
    }
}
