package io.github.k3vinrich4rd.altashoras.conta.convite;

/**
 * Resposta de {@code GET /auth/convite} (1.18.0, D243). Só o nome copiado na emissão. O {@code toString} não o
 * imprime: um log descuidado não leva o nome (R30).
 */
public record ConviteConsulta(String nomeExibicao) {

    @Override
    public String toString() {
        return "ConviteConsulta[nome omitido]";
    }
}
