// Fidelidade ao PDF (telas C01 a C11, no celular): o agendamento tem a barra do app no alto, com o título à esquerda e o contexto
// à direita ("Agendar · Sem cadastro", "Pagar com Pix · Ter 15 · 10:00"). Os textos saem do CSS (`attr()`), por isso não entram no
// DOM nem repetem o h1 da página para o leitor de tela. Só aparece no celular; no computador o cabeçalho do site faz esse papel.
export function BarraDoApp({ titulo, contexto }: { titulo: string; contexto?: string }) {
  return <div className="barra-app" aria-hidden="true" data-titulo={titulo} data-contexto={contexto} />;
}
