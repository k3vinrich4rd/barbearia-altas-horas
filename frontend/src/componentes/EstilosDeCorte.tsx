// Fatia 23C (D232, acréscimo das 9h22): estilos de corte e barba desenhados como cabeças estilizadas, de frente, SEM
// rosto (nem olhos, nariz ou boca) e sem pessoa real: só o contorno da cabeça, o cabelo e a barba. Decorativos
// (aria-hidden); o nome do estilo é o texto escrito embaixo de cada um. Sem efeito, timer nem observador.
import type { ReactNode } from "react";
import { Desenho, ESTRELA } from "./Ornamentos";

/** Cabeça, orelhas, pescoço e ombros: a base igual para os seis estilos. */
const CABECA = (
  <>
    <path d="M24 46c0-16 7-26 16-26s16 10 16 26c0 16-7 28-16 28s-16-12-16-28z" />
    <path d="M24 46c-4 0-4 8 0 8M56 46c4 0 4 8 0 8" />
    <path d="M32 70v7c-12 3-20 8-22 17M48 70v7c12 3 20 8 22 17" />
  </>
);

export interface EstiloDeCorte {
  id: string;
  /** O texto que identifica o estilo: é ele, e não o desenho, que o leitor de tela lê. */
  nome: string;
  desenho: ReactNode;
}

export const ESTILOS: readonly EstiloDeCorte[] = [
  {
    id: "social",
    nome: "Social",
    desenho: (
      <>
        <path className="tinta-destaque" d="M24 42c0-14 6-22 16-22s16 8 16 22c-5-6-12-10-22-12-3 6-6 9-10 12z" />
        <path className="tinta-destaque" d="M31 26c4 2 8 3 13 4" />
      </>
    ),
  },
  {
    id: "degrade",
    nome: "Degradê",
    desenho: (
      <>
        <path className="tinta-destaque" d="M29 36c0-11 4-16 11-16s11 5 11 16c-7-3-15-3-22 0z" />
        <path className="tinta-destaque" d="M26 40h2M26 45h1M54 40h-2M54 45h-1" />
      </>
    ),
  },
  {
    id: "navalhado",
    nome: "Navalhado",
    desenho: (
      <>
        <path className="tinta-destaque" d="M26 38c0-12 5-18 14-18s14 6 14 18c-9-4-19-4-28 0z" />
        <path className="tinta-destaque" d="M32 24l-3 10M38 22l-4 12M44 22l-2 12M50 26l-2 8" />
      </>
    ),
  },
  {
    id: "moderno",
    nome: "Moderno",
    desenho: (
      <>
        <path className="tinta-destaque" d="M25 40l2-10 4 5 3-13 4 10 4-12 3 11 4-6 3 10c-9-6-19-6-30 0z" />
      </>
    ),
  },
  {
    id: "barba",
    nome: "Barba completa",
    desenho: (
      <>
        <path className="tinta-destaque" d="M24 50c1 14 8 24 16 24s15-10 16-24c-4 6-9 9-16 9s-12-3-16-9z" />
        <path className="tinta-destaque" d="M32 52c5-3 11-3 16 0" />
        <path d="M26 40c0-12 5-18 14-18s14 6 14 18" />
      </>
    ),
  },
  {
    id: "platinado",
    nome: "Platinado",
    desenho: (
      <>
        <path d="M24 42c0-14 6-22 16-22s16 8 16 22c-5-5-11-8-16-8s-11 3-16 8z" />
        <path className="tinta-destaque" d={ESTRELA} transform="translate(60 22) scale(1.6)" />
        <path className="tinta-destaque" d={ESTRELA} transform="translate(18 28)" />
      </>
    ),
  },
];

export function EstiloDesenhado({ estilo }: { estilo: EstiloDeCorte }) {
  return (
    <Desenho nome={`estilo-${estilo.id}`} viewBox="0 0 80 96" classe="estilo-desenho">
      {CABECA}
      {estilo.desenho}
    </Desenho>
  );
}

/** Os seis estilos da casa, em desenho: o nome fica escrito embaixo, e o desenho só enfeita. */
export function EstilosDeCorte() {
  return (
    <div className="estilos-da-casa">
      <h3 id="t-estilos">Estilos da casa</h3>
      <div role="group" aria-labelledby="t-estilos" className="estilos-lista">
        {ESTILOS.map((e) => (
          <figure key={e.id} className="estilo-item">
            <EstiloDesenhado estilo={e} />
            <figcaption>{e.nome}</figcaption>
          </figure>
        ))}
      </div>
      <p className="nota">Desenhos para ilustrar. Na hora de agendar você escolhe o serviço pelo nome.</p>
    </div>
  );
}
