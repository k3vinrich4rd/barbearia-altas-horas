import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { BARBEIRO } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { useContatoPublico } from "./Rodape";

ligarServidor();
beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

test("com a API acordando, o contato público tenta de novo e o WhatsApp aparece", async () => {
  let pedidos = 0;
  servidor.use(
    http.get(`${BFF}/barbeiros`, () => {
      pedidos += 1;
      return pedidos === 1
        ? new HttpResponse("<html></html>", { status: 503, headers: { "content-type": "text/html" } })
        : HttpResponse.json([{ ...BARBEIRO, whatsapp: "11912345678" }]);
    }),
  );
  const { result } = renderHook(() => useContatoPublico(true));
  await waitFor(() => expect(pedidos).toBe(1));
  expect(result.current.numero).toBeUndefined();
  await vi.advanceTimersByTimeAsync(3100);
  await waitFor(() => expect(result.current.numero).toBe("11912345678"));
  expect(pedidos).toBe(2);
});
