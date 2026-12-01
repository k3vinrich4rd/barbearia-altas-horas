import type { Metadata } from "next";
import { Suspense } from "react";
import { Cadastro } from "@/telas/Cadastro";
import { TEXTOS } from "@/conteudo/textos";

export const metadata: Metadata = {
  title: "Criar conta",
  description: "Crie sua conta na Barbearia Altas Horas para agendar e acompanhar seus horários.",
  alternates: { canonical: "/cadastro" },
};

export default function Pagina() {
  return (
    <Suspense fallback={<p role="status">{TEXTOS.carregando}</p>}>
      <Cadastro />
    </Suspense>
  );
}
