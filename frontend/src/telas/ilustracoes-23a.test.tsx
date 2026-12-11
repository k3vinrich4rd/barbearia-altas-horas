// Fatia 23A (D232): desenhos de barbearia e de agenda nos serviços, nos três jeitos de marcar e em "Onde estamos".
// Os critérios de cor (A4 e A5) foram substituídos pela Fatia 25 (A7 e A1, D234): os desenhos herdam a cor do texto.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ComoMarcar, ICONES_DOS_JEITOS } from "@/componentes/ComoMarcar";
import { Icone, type NomeDeIcone } from "@/componentes/Icone";
import { ICONE_PADRAO, iconeDoServico } from "@/componentes/IconeDeServico";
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
const ESPERADO: Record<string, NomeDeIcone> = {
  "Corte Clássico / Social": "pente",
  "Corte Degradê / Fade / Navalhado": "navalha",
  "Corte Moderno / Visagismo (Tesoura)": "tesoura",
  "Barba Completa / Desenhada": "barba",
  "Acabamento (Pezinho) / Sobrancelha": "maquina",
  "Descoloração / Platinado (química)": "frasco",
};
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
  test("A1: cada serviço tem 1 desenho pelo nome, na home e no /agendar; um serviço desconhecido fica com a tesoura", async () => {
    // o mapa, direto
    for (const [nome, icone] of Object.entries(ESPERADO)) expect(iconeDoServico(nome), nome).toBe(icone);
    expect(iconeDoServico("Hidratação capilar")).toBe(ICONE_PADRAO);
    expect(ICONE_PADRAO).toBe("tesoura");
    expect(iconeDoServico("CORTE DEGRADE")).toBe("navalha"); // sem acento e em maiúsculas também casa

    // home: um desenho por linha, à esquerda do nome
    const bloco = await home();
    for (const linha of within(bloco).getAllByRole("listitem")) {
      const icones = desenhos(linha);
      expect(icones, linha.textContent!).toHaveLength(1);
      const nome = SEIS_SERVICOS.find((s) => linha.textContent!.includes(s.nome))!.nome;
      expect(icones[0].getAttribute("data-icone"), nome).toBe(ESPERADO[nome]);
      expect(icones[0]).toHaveClass("icone-desenho");
    }
  });

  test("A1: no /agendar, cada cartão de serviço tem o seu desenho, e o sobretítulo ganha a tesoura", async () => {
    const grupo = await agendar();
    const cartoes = Array.from(grupo.querySelectorAll("label.opcao"));
    expect(cartoes).toHaveLength(6);
    for (const cartao of cartoes) {
      const nome = SEIS_SERVICOS.find((s) => cartao.textContent!.includes(s.nome))!.nome;
      const icones = desenhos(cartao);
      expect(icones).toHaveLength(1);
      expect(icones[0].getAttribute("data-icone"), nome).toBe(ESPERADO[nome]);
    }
    const sobretitulo = screen.getByText("Agenda · Eduardo Candido");
    expect(sobretitulo.querySelector("svg")?.getAttribute("data-icone")).toBe("tesoura");
  });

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
    // os três jeitos: agenda, bilhete e conversa, na ordem
    const jeitos = Array.from(container.querySelectorAll(".jeito"));
    expect(jeitos.map((j) => j.querySelector("svg")?.getAttribute("data-icone"))).toEqual([...ICONES_DOS_JEITOS]);
    expect(ICONES_DOS_JEITOS).toEqual(["agenda", "bilhete", "conversa"]);
    const onde = container.querySelector("#onde-estamos")!;
    expect(desenhos(onde).map((s) => s.getAttribute("data-icone"))).toEqual(["pino", "relogio"]);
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
