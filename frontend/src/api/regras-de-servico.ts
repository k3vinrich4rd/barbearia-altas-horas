// Fatia 27 (D245): as regras de sentido do catálogo, no front. `categoria` só organiza a tela (abas); `grupoExclusivo`
// (CORTE ou BARBA) é a regra: no máximo UM serviço de cada grupo por horário. O resto soma livremente, até 4 serviços.
import type { components } from "./schema";

type Servico = components["schemas"]["Servico"];

export type Categoria = NonNullable<Servico["categorias"]>[number];
export type AbaDeServico = "TODOS" | Categoria;

export const ABAS_DE_SERVICO: readonly { id: AbaDeServico; rotulo: string }[] = [
  { id: "TODOS", rotulo: "Todos" },
  { id: "CABELO", rotulo: "Cabelo" },
  { id: "BARBA", rotulo: "Barba" },
  { id: "TRATAMENTOS", rotulo: "Tratamentos" },
];

export const CATEGORIAS: readonly Categoria[] = ["CABELO", "BARBA", "TRATAMENTOS"];

/** As categorias do serviço, na ordem; sem nenhuma (resposta antiga ou em cache) vale Cabelo, como o padrão do banco. */
export const categoriasDe = (s: Pick<Servico, "categorias">): Categoria[] =>
  s.categorias && s.categorias.length > 0 ? s.categorias : ["CABELO"];

/** A categoria principal (a primeira): sob ela o serviço aparece na tabela de preços da home. */
export const categoriaPrincipal = (s: Pick<Servico, "categorias">): Categoria => categoriasDe(s)[0];

/** O serviço aparece nesta aba? "Todos" sempre; um serviço em duas categorias aparece nas duas abas e uma vez só em "Todos". */
export const estaNaAba = (s: Pick<Servico, "categorias">, aba: AbaDeServico): boolean =>
  aba === "TODOS" || categoriasDe(s).includes(aba);

const ROTULO: Record<Categoria, string> = { CABELO: "Cabelo", BARBA: "Barba", TRATAMENTOS: "Tratamentos" };
export const rotuloDaCategoria = (c: Categoria): string => ROTULO[c];

export const MOTIVO_DO_GRUPO = {
  CORTE: "Só um corte por horário",
  BARBA: "Só um serviço de barba principal por horário",
} as const;

/**
 * O motivo de `s` ficar desligado por já haver, entre os marcados, outro serviço do mesmo grupo exclusivo. Quem já está
 * marcado nunca é bloqueado (desmarcar sempre vale).
 */
export function motivoDoGrupo(
  s: Pick<Servico, "id" | "grupoExclusivo">,
  marcados: readonly Pick<Servico, "id" | "grupoExclusivo">[],
): string | undefined {
  if (!s.grupoExclusivo || marcados.some((m) => m.id === s.id)) return undefined;
  return marcados.some((m) => m.grupoExclusivo === s.grupoExclusivo) ? MOTIVO_DO_GRUPO[s.grupoExclusivo] : undefined;
}
