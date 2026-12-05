// Fatia 23B (D232): ornamentos de barbearia da home. Todos decorativos (aria-hidden), sem clique, estáticos (decisão 2),
// em SVG no código: sem requisição nem imagem nova. Cor só por token (vermelho e azul do poste; no alto contraste, a do texto).
import type { ReactNode } from "react";
import { CAMINHOS, type NomeDeIcone } from "./Icone";

/** `nome` vira o data-desenho, só para os testes saberem qual desenho é. */
export function Desenho({
  viewBox,
  classe,
  nome,
  children,
}: {
  viewBox: string;
  classe: string;
  nome?: string;
  children: ReactNode;
}) {
  return (
    <svg
      className={`ornamento ${classe}`}
      viewBox={viewBox}
      data-desenho={nome}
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

export const ESTRELA = "M0-4.5l1.1 2.9 3.2.1-2.5 2 .9 3.1L0 1.8l-2.7 1.8.9-3.1-2.5-2 3.2-.1z";

/** Divisor entre o herói e "Quem somos": dois filetes, duas estrelas e a tesoura no meio, em vermelho. */
export function Divisor() {
  return (
    <Desenho viewBox="0 0 240 24" classe="ornamento-divisor">
      <path d="M4 12h88M148 12h88" />
      <path d={ESTRELA} transform="translate(100 12)" />
      <path d={ESTRELA} transform="translate(140 12)" />
      <g className="tinta-destaque" transform="translate(108 0)">
        {CAMINHOS.tesoura}
      </g>
    </Desenho>
  );
}

/** Cantos de moldura: ficam FORA da foto (nunca sobre a imagem nem sobre texto). */
export function Cantos() {
  const canto = (
    <>
      <path d="M2 38V10a8 8 0 0 1 8-8h28" />
      <path d="M8 38V14a6 6 0 0 1 6-6h24" />
    </>
  );
  return (
    <>
      <Desenho viewBox="0 0 40 40" classe="canto canto-a">
        {canto}
      </Desenho>
      <Desenho viewBox="0 0 40 40" classe="canto canto-b">
        {canto}
      </Desenho>
    </>
  );
}

/** Poste de barbeiro em destaque (decisão 2: estático), com as faixas clássicas nos tons do poste. */
export function PosteDeBarbeiro() {
  return (
    <Desenho viewBox="0 0 64 192" classe="poste">
      <clipPath id="poste-tubo">
        <rect x="20" y="32" width="24" height="124" />
      </clipPath>
      <g clipPath="url(#poste-tubo)" stroke="none">
        <path
          className="faixa-vermelha"
          d="M20 18L44 6v7L20 25zM20 46L44 34v7L20 53zM20 74L44 62v7L20 81zM20 102L44 90v7L20 109zM20 130L44 118v7L20 137zM20 158L44 146v7L20 165z"
        />
        <path
          className="faixa-azul"
          d="M20 32L44 20v7L20 39zM20 60L44 48v7L20 67zM20 88L44 76v7L20 95zM20 116L44 104v7L20 123zM20 144L44 132v7L20 151zM20 172L44 160v7L20 179z"
        />
      </g>
      <circle cx="32" cy="14" r="8" />
      <rect x="16" y="24" width="32" height="8" rx="2" />
      <rect x="20" y="32" width="24" height="124" />
      <rect x="16" y="156" width="32" height="8" rx="2" />
      <rect x="12" y="164" width="40" height="12" rx="2" />
      <path d="M6 184h52" />
    </Desenho>
  );
}

/** Os traços da cadeira de barbeiro, de frente (a cadeira da home e a cadeira vazia dos dias fechados). */
export const TRACOS_DA_CADEIRA = (
  <>
    <rect x="62" y="10" width="36" height="16" rx="6" />
    <path d="M72 26v8M88 26v8M52 34h56a6 6 0 0 1 6 6v46H46V40a6 6 0 0 1 6-6z" />
    <path className="tinta-destaque" d="M70 48v26M80 48v26M90 48v26" />
    <path d="M40 86h80a6 6 0 0 1 6 6v10H34V92a6 6 0 0 1 6-6zM26 66h20M114 66h20M30 66v20M130 66v20M74 102v24M86 102v24" />
    <rect x="50" y="126" width="60" height="8" rx="3" />
    <path d="M60 134l-6 16M100 134l6 16M40 150h80" />
  </>
);

/** Cadeira de barbeiro, de frente, no traço suave. */
export function CadeiraDeBarbeiro() {
  return (
    <Desenho viewBox="0 0 160 160" classe="cadeira">
      {TRACOS_DA_CADEIRA}
    </Desenho>
  );
}

const FERRAMENTAS: NomeDeIcone[] = ["navalha", "pente", "tesoura", "barba", "maquina"];

/** Kit de bancada antes do rodapé: as cinco ferramentas, com estrelas vermelhas entre elas. */
export function KitDeBancada() {
  return (
    <Desenho viewBox="0 0 348 48" classe="ornamento-kit">
      {FERRAMENTAS.map((nome, i) => (
        <g key={nome} transform={`translate(${6 + i * 72} 0) scale(2)`} strokeWidth="0.75">
          {CAMINHOS[nome]}
        </g>
      ))}
      {[66, 138, 210, 282].map((x) => (
        <path key={x} className="tinta-destaque" d={ESTRELA} transform={`translate(${x} 24)`} strokeWidth="1" />
      ))}
    </Desenho>
  );
}
