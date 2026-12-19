import { screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import Home from "@/app/page";
import { CINCO_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { renderizar } from "@/testes/render";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

describe("home", () => {
  test("A16: um h1, a história, os serviços com nome, duração e preço da API e um link principal", async () => {
    servidor.use(http.get(`${BFF}/servicos`, () => HttpResponse.json(CINCO_SERVICOS)));
    renderizar(<Home />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Seu horário com o Eduardo");
    expect(screen.getAllByText(/no Jardim Bonança, em Osasco/).length).toBeGreaterThan(0);

    // Fatia 25B: a "Tabela de preços", na ordem do PDF (clássico, barba, degradê, acabamento, moderno), com o preço sem centavos
    const servicos = await screen.findByRole("heading", { name: "Tabela de preços" });
    const lista = await within(servicos.closest("section")!).findAllByRole("listitem");
    expect(lista).toHaveLength(5);
    expect(lista[2]).toHaveTextContent("Corte Degradê / Fade / Navalhado");
    // todos com 60 min: a duração aparece em cada linha e o apoio fala dos 60 minutos (Fatia 16, A10)
    expect(within(servicos.closest("section")!).getByText(/Todos os atendimentos têm 60 minutos/)).toBeInTheDocument();
    expect(lista[2]).toHaveTextContent("60 min");
    expect(lista[2]).toHaveTextContent("R$ 55");

    // o alcance por região saiu da home (o PDF não o tem); a ação principal do herói leva ao agendamento
    expect(screen.queryByRole("heading", { name: "De onde vêm nossos clientes" })).toBeNull();
    const principal = within(document.querySelector("#inicio") as HTMLElement).getByRole("link", {
      name: "Agendar sem cadastro",
    });
    expect(principal).toHaveAttribute("href", "/agendar");
  });
});
