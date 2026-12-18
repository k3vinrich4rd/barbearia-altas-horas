import type { Metadata } from "next";
import { Suspense } from "react";
import { ReservaDados } from "@/telas/ReservaDados";
import { EsperaDoAgendar } from "@/componentes/EsperaDoAgendar";

export const metadata: Metadata = { title: "Seus dados" };

export default function Pagina() {
  return (
    <Suspense fallback={<EsperaDoAgendar />}>
      <ReservaDados />
    </Suspense>
  );
}
