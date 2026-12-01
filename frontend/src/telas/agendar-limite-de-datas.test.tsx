import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BARBEIRO, CINCO_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, zerarNavegacao } from "@/testes/navegacao";
import { fixarRelogio, renderizar } from "@/testes/render";
import { Agendar } from "./Agendar";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

// Fatia 18 (D222): hoje é ter 01/12/2026 e o limite de 365 dias cai em qua 01/12/2027.
const LIMITE = "2027-12-01";
const consultadas: string[] = [];

beforeEach(() => {
  zerarNavegacao();
  consultadas.length = 0;
  fixarRelogio("2026-12-01T09:00:00-03:00");
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(CINCO_SERVICOS)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json([BARBEIRO])),
    http.get(`${BFF}/disponibilidade`, ({ request }) => {
      const data = new URL(request.url).searchParams.get("data")!;
      consultadas.push(data);
      return HttpResponse.json({
        data,
        fuso: "America/Sao_Paulo",
        servicoId: CINCO_SERVICOS[1].id,
        duracaoMin: 60,
        ultimaDataAgendavel: LIMITE,
        barbeiros: [
          {
            barbeiroId: BARBEIRO.id,
            nomeExibicao: BARBEIRO.nomeExibicao,
            horarios: data > LIMITE ? [] : [`${data}T10:00:00-03:00`],
          },
        ],
      });
    }),
  );
});
afterEach(() => vi.useRealTimers());

describe("limite de datas no calendário de /agendar", () => {
  test("A8: com a data-limite em 01/12/2027, o 'Outro dia' tem max 2027-12-01 e o dia 02/12/2027 não é escolhível (cai no último dia permitido)", async () => {
    definirBusca(`servicoId=${CINCO_SERVICOS[1].id}`);
    renderizar(<Agendar />);
    const dia = await screen.findByLabelText("Outro dia");
    await waitFor(() => expect(dia).toHaveAttribute("max", LIMITE));
    expect(dia).toHaveAttribute("min", "2026-12-01");

    fireEvent.change(dia, { target: { value: "2027-12-02" } });
    await waitFor(() => expect(dia).toHaveValue(LIMITE));
    expect(await screen.findByText("Dá para marcar até 01/12/2027.")).toBeInTheDocument();
    // o último dia permitido continua escolhível
    await screen.findByRole("button", { name: "10:00" });
    expect(consultadas).toContain(LIMITE);
  });

  test("A9: com data=3200-01-01 na URL, /agendar cai no último dia permitido e mostra 'Dá para marcar até 01/12/2027.'", async () => {
    definirBusca(`servicoId=${CINCO_SERVICOS[1].id}&data=3200-01-01`);
    renderizar(<Agendar />);
    expect(await screen.findByText("Dá para marcar até 01/12/2027.")).toBeInTheDocument();
    expect(screen.getByLabelText("Outro dia")).toHaveValue(LIMITE);
    await screen.findByRole("button", { name: "10:00" });
  });

  test("A9: o mesmo limite vale no modo WhatsApp (?via=whatsapp usa o mesmo calendário)", async () => {
    definirBusca(`via=whatsapp&servicoId=${CINCO_SERVICOS[1].id}&data=2030-05-05`);
    renderizar(<Agendar />);
    expect(await screen.findByText("Dá para marcar até 01/12/2027.")).toBeInTheDocument();
    expect(screen.getByLabelText("Outro dia")).toHaveValue(LIMITE);
  });
});
