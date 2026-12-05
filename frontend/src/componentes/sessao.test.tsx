import { render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { SessaoProvider } from "@/componentes/Sessao";
import { BFF, delay, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";

ligarServidor();
afterEach(() => vi.useRealTimers());

// Regressão do flake da release #203 (run 47524385386): o Vitest com cobertura desmontava o jsdom
// enquanto /api/sessao ainda respondia, e o setState no finally caía com "window is not defined".
// O teste torna isso determinístico: desmonta, faz `window` sumir (como o teardown) e só então libera a resposta.
// Sem a guarda de montado em Sessao.tsx, o setState roda sem `window` e vira erro não tratado; com a guarda, nada.
test("a resposta tardia de /api/sessao, depois do unmount e sem window, não dispara erro nenhum", async () => {
  let liberar: (v?: unknown) => void = () => {};
  const atrasado = new Promise((r) => {
    liberar = r;
  });
  servidor.use(
    http.get(`${BFF}/sessao`, async () => {
      await atrasado;
      return HttpResponse.json({ autenticado: false });
    }),
  );
  const { unmount } = render(
    <SessaoProvider>
      <span>x</span>
    </SessaoProvider>,
  );
  unmount();
  const janela = globalThis.window;
  const erros: unknown[] = [];
  const registrar = (e: unknown) => erros.push(e);
  process.on("unhandledRejection", registrar);
  process.on("uncaughtException", registrar);
  try {
    vi.stubGlobal("window", undefined);
    liberar();
    await delay(50);
  } finally {
    vi.stubGlobal("window", janela);
    process.off("unhandledRejection", registrar);
    process.off("uncaughtException", registrar);
  }
  expect(erros).toEqual([]);
});
