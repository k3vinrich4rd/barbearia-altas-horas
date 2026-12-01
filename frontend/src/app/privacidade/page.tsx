import type { Metadata } from "next";
import { Privacidade } from "@/telas/Privacidade";

export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "Como a Barbearia Altas Horas usa e protege os dados de quem agenda pelo site.",
  alternates: { canonical: "/privacidade" },
};

export default function Pagina() {
  return <Privacidade />;
}
