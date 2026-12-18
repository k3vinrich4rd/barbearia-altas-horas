import type { Metadata } from "next";
import { Suspense } from "react";
import { TEXTOS } from "@/conteudo/textos";
import { MinhaAgendaRota } from "@/telas/painel/PainelAgenda";

export const metadata: Metadata = { title: "Minha agenda" };

// 25D-2 (D-25D-14): o BARBEIRO vê a Minha agenda aqui; o ADMIN que abrir este endereço vai para /painel.
export default function Pagina() {
  return (
    <Suspense fallback={<p role="status">{TEXTOS.carregando}</p>}>
      <MinhaAgendaRota />
    </Suspense>
  );
}
