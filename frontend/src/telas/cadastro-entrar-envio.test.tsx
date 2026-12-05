import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { POLITICA_PRIVACIDADE } from "@/testes/dados";
import { BFF, delay, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, roteador, zerarNavegacao } from "@/testes/navegacao";
import { renderizar } from "@/testes/render";
import { EsqueletoDeFormulario } from "@/componentes/EstadoDaConsulta";
import { Cadastro } from "./Cadastro";
import { Entrar } from "./Entrar";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

beforeEach(() => {
  zerarNavegacao();
  definirBusca("");
  servidor.use(
    http.get(`${BFF}/politica-privacidade`, () => HttpResponse.json(POLITICA_PRIVACIDADE)),
    // o aoEnviar chama sessao.atualizar() depois do POST; sem este handler o pedido fica pendente e o setState
    // explode no teardown do Vitest com cobertura ("window is not defined")
    http.get(`${BFF}/sessao`, () =>
      HttpResponse.json({ autenticado: true, usuario: { id: "u", nome: "F" }, papeis: ["CLIENTE"] }),
    ),
  );
});

describe("envio de cadastro e entrar (Fatia 20)", () => {
  test("A1: ao enviar o cadastro, o botão vira 'Criando conta…', com aria-busy, região viva, foco no controle e um só pedido", async () => {
    let posts = 0;
    servidor.use(
      http.post(`${BFF}/auth/cadastro`, async () => {
        posts++;
        await delay(80);
        return HttpResponse.json(
          { usuario: { id: "u", nome: "F" }, deveTrocarSenha: false, sessao: true },
          { status: 201 },
        );
      }),
    );
    const { user } = renderizar(<Cadastro />);
    await user.type(screen.getByLabelText("Nome"), "Fulana de Tal");
    await user.type(screen.getByLabelText("E-mail"), "fulana@exemplo.test");
    await user.type(screen.getByLabelText("WhatsApp"), "11900000002");
    await user.type(screen.getByLabelText("Senha"), "senha-bem-longa-123");
    const botao = screen.getByRole("button", { name: "Criar conta" });
    await user.click(botao);
    const ocupado = screen.getByRole("button", { name: "Criando conta…" });
    expect(ocupado).toHaveAttribute("aria-busy", "true");
    expect(ocupado).toHaveAttribute("aria-disabled", "true");
    expect(ocupado).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Criando conta…");
    expect(screen.getByText("Pode levar um instante.")).toBeInTheDocument();
    fireEvent.submit(ocupado.closest("form")!);
    await waitFor(() => expect(posts).toBe(1));
    await waitFor(() => expect(roteador.push).toHaveBeenCalled());
  });

  test("A2: ao enviar o entrar, o botão vira 'Entrando…', com aria-busy, região viva, foco no controle e um só pedido", async () => {
    let posts = 0;
    servidor.use(
      http.post(`${BFF}/auth/login`, async () => {
        posts++;
        await delay(80);
        return HttpResponse.json({ usuario: { id: "u", nome: "F", papeis: ["CLIENTE"] }, deveTrocarSenha: false });
      }),
    );
    const { user } = renderizar(<Entrar />);
    await user.type(screen.getByLabelText("E-mail"), "fulana@exemplo.test");
    await user.type(screen.getByLabelText("Senha"), "senha-bem-longa-123");
    await user.click(screen.getByRole("button", { name: "Entrar" }));
    const ocupado = screen.getByRole("button", { name: "Entrando…" });
    expect(ocupado).toHaveAttribute("aria-busy", "true");
    expect(ocupado).toHaveAttribute("aria-disabled", "true");
    expect(ocupado).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Entrando…");
    fireEvent.submit(ocupado.closest("form")!);
    await waitFor(() => expect(posts).toBe(1));
    await waitFor(() => expect(roteador.push).toHaveBeenCalled());
  });

  test("A12: o esqueleto do formulário reserva a altura dos campos, com status e aria-busy, e não é só o texto de espera", () => {
    const { container } = renderizar(<EsqueletoDeFormulario />);
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status).toHaveTextContent("Só um instante, já estamos trazendo.");
    expect(container.querySelectorAll(".esqueleto-campo")).toHaveLength(3);
    expect(container.querySelector(".esqueleto-botao")).toBeTruthy();
    expect(container.querySelector(".esqueleto-formulario")).toBeTruthy();
  });
});
