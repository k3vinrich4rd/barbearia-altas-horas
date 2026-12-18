// Fatia 19, A9 a A11: a regra antes de pagar, o motivo do Reservar desabilitado e o ano na data do resumo.
import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BARBEIRO, CINCO_SERVICOS, CPF_DE_TESTE } from "@/testes/dados";
import { preencherDados } from "@/testes/reserva-dados";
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
    http.get(`${BFF}/me`, () => HttpResponse.json({ id: "u1", nome: "Cliente Teste", email: "cliente@exemplo.test", whatsapp: "11900000001", papeis: ["CLIENTE"] })),
  );
});
afterEach(() => vi.useRealTimers());

const REGRA = "Pagamento antecipado. Depois de pagar, não há cancelamento nem devolução.";

describe("acabamento da reserva (Fatia 19)", () => {
  test("A9: a 5 dias, a linha do pagamento antecipado aparece no cartão Seu agendamento, uma vez só, e o texto da política fica à vista no formulário", async () => {
    abrir("2026-12-06T10:00:00-03:00");
    renderizar(<ReservaDados />, CLIENTE);
    await screen.findByRole("button", { name: "Gerar Pix" });
    expect(screen.getAllByText(REGRA)).toHaveLength(1);
    expect(screen.getByRole("complementary", { name: "Seu agendamento" })).toContainElement(screen.getByText(REGRA));
    expect(await screen.findByText(/Após o pagamento antecipado de 100%/)).toBeInTheDocument();
    expect(screen.queryByText(/Confira a data/)).toBeNull();
  });

  test("A10: com os campos vazios o Gerar Pix fica desabilitado e aponta (aria-describedby) para o motivo", async () => {
    abrir("2026-12-06T10:00:00-03:00");
    const { user } = renderizar(<ReservaDados />, ANONIMO);
    const gerar = await screen.findByRole("button", { name: "Gerar Pix" });
    expect(gerar).toBeDisabled();
    const ajuda = document.getElementById(gerar.getAttribute("aria-describedby") ?? "");
    expect(ajuda).toHaveTextContent("Preencha nome, e-mail e WhatsApp para continuar.");

    await user.type(screen.getByLabelText("Nome"), "Lúcia Teste");
    await user.type(screen.getByLabelText("E-mail"), "lucia@exemplo.test");
    await user.type(screen.getByLabelText("WhatsApp"), "11999990000");
    expect(gerar).toBeDisabled();
    expect(document.getElementById(gerar.getAttribute("aria-describedby") ?? "")).toHaveTextContent(
      "Confira o CPF: são 11 números.",
    );
    await user.type(screen.getByLabelText(/^CPF/), CPF_DE_TESTE);
    expect(document.getElementById(gerar.getAttribute("aria-describedby") ?? "")).toHaveTextContent(
      "Marque que leu e aceita a política de agendamento.",
    );
    await user.click(screen.getByLabelText(/Li e aceito/));
    expect(gerar).toBeEnabled();
    expect(gerar).not.toHaveAttribute("aria-describedby");
  });

  test("A10: com a data distante, o motivo é 'Marque Confirmo a data' e a regra não se repete", async () => {
    abrir("2027-01-15T10:00:00-03:00");
    const { user } = renderizar(<ReservaDados />, CLIENTE);
    const gerar = await screen.findByRole("button", { name: "Gerar Pix" });
    await preencherDados(user, { conta: true });
    expect(gerar).toBeDisabled();
    expect(document.getElementById(gerar.getAttribute("aria-describedby") ?? "")).toHaveTextContent(
      "Marque Confirmo a data para reservar.",
    );
    expect(screen.queryByText(REGRA)).toBeNull();
    await user.click(screen.getByRole("checkbox", { name: "Confirmo a data" }));
    expect(gerar).toBeEnabled();
  });

  test("A11: a data de outro ano mostra o ano no cartão ('Qua, 10/03/2027'); no mesmo ano continua sem", async () => {
    abrir("2027-03-10T10:00:00-03:00");
    const { unmount } = renderizar(<ReservaDados />, CLIENTE);
    const resumo = await screen.findByRole("complementary", { name: "Seu agendamento" });
    expect(resumo).toHaveTextContent("Qua, 10/03/2027 · 10:00");
    unmount();

    abrir("2026-12-11T10:00:00-03:00");
    renderizar(<ReservaDados />, CLIENTE);
    expect(await screen.findByRole("complementary", { name: "Seu agendamento" })).toHaveTextContent("Sex, 11/12 · 10:00");
    expect(screen.getByRole("complementary")).not.toHaveTextContent("11/12/2026");
  });
});
