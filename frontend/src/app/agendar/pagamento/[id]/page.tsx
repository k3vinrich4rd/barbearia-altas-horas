import type { Metadata } from "next";
import { Suspense } from "react";
import { EsperaDoAgendar } from "@/componentes/EsperaDoAgendar";
import { Pagamento } from "@/telas/Pagamento";

export const metadata: Metadata = { title: "Pagamento" };

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<EsperaDoAgendar />}>
      <Pagamento reservaId={id} />
    </Suspense>
  );
}
