import { screen, waitFor } from "@testing-library/react";
import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SessaoProvider } from "@/componentes/Sessao";
import { BARBEIRO, CINCO_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, zerarNavegacao } from "@/testes/navegacao";
import { CLIENTE, fixarRelogio, renderizar } from "@/testes/render";
import { ReservaDados } from "./ReservaDados";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();
afterEach(() => vi.useRealTimers());

const INICIO = "2026-11-24T10:00:00-03:00";

beforeEach(() => {
  zerarNavegacao();
  fixarRelogio();
  definirBusca(
    new URLSearchParams({ servicoId: CINCO_SERVICOS[1].id, barbeiroId: BARBEIRO.id, inicio: INICIO }).toString(),
  );
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(CINCO_SERVICOS)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json([BARBEIRO])),
    http.get(`${BFF}/me`, () => HttpResponse.json({ id: "u1", nome: "Cliente Teste", email: "cliente@exemplo.test", whatsapp: "11900000001", papeis: ["CLIENTE"] })),
  );
});

describe("/agendar/dados com sessão (Fatia 20)", () => {
  test("A3: nome e e-mail vêm de /api/sessao (no-store, same-origin), e a reserva fica nesse nome", async () => {
    const pedidos: Request[] = [];
    servidor.use(
      http.get(`${BFF}/sessao`, ({ request }) => {
        pedidos.push(request);
        return HttpResponse.json({
          autenticado: true,
          usuario: { id: "u1", nome: "Cliente Teste", email: "cliente@exemplo.test" },
          papeis: ["CLIENTE"],
        });
      }),
    );
    render(
      <SessaoProvider>
        <ReservaDados />
      </SessaoProvider>,
    );
    await waitFor(() => expect(pedidos.length).toBeGreaterThan(0));
    expect(pedidos[0].cache).toBe("no-store");
    expect(pedidos[0].credentials).toBe("same-origin");
    // 25C-2 (A45): com conta, nome, e-mail e WhatsApp já vêm preenchidos nos campos, só para leitura
    expect(await screen.findByLabelText("Nome")).toHaveValue("Cliente Teste");
    expect(screen.getByLabelText("Nome")).toHaveAttribute("readonly");
    expect(screen.getByLabelText("E-mail")).toHaveValue("cliente@exemplo.test");
    await waitFor(() => expect(screen.getByLabelText("WhatsApp")).toHaveValue("11900000001"));
  });

  test("A4: o título é Seus dados e o indicador mostra 2 · Pagamento como etapa atual (25C-2), sem quarta etapa", async () => {
    renderizar(<ReservaDados />, CLIENTE);
    expect(await screen.findByRole("heading", { level: 1, name: "Seus dados" })).toBeInTheDocument();
    const etapas = screen.getByRole("navigation", { name: "Etapas do agendamento" });
    expect(etapas).toHaveTextContent("1 · Horário");
    expect(etapas).toHaveTextContent("2 · Pagamento");
    expect(etapas).toHaveTextContent("3 · Confirmação");
    expect(etapas.querySelectorAll("li")).toHaveLength(3);
    expect(etapas.querySelector('[aria-current="step"]')).toHaveTextContent("2 · Pagamento");
  });
});
