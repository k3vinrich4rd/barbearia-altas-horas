import { readFileSync } from "node:fs";
import { join } from "node:path";
import { screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import Home from "@/app/page";
import { FOTO_DA_RUA, FOTO_SEM_DATA } from "@/conteudo/historia";
import { BARBEIRO, SEIS_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { renderizar } from "@/testes/render";
import { ALT_DA_FACHADA_ILUSTRADA } from "@/componentes/FachadaIlustrada";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

// Fatia 22 (D231): a caixa segue a proporção da foto; a fachada perde os canos; o Eduardo na moto não é recortado.
const ASSETS = join(__dirname, "..", "..", "..", "docs", "assets");
const LIMITE_BYTES = 200 * 1024;
const ALT_RUA = "Prédio da barbearia visto da rua, com o número 313 na parede.";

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

describe("fotos retrato preenchem a caixa (Fatia 22)", () => {
  test("A1: a foto do Eduardo na moto permanece 600×750 (4:5) e o CSS faz a caixa seguir essa proporção, sem recortar", async () => {
    usarApi();
    const { container } = renderizar(<Home />);
    await screen.findByText("Descoloração / Platinado (química)");
    const foto = within(container.querySelector("#quem-somos") as HTMLElement).getByRole("img", {
      name: FOTO_SEM_DATA.alt,
    });
    expect(foto.getAttribute("src")).toContain("eduardo-no-salao-antigo.jpg");
    expect(foto).toHaveAttribute("width", "600");
    expect(foto).toHaveAttribute("height", "750");
    expect([FOTO_SEM_DATA.largura, FOTO_SEM_DATA.altura]).toEqual([600, 750]);
    const css = readFileSync(join(__dirname, "..", "estilos", "globais.css"), "utf8");
    const regras = [...css.matchAll(/\.foto-inteira[^{]*\{([^}]*)\}/g)].map((m) => m[1]).join("\n");
    expect(regras).toMatch(/width:\s*min\(100%, var\(--medida-foto-retrato\)\)/);
    expect(regras).not.toMatch(/object-fit:\s*cover/);
    expect(regras).not.toMatch(/filter|blur/);
  });

  test("A2: a fachada da rua tem 450×740, até 200 KB, só o bloco VP8 e o alt da Fatia 21; na home ela virou desenho (Fatia 23, A12)", () => {
    expect(FOTO_DA_RUA.alt).toBe(ALT_RUA);
    expect([FOTO_DA_RUA.largura, FOTO_DA_RUA.altura]).toEqual([450, 740]);
    const webp = lerWebp(FOTO_DA_RUA.src);
    expect(webp.blocos).toEqual(["VP8 "]);
    expect([webp.largura, webp.altura]).toEqual([450, 740]);
    expect(webp.bytes).toBeLessThanOrEqual(LIMITE_BYTES);
    usarApi();
    const { container } = renderizar(<Home />);
    // Fatia 23 (A12): em Onde estamos a foto virou a fachada desenhada; o arquivo continua conferido acima.
    const onde = within(container.querySelector("#onde-estamos") as HTMLElement);
    expect(onde.queryByRole("img", { name: ALT_RUA })).toBeNull();
    expect(onde.getByRole("img", { name: ALT_DA_FACHADA_ILUSTRADA })).toHaveAttribute("viewBox", "0 0 480 360");
  });

  test("A4: a foto do Eduardo e a fachada desenhada têm medida fixa no markup e o CSS não usa estilo com object-fit cover", async () => {
    usarApi();
    const { container } = renderizar(<Home />);
    await screen.findByText("Descoloração / Platinado (química)");
    const eduardo = within(container.querySelector("#quem-somos") as HTMLElement).getByRole("img", {
      name: FOTO_SEM_DATA.alt,
    });
    // Fatia 23 (A12): a fachada desenhada tem viewBox fixo e aspect-ratio no CSS, então também não gera CLS.
    const rua = within(container.querySelector("#onde-estamos") as HTMLElement).getByRole("img", {
      name: ALT_DA_FACHADA_ILUSTRADA,
    });
    expect(eduardo).toHaveAttribute("width", String(FOTO_SEM_DATA.largura));
    expect(eduardo).toHaveAttribute("height", String(FOTO_SEM_DATA.altura));
    expect(rua).toHaveAttribute("viewBox", "0 0 480 360");
    expect(container.innerHTML).not.toMatch(/style="[^"]*object-fit:\s*cover/);
  });
});
