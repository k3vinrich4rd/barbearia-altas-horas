import type { Metadata } from "next";
import type { ReactNode } from "react";
import { MANIFESTO_DO_PAINEL } from "@/conteudo/app";
import { NavegacaoDoPainel } from "@/componentes/NavegacaoDoPainel";
import { NovidadesProvider } from "@/componentes/Novidades";
import { PendenciasProvider } from "@/componentes/PendenciasDoPainel";
import { ExigePapel } from "@/telas/AcessoNegado";

// Quem instala pelo painel abre direto nele (Fatia 19, D223): o manifesto daqui vale no lugar do do cliente.
export const metadata: Metadata = { manifest: MANIFESTO_DO_PAINEL };

export default function PainelLayout({ children }: { children: ReactNode }) {
  return (
    <ExigePapel papeis={["ADMIN", "BARBEIRO"]}>
      <NovidadesProvider>
        <PendenciasProvider>
          <div className="painel">
            <NavegacaoDoPainel />
            <div className="painel-conteudo">{children}</div>
          </div>
        </PendenciasProvider>
      </NovidadesProvider>
    </ExigePapel>
  );
}
