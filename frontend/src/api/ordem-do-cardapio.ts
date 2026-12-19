// A278: a ordem do cardápio (PDF, telas A04 e D01). A API devolve por nome (ORDER BY lower(nome)), o que põe
// "Acabamento" na frente; aqui os 6 serviços oficiais seguem o cardápio, achados pelo ID fixo do seed (o nome o Eduardo pode mudar).
const ID = (n: number) => `6f1c2a8e-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Corte clássico, Barba, Degradê, Acabamento, Moderno, Descoloração (ids do seed V8/V10). */
export const ORDEM_DO_CARDAPIO: readonly string[] = [ID(1), ID(4), ID(2), ID(5), ID(3), ID(6)];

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
