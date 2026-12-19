"use client";
// Fatia 25 (fidelidade do painel, A208): o painel tem o próprio chrome (barra lateral no computador, topo e Menu no celular),
// como nas telas E01 a E13 e F01 a F07 do PDF. O cabeçalho e o rodapé do site, e a barra fixa "Agendar", não aparecem nas
// rotas /painel/*: só a barra de acessibilidade, que fica em toda página.
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export const ehRotaDoPainel = (caminho: string) => /^\/painel(\/|$)/.test(caminho);

export function SoForaDoPainel({ children }: { children: ReactNode }) {
  return ehRotaDoPainel(usePathname()) ? null : <>{children}</>;
}

/** Fidelidade (C e D): o agendamento, a confirmação e Meus agendamentos têm o chrome do app no celular (barra própria, sem o cabeçalho do site). */
export const ehRotaDoFluxo = (caminho: string) => /^\/(agendar|reserva|meus-agendamentos)(\/|$)/.test(caminho);

/** O <main> do site; nas rotas /painel ele já nasce sem a medida de leitura e sem respiro (o painel ocupa a janela), para a tela não mudar de largura quando o painel monta (CLS). */
export function Principal({ children }: { children: ReactNode }) {
  const caminho = usePathname();
  return (
    <main id="conteudo" data-painel={ehRotaDoPainel(caminho) || undefined} data-fluxo={ehRotaDoFluxo(caminho) || undefined}>
      {children}
    </main>
  );
}
