import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BARBEIRO, CINCO_SERVICOS, reserva } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, roteador, zerarNavegacao } from "@/testes/navegacao";
import { CLIENTE, fixarRelogio, renderizar } from "@/testes/render";
import { ReservaDados } from "./ReservaDados";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

// Fatia 18 (D222): hoje é ter 01/12/2026.
function abrir(inicio: string) {
  definirBusca(
    new URLSearchParams({ servicoId: CINCO_SERVICOS[1].id, barbeiroId: BARBEIRO.id, inicio }).toString(),
  );
}

beforeEach(() => {
  zerarNavegacao();
  fixarRelogio("2026-12-01T09:00:00-03:00");
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(CINCO_SERVICOS)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json([BARBEIRO])),
    http.post(`${BFF}/agendamentos`, () => HttpResponse.json(reserva({ origem: "CLIENTE" }), { status: 201 })),
  );
});
afterEach(() => vi.useRealTimers());

describe("aviso de data distante em /agendar/dados", () => {
  test("A10: horário a 45 dias mostra 'Confira a data' e o Reservar só habilita com 'Confirmo a data' marcado", async () => {
    abrir("2027-01-15T10:00:00-03:00"); // sexta, 45 dias depois de 01/12/2026
    const { user } = renderizar(<ReservaDados />, CLIENTE);

    expect(await screen.findByText(/Confira a data:/)).toBeInTheDocument();
    expect(screen.getByText("sexta, 15/01/2027")).toBeInTheDocument();
    expect(screen.getByText(/daqui a 45 dias/)).toBeInTheDocument();
    expect(screen.getByText(/Depois de pagar, não há cancelamento nem devolução\./)).toBeInTheDocument();

    const reservar = screen.getByRole("button", { name: "Reservar" });
    expect(reservar).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: "Confirmo a data" }));
    expect(reservar).toBeEnabled();
    await user.click(reservar);
    await vi.waitFor(() => expect(roteador.push).toHaveBeenCalledWith(`/agendar/pagamento/${reserva().id}`));
  });

  test("A10: a mais de 60 dias o aviso diz 'daqui a N meses'", async () => {
    abrir("2027-06-15T10:00:00-03:00");
    renderizar(<ReservaDados />, CLIENTE);
    expect(await screen.findByText("terça, 15/06/2027")).toBeInTheDocument();
    expect(screen.getByText(/daqui a 6 meses/)).toBeInTheDocument();
  });

  test("A11: horário a 10 dias não tem aviso nem caixinha, e o Reservar funciona como antes", async () => {
    abrir("2026-12-11T10:00:00-03:00");
    const { user } = renderizar(<ReservaDados />, CLIENTE);

    const reservar = await screen.findByRole("button", { name: "Reservar" });
    expect(screen.queryByText(/Confira a data/)).toBeNull();
    expect(screen.queryByRole("checkbox", { name: "Confirmo a data" })).toBeNull();
    expect(reservar).toBeEnabled();
    await user.click(reservar);
    await vi.waitFor(() => expect(roteador.push).toHaveBeenCalledWith(`/agendar/pagamento/${reserva().id}`));
  });
});
