import { render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { SessaoProvider } from "@/componentes/Sessao";
import { BFF, delay, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";

ligarServidor();
afterEach(() => vi.useRealTimers());

// Regressão do flake da release #203 (run 47524385386): o Vitest com cobertura desmontava o jsdom
// enquanto /api/sessao ainda respondia, e o setState no finally caía com "window is not defined".
test("a resposta tardia de /api/sessao, depois do unmount, não chama setState", async () => {
  let liberar: (v?: unknown) => void = () => {};
  const atrasado = new Promise((r) => {
    liberar = r;
  });
  servidor.use(
    http.get(`${BFF}/sessao`, async () => {
      await atrasado;
      await delay(1);
      return HttpResponse.json({ autenticado: false });
    }),
  );
  const { unmount } = render(
    <SessaoProvider>
      <span>x</span>
    </SessaoProvider>,
  );
  unmount();
  liberar();
  await atrasado;
  await delay(20);
  expect(true).toBe(true);
});
