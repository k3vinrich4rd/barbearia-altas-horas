import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ServicosDaHome } from "@/componentes/ListaDeServicos";
import { SEIS_SERVICOS } from "@/testes/dados";
import { BFF, delay, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { renderizar } from "@/testes/render";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const CHAVE = "altas-horas:servicos";

beforeEach(() => {
  sessionStorage.clear();
});
afterEach(() => {
  sessionStorage.clear();
});

describe("O que fazemos na primeira carga (Fatia 20)", () => {
  test("A11: sem cache e com a API ainda acordando, aparece a faixa de espera da tabela, não só o aviso vazio", async () => {
    servidor.use(
      http.get(`${BFF}/servicos`, async () => {
        await delay(80);
        return HttpResponse.json(SEIS_SERVICOS);
      }),
    );
    renderizar(<ServicosDaHome />);
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-busy", "true");
    // Fatia 25B: a faixa de espera do design final (barra girando e o texto) ocupa o lugar da tabela
    expect(status).toHaveTextContent("Abrindo a agenda do Eduardo… os horários aparecem em instantes.");
    expect(document.querySelector("#servicos .tabela-reserva")).not.toBeNull();
    expect(screen.queryByText(/A agenda estava descansando/)).toBeNull();
    await within(screen.getByRole("region", { name: "Tabela de preços" })).findAllByRole("listitem");
  });

  test("A11: com a lista da visita anterior, ela aparece na hora e um estado anuncia que os preços estão sendo confirmados", async () => {
    sessionStorage.setItem(CHAVE, JSON.stringify(SEIS_SERVICOS));
    servidor.use(
      http.get(`${BFF}/servicos`, async () => {
        await delay(80);
        return HttpResponse.json(SEIS_SERVICOS);
      }),
    );
    renderizar(<ServicosDaHome />);
    const bloco = screen.getByRole("region", { name: "Tabela de preços" });
    await waitFor(() => expect(within(bloco).getAllByRole("listitem").length).toBe(6));
    expect(screen.getByText(SEIS_SERVICOS[0].nome)).toBeInTheDocument();
    // o pedido de confirmação sai depois do primeiro quadro (LCP da home): o estado chega logo depois da lista
    expect(await screen.findByRole("status")).toHaveTextContent("Confirmando os preços…");
    await waitFor(() => expect(screen.queryByText("Confirmando os preços…")).toBeNull());
  });
});
