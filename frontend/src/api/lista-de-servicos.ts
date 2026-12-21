// Fatia 25E (D-25E-6) e 25C-2: a lista de serviços da reserva vai na URL (`servicoIds=a,b`; `servicoId` é o primeiro). A tela de
// escolha e a de dados leem por aqui; a de dados manda `servicoIds` no corpo da reserva quando são dois a quatro.

/** Contrato 1.19.0 (D245): de 1 a 4 serviços diferentes (4 horas seguidas), com no máximo um corte e uma barba principal. */
export const MAXIMO_DE_SERVICOS = 4;

/** "a,b" (o valor de `servicoIds`) vira ["a", "b"]: sem vazios, sem repetidos, no máximo 4. Lista com menos de 2 serviços não conta. */
export function listaDeIds(bruto: string): string[] {
  const ids = [
    ...new Set(
      bruto
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ].slice(0, MAXIMO_DE_SERVICOS);
  return ids.length >= 2 ? ids : [];
}

/** O `servicoIds` de uma busca de URL ("?servicoIds=a,b&…"). */
export const servicosDaUrl = (busca: string) => listaDeIds(new URLSearchParams(busca).get("servicoIds") ?? "");
