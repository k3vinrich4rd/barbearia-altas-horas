import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { BFF, erro, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { zerarNavegacao } from "@/testes/navegacao";
import { configuracaoAdmin } from "@/testes/painel";
import { ADMIN, renderizar } from "@/testes/render";
import { CadastroDeConfiguracao } from "./CadastroDeConfiguracao";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();
beforeEach(() => zerarNavegacao());

describe("limite de datas no painel (Fatia 18, D222)", () => {
  test("A12: Configuração da agenda mostra 365 em 'Até quantos dias à frente dá para marcar', recusa fora de 7 a 730 e salva 90", async () => {
    const atual = configuracaoAdmin({ version: 4 });
    const puts: Record<string, unknown>[] = [];
    servidor.use(
      http.get(`${BFF}/admin/configuracao`, () => HttpResponse.json(atual)),
      http.put(`${BFF}/admin/configuracao`, async ({ request }) => {
        const corpo = (await request.json()) as Record<string, unknown>;
        puts.push(corpo);
        if (corpo.version !== atual.version) return erro(409, "CONFLITO_DE_VERSAO");
        return HttpResponse.json({ ...atual, ...corpo, version: atual.version + 1 });
      }),
    );
    const { user } = renderizar(<CadastroDeConfiguracao />, ADMIN);

    const campo = await screen.findByLabelText("Até quantos dias à frente dá para marcar");
    expect(campo).toHaveValue("365");

    // fora do intervalo do contrato: erro no campo e nada sai para a API
    for (const invalido of ["6", "731"]) {
      await user.clear(campo);
      await user.type(campo, invalido);
      await user.click(screen.getByRole("button", { name: "Salvar regras" }));
      expect(screen.getByText("Informe um número de 7 a 730.")).toBeInTheDocument();
    }
    expect(puts).toHaveLength(0);

    await user.clear(campo);
    await user.type(campo, "90");
    await user.click(screen.getByRole("button", { name: "Salvar regras" }));
    await vi.waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]).toMatchObject({ horizonteDias: 90, version: 4 });
    expect("fuso" in puts[0]).toBe(false);
    expect(await screen.findByText(/Valem a partir da próxima requisição/)).toBeInTheDocument();
  });
});
