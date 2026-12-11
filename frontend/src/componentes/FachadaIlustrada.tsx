// Fatia 23B (D232) e 25B (D237): a fachada da barbearia desenhada só em traço, como no design final (tela A07): duas portas de
// vidro com o logo de 1997, o número 313 na parede, a viga e a grade no alto e o chão. Sem prédio vizinho, sem calçada e sem
// canos. É imagem de conteúdo: role="img" com o texto alternativo; o desenho por dentro é estático.
export const ALT_DA_FACHADA_ILUSTRADA =
  "Desenho em linhas da fachada da Barbearia Altas Horas: duas portas de vidro com o logo de 1997, o número 313 na parede e a grade acima das portas.";

function Selo({ cx }: { cx: number }) {
  return (
    <>
      <circle cx={cx} cy="212" r="32" />
      <circle cx={cx} cy="212" r="27" />
      <text x={cx} y="196" fontSize="5.5" className="fachada-letra">
        BARBEARIA
      </text>
      <text x={cx} y="226" fontSize="32" className="fachada-letra">
        A
      </text>
      <text x={cx} y="237" fontSize="6" className="fachada-letra">
        19 ✂ 97
      </text>
    </>
  );
}

export function FachadaIlustrada() {
  return (
    <svg
      className="fachada-ilustrada"
      viewBox="0 0 480 360"
      role="img"
      aria-label={ALT_DA_FACHADA_ILUSTRADA}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M150 70h180M162 70v10M190 70v10M218 70v10M246 70v10M274 70v10M302 70v10" className="traco-suave" />
      <rect x="140" y="80" width="200" height="10" />
      <rect x="150" y="90" width="180" height="204" />
      <path d="M150 110h180" />
      <rect x="164" y="122" width="72" height="172" />
      <rect x="244" y="122" width="72" height="172" />
      <circle cx="238" cy="214" r="2.5" />
      <circle cx="242" cy="214" r="2.5" />
      <Selo cx={200} />
      <Selo cx={280} />
      <rect x="336" y="150" width="16" height="48" />
      <text x="344" y="166" fontSize="12" className="fachada-letra">
        3
      </text>
      <text x="344" y="180" fontSize="12" className="fachada-letra">
        1
      </text>
      <text x="344" y="194" fontSize="12" className="fachada-letra">
        3
      </text>
      <path d="M136 296h208" />
      <path d="M128 306h224" className="traco-pontilhado" />
    </svg>
  );
}
