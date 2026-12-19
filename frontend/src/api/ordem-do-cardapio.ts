// A278: a ordem do cardápio (PDF, telas A04 e D01). A API devolve por nome (ORDER BY lower(nome)), o que põe
// "Acabamento" na frente; aqui os 22 serviços oficiais seguem o cardápio, achados pelo ID fixo do seed (o nome o Eduardo pode mudar).
const ID = (n: number) => `6f1c2a8e-0000-4000-8000-${String(n).padStart(12, "0")}`;

/**
 * A ordem do cardápio (V22, D245), por categoria. Cabelo: corte clássico, degradê, moderno, tesoura, máquina,
 * cabeça raspada, infantil, desenho, penteado, penteado para evento, lavagem e acabamento / sobrancelha (também em Barba).
 * Barba: completa, barboterapia, contorno, pigmentação, hidratação. Tratamentos: hidratação capilar, pigmentação de cabelo,
 * luzes, descoloração, selagem (ids do seed V8, V10 e V22).
 */
export const ORDEM_DO_CARDAPIO: readonly string[] = [
  ...[1, 2, 3, 19, 18, 20, 7, 21, 8, 22, 9, 5], // cabelo (o acabamento / sobrancelha também aparece em barba)
  ...[4, 10, 11, 12, 13], // barba
  ...[14, 15, 16, 6, 17], // tratamentos
].map(ID);

/** Os oficiais na ordem do cardápio; os criados pelo painel vêm depois, em ordem alfabética (sem acento nem maiúscula). Não muta a entrada. */
export function ordenarComoOCardapio<T extends { id: string; nome: string }>(servicos: readonly T[]): T[] {
  const posicao = (s: T) => {
    const i = ORDEM_DO_CARDAPIO.indexOf(s.id);
    return i === -1 ? ORDEM_DO_CARDAPIO.length : i;
  };
  return [...servicos].sort(
    (a, b) => posicao(a) - posicao(b) || a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }),
  );
}
