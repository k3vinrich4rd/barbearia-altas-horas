import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ligarServidor } from "@/testes/msw";
import { roteador, zerarNavegacao } from "@/testes/navegacao";
import { api, montar } from "@/testes/pagamento";
import { reserva } from "@/testes/dados";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

// "agora" fixo e timers falsos: o prazo vem do expiraEm da API (hoje 3 min), nunca de um número fixo no código.
beforeEach(() => {
  zerarNavegacao();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date("2026-11-18T08:00:00-03:00"));
});
afterEach(() => vi.useRealTimers());

const avancar = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const PRAZO_MS = new Date(reserva().expiraEm).getTime() - new Date("2026-11-18T08:00:00-03:00").getTime();

describe("prazo do pagamento", () => {
  // A API decide pelo relógio: com a tela do Pix aberta o acompanhamento consulta o status a cada 3 s, então o teste conta
  // o que a tela mostra e para de contar leituras quando o estado vira final.
  const depoisDoPrazo = () => Date.now() >= new Date(reserva().expiraEm).getTime();

  test("A29: mostra o tempo restante vindo do expiraEm e só a API decide (expirado)", async () => {
    let leituras = 0;
    api({
      status: () => {
        leituras++;
        return depoisDoPrazo() ? "EXPIRADO" : "AGUARDANDO_PAGAMENTO";
      },
    });
    montar({}, { pix: true });
    expect(await screen.findByText("03:00")).toBeInTheDocument();
    await avancar(60_000);
    expect(screen.getByText("02:00")).toBeInTheDocument();
    expect(screen.getByText(/Faltam 2 minutos para pagar/)).toBeInTheDocument();
    // o relógio sozinho não encerra: antes de a API dizer EXPIRADO a tela segue com o Pix
    expect(screen.queryByRole("heading", { name: "O tempo para pagar acabou" })).toBeNull();

    await avancar(PRAZO_MS - 60_000 + 1000);
    expect(await screen.findByRole("heading", { name: "O tempo para pagar acabou" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Escolher horário de novo" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/agendar\?servicoId=/),
    );
    expect(screen.queryByRole("button", { name: "Copiar código Pix" })).toBeNull();
    const aoExpirar = leituras;
    await avancar(20_000);
    expect(leituras).toBe(aoExpirar); // estado final: a tela para de consultar
  });

  test("A29: se pagou no limite (CONFIRMADO) segue para a confirmação; se a API ainda diz AGUARDANDO, o relógio sozinho não encerra", async () => {
    api({ status: () => (depoisDoPrazo() ? "CONFIRMADO" : "AGUARDANDO_PAGAMENTO") });
    const { unmount } = montar({}, { pix: true });
    await screen.findByText("03:00");
    await avancar(PRAZO_MS + 1000);
    await vi.waitFor(() => expect(roteador.push).toHaveBeenCalledWith(`/agendar/confirmacao/${reserva().id}`));
    unmount();
    vi.setSystemTime(new Date("2026-11-18T08:00:00-03:00"));

    api({ status: () => "AGUARDANDO_PAGAMENTO" });
    montar({}, { pix: true });
    await screen.findByText("03:00");
    await avancar(PRAZO_MS + 1000);
    expect(await screen.findByText("00:00")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copiar código Pix" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "O tempo para pagar acabou" })).toBeNull();
  });

  test("A19: o prazo mostrado vem só do expiraEm: com 3 min a tela mostra 03:00 e, mudando o expiraEm para 10 min, mostra 10:00", async () => {
    const agora = new Date("2026-11-18T08:00:00-03:00").getTime();
    const em = (min: number) => new Date(agora + min * 60_000).toISOString();
    api({ expiraEm: em(3) });
    const { unmount } = montar({}, { pix: true });
    expect(await screen.findByText("03:00")).toBeInTheDocument();
    unmount();

    api({ expiraEm: em(10) });
    montar({}, { pix: true });
    expect(await screen.findByText("10:00")).toBeInTheDocument();
    expect(screen.queryByText("03:00")).toBeNull();
  });
});
