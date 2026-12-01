// Fatia 17 (docs/sdd/fatia-17-whatsapp-com-horarios-livres.md), A1 e A2: a home e o menu sem numeração nas seções.
import { screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import Home from "@/app/page";
import { Menu } from "@/componentes/Menu";
import { BARBEIRO, SEIS_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { ANONIMO, renderizar } from "@/testes/render";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

describe("home sem numeração (Fatia 17)", () => {
  test('A1: nenhuma seção mostra "01 ·" a "04 ·" e os quatro rótulos continuam', async () => {
    servidor.use(
      http.get(`${BFF}/servicos`, () => HttpResponse.json(SEIS_SERVICOS)),
      http.get(`${BFF}/barbeiros`, () => HttpResponse.json([{ ...BARBEIRO, nomeExibicao: "Eduardo Candido" }])),
      http.get(`${BFF}/alcance`, () =>
        HttpResponse.json({ atualizadoEm: "2026-11-27T00:00:00Z", totalCidades: 0, totalBairros: 0, regioes: [] }),
      ),
    );
    const { container } = renderizar(<Home />);
    await screen.findByText("Descoloração / Platinado (química)");
    for (const numero of ["01 ·", "02 ·", "03 ·", "04 ·"]) expect(container).not.toHaveTextContent(numero);
    for (const [id, rotulo] of [
      ["quem-somos", "Quem somos"],
      ["servicos", "O que fazemos"],
      ["como-marcar", "Como marcar"],
      ["onde-estamos", "Onde estamos"],
    ]) {
      const secao = container.querySelector(`#${id}`) as HTMLElement;
      expect(secao, id).not.toBeNull();
      expect(within(secao).getByText(rotulo, { selector: ".sobretitulo" })).toBeInTheDocument();
    }
  });

  test("A2: os itens da home no menu não têm número", () => {
    const { container } = renderizar(<Menu />, ANONIMO);
    const principal = screen.getByRole("navigation", { name: "Principal" });
    expect(
      within(principal)
        .getAllByRole("link")
        .map((l) => l.textContent),
    ).toEqual(["Quem somos", "O que fazemos", "Como marcar", "Onde estamos"]);
    expect(container.querySelector(".menu-numero")).toBeNull();
  });
});
