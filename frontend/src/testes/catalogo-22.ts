// O catálogo de 22 serviços da V22 (Fatia 27, D245), no formato do contrato 1.19.0: ids fixos, preços iniciais, as abas
// (categorias) e a regra de sentido (grupoExclusivo). Só para teste; a API real é a dona desses dados.
type Linha = [numero: number, nome: string, reais: number, categorias: string[], grupo?: "CORTE" | "BARBA"];

const LINHAS: Linha[] = [
  [1, "Corte clássico / social", 45, ["CABELO"], "CORTE"],
  [2, "Degradê / fade / navalhado", 55, ["CABELO"], "CORTE"],
  [3, "Moderno / visagismo", 60, ["CABELO"], "CORTE"],
  [4, "Barba completa / desenhada", 40, ["BARBA"], "BARBA"],
  [5, "Acabamento / sobrancelha", 40, ["CABELO", "BARBA"]],
  [6, "Descoloração / platinado", 80, ["TRATAMENTOS"]],
  [7, "Corte infantil (até 12 anos)", 40, ["CABELO"], "CORTE"],
  [8, "Penteado / finalização", 35, ["CABELO"]],
  [9, "Lavagem e massagem capilar", 30, ["CABELO"]],
  [10, "Barboterapia (toalha quente)", 60, ["BARBA"], "BARBA"],
  [11, "Contorno de barba", 30, ["BARBA"], "BARBA"],
  [12, "Pigmentação de barba", 50, ["BARBA"]],
  [13, "Hidratação de barba", 40, ["BARBA"]],
  [14, "Hidratação capilar", 45, ["TRATAMENTOS"]],
  [15, "Pigmentação de cabelo", 50, ["TRATAMENTOS"]],
  [16, "Luzes / reflexo", 100, ["TRATAMENTOS"]],
  [17, "Selagem / relaxamento", 90, ["TRATAMENTOS"]],
  [18, "Corte na máquina", 40, ["CABELO"], "CORTE"],
  [19, "Corte na tesoura", 60, ["CABELO"], "CORTE"],
  [20, "Cabeça raspada na navalha", 45, ["CABELO"], "CORTE"],
  [21, "Desenho / risco no cabelo", 20, ["CABELO"]],
  [22, "Penteado para evento (noivo, formatura)", 60, ["CABELO"]],
];

export const idDoServico = (n: number) => `6f1c2a8e-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Como a API devolve: por nome, sem a ordem do cardápio (o front é quem ordena). */
export const CATALOGO_22 = [...LINHAS]
  .map(([n, nome, reais, categorias, grupo]) => ({
    id: idDoServico(n),
    nome,
    duracaoMin: 60,
    precoCentavos: reais * 100,
    precoFormatado: `R$ ${reais},00`,
    somaComOutro: true,
    categorias,
    ...(grupo ? { grupoExclusivo: grupo } : {}),
  }))
  .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

/** A ordem do cardápio, por nome (a mesma da spec e do ordem-do-cardapio.ts). */
export const NOMES_NA_ORDEM_DO_CARDAPIO = [
  "Corte clássico / social",
  "Degradê / fade / navalhado",
  "Moderno / visagismo",
  "Corte na tesoura",
  "Corte na máquina",
  "Cabeça raspada na navalha",
  "Corte infantil (até 12 anos)",
  "Desenho / risco no cabelo",
  "Penteado / finalização",
  "Penteado para evento (noivo, formatura)",
  "Lavagem e massagem capilar",
  "Acabamento / sobrancelha",
  "Barba completa / desenhada",
  "Barboterapia (toalha quente)",
  "Contorno de barba",
  "Pigmentação de barba",
  "Hidratação de barba",
  "Hidratação capilar",
  "Pigmentação de cabelo",
  "Luzes / reflexo",
  "Descoloração / platinado",
  "Selagem / relaxamento",
];
