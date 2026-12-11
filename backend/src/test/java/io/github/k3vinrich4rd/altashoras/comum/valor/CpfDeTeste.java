package io.github.k3vinrich4rd.altashoras.comum.valor;

import java.util.List;

/**
 * CPF sintético para teste (Fatia 25, D-6): os 9 primeiros dígitos são uma sequência óbvia de teste e os 2 verificadores
 * são calculados aqui, então a classe {@link Cpf} aceita o número. Nunca é CPF de alguém de verdade. O {@code toString}
 * não mostra o número, para ele não ir parar no log nem na mensagem de um teste que falhou.
 */
public final class CpfDeTeste {

    private final String digitos;

    private CpfDeTeste(String digitos) {
        this.digitos = digitos;
    }

    /** O CPF com a base de 9 dígitos dada (por exemplo, {@code "111222333"}) e os verificadores calculados. */
    public static CpfDeTeste com(String base) {
        if (!base.matches("\\d{9}")) {
            throw new IllegalArgumentException("a base precisa de 9 dígitos");
        }
        int primeiro = verificador(base, 10);
        int segundo = verificador(base + primeiro, 11);
        return new CpfDeTeste(base + primeiro + segundo);
    }

    private static int verificador(String parcial, int peso) {
        int soma = 0;
        for (int i = 0; i < parcial.length(); i++) {
            soma += (parcial.charAt(i) - '0') * (peso - i);
        }
        int resto = (soma * 10) % 11;
        return resto == 10 ? 0 : resto;
    }

    /** Os 11 dígitos. */
    public String digitos() {
        return digitos;
    }

    /** Com a máscara: 000.000.000-00. */
    public String formatado() {
        return digitos.substring(0, 3) + "." + digitos.substring(3, 6) + "." + digitos.substring(6, 9) + "-"
                + digitos.substring(9);
    }

    /** O mesmo número com o último dígito trocado: o verificador fica errado. */
    public String comDigitoErrado() {
        char ultimo = digitos.charAt(10);
        return digitos.substring(0, 10) + (ultimo == '9' ? '0' : (char) (ultimo + 1));
    }

    /** O que não pode aparecer em lugar nenhum: os 11 dígitos, o formato com máscara e os 9 primeiros dígitos. */
    public List<String> formas() {
        return List.of(digitos, formatado(), digitos.substring(0, 9), formatado().substring(0, 11));
    }

    /** Se o texto tem o CPF em alguma das {@link #formas()}. Serve para asserções que não imprimem o número. */
    public boolean apareceEm(String texto) {
        return texto != null && formas().stream().anyMatch(texto::contains);
    }

    @Override
    public String toString() {
        return "CpfDeTeste[***]";
    }
}
