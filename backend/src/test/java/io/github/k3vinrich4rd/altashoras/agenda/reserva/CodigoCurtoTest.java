package io.github.k3vinrich4rd.altashoras.agenda.reserva;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.SQLException;
import java.util.stream.IntStream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** O formato do código curto e o que conta como colisão (D238). Sem banco. */
class CodigoCurtoTest {

    @Test
    @DisplayName("A216: o código sorteado é XXX-XXX sem I, L, O nem U; K7Q-29M vale e o resto não")
    void formato() {
        assertThat(IntStream.range(0, 200).mapToObj(i -> CodigoCurto.gerar()))
                .allMatch(CodigoCurto::valido)
                .allSatisfy(codigo -> {
                    assertThat(codigo).hasSize(7);
                    assertThat(codigo.charAt(3)).isEqualTo('-');
                    assertThat(codigo).doesNotContain("I", "L", "O", "U");
                });

        assertThat(CodigoCurto.valido("K7Q-29M")).isTrue();
        assertThat(CodigoCurto.valido("k7q-29m")).isFalse();
        assertThat(CodigoCurto.valido("I0O-LU1")).isFalse();
        assertThat(CodigoCurto.valido("K7Q29M")).isFalse();
        assertThat(CodigoCurto.valido("K7-Q29M")).isFalse();
        assertThat(CodigoCurto.valido("K7QQ-29M")).isFalse();
    }

    @Test
    @DisplayName("A220: 23505 em reserva_codigo_curto_uk é colisão de código (até 8 sorteios); o token do visitante e o horário ocupado não são")
    void colisao() {
        SQLException codigo = new SQLException(
                "duplicate key value violates unique constraint \"reserva_codigo_curto_uk\"", "23505");
        assertThat(ReservarHorario.colisaoDeCodigoCurto(new RuntimeException("flush", codigo))).isTrue();

        SQLException token = new SQLException(
                "duplicate key value violates unique constraint \"reserva_guest_token_uk\"", "23505");
        assertThat(ReservarHorario.colisaoDeCodigoCurto(new RuntimeException(token))).isFalse();
        assertThat(ReservarHorario.colisaoDeCodigoCurto(new SQLException("exclude", "23P01"))).isFalse();

        assertThat(IntStream.rangeClosed(1, CodigoCurto.TENTATIVAS - 1))
                .allMatch(CodigoCurto::cabeOutraTentativa);
        assertThat(CodigoCurto.cabeOutraTentativa(CodigoCurto.TENTATIVAS)).isFalse();
        assertThat(CodigoCurto.TENTATIVAS).isEqualTo(8);
    }
}
