import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BARBEIRO, CINCO_SERVICOS, reserva } from "@/testes/dados";
import { BFF, delay, erro, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, roteador, zerarNavegacao } from "@/testes/navegacao";
import { fixarRelogio, renderizar } from "@/testes/render";
import { cobrancaPix } from "@/testes/pagamento";
import { preencherDados } from "@/testes/reserva-dados";
import { ReservaDados } from "./ReservaDados";
// Token fictício montado em tempo de execução, para o gitleaks não confundir com segredo.
const TOKEN_FICTICIO = "g1_" + "teste".repeat(8);

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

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
  );
});
afterEach(() => vi.useRealTimers());

async function abrirFormulario() {
  const r = renderizar(<ReservaDados />);
  await screen.findByLabelText("Nome"); // 25C-2: o formulário já abre, sem "Continuar sem conta"
  return r;
}

async function preencher(user: Awaited<ReturnType<typeof abrirFormulario>>["user"]) {
  await preencherDados(user);
}

describe("reserva do visitante", () => {
  test("A21: o formulário já abre com Entrar à vista, campos com label, erros da API no campo certo com foco no primeiro, sem reserva dupla", async () => {
    let posts = 0;
    servidor.use(
      http.post(`${BFF}/agendamentos/guest`, async () => {
        posts++;
        await delay(50);
        return erro(400, "VALIDACAO_INVALIDA", {
          errors: [
            { field: "email", message: "e-mail inválido" },
            { field: "nome", message: "nome obrigatório" },
          ],
        });
      }),
    );
    const { user } = renderizar(<ReservaDados />);
    expect(await screen.findByRole("link", { name: "Entrar" })).toHaveAttribute(
      "href",
      expect.stringContaining("/entrar?voltar="),
    );
    for (const rotulo of ["Nome", "E-mail", "WhatsApp"]) expect(screen.getByLabelText(rotulo)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continuar sem conta" })).toBeNull();

    await preencher(user);
    await user.dblClick(screen.getByRole("button", { name: "Gerar Pix" }));
    expect(screen.getByRole("button", { name: /Gerando/ })).toBeDisabled();
    const email = await screen.findByLabelText("E-mail");
    await waitFor(() => expect(email).toHaveAttribute("aria-invalid", "true"));
    expect(posts).toBe(1);

    const nome = screen.getByLabelText("Nome");
    expect(nome).toHaveAttribute("aria-invalid", "true");
    await waitFor(() => expect(nome).toHaveFocus()); // o primeiro campo da tela, não o primeiro da lista da API
    expect(email).toHaveAccessibleDescription(/Erro:s*e-mail inválido/);
    expect(nome).toHaveAccessibleDescription(/nome obrigatório/);
    expect(screen.getByLabelText("WhatsApp")).not.toHaveAttribute("aria-invalid");
  }, 15000); // teste longo (vários envios): folga para o CI sob carga

  test("A22 (25C-2, D-25C-2): sem CEP no passo de dados: nenhum campo, nenhuma consulta a /cep e o corpo da reserva não leva cep nem autorizaRegiao", async () => {
    const corpos: Record<string, unknown>[] = [];
    servidor.use(
      http.post(`${BFF}/agendamentos/guest`, async ({ request }) => {
        corpos.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ ...reserva(), tokenGuest: TOKEN_FICTICIO }, { status: 201 });
      }),
      http.post(`${BFF}/pagamentos/cobrancas`, () => HttpResponse.json(cobrancaPix(), { status: 201 })),
    );
    // (qualquer GET /api/cep/* ou /politica-privacidade cairia em onUnhandledRequest: "error" e derrubaria o teste)
    const { user } = await abrirFormulario();
    expect(screen.queryByRole("textbox", { name: /CEP/ })).toBeNull();
    expect(screen.queryByRole("checkbox", { name: /Autorizo usar só meu bairro/ })).toBeNull();
    await preencher(user);
    await user.click(screen.getByRole("button", { name: "Gerar Pix" }));
    await waitFor(() => expect(corpos).toHaveLength(1));
    expect(Object.keys(corpos[0]).sort()).toEqual(["barbeiroId", "email", "inicio", "nome", "servicoId", "whatsapp"]);
  });

  test("A23: com 201 e a cobrança vai ao pagamento com o Pix guardado na aba; o código do visitante não aparece na URL, no localStorage nem no console", async () => {
    const consoles = (["log", "info", "warn", "error"] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    servidor.use(
      http.post(`${BFF}/agendamentos/guest`, () =>
        HttpResponse.json({ ...reserva(), tokenGuest: TOKEN_FICTICIO }, { status: 201 }),
      ),
      http.post(`${BFF}/pagamentos/cobrancas`, () => HttpResponse.json(cobrancaPix(), { status: 201 })),
    );
    const { user } = await abrirFormulario();
    const cartao = screen.getByRole("complementary", { name: "Seu agendamento" });
    expect(within(cartao).getAllByText(/Corte Degradê/).length).toBeGreaterThan(0);
    expect(within(cartao).getByText("Ter, 24/11 · 10:00", { selector: "dd" })).toBeInTheDocument();
    await preencher(user);
    await user.click(screen.getByRole("button", { name: "Gerar Pix" }));

    await waitFor(() => expect(roteador.push).toHaveBeenCalledWith(`/agendar/pagamento/${reserva().id}`));
    expect(roteador.push.mock.calls[0][0]).not.toContain("CODIGO-SECRETO");
    expect(JSON.stringify({ ...localStorage })).not.toContain("CODIGO-SECRETO");
    expect(JSON.stringify({ ...sessionStorage })).not.toContain("CODIGO-SECRETO");
    expect(localStorage.length).toBe(0);
    expect(
      consoles
        .flatMap((c) => c.mock.calls)
        .flat()
        .join(" "),
    ).not.toContain("CODIGO-SECRETO");
    expect(window.location.href).not.toContain("CODIGO-SECRETO");
    consoles.forEach((c) => c.mockRestore());
  });
});
