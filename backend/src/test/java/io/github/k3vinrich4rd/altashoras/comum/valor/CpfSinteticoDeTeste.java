package io.github.k3vinrich4rd.altashoras.comum.valor;

/**
 * CPF sintético único dos testes: a base é a sequência óbvia de teste {@code 111222333} e os dois dígitos
 * verificadores são calculados aqui. Não é CPF de ninguém. Nunca use CPF real em teste, fixture ou print.
 */
public final class CpfSinteticoDeTeste {

    private static final String BASE = "111222333";

    /** Só os 11 dígitos. */
    public static final String DIGITOS = comDigitosVerificadores(BASE);

    /** Com máscara: {@code 111.222.333-DV}. */
    public static final String FORMATADO = DIGITOS.substring(0, 3) + "." + DIGITOS.substring(3, 6) + "."
            + DIGITOS.substring(6, 9) + "-" + DIGITOS.substring(9);

    /** A máscara que a API devolve em {@code cpfMascarado}: {@code ***.***.***-DV}. */
    public static final String MASCARADO = "***.***.***-" + DIGITOS.substring(9);

    /** O mesmo CPF com o último dígito verificador trocado: inválido, para os casos de {@code CPF_INVALIDO}. */
    public static final String COM_DIGITO_ERRADO = FORMATADO.substring(0, FORMATADO.length() - 1)
            + ((DIGITOS.charAt(10) - '0' + 1) % 10);

    /** Começo dos dígitos, para conferir que nem um pedaço do CPF aparece. */
    public static final String INICIO = DIGITOS.substring(0, 6);

    private CpfSinteticoDeTeste() {
    }

    private static String comDigitosVerificadores(String base9) {
        int[] d = new int[11];
        for (int i = 0; i < 9; i++) {
            d[i] = base9.charAt(i) - '0';
        }
        for (int pos = 9; pos < 11; pos++) {
            int soma = 0;
            for (int i = 0; i < pos; i++) {
                soma += d[i] * (pos + 1 - i);
            }
            int resto = (soma * 10) % 11;
            d[pos] = resto == 10 ? 0 : resto;
        }
        StringBuilder s = new StringBuilder();
        for (int n : d) {
            s.append(n);
        }
        return s.toString();
    }
}
