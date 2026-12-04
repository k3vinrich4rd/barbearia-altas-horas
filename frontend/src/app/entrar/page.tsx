import type { Metadata } from "next";
import { Suspense } from "react";
import { Entrar } from "@/telas/Entrar";
import { EsqueletoDeFormulario } from "@/componentes/EstadoDaConsulta";

export const metadata: Metadata = {
  title: "Entrar",
  description: "Entre na sua conta para ver e acompanhar seus horários na Barbearia Altas Horas.",
  alternates: { canonical: "/entrar" },
};

export default function Pagina() {
  return (
    <Suspense fallback={<EsqueletoDeFormulario />}>
      <Entrar />
    </Suspense>
  );
}
