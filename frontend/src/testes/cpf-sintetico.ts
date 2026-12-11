// CPF sintético único dos testes (Vitest e E2E): a base é a sequência óbvia de teste 111222333 e os dois
// dígitos verificadores são calculados aqui. Não é CPF de ninguém. Nunca use CPF real em teste, fixture ou print.
const BASE = "111222333";

function comDigitosVerificadores(base9: string): string {
  const d = base9.split("").map(Number);
  for (const peso of [10, 11]) {
    const resto = (d.reduce((total, n, i) => total + n * (peso - i), 0) * 10) % 11;
    d.push(resto === 10 ? 0 : resto);
  }
  return d.join("");
}

/** Só os 11 dígitos. */
export const CPF_SINTETICO_DIGITOS = comDigitosVerificadores(BASE);

/** Com máscara: 111.222.333-DV. */
export const CPF_SINTETICO = `${CPF_SINTETICO_DIGITOS.slice(0, 3)}.${CPF_SINTETICO_DIGITOS.slice(3, 6)}.${CPF_SINTETICO_DIGITOS.slice(6, 9)}-${CPF_SINTETICO_DIGITOS.slice(9)}`;

/** Começo dos dígitos, para conferir que nem um pedaço do CPF aparece. */
export const CPF_SINTETICO_INICIO = CPF_SINTETICO_DIGITOS.slice(0, 6);

/** A máscara que a API devolve em cpfMascarado: ***.***.***-DV. */
export const CPF_SINTETICO_MASCARADO = `***.***.***-${CPF_SINTETICO_DIGITOS.slice(9)}`;
