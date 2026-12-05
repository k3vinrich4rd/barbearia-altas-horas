// Fatia 23B (D232, acréscimo das 9h22): a fachada da barbearia desenhada a partir da foto (porta de vidro, os dois selos do
// logo de 1997, o 313, a grade acima da porta, a parede e a calçada), sem canos e sem pessoas. Substitui a foto em
// "Onde estamos". É imagem de conteúdo: role="img" com o texto alternativo; o desenho por dentro é estático.
export const ALT_DA_FACHADA_ILUSTRADA =
  "Ilustração da fachada da Barbearia Altas Horas: a porta de vidro com os dois selos do logo de 1997, o número 313 na parede, a grade branca acima da porta e a calçada.";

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
      <path d="M0 40h104M0 40v280M376 30h104M376 30v290" className="traco-suave" />
      <rect x="20" y="62" width="60" height="34" className="traco-suave" />
      <path d="M20 70.5h60M20 79.0h60M20 87.5h60" className="traco-suave" />
      <rect x="14" y="160" width="74" height="50" className="traco-suave" />
      <path d="M24.6 160v50M35.1 160v50M45.7 160v50M56.3 160v50M66.9 160v50M77.4 160v50" className="traco-suave" />
      <path
        d="M376 110h104M388 72h92v30h-92zM392 102l10-30M404 102l10-30M416 102l10-30M428 102l10-30M440 102l10-30M452 102l10-30M464 102l10-30"
        className="traco-suave"
      />
      <rect x="398" y="196" width="70" height="124" className="traco-suave" />
      <path
        d="M398 206h70M398 216h70M398 226h70M398 236h70M398 246h70M398 256h70M398 266h70M398 276h70M398 286h70M398 296h70M398 306h70M398 316h70"
        className="traco-suave"
      />
      <path d="M110 14h260M116 14v124M364 14v124" />
      <rect x="150" y="28" width="60" height="26" />
      <path d="M150 34.5h60M150 41.0h60M150 47.5h60" />
      <rect x="270" y="28" width="60" height="26" />
      <path d="M270 34.5h60M270 41.0h60M270 47.5h60" />
      <rect x="160" y="70" width="160" height="50" />
      <path d="M240 70v50" />
      <rect x="104" y="138" width="272" height="12" />
      <rect x="128" y="150" width="224" height="22" />
      <path d="M139.2 150v22M150.4 150v22M161.6 150v22M172.8 150v22M184.0 150v22M195.2 150v22M206.4 150v22M217.6 150v22M228.8 150v22M240.0 150v22M251.2 150v22M262.4 150v22M273.6 150v22M284.8 150v22M296.0 150v22M307.2 150v22M318.4 150v22M329.6 150v22M340.8 150v22" />
      <circle cx="200" cy="180" r="3" className="tinta-vermelha" />
      <circle cx="280" cy="180" r="3" className="tinta-vermelha" />
      <path d="M110 150v162M128 150v162M352 150v162M370 150v162" />
      <path
        d="M110 170h18M110 190h18M110 210h18M110 230h18M110 250h18M110 270h18M110 290h18M110 310h18M352 210h18M352 230h18M352 250h18M352 270h18M352 290h18M352 310h18"
        className="traco-suave"
      />
      <text x="361" y="174" fontSize="12" className="fachada-letra">
        3
      </text>
      <text x="361" y="188" fontSize="12" className="fachada-letra">
        1
      </text>
      <text x="361" y="202" fontSize="12" className="fachada-letra">
        3
      </text>
      <rect x="128" y="186" width="224" height="126" />
      <path d="M240 186v126M232 238v24M248 238v24" />
      <path
        d="M206 220l24-28M214 232l16-18M318 220l24-28M326 232l16-18M136 304l10-12M248 304l10-12"
        className="traco-azul"
      />
      <path
        d="M166 186v8M160 200a6 6 0 0 1 12 0zM214 186v8M208 200a6 6 0 0 1 12 0zM266 186v8M260 200a6 6 0 0 1 12 0zM314 186v8M308 200a6 6 0 0 1 12 0z"
        className="traco-suave"
      />
      <circle cx="184" cy="256" r="30" />
      <circle cx="184" cy="256" r="25" />
      <text x="184" y="241" fontSize="6.5" className="fachada-letra">
        BARBEARIA
      </text>
      <text x="184" y="268" fontSize="30" className="fachada-letra">
        A
      </text>
      <text x="184" y="279" fontSize="6" className="fachada-letra">
        19 ✂ 97
      </text>
      <circle cx="296" cy="256" r="30" />
      <circle cx="296" cy="256" r="25" />
      <text x="296" y="241" fontSize="6.5" className="fachada-letra">
        BARBEARIA
      </text>
      <text x="296" y="268" fontSize="30" className="fachada-letra">
        A
      </text>
      <text x="296" y="279" fontSize="6" className="fachada-letra">
        19 ✂ 97
      </text>
      <rect x="318" y="292" width="28" height="12" />
      <text x="332" y="301" fontSize="8" className="fachada-letra">
        313
      </text>
      <rect x="104" y="312" width="272" height="8" />
      <path d="M0 320h480M0 334h480M40 360l30-26M160 360l14-26M320 360l-14-26M440 360l-30-26" className="traco-suave" />
    </svg>
  );
}
