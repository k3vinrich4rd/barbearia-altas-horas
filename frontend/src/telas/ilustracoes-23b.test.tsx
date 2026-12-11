// Fatia 23B (D232): a fachada desenhada em "Onde estamos" e o divisor com tesoura. Poste, cadeira, kit, cantos e a faixa
// do poste saíram na Fatia 25A (D234); os critérios A11, A14, A15 e A16 passaram para a Fatia 25 (A8, A6, A4 e A9).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import Home from "@/app/page";
import { ALT_DA_FACHADA_ILUSTRADA, FachadaIlustrada } from "@/componentes/FachadaIlustrada";
import { OndeEstamos } from "@/componentes/OndeEstamos";
import { Divisor } from "@/componentes/Ornamentos";
import { BARBEIRO, SEIS_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { renderizar } from "@/testes/render";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const raiz = resolve(__dirname, "../..");
const css = readFileSync(resolve(raiz, "src/estilos/globais.css"), "utf8");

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
  divisor: <Divisor />,
};

describe("Fatia 23B: fachada desenhada e divisor (D232)", () => {
  test("A12: em Onde estamos a fachada é um desenho com role img e o alt descritivo; nenhuma img no lugar e a caixa é preenchida em 4:3", () => {
    servidor.use(http.get(`${BFF}/barbeiros`, () => HttpResponse.json([])));
    const { container } = renderizar(<OndeEstamos />);
    const regiao = within(screen.getByRole("region", { name: "Jardim Bonança, Osasco" }));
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

  test("A18: sem foto de cliente: a home só carrega fotos já aprovadas e nenhuma imagem nova entra em docs/assets (de onde sai a cópia de public/assets)", async () => {
    const pagina = await home();
    const fotos = [...pagina.querySelectorAll("img")].map((img) =>
      decodeURIComponent(img.getAttribute("src")!)
        .replace(/^.*\/assets\//, "")
        .replace(/&.*$/, ""),
    );
    for (const foto of fotos)
      expect(foto).toMatch(
        /^(fachada-frente\.webp|fachada-rua-313\.webp|eduardo-candido[-a-z]*\.(png|jpg)|premios\/premio-[a-z-]+-2017\.jpg|trajetoria\/(eduardo-[a-z0-9-]+|salao-reformado)\.jpg)$/,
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
