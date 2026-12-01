// Fatia 19, A12: as preferências de acessibilidade ficam lembradas (localStorage) e valem em todas as páginas.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { PainelDeAcessibilidade } from "./PainelDeAcessibilidade";

function limparPagina() {
  const html = document.documentElement;
  delete html.dataset.theme;
  delete html.dataset.contraste;
  delete html.dataset.movimento;
  document.body.style.zoom = "";
}
beforeEach(() => {
  window.localStorage.clear();
  limparPagina();
});
afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  limparPagina();
});

describe("preferências lembradas (Fatia 19)", () => {
  test("A12: tema claro e letra maior continuam aplicados ao remontar o painel; com localStorage quebrado nada falha", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<PainelDeAcessibilidade />);
    await user.click(screen.getByRole("button", { name: "Tema claro" }));
    await user.click(screen.getByRole("button", { name: /Aumentar o tamanho do texto/ }));
    expect(document.documentElement.dataset.theme).toBe("claro");
    expect(document.body.style.zoom).toBe("1.1");

    // outra página: a página nova nasce sem preferência aplicada e o painel remonta
    unmount();
    limparPagina();
    render(<PainelDeAcessibilidade />);
    expect(await screen.findByRole("button", { name: "Tema claro" })).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.theme).toBe("claro");
    expect(document.body.style.zoom).toBe("1.1");
    // as outras continuam desligadas
    expect(screen.getByRole("button", { name: "Alto contraste" })).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement.dataset.contraste).toBeUndefined();

    // sem preferência salva: o padrão da marca (escuro, letra 100%)
    cleanup();
    limparPagina();
    window.localStorage.clear();
    render(<PainelDeAcessibilidade />);
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(document.body.style.zoom).toBe("1");

    // armazenamento bloqueado (modo privado): ler e gravar lançam erro e a tela segue funcionando
    cleanup();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    render(<PainelDeAcessibilidade />);
    await user.click(screen.getByRole("button", { name: "Alto contraste" }));
    expect(screen.getByRole("button", { name: "Alto contraste" })).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.contraste).toBe("alto");
  });
});
