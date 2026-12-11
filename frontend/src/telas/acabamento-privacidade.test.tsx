// Fatia 19, A8: a política lê como política (tabelas de verdade, sem código interno, aviso de beta).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { POLITICA_PRIVACIDADE } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { renderizar } from "@/testes/render";
import { Privacidade } from "./Privacidade";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

// o texto de verdade que a API serve (versão 1.4, com tabelas em Markdown, o rascunho técnico e o código H13)
const TEXTO_REAL = readFileSync(
  resolve(__dirname, "../../../backend/src/main/resources/privacidade/politica-1.4.md"),
  "utf-8",
).replace(/\{\{[^}]+\}\}/g, "10");

describe("política de privacidade legível (Fatia 19)", () => {
  test("A8: sem '|---' nem 'H13', as tabelas viram table e aparece o aviso de beta da decisão 5", async () => {
    servidor.use(
      http.get(`${BFF}/politica-privacidade`, () =>
        HttpResponse.json({ ...POLITICA_PRIVACIDADE, versao: "1.4", politica: TEXTO_REAL }),
      ),
    );
    const { container } = renderizar(<Privacidade />);
    await screen.findByRole("heading", { level: 3, name: "2. O que guardamos e para quê" });

    const texto = container.textContent ?? "";
    expect(texto).not.toContain("|---");
    expect(texto).not.toContain("|");
    expect(texto).not.toMatch(/H13/);
    expect(texto).not.toMatch(/Rascunho técnico/);
    expect(texto).toContain(
      "Versão beta. Este texto descreve o que o site faz hoje e ainda passa por revisão jurídica.",
    );

    const tabelas = screen.getAllByRole("table");
    expect(tabelas.length).toBeGreaterThanOrEqual(2);
    const primeira = tabelas[0];
    expect(
      within(primeira)
        .getAllByRole("columnheader")
        .map((c) => c.textContent),
    ).toEqual(["Dado", "Quando entra", "Para quê", "Base legal (LGPD art. 7º)"]);
    expect(within(primeira).getAllByRole("row").length).toBeGreaterThan(3);
    // cada tabela larga rola numa região com nome e foco, e os nomes não se repetem
    const regioes = screen.getAllByRole("region", { name: /^Tabela \d da política$/ });
    expect(regioes).toHaveLength(tabelas.length);
    expect(new Set(regioes.map((r) => r.getAttribute("aria-label"))).size).toBe(regioes.length);
    for (const r of regioes) expect(r).toHaveAttribute("tabindex", "0");
  });

  test("D226: a versão vigente (desde a 1.3) explica que o nome do pedido pelo WhatsApp sem conta não é guardado e manda corrigir o WhatsApp em Meus dados", async () => {
    servidor.use(
      http.get(`${BFF}/politica-privacidade`, () =>
        HttpResponse.json({ ...POLITICA_PRIVACIDADE, versao: "1.4", politica: TEXTO_REAL }),
      ),
    );
    const { container } = renderizar(<Privacidade />);
    await screen.findByRole("heading", { level: 3, name: "2. O que guardamos e para quê" });

    const texto = container.textContent ?? "";
    expect(texto).toContain("Pedido pelo WhatsApp sem conta.");
    expect(texto).toContain(
      'o nome que você digita em "Seu nome" só é usado no seu aparelho para montar a mensagem. O site não guarda nem registra esse nome.',
    );
    const itens = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(itens).toContain('corrigir o seu WhatsApp: em "Meus dados";');
    expect(itens).toContain("corrigir outros dados ou pedir informações: pelo canal da seção 1.");
    expect(itens).not.toContain("corrigir ou pedir informações: pelo canal da seção 1.");
  });
});
