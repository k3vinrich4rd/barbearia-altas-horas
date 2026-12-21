// Fatia 23 (D232, decisão 3): o desenho de cada serviço sai do NOME do serviço, aqui no front, sem campo novo na API.
// Serviço que não casa com nenhuma regra (um serviço novo, por exemplo) fica com a tesoura até alguém ajustar o mapa.
import { Icone, type NomeDeIcone } from "./Icone";

/** Regras em ordem: a primeira que casar vale. O nome é comparado sem acento e em minúsculas. */
export const MAPA_DE_ICONES: readonly (readonly [RegExp, NomeDeIcone])[] = [
  [/acabamento|sobrancelha|pezinho/, "maquina"],
  [/barba/, "barba"],
  [/classico|social/, "pente"],
  [/degrade|fade|navalh/, "navalha"],
  [/descolor|platin|quimica|pigment|hidrat|selagem|relax|luzes|reflexo/, "frasco"],
];

export const ICONE_PADRAO: NomeDeIcone = "tesoura";

export function normalizar(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function iconeDoServico(nome: string): NomeDeIcone {
  const n = normalizar(nome);
  return MAPA_DE_ICONES.find(([regra]) => regra.test(n))?.[1] ?? ICONE_PADRAO;
}

export function IconeDeServico({ nome }: { nome: string }) {
  return <Icone nome={iconeDoServico(nome)} tamanho="desenho" />;
}
