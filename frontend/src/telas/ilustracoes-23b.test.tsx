// Fatia 23B (D232): a fachada desenhada em "Onde estamos" e os ornamentos de barbearia da home
// (poste, cadeira, divisor, cantos, kit e a faixa do poste).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import Home from "@/app/page";
import { ALT_DA_FACHADA_ILUSTRADA, FachadaIlustrada } from "@/componentes/FachadaIlustrada";
import { OndeEstamos } from "@/componentes/OndeEstamos";
import { CadeiraDeBarbeiro, Cantos, Divisor, KitDeBancada, PosteDeBarbeiro } from "@/componentes/Ornamentos";
import { BARBEIRO, SEIS_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { renderizar } from "@/testes/render";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const raiz = resolve(__dirname, "../..");
const css = readFileSync(resolve(raiz, "src/estilos/globais.css"), "utf8");
/** As regras de CSS dos desenhos da 23B (seletor e corpo). */
const CLASSES_23B =
  /\.(ornamento|tinta-destaque|moldura|canto|coluna-retrato|faixa-(?:poste|vermelha|azul)|encerramento-home|fachada-ilustrada|ilustracao-fachada|poste|cadeira)[^{]*\{[^}]*\}/g;
const regras23b = () => css.match(CLASSES_23B) ?? [];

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

const ORNAMENTOS = {
  poste: <PosteDeBarbeiro />,
  cadeira: <CadeiraDeBarbeiro />,
  divisor: <Divisor />,
  cantos: <Cantos />,
  kit: <KitDeBancada />,
};

describe("Fatia 23B: fachada desenhada e ornamentos (D232)", () => {
  test("A11: poste com as faixas do poste (vermelho e azul) e cadeira ficam em Quem somos, decorativos, estáticos e só a partir de 48rem", async () => {
    const pagina = await home();
    const lateral = pagina.querySelector("#quem-somos .ornamento-lateral")!;
    expect(lateral).toHaveAttribute("aria-hidden", "true");
    const poste = lateral.querySelector("svg.poste")!;
    expect(poste).not.toBeNull();
    expect(lateral.querySelector("svg.cadeira")).not.toBeNull();
    expect(poste.querySelector(".faixa-vermelha")).not.toBeNull();
    expect(poste.querySelector(".faixa-azul")).not.toBeNull();
    expect(poste.querySelector("clipPath")).not.toBeNull();
    expect(poste.innerHTML).not.toMatch(/<animate/);
    // no celular o bloco não existe na tela; aparece só no min-width 48rem
    expect(css).toMatch(/\.ornamento-lateral \{\s*display: none;\s*\}/);
    expect(css).toMatch(/@media \(min-width: 48rem\) \{\s*\.ornamento-lateral \{\s*display: flex;/);
    for (const r of regras23b()) expect(r).not.toMatch(/animation|transition/);
  });

  test("A12: em Onde estamos a fachada é um desenho com role img e o alt descritivo; nenhuma img no lugar e a caixa é preenchida em 4:3", () => {
    servidor.use(http.get(`${BFF}/barbeiros`, () => HttpResponse.json([])));
    const { container } = renderizar(<OndeEstamos />);
    const regiao = within(screen.getByRole("region", { name: "A porta da barbearia." }));
    const desenho = regiao.getByRole("img", { name: ALT_DA_FACHADA_ILUSTRADA });
    expect(desenho.tagName.toLowerCase()).toBe("svg");
    expect(ALT_DA_FACHADA_ILUSTRADA).toMatch(/fachada da Barbearia Altas Horas/);
    expect(ALT_DA_FACHADA_ILUSTRADA).toMatch(/313/);
    expect(ALT_DA_FACHADA_ILUSTRADA).toMatch(/1997/);
    expect(desenho).toHaveAttribute("viewBox", "0 0 480 360");
    expect(desenho.textContent).toContain("313");
    expect(desenho.textContent).toContain("BARBEARIA");
    expect(container.querySelector("#onde-estamos img")).toBeNull();
    const regra = css.match(/\n\.fachada-ilustrada \{[^}]*\}/)![0];
    expect(regra).toMatch(/width: 100%/);
    expect(regra).toMatch(/aspect-ratio: 4 \/ 3/);
  });

  test("A13: cada ornamento pesa até 3 KB, a fachada até 6 KB e todos os svg da home, com gzip, cabem em 6 KB", async () => {
    for (const [nome, el] of Object.entries(ORNAMENTOS))
      expect(Buffer.byteLength(renderToStaticMarkup(el)), nome).toBeLessThanOrEqual(3 * 1024);
    expect(Buffer.byteLength(renderToStaticMarkup(<FachadaIlustrada />))).toBeLessThanOrEqual(6 * 1024);
    const pagina = await home();
    const svgs = [...pagina.querySelectorAll("svg")].map((s) => s.outerHTML).join("");
    expect(gzipSync(svgs, { level: 9 }).length).toBeLessThanOrEqual(6 * 1024);
    for (const s of pagina.querySelectorAll("svg")) expect(s.outerHTML).not.toMatch(/<image|href="http|style=/);
  });

  test("A14: as cores dos desenhos novos vêm só de tokens (sem hex, rgb ou hsl), e o alto contraste troca a faixa por texto e fundo", () => {
    const regras = regras23b();
    expect(regras.length).toBeGreaterThanOrEqual(15);
    for (const r of regras) {
      expect(r).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
      for (const m of r.matchAll(/(?:^|[\s;{])(color|fill|stroke):\s*([^;]+);/g))
        expect(m[2].trim(), r).toMatch(
          /^(var\(--(desenho-destaque|desenho-agenda|texto|texto-suave|borda-forte)\)|currentColor|CanvasText|none)$/,
        );
    }
    const alto = css.match(/:root\[data-contraste="alto"\] \.faixa-poste \{[^}]*\}/)?.[0] ?? "";
    expect(alto).toMatch(/var\(--texto\)/);
    expect(alto).toMatch(/var\(--fundo\)/);
  });

  test("A14: no alto contraste do sistema (forced-colors: active) todos os desenhos usam currentColor", () => {
    const inicio = css.indexOf("@media (forced-colors: active) {");
    expect(inicio).toBeGreaterThan(-1);
    // o bloco vai até a primeira chave que fecha sozinha numa linha
    const bloco = css.slice(inicio, css.indexOf("\n}\n", inicio));
    expect(bloco).toMatch(/:root \{[^}]*--desenho-destaque: currentColor;[^}]*--desenho-agenda: currentColor;/);
    for (const seletor of [
      ".faixa-vermelha",
      ".faixa-azul",
      ".fachada-ilustrada .tinta-vermelha",
      ".fachada-ilustrada .fachada-letra",
    ])
      expect(bloco, seletor).toMatch(new RegExp(`${seletor.replace(/\./g, "\\.")}[^{]*\\{\\s*fill: currentColor;`));
    for (const seletor of [".fachada-ilustrada .traco-suave", ".fachada-ilustrada .traco-azul"])
      expect(bloco, seletor).toMatch(new RegExp(`${seletor.replace(/\./g, "\\.")}[^{]*\\{\\s*stroke: currentColor;`));
    // o <svg> não herda a cor do sistema sozinho (Chromium): a cor dos desenhos é fixada em CanvasText, com mais
    // especificidade que as regras de cada desenho (ver o E2E, que compara a cor computada com CanvasText e Canvas)
    expect(bloco).toMatch(/:root svg\.ornamento,\s*:root svg\.fachada-ilustrada[^{]*\{\s*color: CanvasText;/);
    expect(bloco).toMatch(/:root svg\.ornamento \.tinta-destaque[^{]*\{\s*color: CanvasText;/);
    expect(bloco).toMatch(/\.faixa-poste \{[^}]*CanvasText[^}]*Canvas /);
    // nenhum outro valor de cor no bloco
    expect(bloco).not.toMatch(/var\(--(texto|fundo|borda)|#[0-9a-f]{3,8}\b/i);
  });

  test("A15: textura só na faixa do poste: o único gradiente dos desenhos novos fica num bloco vazio, sem texto; ornamentos não recebem clique", async () => {
    // o único gradiente dos desenhos novos é a faixa (e as versões dela no alto contraste e no forced-colors)
    const comGradiente = regras23b().filter((r) => /gradient/.test(r));
    expect(comGradiente).toHaveLength(3);
    for (const r of comGradiente) expect(r).toMatch(/^\.faixa-poste \{/);
    const pagina = await home();
    const faixa = pagina.querySelector(".faixa-poste")!;
    expect(faixa.textContent).toBe("");
    expect(faixa.closest("[aria-hidden='true']")).not.toBeNull();
    expect(css).toMatch(/\.ornamento \{[^}]*pointer-events: none;/);
    // os cantos ficam fora da foto do herói, com deslocamento negativo
    expect(pagina.querySelectorAll("#inicio .moldura > svg.canto")).toHaveLength(2);
    expect(css).toMatch(/\.canto-a \{[^}]*calc\(var\(--space-2\) \* -1\)/);
  });

  test("A16: o que fica abaixo da dobra usa content-visibility auto com tamanho reservado; a fachada tem proporção fixa (CLS 0)", () => {
    for (const seletor of ["\\.encerramento-home", "\\.ornamento-lateral"]) {
      const bloco = css.match(new RegExp(`${seletor} \\{[^}]*content-visibility: auto;[^}]*\\}`))?.[0] ?? "";
      expect(bloco, seletor).toMatch(/contain-intrinsic-block-size: auto /);
    }
    for (const [nome, el] of Object.entries({ ...ORNAMENTOS, fachada: <FachadaIlustrada /> }))
      expect(renderToStaticMarkup(el), nome).toMatch(/viewBox="[\d. ]+"/);
  });

  test("A18: sem foto de cliente: a home só carrega fotos já aprovadas e nenhuma imagem nova entra em docs/assets (de onde sai a cópia de public/assets)", async () => {
    const pagina = await home();
    const fotos = [...pagina.querySelectorAll("img")].map((img) =>
      decodeURIComponent(img.getAttribute("src")!)
        .replace(/^.*\/assets\//, "")
        .replace(/&.*$/, ""),
    );
    for (const foto of fotos)
      expect(foto).toMatch(
        /^(fachada-frente\.webp|eduardo-candido[-a-z]*\.(png|jpg)|trajetoria\/(eduardo-[a-z0-9-]+|salao-reformado)\.jpg)$/,
      );
    // a lista aprovada da Fatia 16 (A20) é a fonte: todo arquivo de imagem precisa estar nela, e a 23B não acrescenta nenhum
    const aprovadas = readFileSync(resolve(raiz, "src/fotos-no-repositorio.test.ts"), "utf8");
    const IMAGEM = /\.(jpe?g|png|webp|avif|gif|heic|svg)$/i;
    const listar = (pasta: string): string[] =>
      readdirSync(pasta).flatMap((nome) => {
        const caminho = join(pasta, nome);
        if (statSync(caminho).isDirectory()) return listar(caminho);
        return IMAGEM.test(nome) ? [caminho] : [];
      });
    // public/assets é cópia gerada de docs/assets (fora do git); a fonte conferida é docs/assets
    for (const pasta of [resolve(raiz, "../docs/assets")]) {
      const arquivos = listar(pasta).map((a) => relative(pasta, a).split("\\").join("/"));
      expect(arquivos.length, pasta).toBe(25);
      for (const a of arquivos) expect(aprovadas, a).toContain(`"${a}"`);
    }
  });
});
