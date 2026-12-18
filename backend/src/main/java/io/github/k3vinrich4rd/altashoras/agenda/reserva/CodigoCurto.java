package io.github.k3vinrich4rd.altashoras.agenda.reserva;

import java.security.SecureRandom;
import java.util.function.IntSupplier;
import java.util.regex.Pattern;

/**
 * Referência humana da reserva (Fatia 25G-1, D238; telas C09 e D06, {@code K7Q-29M}). Não é segredo: o acesso do
 * visitante continua o {@link TokenGuest}. Alfabeto Crockford, sem as letras que se confundem ao ler em voz alta.
 */
public final class CodigoCurto {

    /** Sem I, L, O e U. O mesmo alfabeto da função {@code gerar_codigo_curto_reserva} (V19). */
    public static final String ALFABETO = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

    public static final Pattern FORMATO = Pattern.compile("^[0-9A-HJKMNP-TV-Z]{3}-[0-9A-HJKMNP-TV-Z]{3}$");

    /** Quantos códigos a criação pode sortear antes de desistir (a unique do banco é quem decide a colisão). */
    public static final int TENTATIVAS = 8;

    private static final SecureRandom ALEATORIO = new SecureRandom();

    private CodigoCurto() {
    }

    public static String gerar() {
        return gerar(() -> ALEATORIO.nextInt());
    }

    /** {@code indice} devolve um inteiro; o resto da divisão pelo tamanho do alfabeto escolhe o caractere. */
    static String gerar(IntSupplier indice) {
        StringBuilder codigo = new StringBuilder(7);
        for (int i = 0; i < 6; i++) {
            if (i == 3) {
                codigo.append('-');
            }
            int posicao = Math.floorMod(indice.getAsInt(), ALFABETO.length());
            codigo.append(ALFABETO.charAt(posicao));
        }
        return codigo.toString();
    }

    public static boolean valido(String codigo) {
        return codigo != null && FORMATO.matcher(codigo).matches();
    }

    /** A tentativa que acabou de falhar ainda cabe no limite de {@link #TENTATIVAS} sorteios. */
    static boolean cabeOutraTentativa(int tentativasFeitas) {
        return tentativasFeitas < TENTATIVAS;
    }
}
