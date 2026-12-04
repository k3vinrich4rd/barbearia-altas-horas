import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { zerarNavegacao } from "@/testes/navegacao";
import { barbeiroAdmin } from "@/testes/painel";
import { ADMIN, fixarRelogio, renderizar } from "@/testes/render";
import { CadastroDeBarbeiros } from "./CadastroDeBarbeiros";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();
beforeEach(() => {
  zerarNavegacao();
  fixarRelogio();
});
afterEach(() => vi.useRealTimers());

describe("barbeiros: WhatsApp comercial alinhado ao contrato (de 10 a 13 dígitos)", () => {
  test("D226: a mensagem diz de 10 a 13 números, a máscara não corta em 11 e 13 dígitos são enviados inteiros", async () => {
    servidor.use(
      http.get(`${BFF}/admin/barbeiros`, () => HttpResponse.json([barbeiroAdmin({ nomeExibicao: "Eduardo Candido" })])),
    );
    const posts: Record<string, unknown>[] = [];
    servidor.use(
      http.post(`${BFF}/admin/barbeiros`, async ({ request }) => {
        posts.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json(barbeiroAdmin({ id: "novo", nomeExibicao: "Novo Barbeiro" }), { status: 201 });
      }),
    );
    const { user } = renderizar(<CadastroDeBarbeiros />, ADMIN);
    await user.click(await screen.findByRole("button", { name: "Novo barbeiro" }));
    await user.type(screen.getByLabelText("Nome de exibição"), "Novo Barbeiro");
    const campo = screen.getByLabelText("WhatsApp comercial");

    await user.type(campo, "119000");
    await user.click(screen.getByRole("button", { name: "Salvar barbeiro" }));
    expect(await screen.findByText(/Digite o DDD e o número \(de 10 a 13 números\)\./)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("10 ou 11");
    expect(posts).toHaveLength(0);

    await user.clear(campo);
    await user.type(campo, "5511912345678");
    expect(campo).toHaveValue("+55 (11) 91234-5678"); // 13 dígitos: nada cortado em 11
    await user.click(screen.getByRole("button", { name: "Salvar barbeiro" }));
    await vi.waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ nomeExibicao: "Novo Barbeiro", whatsapp: "5511912345678" });
  });
});
