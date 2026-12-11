// Fatia 23A (D232): desenhos de barbearia e de agenda nos serviços, nos três jeitos de marcar e em "Onde estamos".
// Na Fatia 25 (D234) ficaram só os desenhos de serviço da home, na cor do texto; A1, A4, A5 e A6 passaram para ela.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ComoMarcar } from "@/componentes/ComoMarcar";
import { Icone, type NomeDeIcone } from "@/componentes/Icone";
import { ServicosDaHome } from "@/componentes/ListaDeServicos";
import { OndeEstamos } from "@/componentes/OndeEstamos";
import { BARBEIRO, SEIS_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { zerarNavegacao } from "@/testes/navegacao";
import { fixarRelogio, renderizar } from "@/testes/render";
import { Agendar } from "./Agendar";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();
beforeEach(() => zerarNavegacao());
afterEach(() => vi.useRealTimers());

const raiz = resolve(__dirname, "../..");
const DESENHOS: NomeDeIcone[] = [
  "tesoura",
  "navalha",
  "pente",
  "barba",
  "maquina",
  "frasco",
  "agenda",
  "bilhete",
  "pino",
  "relogio",
  "conversa",
];

function api() {
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(SEIS_SERVICOS)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json([{ ...BARBEIRO, whatsapp: "11996941689" }])),
  );
}

async function home() {
  api();
  renderizar(<ServicosDaHome />);
  const bloco = (await screen.findByRole("heading", { name: "Um barbeiro, todos os serviços" })).closest("section")!;
  await within(bloco).findAllByRole("listitem");
  return bloco;
}

async function agendar() {
  fixarRelogio();
  api();
  renderizar(<Agendar />);
  return screen.findByRole("radiogroup");
}

/** Os desenhos da fatia: todo svg com a classe icone-desenho, mais a tesoura do sobretítulo do /agendar. */
const desenhos = (el: ParentNode) => Array.from(el.querySelectorAll<SVGElement>("svg.icone"));

describe("Fatia 23A: desenhos de barbearia (D232)", () => {
  test("A2: os desenhos são decorativos (aria-hidden, sem foco, sem title, desc, role ou alt) e os nomes acessíveis não mudam", async () => {
    const grupo = await agendar();
    for (const s of SEIS_SERVICOS) {
      // o nome do rádio continua o texto do cartão, sem nada vindo do desenho
      const radio = within(grupo).getByRole("radio", { name: new RegExp(s.nome.replace(/[()/]/g, ".")) });
      expect(radio).toBeInTheDocument();
    }
    api();
    const { container } = renderizar(
      <>
        <ComoMarcar />
        <OndeEstamos />
      </>,
    );
    expect(screen.getByRole("heading", { name: "Horário de funcionamento" })).toBeInTheDocument();
    for (const svg of [...desenhos(grupo), ...desenhos(container)]) {
      expect(svg).toHaveAttribute("aria-hidden", "true");
      expect(svg).toHaveAttribute("focusable", "false");
      expect(svg.querySelector("title, desc")).toBeNull();
      expect(svg.hasAttribute("role")).toBe(false);
      expect(svg.hasAttribute("alt")).toBe(false);
    }
    // Fatia 25A (D234): os três jeitos, o pino e o relógio ficaram sem desenho (não estão no PDF)
    expect(desenhos(container)).toHaveLength(0);
    const bloco = await home();
    expect(desenhos(bloco)).toHaveLength(SEIS_SERVICOS.length);
    for (const svg of desenhos(bloco)) {
      expect(svg).toHaveAttribute("aria-hidden", "true");
      expect(svg).toHaveAttribute("focusable", "false");
    }
  });

  test("A3: cada desenho pesa até 3 KB, e os 11 juntos, comprimidos, cabem com folga no orçamento da home (1,5 KB)", () => {
    let todos = "";
    for (const nome of DESENHOS) {
      const svg = renderToStaticMarkup(<Icone nome={nome} tamanho="desenho" />);
      expect(Buffer.byteLength(svg), nome).toBeLessThanOrEqual(3 * 1024);
      todos += svg;
    }
    expect(gzipSync(todos, { level: 9 }).length).toBeLessThanOrEqual(1536);
  });

  test("A10: sem estilo inline, sem animação nem transição nos desenhos, e nenhuma imagem nova (só SVG desenhado no código)", async () => {
    const grupo = await agendar();
    for (const svg of desenhos(grupo)) expect(svg.hasAttribute("style")).toBe(false);
    for (const nome of DESENHOS) {
      const svg = renderToStaticMarkup(<Icone nome={nome} tamanho="desenho" />);
      expect(svg, nome).not.toMatch(/style=|<image|<animate|href=/);
    }
    const css = readFileSync(resolve(raiz, "src/estilos/globais.css"), "utf8");
    for (const r of css.match(/\.(icone-desenho|com-desenho)[^{]*\{[^}]*\}/g) ?? [])
      expect(r).not.toMatch(/animation|transition/);
    // nenhuma foto nova: os componentes desta fatia não usam <img> nem next/image
    for (const arquivo of ["IconeDeServico.tsx", "ComoMarcar.tsx", "Icone.tsx"])
      expect(readFileSync(resolve(raiz, "src/componentes", arquivo), "utf8")).not.toMatch(/next\/image|<img/);
  });
});
