package io.github.k3vinrich4rd.altashoras.conta.cadastro;

import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import io.github.k3vinrich4rd.altashoras.conta.usuario.PerfilResposta;

/**
 * {@code PUT /me} (Fatia 11): autorizar ou retirar a região do perfil. {@code PATCH /me} (D226): trocar o WhatsApp da conta.
 * O id vem do token (claim sub), nunca da rota nem do corpo (R23). As respostas nunca ficam em cache (no-store).
 */
@RestController
class PerfilController {

    private final AtualizarRegiaoDoPerfil regiao;
    private final AtualizarWhatsappDoPerfil whatsapp;

    PerfilController(AtualizarRegiaoDoPerfil regiao, AtualizarWhatsappDoPerfil whatsapp) {
        this.regiao = regiao;
        this.whatsapp = whatsapp;
    }

    @PutMapping("/me")
    ResponseEntity<PerfilResposta> atualizar(@AuthenticationPrincipal Jwt token, @Valid @RequestBody AtualizarPerfilRequest pedido) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(regiao.atualizar(UUID.fromString(token.getSubject()), pedido));
    }

    @PatchMapping("/me")
    ResponseEntity<PerfilResposta> atualizarWhatsapp(@AuthenticationPrincipal Jwt token,
            @Valid @RequestBody AtualizarWhatsappRequest pedido) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(whatsapp.atualizar(UUID.fromString(token.getSubject()), pedido));
    }
}
