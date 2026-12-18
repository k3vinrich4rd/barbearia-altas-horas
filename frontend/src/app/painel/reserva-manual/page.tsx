import type { Metadata } from "next";
import { PainelReservaManual } from "@/telas/painel/PainelReservaManual";

export const metadata: Metadata = { title: "Fechar horário do WhatsApp" };

export default function Pagina() {
  return <PainelReservaManual />;
}
