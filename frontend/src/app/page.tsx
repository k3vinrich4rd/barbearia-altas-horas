import { Suspense } from "react";
import { AvisoDaHome } from "@/componentes/AvisoDaHome";
import { ComoMarcar } from "@/componentes/ComoMarcar";
import { ContatoDoEduardo } from "@/componentes/ContatoDoEduardo";
import { ServicosDaHome } from "@/componentes/ListaDeServicos";
import { OndeEstamos } from "@/componentes/OndeEstamos";
import { Divisor } from "@/componentes/Ornamentos";
import { Trajetoria } from "@/componentes/SecoesDaHome";
import { ChamadaFinal, FaixaDePagamento, Heroi, Numeros, OSalao } from "@/componentes/SecoesDoDesignFinal";

// Ordem da home (Fatia 25B, D235; telas A01 a A08 e B01 a B08 do design final de 07/12/2026): herói, números, Como marcar (01),
// Serviços (02), O salão (03), Quem somos (04), faixa de pagamento, Onde estamos (05) e a chamada final.
// Saíram o "Antes de pagar" (FAQ), o alcance por região e a linha do tempo clicável (o PDF não os tem).
export default function Home() {
  return (
    <>
      <Suspense>
        <AvisoDaHome />
      </Suspense>
      <ContatoDoEduardo>
        <Heroi />
        <Numeros />
        <ComoMarcar />
        <ServicosDaHome />
        <OSalao />
        <Divisor />
        <Trajetoria />
        <FaixaDePagamento />
        <OndeEstamos />
        <ChamadaFinal />
      </ContatoDoEduardo>
    </>
  );
}
