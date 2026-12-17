import type { Metadata } from "next";

export const metadata: Metadata = { title: "Menu do painel" };

// No celular a barra de itens é a própria tela (NavegacaoDoPainel) e o conteúdo fica escondido; no computador a barra lateral
// já está ao lado e esta página só aponta para ela.
export default function Pagina() {
  return (
    <>
      <h1>Menu</h1>
      <p>Escolha uma tela na barra ao lado.</p>
    </>
  );
}
