// Fatia 19 (docs/sdd/fatia-19-acabamento-do-beta.md), A1 a A3: dois manifestos e ícones de verdade.
import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { MANIFESTO_DO_PAINEL } from "@/conteudo/app";
import { GET as manifestoDoPainel } from "./manifest-painel.webmanifest/route";
import manifest from "./manifest";
import { metadata as metadataDoPainel } from "./painel/layout";

const ASSETS = resolve(__dirname, "../../../docs/assets");
const arquivoDe = (src: string) => resolve(ASSETS, src.replace(/^\/assets\//, ""));
/** Largura e altura do PNG, lidas do cabeçalho IHDR (bytes 16 a 23). */
const dimensoes = (arquivo: string) => {
  const b = readFileSync(arquivo);
  return { largura: b.readUInt32BE(16), altura: b.readUInt32BE(20) };
};

describe("manifestos e ícones (Fatia 19)", () => {
  test("A1: o manifesto público abre na home, com descrição de cliente e ícones 192 e 512 'any' e 512 'maskable' de arquivos diferentes", () => {
    const m = manifest();
    expect(m.start_url).toBe("/");
    expect(m.description).toBe("Agende seu horário na Barbearia Altas Horas, em Osasco.");
    const icones = m.icons ?? [];
    const achar = (sizes: string, purpose: string) => icones.find((i) => i.sizes === sizes && i.purpose === purpose);
    const a192 = achar("192x192", "any");
    const a512 = achar("512x512", "any");
    const maskable = achar("512x512", "maskable");
    expect(a192 && a512 && maskable).toBeTruthy();
    const arquivos = [a192!.src, a512!.src, maskable!.src];
    expect(new Set(arquivos).size).toBe(3); // nenhum reaproveita o logo cru
    for (const src of arquivos) expect(src).not.toBe("/assets/logo-altas-horas.png");
    for (const i of icones) {
      const { largura, altura } = dimensoes(arquivoDe(i.src));
      expect(`${largura}x${altura}`, i.src).toBe(i.sizes);
    }
  });

  test("A2: o layout do painel declara o manifesto do painel, com start_url '/painel' e scope '/painel'", async () => {
    expect(metadataDoPainel.manifest).toBe(MANIFESTO_DO_PAINEL);
    const resposta = manifestoDoPainel();
    expect(resposta.headers.get("content-type")).toContain("application/manifest+json");
    const m = await resposta.json();
    expect(m.start_url).toBe("/painel");
    expect(m.scope).toBe("/painel");
    expect(m.display).toBe("standalone");
    expect(m.icons.length).toBe(3);
    // o proxy deixa o manifesto público (o navegador o busca sem cookie)
    const { exigeLogin } = await import("@/bff/cabecalhos");
    expect(exigeLogin(MANIFESTO_DO_PAINEL)).toBe(false);
  });

  test("A3: os arquivos de ícone existem, têm as dimensões declaradas e cada um pesa até 30 KB", () => {
    const m = manifest();
    const arquivos = [
      ...(m.icons ?? []).map((i) => ({ src: i.src, tamanho: i.sizes })),
      { src: "/assets/apple-icon-180.png", tamanho: "180x180" },
      { src: "/assets/favicon-32.png", tamanho: "32x32" },
    ];
    for (const { src, tamanho } of arquivos) {
      const { largura, altura } = dimensoes(arquivoDe(src));
      expect(`${largura}x${altura}`, src).toBe(tamanho);
      expect(statSync(arquivoDe(src)).size, src).toBeLessThanOrEqual(30 * 1024);
    }
  });
});
