// Cabeçalho das telas do painel do design final (25D-2): o título à esquerda e o contexto (nome ou escopo) à direita.
// O `h1` continua sendo o título; o contexto é só texto de apoio.
import type { ReactNode } from "react";

export function CabecalhoDaTela({ titulo, contexto }: { titulo: ReactNode; contexto?: string }) {
  return (
    <div className="tela-cabecalho">
      <h1>{titulo}</h1>
      {contexto && <p className="tela-contexto">{contexto}</p>}
    </div>
  );
}
