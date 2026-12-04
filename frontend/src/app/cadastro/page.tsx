import type { Metadata } from "next";
import { Suspense } from "react";
import { Cadastro } from "@/telas/Cadastro";
import { EsqueletoDeFormulario } from "@/componentes/EstadoDaConsulta";

export const metadata: Metadata = {
  title: "Criar conta",
  description: "Crie sua conta na Barbearia Altas Horas para agendar e acompanhar seus horários.",
  alternates: { canonical: "/cadastro" },
};

export default function Pagina() {
  return (
    <Suspense fallback={<EsqueletoDeFormulario />}>
      <Cadastro />
    </Suspense>
  );
}
