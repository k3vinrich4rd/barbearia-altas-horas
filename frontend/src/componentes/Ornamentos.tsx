// Fatia 23B (D232), revista pela Fatia 25A (D234): ornamento de barbearia da home. Decorativo (aria-hidden), sem clique,
// estático, em SVG no código. Do design final só fica o divisor com tesoura, em cinza; poste, cadeira, kit e cantos saíram.
import type { ReactNode } from "react";
import { CAMINHOS } from "./Icone";

function Desenho({ viewBox, classe, children }: { viewBox: string; classe: string; children: ReactNode }) {
  return (
    <svg
      className={`ornamento ${classe}`}
      viewBox={viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

const ESTRELA = "M0-4.5l1.1 2.9 3.2.1-2.5 2 .9 3.1L0 1.8l-2.7 1.8.9-3.1-2.5-2 3.2-.1z";

/** Divisor entre o herói e "Quem somos": dois filetes, duas estrelas e a tesoura no meio, todos em cinza. */
export function Divisor() {
  return (
    <Desenho viewBox="0 0 240 24" classe="ornamento-divisor">
      <path d="M4 12h88M148 12h88" />
      <path d={ESTRELA} transform="translate(100 12)" />
      <path d={ESTRELA} transform="translate(140 12)" />
      <g transform="translate(108 0)">
        {CAMINHOS.tesoura}
      </g>
    </Desenho>
  );
}
