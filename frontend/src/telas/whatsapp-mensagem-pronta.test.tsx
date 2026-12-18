import { screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { OndeEstamos } from "@/componentes/OndeEstamos";
import { TEXTOS } from "@/conteudo/textos";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, zerarNavegacao } from "@/testes/navegacao";
import { renderizar } from "@/testes/render";
import { Entrar } from "./Entrar";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const NUMERO = "11996941689";
const MENSAGEM = TEXTOS.whatsappDiretoMensagem("Eduardo");
const HREF = `https://wa.me/55${NUMERO}?text=${encodeURIComponent(MENSAGEM)}`;

describe("mensagem pronta nos links wa.me (Fatia 20)", () => {
  test("A14: o número de Onde estamos e o link de /entrar usam o mesmo wa.me da home, com a mensagem curta em pt-BR", async () => {
    zerarNavegacao();
    definirBusca("");
    servidor.use(
      http.get(`${BFF}/barbeiros`, () =>
        HttpResponse.json([{ id: "b1", nomeExibicao: "Eduardo Candido", whatsapp: NUMERO }]),
      ),
    );
    const a = renderizar(<OndeEstamos />);
    const naHome = await screen.findByRole("link", { name: /Chamar no WhatsApp \(abre o WhatsApp\)/ });
    expect(naHome).toHaveAttribute("href", HREF);
    a.unmount();

    renderizar(<Entrar />);
    const noEntrar = await screen.findByRole("link", { name: /fale com o Eduardo no WhatsApp/ });
    expect(noEntrar).toHaveAttribute("href", HREF);
  });
});
