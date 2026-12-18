// Fatia 19, A4 e A5: prévia ao compartilhar (Open Graph, Twitter), ícones, tema e uma descrição própria por página pública.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test, vi } from "vitest";

// o layout carrega a fonte do Google no build; nos testes basta uma fonte de mentira
vi.mock("next/font/google", () => ({
  Playfair_Display: () => ({ variable: "fonte-teste" }),
  Inter: () => ({ variable: "fonte-inter-teste" }),
  JetBrains_Mono: () => ({ variable: "fonte-mono-teste" }),
}));

import { metadata as agendar } from "./agendar/page";
import { metadata as cadastro } from "./cadastro/page";
import { metadata as entrar } from "./entrar/page";
import { metadata, viewport } from "./layout";
import { metadata as privacidade } from "./privacidade/page";
import { metadata as reserva } from "./reserva/page";

describe("metadados (Fatia 19)", () => {
  test("A4: o metadata global tem metadataBase, openGraph com imagem 1200x630, twitter, themeColor e icons", () => {
    expect(String(metadata.metadataBase)).toMatch(/^https:\/\//);
    expect(metadata.openGraph?.locale).toBe("pt_BR");
    const imagens = [metadata.openGraph?.images].flat() as { url: string; width: number; height: number }[];
    expect(imagens).toHaveLength(1);
    expect([imagens[0].width, imagens[0].height]).toEqual([1200, 630]);
    // a imagem existe de verdade, com 1200x630
    const png = readFileSync(resolve(__dirname, "../../../docs/assets", imagens[0].url.replace(/^\/assets\//, "")));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
    expect(viewport.themeColor).toBe("#0A0A0A");
    expect(metadata.icons).toBeTruthy();
    expect(metadata.alternates?.canonical).toBe("/");
  });

  test("A5: /agendar, /reserva, /entrar, /cadastro e /privacidade têm description própria e canonical", () => {
    const paginas = [
      [agendar, "/agendar"],
      [reserva, "/reserva"],
      [entrar, "/entrar"],
      [cadastro, "/cadastro"],
      [privacidade, "/privacidade"],
    ] as const;
    const descricoes = new Set<string>();
    for (const [m, rota] of paginas) {
      expect(m.description, rota).toBeTruthy();
      expect(m.description, rota).not.toBe(metadata.description);
      expect(m.alternates?.canonical, rota).toBe(rota);
      descricoes.add(String(m.description));
    }
    expect(descricoes.size).toBe(5);
  });
});
