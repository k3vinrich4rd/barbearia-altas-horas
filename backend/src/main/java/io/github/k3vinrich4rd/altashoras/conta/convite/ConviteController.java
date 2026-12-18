package io.github.k3vinrich4rd.altashoras.conta.convite;

import java.util.UUID;
import java.util.regex.Pattern;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import io.github.k3vinrich4rd.altashoras.comum.erro.ExcecaoDeNegocio;

/**
 * Convite do barbeiro. O {@code POST} aceita (Fatia 10B; o token do cliente é opcional, H32). O {@code GET} só lê o
 * nome e não consome (25G-6, D243). Os dois são públicos, cada um com o próprio limite por IP.
 */
@RestController
class ConviteController {

    private static final Pattern CODIGO = Pattern.compile("^[A-Za-z0-9_-]{43}$");

    private final AceitarConvite aceitarConvite;
    private final ConsultarConvite consultarConvite;

    ConviteController(AceitarConvite aceitarConvite, ConsultarConvite consultarConvite) {
        this.aceitarConvite = aceitarConvite;
        this.consultarConvite = consultarConvite;
    }

    /** A forma sai antes do banco e do limite (D243): o {@code 400} não revela se o código existe e não conta. */
    @GetMapping("/auth/convite")
    ResponseEntity<ConviteConsulta> consultar(@RequestParam(name = "codigo", required = false) String codigo,
            HttpServletRequest request) {
        if (codigo == null || codigo.isBlank()) {
            throw ExcecaoDeNegocio.campoInvalido("codigo", "obrigatório");
        }
        if (!CODIGO.matcher(codigo).matches()) {
            throw ExcecaoDeNegocio.campoInvalido("codigo", "código em formato inválido");
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(consultarConvite.consultar(codigo, request.getRemoteAddr()));
    }

    @PostMapping("/auth/convite")
    ResponseEntity<Void> aceitar(@Valid @RequestBody ConviteAceiteRequest pedido, HttpServletRequest request,
            Authentication autenticacao) {
        UUID contaLogada = autenticacao instanceof JwtAuthenticationToken jwt && jwt.getToken().getSubject() != null
                ? UUID.fromString(jwt.getToken().getSubject()) : null;
        aceitarConvite.aceitar(pedido, request.getRemoteAddr(), contaLogada);
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }
}
