import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { Trajetoria } from "@/componentes/SecoesDaHome";
import { FOTO_SEM_DATA, MARCOS } from "@/conteudo/historia";
import { ligarServidor } from "@/testes/msw";
import { renderizar } from "@/testes/render";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const ASSETS = resolve(__dirname, "../../../docs/assets");
const README = readFileSync(resolve(__dirname, "../../../README.md"), "utf8");

/** Largura e altura reais de um JPEG (marcador SOF), sem dependência nova. */
function tamanhoDoJpeg(bytes: Buffer): { largura: number; altura: number } {
  let i = 2;
  while (i < bytes.length) {
    const marcador = bytes[i + 1];
    const tamanho = bytes.readUInt16BE(i + 2);
    if (marcador >= 0xc0 && marcador <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marcador)) {
      return { altura: bytes.readUInt16BE(i + 5), largura: bytes.readUInt16BE(i + 7) };
    }
    i += 2 + tamanho;
  }
  throw new Error("JPEG sem SOF");
}

const fotosDe = (ano: string) => MARCOS.find((m) => m.ano === ano)?.fotos ?? [];

describe("Trajetória em fotos (spec trajetoria-fotos-por-marco)", () => {
  test("TF-1: cada marco mostra só as fotos dele, sem legenda; 1994 e 1997 não têm foto; a foto sem data fica fora da linha do tempo", async () => {
    const { user } = renderizar(<Trajetoria />);
    const grupo = screen.getByRole("group", { name: "Escolha um ano da linha do tempo" });
    for (const marco of MARCOS) {
      await user.click(within(grupo).getByRole("button", { name: new RegExp(`^${marco.ano}`) }));
      const lista = screen.queryByRole("list", { name: `Fotos de ${marco.ano}` });
      if (!marco.fotos) {
        expect(lista, marco.ano).toBeNull();
        continue;
      }
      const imagens = within(lista!).getAllByRole("img");
      expect(imagens.map((img) => img.getAttribute("alt"))).toEqual(marco.fotos.map((f) => f.alt));
    }
    expect(fotosDe("1994")).toEqual([]);
    expect(fotosDe("1997")).toEqual([]);
    const semData = screen.getByRole("list", { name: "Foto do Eduardo" });
    expect(within(semData).getByRole("img")).toHaveAttribute("alt", FOTO_SEM_DATA.alt);
    expect(MARCOS.flatMap((m) => m.fotos ?? []).some((f) => f.src === FOTO_SEM_DATA.src)).toBe(false);
    expect(document.querySelectorAll("#quem-somos figcaption")).toHaveLength(0);
    expect(fotosDe("Hoje").map((f) => f.src)).toEqual([
      "/assets/trajetoria/eduardo-no-salao-reformado.jpg",
      "/assets/trajetoria/salao-reformado.jpg",
      "/assets/trajetoria/eduardo-parede-do-logo.jpg",
    ]);
  });

  test("TF-3: cada foto existe em docs/assets, com a largura e a altura reais do arquivo e sem metadados EXIF (sem GPS)", () => {
    for (const foto of [...MARCOS.flatMap((m) => m.fotos ?? []), FOTO_SEM_DATA]) {
      const bytes = readFileSync(resolve(ASSETS, foto.src.replace("/assets/", "")));
      expect(tamanhoDoJpeg(bytes), foto.src).toEqual({ largura: foto.largura, altura: foto.altura });
      if (foto.src.startsWith("/assets/trajetoria/")) {
        expect(bytes.includes(Buffer.from("Exif\0\0")), `${foto.src} com EXIF`).toBe(false);
      }
      expect(foto.alt.length, foto.src).toBeGreaterThan(40);
    }
  });

  test("TF-4: os textos dos marcos só têm os anos 1994, 1997 e 2017, nenhum termo proibido, e a reforma tem fonte no README", () => {
    const texto = MARCOS.map((m) => m.texto).join(" ");
    for (const ano of texto.match(/\b(19|20)\d{2}\b/g) ?? []) expect(["1994", "1997", "2017"]).toContain(ano);
    for (const proibido of ["Cândido", "degradê", "platinado", "terça a sábado"]) expect(texto).not.toContain(proibido);
    expect(texto).toContain("reforma");
    expect(README).toContain("salão reformado");
  });
});
