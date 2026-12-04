import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Agendar } from "./Agendar";
import { BARBEIRO, CINCO_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, zerarNavegacao } from "@/testes/navegacao";
import { fixarRelogio, renderizar } from "@/testes/render";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const LIMITE = "2027-12-01";

beforeEach(() => {
  zerarNavegacao();
  fixarRelogio("2026-12-01T08:00:00-03:00");
  definirBusca(`servicoId=${CINCO_SERVICOS[1].id}`);
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(CINCO_SERVICOS)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json([BARBEIRO])),
    http.get(`${BFF}/disponibilidade`, ({ request }) => {
      const data = new URL(request.url).searchParams.get("data")!;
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
            horarios: [`${data}T10:00:00-03:00`],
          },
        ],
      });
    }),
  );
});
afterEach(() => vi.useRealTimers());

describe("Outro dia em pt-BR (Fatia 20)", () => {
  test("A10: com 05/12/2026 escolhido, a tela mostra 05/12/2026 e não 12/05/2026; o controle tem lang pt-BR e o valor segue ISO", async () => {
    renderizar(<Agendar />);
    const campo = await screen.findByLabelText("Outro dia");
    expect(campo).toHaveAttribute("lang", "pt-BR");
    fireEvent.change(campo, { target: { value: "2026-12-05" } });
    await waitFor(() => expect(campo).toHaveValue("2026-12-05"));
    expect(await screen.findByText(/Data escolhida: 05\/12\/2026/)).toBeInTheDocument();
    expect(screen.queryByText(/12\/05\/2026/)).toBeNull();
  });
});
