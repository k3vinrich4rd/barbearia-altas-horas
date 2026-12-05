// Fatia 23A (D232): desenhos de barbearia e de agenda nos serviços, nos três jeitos de marcar e em "Onde estamos".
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

  test("A4: a cor dos desenhos vem só de tokens registrados (vermelho-poste e azul-poste, D232), sem cor solta no CSS", () => {
    const tokens = JSON.parse(readFileSync(resolve(raiz, "design/tokens.json"), "utf8")) as {
      color: { tokens: { name: string; value: string | Record<string, string>; usage: string }[] };
    };
    const porNome = new Map(tokens.color.tokens.map((t) => [t.name, t]));
    expect(porNome.get("vermelho-poste")?.value).toBe("#d13a3a");
    expect(porNome.get("azul-poste")?.value).toBe("#3f74c9");
    for (const nome of ["vermelho-poste", "azul-poste", "desenho-destaque", "desenho-agenda"])
      expect(porNome.get(nome)?.usage, nome).toMatch(/D232/);
    expect(porNome.get("desenho-destaque")?.value).toEqual({ escuro: "{vermelho-poste}", claro: "{vermelho-poste}" });
    expect(porNome.get("desenho-agenda")?.value).toEqual({ escuro: "{azul-poste}", claro: "{azul-poste}" });

    const css = readFileSync(resolve(raiz, "src/estilos/globais.css"), "utf8");
    const regras = css.match(/\.(icone-desenho|com-desenho)[^{]*\{[^}]*\}/g) ?? [];
    expect(regras.length).toBeGreaterThanOrEqual(4);
    for (const r of regras) {
      expect(r).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
      for (const m of r.matchAll(/(?:^|[\s;{])color:\s*([^;]+);/g)) expect(m[1].trim(), r).toMatch(/^var\(--desenho-/);
    }
    // os primitivos só aparecem no tokens.css (gerado) e nos semânticos; nenhum componente usa o hex
    expect(css).not.toMatch(/#d13a3a|#3f74c9/i);
    // alto contraste: os desenhos viram a cor do texto ao lado
    const alto = css.match(/:root\[data-contraste="alto"\]\[data-theme="(escuro|claro)"\] \{[^}]*\}/g) ?? [];
    expect(alto).toHaveLength(2);
    for (const bloco of alto) {
      expect(bloco).toContain("--desenho-destaque: currentColor;");
      expect(bloco).toContain("--desenho-agenda: currentColor;");
    }
  });

  test("A5: vermelho e azul do poste passam de 3:1 (WCAG 1.4.11) contra o fundo e a superfície dos dois temas e contra o cartão marcado", () => {
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const f = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const contraste = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    // fundo e superfície do escuro (preto, cinza-950) e do claro (branco, cinza-100); o cartão marcado é branco ou preto
    const fundos = ["#0a0a0a", "#141414", "#ffffff", "#e6e6e6"];
    for (const cor of ["#d13a3a", "#3f74c9"])
      for (const fundo of fundos) expect(contraste(cor, fundo), `${cor} sobre ${fundo}`).toBeGreaterThanOrEqual(3);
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
