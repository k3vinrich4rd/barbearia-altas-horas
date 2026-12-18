import type { Metadata } from "next";
import { ExigePapel } from "@/telas/AcessoNegado";
import { PainelEquipe } from "@/telas/painel/PainelEquipe";

export const metadata: Metadata = { title: "Equipe" };

// Só ADMIN (25D-2, A91): a API também responde 403 (a guarda do navegador é só conforto).
export default function Pagina() {
  return (
    <ExigePapel papeis={["ADMIN"]}>
      <PainelEquipe />
    </ExigePapel>
  );
}
