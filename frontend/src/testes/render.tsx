import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import type { EstadoDaSessao } from "@/api/bff";
import { SessaoProvider } from "@/componentes/Sessao";
import { vi } from "vitest";

export const ANONIMO: EstadoDaSessao = { autenticado: false };
export const CLIENTE: EstadoDaSessao = {
  autenticado: true,
  usuario: { id: "u1", nome: "Cliente Teste", email: "cliente@exemplo.test" },
  papeis: ["CLIENTE"],
};
export const ADMIN: EstadoDaSessao = {
  autenticado: true,
  usuario: { id: "u2", nome: "Admin Teste", email: "admin@exemplo.test" },
  papeis: ["ADMIN"],
};

/** Renderiza a tela dentro da sessão (sem chamar /api/sessao) e devolve o `user` do user-event. */
export function renderizar(
  ui: ReactElement,
  sessao: EstadoDaSessao = ANONIMO,
  opcoesUsuario: Parameters<typeof userEvent.setup>[0] = {},
) {
  const user = userEvent.setup(opcoesUsuario);
  return { user, ...render(<SessaoProvider inicial={sessao}>{ui}</SessaoProvider>) };
}

/** Relógio de teste (spec: vi.setSystemTime). Só a data é falsa: timers continuam reais. */
export function fixarRelogio(iso = "2026-11-18T08:00:00-03:00") {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(iso));
}

/** Abre a reserva do cliente (clique no nome, na grade ou na lista) e devolve a região "Reserva" (PDF, E03 e F02). */
export async function abrirReserva(nome: RegExp | string): Promise<HTMLElement> {
  const botoes = await screen.findAllByRole("button", { name: nome });
  await userEvent.setup().click(botoes[0]);
  return screen.findByRole("complementary", { name: "Reserva" });
}

/** O item da lista do dia (celular) onde está o nome do cliente: guarda o estado da reserva em `data-estado`. */
export function itemDaLista(nome: RegExp | string): HTMLElement {
  const botao = screen.getAllByRole("button", { name: nome }).find((b) => b.closest("li.agenda-item"));
  if (!botao) throw new Error(`Sem item da lista para ${String(nome)}`);
  return botao.closest("li.agenda-item") as HTMLElement;
}
