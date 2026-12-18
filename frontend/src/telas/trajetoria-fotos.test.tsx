import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { FOTO_SEM_DATA, FOTOS_DO_SALAO, MARCOS, PREMIOS_DA_HOME, RETRATO_DE_QUEM_SOMOS } from "@/conteudo/historia";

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

describe("Trajetória em fotos (spec trajetoria-fotos-por-marco)", () => {
  test("TF-3: cada foto existe em docs/assets, com a largura e a altura reais do arquivo e sem metadados EXIF (sem GPS)", () => {
    // Fatia 25B: "O salão", "Quem somos" e os prêmios da home usam as mesmas fotos aprovadas (só os JPEG têm o tamanho lido aqui)
    const jpeg = (f: { src: string }) => f.src.endsWith(".jpg");
    for (const foto of [
      ...MARCOS.flatMap((m) => m.fotos ?? []),
      FOTO_SEM_DATA,
      ...FOTOS_DO_SALAO.filter(jpeg),
      ...PREMIOS_DA_HOME.filter(jpeg),
      RETRATO_DE_QUEM_SOMOS,
    ]) {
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
