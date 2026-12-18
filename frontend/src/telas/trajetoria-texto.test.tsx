import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { Trajetoria } from "@/componentes/SecoesDaHome";
import { HISTORIA, MARCOS, TEXTO_DE_QUEM_SOMOS } from "@/conteudo/historia";
import { ligarServidor } from "@/testes/msw";
import { renderizar } from "@/testes/render";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

/** Texto aprovado pelo Kevin em 27/11/2026 (versão 3). */
const APROVADO = readFileSync(resolve(__dirname, "../../../docs/sdd/historia-v3-aprovada.txt"), "utf8");

/** Tabela 6.1: cada ano, nome e prêmio citado tem fonte no README do repositório. */
const README = readFileSync(resolve(__dirname, "../../../README.md"), "utf8");
const FATOS_COM_FONTE = [
  "Eduardo Candido",
  "1994",
  "1997",
  "2017",
  "Jardim Bonança",
  "Osasco",
  "Prêmio Barbeiros do Brasil",
  "Prêmio Master Barber · Êxito Profissional",
  "Ibel Formação",
  "Altas Horas Barbearia Academy",
  "Amor na ponta da tesoura!",
  "meu pai",
];

describe("Trajetória com fatos do repositório (Fatia 14B)", () => {
  test('A39: "Quem somos" (a Trajetória, que absorveu o bloco do barbeiro na Fatia 16) tem os textos de docs/sdd/historia-v3-aprovada.txt; cada ano, nome e prêmio citado está na tabela 6.1 (com fonte no README)', async () => {
    renderizar(<Trajetoria />);
    // Fatia 25B: a tela mostra o texto curto do design final; o texto aprovado (HISTORIA) segue na narração em áudio
    expect(screen.getByText(TEXTO_DE_QUEM_SOMOS)).toBeInTheDocument();
    expect([...new Set(TEXTO_DE_QUEM_SOMOS.match(/\b(19|20)\d{2}\b/g))].sort()).toEqual(["1994", "1997", "2017"]);
    expect(MARCOS.find((m) => m.ano === "Hoje")?.texto).toBe(
      "O Eduardo segue na cadeira e, instrutor formado pela Ibel Formação, também forma novos barbeiros na Altas Horas Barbearia Academy. O salão do Jardim Bonança acaba de passar por uma reforma, com luminárias e cadeiras pretas. E a agenda dele sai do caderno e vem para a internet.",
    );

    // nenhum ano fora da tabela 6.1 (fato inventado viraria um ano novo)
    const anos = new Set(HISTORIA.join(" ").match(/\b(19|20)\d{2}\b/g));
    expect([...anos].sort()).toEqual(["1994", "1997", "2017"]);
    for (const fato of FATOS_COM_FONTE) expect(README, `${fato} sem fonte no README`).toContain(fato);
  });

  test("HR-2 e HR-4: HISTORIA é idêntica, caractere por caractere, ao texto aprovado", () => {
    expect(HISTORIA).toHaveLength(3);
    expect(HISTORIA.join("\n\n") + "\n").toBe(APROVADO);
  });

  test('HR-3: o texto não traz "Cândido", "degradê", "platinado" nem "terça a sábado"; os únicos anos são 1994, 1997 e 2017', () => {
    const texto = HISTORIA.join(" ");
    for (const proibido of ["Cândido", "degradê", "platinado", "terça a sábado"]) {
      expect(texto).not.toContain(proibido);
    }
    expect([...(texto.match(/\b(19|20)\d{2}\b/g) ?? [])].sort()).toEqual(["1994", "1997", "2017"]);
  });
});
