import { readFileSync } from "node:fs";
import { join } from "node:path";
import { screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import Home from "@/app/page";
import { OndeEstamos } from "@/componentes/OndeEstamos";
import { FOTO_DA_FACHADA, FOTO_DA_RUA } from "@/conteudo/historia";
import { BARBEIRO, SEIS_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { renderizar } from "@/testes/render";
import { ALT_DA_FACHADA_ILUSTRADA } from "@/componentes/FachadaIlustrada";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

// Fatia 21 (D230): fotos novas da fachada. O herói e "Onde estamos" trocam o selo e a vitrine pelas fotos novas.
const ASSETS = join(__dirname, "..", "..", "..", "docs", "assets");
const LIMITE_BYTES = 200 * 1024;
const ALT_FACHADA =
  "Fachada da Barbearia Altas Horas, no número 313 da Rua São Judas Tadeu, com o logo nas portas de vidro.";
const ALT_RUA = "Prédio da barbearia visto da rua, com o número 313 na parede.";

/** Lê o WebP: só o bloco de imagem VP8 (nenhum EXIF, XMP ou ICC) e a largura e a altura gravadas no quadro. */
function lerWebp(src: string) {
  const bytes = readFileSync(join(ASSETS, src.replace("/assets/", "")));
  expect(bytes.subarray(0, 4).toString("latin1")).toBe("RIFF");
  expect(bytes.subarray(8, 12).toString("latin1")).toBe("WEBP");
  const blocos: string[] = [];
  for (let i = 12; i + 8 <= bytes.length;) {
    const tamanho = bytes.readUInt32LE(i + 4);
    blocos.push(bytes.subarray(i, i + 4).toString("latin1"));
    i += 8 + tamanho + (tamanho % 2);
  }
  const quadro = 20 + 6;
  return {
    bytes: bytes.length,
    blocos,
    largura: bytes.readUInt16LE(quadro) & 0x3fff,
    altura: bytes.readUInt16LE(quadro + 2) & 0x3fff,
  };
}

function usarApi() {
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(SEIS_SERVICOS)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json([{ ...BARBEIRO, whatsapp: "11900000009" }])),
    http.get(`${BFF}/alcance`, () =>
      HttpResponse.json({ atualizadoEm: "2026-11-27T00:00:00Z", totalCidades: 0, totalBairros: 0, regioes: [] }),
    ),
  );
}

async function renderizarHome() {
  usarApi();
  const r = renderizar(<Home />);
  await screen.findByText("Descoloração / Platinado (química)");
  return r;
}

describe("fotos novas da fachada (Fatia 21)", () => {
  test("A1: o herói usa a fachada de perto em 4:5, WebP de até 200 KB, sem ampliar, com sizes e sem preload (o LCP do celular é o título)", async () => {
    const { container } = await renderizarHome();
    const heroi = container.querySelector("#inicio") as HTMLElement;
    const foto = within(heroi).getByRole("img", { name: ALT_FACHADA });
    expect(foto.getAttribute("src")).toContain("fachada-frente.webp");
    expect(foto).toHaveAttribute("width", "928");
    expect(foto).toHaveAttribute("height", "1160");
    expect(foto.getAttribute("sizes")).toBe("(min-width: 60rem) 26rem, 100vw");
    expect(foto.getAttribute("loading")).toBe("lazy"); // sem preload: não atrasa o título, que é o LCP no celular
    const webp = lerWebp(FOTO_DA_FACHADA.src);
    expect(webp.largura / webp.altura).toBe(4 / 5);
    expect([webp.largura, webp.altura]).toEqual([FOTO_DA_FACHADA.largura, FOTO_DA_FACHADA.altura]);
    expect(webp.bytes).toBeLessThanOrEqual(LIMITE_BYTES);
  });

  test("A1: os dois WebP não têm metadado nenhum (só o bloco VP8: sem EXIF, GPS, XMP nem ICC)", () => {
    for (const foto of [FOTO_DA_FACHADA, FOTO_DA_RUA]) expect(lerWebp(foto.src).blocos, foto.src).toEqual(["VP8 "]);
  });

  test("A2: um comportamento só: a foto nova substitui o selo do logo e a vitrine (D230); fachada-sem-tv e salao-vitrine saem da home", async () => {
    const { container } = await renderizarHome();
    const heroi = container.querySelector("#inicio") as HTMLElement;
    expect(heroi.querySelectorAll("img")).toHaveLength(1);
    expect(heroi.querySelector(".selo-heroi")).toBeNull();
    const fontes = [...container.querySelectorAll("img")].map((img) => img.getAttribute("src") ?? "");
    expect(fontes.filter((s) => /salao-vitrine|fachada-sem-tv/.test(s))).toEqual([]);
    expect(fontes.filter((s) => s.includes("fachada-frente.webp"))).toHaveLength(1);
  });

  test("A3: o prédio visto da rua segue no repositório (450×740, WebP de até 200 KB), mas em Onde estamos virou a fachada desenhada (substituído pela Fatia 23, A12)", () => {
    servidor.use(http.get(`${BFF}/barbeiros`, () => HttpResponse.json([])));
    renderizar(<OndeEstamos />);
    const regiao = within(screen.getByRole("region", { name: "Jardim Bonança, Osasco" }));
    expect(regiao.queryByRole("img", { name: ALT_RUA })).toBeNull();
    expect(regiao.getByRole("img", { name: ALT_DA_FACHADA_ILUSTRADA })).toBeInTheDocument();
    const webp = lerWebp(FOTO_DA_RUA.src);
    expect(webp.largura / webp.altura).toBe(450 / 740);
    expect([webp.largura, webp.altura]).toEqual([FOTO_DA_RUA.largura, FOTO_DA_RUA.altura]);
    expect(webp.bytes).toBeLessThanOrEqual(LIMITE_BYTES);
  });

  test("A4: os alts são exatamente os da spec", () => {
    expect(FOTO_DA_FACHADA.alt).toBe(ALT_FACHADA);
    expect(FOTO_DA_RUA.alt).toBe(ALT_RUA);
  });

  test("A5: o globais.css não recorta a fachada nem aplica filtro; o único recorte é o 3:2 do herói no design-final.css (D237, A12 da 25B), sem desfoque", () => {
    const css = readFileSync(join(__dirname, "..", "estilos", "globais.css"), "utf8");
    const regras = [...css.matchAll(/\.foto-(heroi|da-rua)[^{]*\{([^}]*)\}/g)].map((m) => m[2]).join("\n");
    expect(regras).not.toMatch(/object-fit:\s*cover/);
    expect(regras).not.toMatch(/aspect-ratio/);
    expect(regras).not.toMatch(/filter|blur/);
    expect(regras).toMatch(/height:\s*auto/);
    const final = readFileSync(join(__dirname, "..", "estilos", "design-final.css"), "utf8");
    const heroi = final.match(/\.foto-heroi img \{([^}]*)\}/)?.[1] ?? "";
    expect(heroi).toMatch(/aspect-ratio:\s*3 \/ 2;/);
    expect(heroi).not.toMatch(/filter|blur/);
  });

  test("A7: a foto do herói tem até 200 KB, não tem preload (a 360 px o LCP é o título) e o alt vai no HTML", async () => {
    const { container } = await renderizarHome();
    const foto = within(container.querySelector("#inicio") as HTMLElement).getByRole("img", { name: ALT_FACHADA });
    expect(container.innerHTML).toContain(`alt="${ALT_FACHADA}"`);
    expect(foto.getAttribute("loading")).toBe("lazy");
    expect(foto.getAttribute("fetchpriority")).not.toBe("high");
    expect(lerWebp(FOTO_DA_FACHADA.src).bytes).toBeLessThanOrEqual(LIMITE_BYTES);
  });
});
