import type { Metadata } from "next";
import { Suspense } from "react";
import { Agendar } from "@/telas/Agendar";
import { TEXTOS } from "@/conteudo/textos";

export const metadata: Metadata = {
  title: "Agendar horário",
  description: "Escolha o serviço, o dia e o horário na Barbearia Altas Horas, em Osasco, e pague pelo Pix.",
  alternates: { canonical: "/agendar" },
};

export default function Pagina() {
  return (
    <Suspense fallback={<p role="status">{TEXTOS.carregando}</p>}>
      <Agendar />
    </Suspense>
  );
}
