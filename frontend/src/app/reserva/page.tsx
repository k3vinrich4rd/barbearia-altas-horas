import type { Metadata } from "next";
import { ConsultaVisitante } from "@/telas/ConsultaVisitante";

export const metadata: Metadata = {
  title: "Consultar reserva",
  description: "Consulte sua reserva na Barbearia Altas Horas pelo número e pelo código que você recebeu.",
  alternates: { canonical: "/reserva" },
};

export default function Pagina() {
  return <ConsultaVisitante />;
}
