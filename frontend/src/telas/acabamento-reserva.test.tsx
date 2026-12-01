// Fatia 19, A9 a A11: a regra antes de pagar, o motivo do Reservar desabilitado e o ano na data do resumo.
import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BARBEIRO, CINCO_SERVICOS, POLITICA_PRIVACIDADE } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, zerarNavegacao } from "@/testes/navegacao";
import { ANONIMO, CLIENTE, fixarRelogio, renderizar } from "@/testes/render";
import { ReservaDados } from "./ReservaDados";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

// Hoje é ter 01/12/2026.
function abrir(inicio: string) {
  definirBusca(new URLSearchParams({ servicoId: CINCO_SERVICOS[1].id, barbeiroId: BARBEIRO.id, inicio }).toString());
}

beforeEach(() => {
  zerarNavegacao();
  fixarRelogio("2026-12-01T09:00:00-03:00");
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(CINCO_SERVICOS)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json([BARBEIRO])),
    http.get(`${BFF}/politica-privacidade`, () => HttpResponse.json(POLITICA_PRIVACIDADE)),
  );
});
afterEach(() => vi.useRealTimers());

const REGRA = "Pagamento antecipado. Depois de pagar, não há cancelamento nem devolução.";

describe("acabamento da reserva (Fatia 19)", () => {
  test("A9: a 5 dias, a linha do pagamento antecipado aparece logo acima do Reservar (e uma vez só)", async () => {
    abrir("2026-12-06T10:00:00-03:00");
    renderizar(<ReservaDados />, CLIENTE);
    const reservar = await screen.findByRole("button", { name: "Reservar" });
    const regra = screen.getByText(REGRA);
    expect(screen.getAllByText(REGRA)).toHaveLength(1);
    // a regra vem ANTES do botão no documento
    expect(regra.compareDocumentPosition(reservar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText(/Confira a data/)).toBeNull();
  });

  test("A10: com os campos vazios o Reservar fica desabilitado e aponta (aria-describedby) para o motivo", async () => {
    abrir("2026-12-06T10:00:00-03:00");
    const { user } = renderizar(<ReservaDados />, ANONIMO);
    await user.click(await screen.findByRole("button", { name: "Continuar sem conta" }));
    const reservar = await screen.findByRole("button", { name: "Reservar" });
    expect(reservar).toBeDisabled();
    const ajuda = document.getElementById(reservar.getAttribute("aria-describedby") ?? "");
    expect(ajuda).toHaveTextContent("Preencha nome, e-mail e WhatsApp para reservar.");

    await user.type(screen.getByLabelText("Nome"), "Lúcia Teste");
    await user.type(screen.getByLabelText("E-mail"), "lucia@exemplo.test");
    await user.type(screen.getByLabelText("WhatsApp"), "11999990000");
    expect(reservar).toBeEnabled();
    expect(reservar).not.toHaveAttribute("aria-describedby");
  });

  test("A10: com a data distante, o motivo é 'Marque Confirmo a data' e a regra não se repete", async () => {
    abrir("2027-01-15T10:00:00-03:00");
    const { user } = renderizar(<ReservaDados />, CLIENTE);
    const reservar = await screen.findByRole("button", { name: "Reservar" });
    expect(reservar).toBeDisabled();
    expect(document.getElementById(reservar.getAttribute("aria-describedby") ?? "")).toHaveTextContent(
      "Marque Confirmo a data para reservar.",
    );
    expect(screen.queryByText(REGRA)).toBeNull();
    await user.click(screen.getByRole("checkbox", { name: "Confirmo a data" }));
    expect(reservar).toBeEnabled();
  });

  test("A11: a data de outro ano mostra o ano no resumo ('quarta, 10/03/2027'); no mesmo ano continua sem", async () => {
    abrir("2027-03-10T10:00:00-03:00");
    const { unmount } = renderizar(<ReservaDados />, CLIENTE);
    const resumo = await screen.findByRole("complementary");
    expect(resumo).toHaveTextContent("quarta, 10/03/2027 às 10:00");
    unmount();

    abrir("2026-12-11T10:00:00-03:00");
    renderizar(<ReservaDados />, CLIENTE);
    expect(await screen.findByRole("complementary")).toHaveTextContent("sexta, 11/12 às 10:00");
    expect(screen.getByRole("complementary")).not.toHaveTextContent("11/12/2026");
  });
});
