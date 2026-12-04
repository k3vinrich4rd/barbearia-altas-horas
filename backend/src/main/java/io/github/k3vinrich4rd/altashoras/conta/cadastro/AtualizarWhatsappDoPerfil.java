package io.github.k3vinrich4rd.altashoras.conta.cadastro;

import java.time.Duration;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import io.github.k3vinrich4rd.altashoras.comum.erro.CodigoErro;
import io.github.k3vinrich4rd.altashoras.comum.erro.ExcecaoDeLimite;
import io.github.k3vinrich4rd.altashoras.comum.erro.ExcecaoDeNegocio;
import io.github.k3vinrich4rd.altashoras.comum.valor.Telefone;
import io.github.k3vinrich4rd.altashoras.conta.usuario.PerfilResposta;
import io.github.k3vinrich4rd.altashoras.conta.usuario.Usuario;
import io.github.k3vinrich4rd.altashoras.conta.usuario.UsuarioRepository;
import io.github.k3vinrich4rd.altashoras.plataforma.LimitadorDeTentativas;
import io.github.k3vinrich4rd.altashoras.privacidade.Consentimentos;

/**
 * {@code PATCH /me} (D226): a conta troca o PRÓPRIO WhatsApp. O id vem do token, nunca da rota nem do corpo (R23). O formato é
 * o do cadastro (10 a 13 dígitos depois de sanitizar) e só dígitos são gravados. Limite de {@code app.limites.whatsapp-max}
 * trocas por conta na janela (padrão 10 por hora), pelo mesmo limitador do login e do cadastro: passou, 429 LIMITE_EXCEDIDO.
 * O número nunca vai para o log nem para a auditoria (R30).
 */
@Service
class AtualizarWhatsappDoPerfil {

    private final UsuarioRepository usuarios;
    private final Consentimentos consentimentos;
    private final LimitadorDeTentativas limitador;
    private final int limite;
    private final Duration janela;

    AtualizarWhatsappDoPerfil(UsuarioRepository usuarios, Consentimentos consentimentos, LimitadorDeTentativas limitador,
            @Value("${app.limites.whatsapp-max:10}") int limite,
            @Value("${app.limites.whatsapp-janela:1h}") Duration janela) {
        this.usuarios = usuarios;
        this.consentimentos = consentimentos;
        this.limitador = limitador;
        this.limite = limite;
        this.janela = janela;
    }

    @Transactional
    PerfilResposta atualizar(UUID usuarioId, AtualizarWhatsappRequest pedido) {
        String chave = "whatsapp-perfil|" + usuarioId;
        long bloqueado = limitador.segundosBloqueado(chave, limite, janela);
        if (bloqueado > 0) {
            throw new ExcecaoDeLimite(bloqueado);
        }
        limitador.registrar(chave, janela);

        Usuario usuario = usuarios.findById(usuarioId).orElseThrow(() -> new ExcecaoDeNegocio(CodigoErro.NAO_AUTENTICADO));
        usuario.alterarWhatsapp(Telefone.de(pedido.whatsapp()).digitos());
        usuarios.saveAndFlush(usuario);
        return PerfilResposta.de(usuario, consentimentos.regiaoAutorizada(usuarioId));
    }
}
