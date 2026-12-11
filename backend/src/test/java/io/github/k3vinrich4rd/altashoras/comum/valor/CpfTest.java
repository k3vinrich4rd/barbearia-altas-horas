package io.github.k3vinrich4rd.altashoras.comum.valor;

import static io.github.k3vinrich4rd.altashoras.comum.valor.CpfSinteticoDeTeste.MASCARADO;
import static io.github.k3vinrich4rd.altashoras.comum.valor.CpfSinteticoDeTeste.DIGITOS;
import static io.github.k3vinrich4rd.altashoras.comum.valor.CpfSinteticoDeTeste.FORMATADO;
import static io.github.k3vinrich4rd.altashoras.comum.valor.CpfSinteticoDeTeste.COM_DIGITO_ERRADO;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.github.k3vinrich4rd.altashoras.comum.erro.CodigoErro;
import io.github.k3vinrich4rd.altashoras.comum.erro.ExcecaoDeNegocio;

class CpfTest {

    @Test
    @DisplayName("CPF: tira a máscara, valida os dígitos verificadores e mascara no toString()")
    void validaEMascara() {
        Cpf cpf = Cpf.de(FORMATADO);

        assertThat(cpf.digitos()).isEqualTo(DIGITOS);
        assertThat(cpf.mascarado()).isEqualTo(MASCARADO);
        assertThat(cpf).hasToString(MASCARADO);
        assertThat(Cpf.de("11144477735").digitos()).isEqualTo("11144477735");
    }

    @Test
    @DisplayName("CPF: dígito errado, tamanho errado, vazio e 11 dígitos iguais são CPF_INVALIDO")
    void rejeitaInvalidos() {
        for (String invalido : new String[] {COM_DIGITO_ERRADO, DIGITOS.substring(0, 10), DIGITOS + "55", "", "   ", "111.111.111-11",
                "000.000.000-00", "abc"}) {
            assertThatThrownBy(() -> Cpf.de(invalido)).isInstanceOfSatisfying(ExcecaoDeNegocio.class,
                    erro -> assertThat(erro.codigo()).isEqualTo(CodigoErro.CPF_INVALIDO));
        }
        assertThatThrownBy(() -> Cpf.de(null)).isInstanceOf(ExcecaoDeNegocio.class);
    }
}
