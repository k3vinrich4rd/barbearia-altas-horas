// Lista das telas conferidas com o PDF. Cada item: id (A01...), largura, url, api(pagina), recorte opcional.
import { ligar } from "./api-falsa.mjs";
import { rotasDoPainel } from "./painel-falso.mjs";

/** Caixa (coordenadas da página) que vai do topo de `de` ao fim de `ate`; sem `de`, do topo da página. */
const entre = (de, ate) => async (p) =>
  p.evaluate(
    ([a, b]) => {
      const topo = a ? document.querySelector(a).getBoundingClientRect().top + scrollY : 0;
      const fim = document.querySelector(b).getBoundingClientRect().bottom + scrollY;
      return { x: 0, y: Math.max(0, topo), width: innerWidth, height: fim - Math.max(0, topo) };
    },
    [de, ate],
  );

const visitante = (p) => ligar(p, { sessao: "visitante" });
const home = (id, largura, de, ate) => ({ id, largura, url: "/", api: visitante, recorte: entre(de, ate) });

const SECOES = [
  [null, "#inicio"], // topo: do alto até o fim do herói
  ["#numeros", "#numeros"],
  ["#como-marcar", "#como-marcar"],
  ["#servicos", "#servicos"],
  ["#o-salao", "#o-salao"],
  ["#quem-somos", "#quem-somos"],
  ["#pagamento", "#onde-estamos"],
  ["#sua-vez", "footer"],
];

export const TELAS = [
  ...SECOES.map(([de, ate], i) => home(`A0${i + 1}`, 1440, de, ate)),
  ...SECOES.map(([de, ate], i) => home(`B0${i + 1}`, 390, de, ate)),
];

const admin = (p, extra) => ligar(p, { sessao: "admin", rotas: rotasDoPainel(extra) });
const equipe = (p, extra) => ligar(p, { sessao: "barbeiro", rotas: rotasDoPainel(extra) });
/** Tira só a moldura do painel (a janela do PDF não tem a barra de acessibilidade nem o cabeçalho do site). */
export const PAINEL = [
  { id: "F04", largura: 1440, url: "/painel/pendencias", api: admin },
  {
    id: "F06",
    largura: 1440,
    url: "/painel/equipe",
    api: admin,
    preparar: async (p) => {
      await p.getByRole("button", { name: "Gerar outro convite para Bianca Teste" }).click();
      await p.waitForTimeout(600);
    },
  },
  { id: "F07", largura: 1440, url: "/painel", api: equipe },
];
TELAS.push(...PAINEL);
