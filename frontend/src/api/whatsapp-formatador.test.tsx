import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { POLITICA_PRIVACIDADE } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { zerarNavegacao } from "@/testes/navegacao";
import { barbeiroAdmin } from "@/testes/painel";
import { ADMIN, CLIENTE, fixarRelogio, renderizar } from "@/testes/render";
import { MinhaConta } from "@/telas/MinhaConta";
import { CadastroDeBarbeiros } from "@/telas/painel/CadastroDeBarbeiros";
import { formatarWhatsapp } from "./formato-painel";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();
beforeEach(() => zerarNavegacao());
afterEach(() => vi.useRealTimers());

describe("formatador único do WhatsApp salvo (contrato: de 10 a 13 dígitos)", () => {
  test("D226: nacional de 10 e 11 dígitos com DDD; +55 (DD) só quando começa com 55; outro DDI só com + e os dígitos", () => {
    expect(formatarWhatsapp("1130001234")).toBe("(11) 3000-1234");
    expect(formatarWhatsapp("11912345678")).toBe("(11) 91234-5678");
    expect(formatarWhatsapp("551130001234")).toBe("+55 (11) 3000-1234");
    expect(formatarWhatsapp("5511912345678")).toBe("+55 (11) 91234-5678");
    // Sem 55 na frente: nada de cortar um DDI suposto de 2 dígitos.
    expect(formatarWhatsapp("351912345678")).toBe("+351912345678");
    expect(formatarWhatsapp("12125551234")).toBe("+12125551234");
    expect(formatarWhatsapp("4420912345678")).toBe("+4420912345678");
    expect(formatarWhatsapp("+44 20 9123 45678")).toBe("+4420912345678");
    // Fora da faixa do contrato: só os dígitos, sem máscara inventada.
    expect(formatarWhatsapp("123456789")).toBe("123456789");
    expect(formatarWhatsapp("12345678901234")).toBe("12345678901234");
  });

  test("A10: sem número (null ou undefined) devolve texto vazio, sem TypeError", () => {
    expect(() => formatarWhatsapp(null)).not.toThrow();
    expect(() => formatarWhatsapp(undefined)).not.toThrow();
    expect(formatarWhatsapp(null)).toBe("");
    expect(formatarWhatsapp(undefined)).toBe("");
    expect(formatarWhatsapp("")).toBe("");
  });

  test("D226: Meus dados mostra +55 (DD) para 55 e só + e os dígitos para outro DDI, como o painel", async () => {
    for (const [numero, esperado] of [
      ["351912345678", "+351912345678"],
      ["12125551234", "+12125551234"],
      ["5511912345678", "+55 (11) 91234-5678"],
    ]) {
      servidor.use(
        http.get(`${BFF}/me`, () =>
          HttpResponse.json({
            id: "u1",
            nome: "Cliente Teste",
            email: "c@exemplo.test",
            papeis: ["CLIENTE"],
            regiaoAutorizada: false,
            whatsapp: numero,
          }),
        ),
        http.get(`${BFF}/me/consentimentos`, () => HttpResponse.json([])),
        http.get(`${BFF}/politica-privacidade`, () => HttpResponse.json(POLITICA_PRIVACIDADE)),
      );
      const r = renderizar(<MinhaConta />, CLIENTE);
      const dd = (await screen.findByText("WhatsApp", { selector: "dt" })).nextElementSibling;
      expect(dd).toHaveTextContent(esperado);
      r.unmount();
    }
  });

  test("D226: a lista de barbeiros do painel usa o mesmo formatador", async () => {
    fixarRelogio();
    servidor.use(
      http.get(`${BFF}/admin/barbeiros`, () =>
        HttpResponse.json([barbeiroAdmin({ nomeExibicao: "Eduardo Candido", whatsapp: "351912345678" })]),
      ),
    );
    renderizar(<CadastroDeBarbeiros />, ADMIN);
    expect(await screen.findByText("+351912345678")).toBeInTheDocument();
  });
});
