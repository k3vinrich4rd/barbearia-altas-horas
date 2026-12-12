// Ícones de interface do desenho (Estados.dc.html): traço fino, cantos arredondados do próprio desenho, na cor do texto ao lado.
// Decorativos: sempre aria-hidden. O sentido vem do texto escrito ao lado (nunca só do ícone).
import type { ReactNode } from "react";

export const CAMINHOS: Record<string, ReactNode> = {
  alerta: (
    <>
      <path d="M12 3 2 21h20L12 3z" />
      <path d="M12 10v5" />
      <path d="M12 18h.01" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 11v6" />
      <path d="M12 7h.01" />
    </>
  ),
  sucesso: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m7.5 12.5 3 3 6-6.5" />
    </>
  ),
  visto: <path d="m5 12.5 4.5 4.5L19 7" />,
  x: (
    <>
      <path d="M6 6l12 12" />
      <path d="M18 6 6 18" />
    </>
  ),
  relogio: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  lixeira: (
    <>
      <path d="M4 7h16" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M6 7l1 13h10l1-13" />
      <path d="M9 7V4h6v3" />
    </>
  ),
  conversa: <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.8-.9L3 20.5l1.6-4.9A8.4 8.4 0 1 1 21 11.5z" />,
  copiar: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="1" />
      <path d="M5 15V5a1 1 0 0 1 1-1h10" />
    </>
  ),
  voz: (
    <>
      <path d="M4 10v4h4l5 4V6L8 10H4z" />
      <path d="M16.5 9a4 4 0 0 1 0 6" />
    </>
  ),
  // Fatia 23 (D232): desenhos de barbearia, próprios, no mesmo traço. Um por serviço (ver IconeDeServico.tsx),
  // os três jeitos de marcar e o endereço. Decorativos como os outros: o texto ao lado diz tudo.
  tesoura: (
    <>
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="18" r="3" />
      <path d="m8 15.5 11-11.5" />
      <path d="M16 15.5 5 4" />
    </>
  ),
  navalha: (
    <g transform="rotate(-32 12 12)">
      <path d="M9 10h13l-3 3.8H9" />
      <path d="M9 10H4.5a2 2 0 0 0 0 3.8H9" />
      <path d="M9 11.9h.01" />
    </g>
  ),
  pente: (
    <>
      <rect x="3" y="4" width="18" height="6" rx="1.5" />
      <path d="M6 10v9M9.5 10v9M13 10v9M16.5 10v9M20 10v6" />
    </>
  ),
  barba: (
    <>
      <path d="M5 9a7 7 0 0 1 14 0v3c0 4.5-3 8-7 8s-7-3.5-7-8z" />
      <path d="M5 12.5c2 0 3-1.5 4-3.5h6c1 2 2 3.5 4 3.5" />
      <path d="M9.5 15c1-.8 1.7-.8 2.5 0 .8-.8 1.5-.8 2.5 0" />
    </>
  ),
  maquina: (
    <>
      <rect x="5" y="3" width="14" height="4" rx="1" />
      <path d="M8 3v4M12 3v4M16 3v4" />
      <path d="M8 7h8l-1 13a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1z" />
      <path d="M12 11.5v3" />
    </>
  ),
  frasco: (
    <>
      <path d="M10 3h4v4l3.5 5V19a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7L10 7z" />
      <path d="M6.5 14h11" />
      <path d="M12 16.2v.01" />
    </>
  ),
  agenda: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
      <path d="m9 15.5 2 2 4-4" />
    </>
  ),
  bilhete: (
    <>
      <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z" />
      <path d="M14 6v2M14 11v2M14 16v2" />
    </>
  ),
  pino: (
    <>
      <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  // Fatia 25D: ícones do menu do painel (E02, F01), no mesmo traço.
  mais: <path d="M12 5v14M5 12h14" />,
  documento: (
    <>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4M9 12h6M9 16h6" />
    </>
  ),
  sol: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  estrela: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  sino: (
    <>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
      <path d="M10 21h4" />
    </>
  ),
  pessoas: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2A6.5 6.5 0 0 1 21.5 20" />
    </>
  ),
};

export type NomeDeIcone = keyof typeof CAMINHOS;

export function Icone({
  nome,
  tamanho = "pequeno",
}: {
  nome: NomeDeIcone;
  tamanho?: "pequeno" | "medio" | "grande" | "desenho";
}) {
  return (
    <svg
      className={`icone icone-${tamanho}`}
      data-icone={nome}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {CAMINHOS[nome]}
    </svg>
  );
}
