// Fatia 25A (D234): base visual do design final de 07/12/2026 — títulos com trecho em itálico, botões, faixas,
// numeração i/ii/iii e a saída das cores e dos desenhos da Fatia 23 que não estão no PDF.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import Home from "@/app/page";
import { ComoMarcar } from "@/componentes/ComoMarcar";
import { FachadaIlustrada } from "@/componentes/FachadaIlustrada";
import { iconeDoServico } from "@/componentes/IconeDeServico";
import { OndeEstamos } from "@/componentes/OndeEstamos";
import * as Ornamentos from "@/componentes/Ornamentos";
import { TITULO_DA_HOME } from "@/conteudo/historia";
import { BARBEIRO, SEIS_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { fixarRelogio, renderizar } from "@/testes/render";
import { Agendar } from "./Agendar";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const raiz = resolve(__dirname, "../..");
const ler = (p: string) => readFileSync(resolve(raiz, p), "utf8");
const css = ler("src/estilos/globais.css");
const layout = ler("src/app/layout.tsx");
/** Corpo da primeira regra cujo seletor é exatamente `seletor`. */
const regra = (seletor: string) => {
  const m = css.match(new RegExp(`\\n${seletor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{([^}]*)\\}`));
  return m ? m[1] : "";
};

function usarApi() {
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(SEIS_SERVICOS)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json([BARBEIRO])),
  );
}

async function home() {
  usarApi();
  const r = renderizar(<Home />);
  await screen.findByText("Descoloração / Platinado (química)");
  return r.container;
}

/** Todos os arquivos .ts, .tsx e .css de src (sem os testes). */
function fontes(dir = resolve(raiz, "src")): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return fontes(p);
    return /\.(tsx?|css)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
}

describe("Fatia 25A: base visual do design final (D234)", () => {
  test("A2: a Playfair 700 vem em normal e itálico pelo próprio domínio, e o h1 tem o trecho “garantido.” em itálico sem mudar o nome", async () => {
    expect(layout).toMatch(/Playfair_Display\(\{[^}]*style: \["normal", "italic"\]/);
    expect(layout).toMatch(/weight: "700"/);
    const pagina = await home();
    const h1 = screen.getByRole("heading", { level: 1, name: TITULO_DA_HOME });
    const em = h1.querySelector("em")!;
    expect(em).not.toBeNull();
    expect(em.textContent).toBe("garantido.");
    expect(pagina.querySelectorAll("h1")).toHaveLength(1);
    // o itálico dos títulos é o da Playfair (a fonte dos títulos), nunca um oblíquo falso de outra família
    const titulos = css.match(/\nh1 em,\s*h2 em,\s*h3 em \{([^}]*)\}/);
    expect(titulos, "regra dos títulos em itálico").not.toBeNull();
    expect(titulos![1]).toMatch(/font-style: italic;/);
    expect(titulos![1]).toMatch(/font-family: var\(--font-display\);/);
  });

  test("A3: botões em caixa normal: principal em acao-fundo e acao-texto, secundário em contorno sem fundo", () => {
    const botao = regra(".botao");
    expect(botao).not.toMatch(/text-transform: uppercase/);
    expect(botao).toMatch(/text-transform: none;/);
    expect(botao).toMatch(/letter-spacing: normal;/);
    expect(botao).toMatch(/background: transparent;/);
    expect(botao).toMatch(/border: var\(--traco-1\) solid var\(--borda-forte\);/);
    const principal = regra(".botao-principal");
    expect(principal).toMatch(/background: var\(--acao-fundo\);/);
    expect(principal).toMatch(/color: var\(--acao-texto\);/);
  });

  test("A4: faixa tracejada no topo e no fim do layout, xadrez só ao fim do herói, todas decorativas e vazias", async () => {
    const faixas = layout.match(/<div className="faixa-tracejada[^"]*" aria-hidden="true" \/>/g) ?? [];
    expect(faixas).toHaveLength(2);
    expect(layout.indexOf("faixa-tracejada")).toBeLessThan(layout.indexOf("<Principal>"));
    expect(layout.lastIndexOf("faixa-tracejada")).toBeGreaterThan(layout.indexOf("<Rodape />"));
    expect(layout).not.toMatch(/className="xadrez"/);
    expect(regra(".faixa-tracejada")).toMatch(/repeating-linear-gradient\(\s*-?\d+deg/);
    const pagina = await home();
    const xadrez = pagina.querySelectorAll(".xadrez");
    expect(xadrez).toHaveLength(1);
    expect(xadrez[0].closest("#inicio")).not.toBeNull();
    expect(xadrez[0]).toHaveAttribute("aria-hidden", "true");
    expect(xadrez[0].textContent).toBe("");
    // o xadrez fecha o herói: é o último filho da seção
    expect(pagina.querySelector("#inicio")!.lastElementChild).toBe(xadrez[0]);
  });

  test("A5: Como marcar numera os jeitos com i., ii. e iii., decorativos, sem entrar no nome dos títulos", () => {
    servidor.use(http.get(`${BFF}/barbeiros`, () => HttpResponse.json([])));
    renderizar(<ComoMarcar />);
    const lista = within(screen.getByRole("region", { name: "Três jeitos de garantir o seu horário" }))
      .getAllByRole("listitem")
      .filter((li) => li.closest("ul.tres-jeitos"));
    expect(lista).toHaveLength(3);
    ["i.", "ii.", "iii."].forEach((n, i) => {
      const numeral = lista[i].querySelector(".numeral-romano")!;
      expect(numeral.textContent).toBe(n);
      expect(numeral).toHaveAttribute("aria-hidden", "true");
      expect(within(lista[i]).getByRole("heading", { level: 3 }).textContent).not.toMatch(/^[iv]+\./);
    });
    const numeral = regra(".numeral-romano");
    expect(numeral).toMatch(/font-family: var\(--font-display\);/);
    expect(numeral).toMatch(/font-style: italic;/);
    expect(numeral).toMatch(/color: var\(--texto-apagado\);/);
  });

  test("A7: o CSS do site não usa os tokens do poste; o tokens.json continua com eles, sem uso", () => {
    for (const arq of fontes())
      if (!arq.endsWith("tokens.css"))
        expect(readFileSync(arq, "utf8"), arq).not.toMatch(
          /--(desenho-destaque|desenho-agenda|vermelho-poste|azul-poste)\b/,
        );
    const tokens = ler("design/tokens.json");
    for (const nome of ["vermelho-poste", "azul-poste", "desenho-destaque", "desenho-agenda"])
      expect(tokens, nome).toContain(`"${nome}"`);
  });

  test("A8: sem poste, cadeira, kit, cantos nem faixa colorida na home; a fachada sem traço azul nem ponto vermelho", async () => {
    const pagina = await home();
    for (const sel of [
      "svg.poste",
      "svg.cadeira",
      "svg.ornamento-kit",
      "svg.canto",
      ".faixa-poste",
      ".encerramento-home",
      ".ornamento-lateral",
      ".moldura",
      ".tinta-destaque",
    ])
      expect(pagina.querySelector(sel), sel).toBeNull();
    // o divisor com tesoura fica (está no PDF), na cor do texto
    expect(pagina.querySelector("svg.ornamento-divisor")).not.toBeNull();
    for (const nome of ["PosteDeBarbeiro", "CadeiraDeBarbeiro", "KitDeBancada", "Cantos"])
      expect(Object.keys(Ornamentos), nome).not.toContain(nome);
    const { container } = renderizar(<FachadaIlustrada />);
    expect(container.querySelector(".traco-azul, .tinta-vermelha")).toBeNull();
    for (const s of [
      ".traco-azul",
      ".tinta-vermelha",
      ".faixa-vermelha",
      ".faixa-azul",
      ".faixa-poste",
      ".poste",
      ".cadeira",
    ])
      expect(css, s).not.toContain(s + " ");
  });
  test("A8: saem os desenhos que o PDF não tem (três jeitos, pino, relógio e o /agendar); ficam os da lista de serviços da home", async () => {
    const pagina = await home();
    // home: um desenho por serviço, pelo nome (A04)
    const linhas = Array.from(pagina.querySelectorAll("#servicos li"));
    expect(linhas).toHaveLength(SEIS_SERVICOS.length);
    for (const linha of linhas) {
      const nome = SEIS_SERVICOS.find((s) => linha.textContent!.includes(s.nome))!.nome;
      const icones = linha.querySelectorAll("svg.icone-desenho");
      expect(icones, nome).toHaveLength(1);
      expect(icones[0].getAttribute("data-icone"), nome).toBe(iconeDoServico(nome));
    }
    expect(pagina.querySelectorAll("#como-marcar svg.icone-desenho")).toHaveLength(0);
    expect(pagina.querySelectorAll("#onde-estamos svg.icone")).toHaveLength(0);
    // Onde estamos sozinho, e o /agendar: nenhum desenho nos cartões nem no sobretítulo
    const onde = renderizar(<OndeEstamos />).container;
    expect(onde.querySelector('svg[data-icone="pino"], svg[data-icone="relogio"]')).toBeNull();
    fixarRelogio();
    usarApi();
    const agenda = renderizar(<Agendar />).container;
    const grupo = (await screen.findAllByRole("radiogroup"))[0];
    await within(grupo).findAllByRole("radio");
    expect(agenda.querySelectorAll("label.opcao svg")).toHaveLength(0);
    expect(screen.getByText("Agenda · Eduardo Candido").querySelector("svg")).toBeNull();
  });
});
