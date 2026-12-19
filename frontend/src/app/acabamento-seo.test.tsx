// Fatia 19, A6 e A7: dados estruturados da home (HairSalon) e robots.txt / sitemap.xml.
import { screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import Home from "@/app/page";
import { ROTAS_PUBLICAS } from "@/conteudo/app";
import { BARBEIRO, SEIS_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { renderizar } from "@/testes/render";
import robots from "./robots";
import sitemap from "./sitemap";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

describe("SEO local (Fatia 19)", () => {
  test("A6: a home tem um JSON-LD HairSalon com endereço, telefone e horário iguais aos de 'Onde estamos'", async () => {
    servidor.use(
      http.get(`${BFF}/servicos`, () => HttpResponse.json(SEIS_SERVICOS)),
      http.get(`${BFF}/barbeiros`, () =>
        HttpResponse.json([{ ...BARBEIRO, nomeExibicao: "Eduardo Candido", whatsapp: "11900000009" }]),
      ),
      http.get(`${BFF}/alcance`, () =>
        HttpResponse.json({ atualizadoEm: "2026-11-27T00:00:00Z", totalCidades: 0, totalBairros: 0, regioes: [] }),
      ),
    );
    const { container } = renderizar(<Home />);
    await screen.findByRole("link", { name: /Chamar no WhatsApp/ });
    const scripts = container.querySelectorAll('script[type="application/ld+json"]');
    expect(scripts).toHaveLength(1);
    const ld = JSON.parse(scripts[0].textContent ?? "");
    expect(ld["@type"]).toBe("HairSalon");
    expect(ld.name).toBe("Barbearia Altas Horas");
    // o mesmo que a seção mostra: rua e número, Osasco/SP, terça a sábado das 7h às 22h (último horário às 21h) e o WhatsApp público
    const onde = container.querySelector("#onde-estamos")!.textContent ?? "";
    expect(onde).toContain("São Judas Tadeu, 313");
    expect(ld.address.streetAddress).toContain("São Judas Tadeu, 313");
    expect([ld.address.addressLocality, ld.address.addressRegion]).toEqual(["Osasco", "SP"]);
    expect(onde).toContain("Terça a sábado 7h às 22h · último horário às 21h");
    expect(ld.openingHoursSpecification).toEqual([
      expect.objectContaining({
        dayOfWeek: ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        opens: "07:00",
        closes: "22:00",
      }),
    ]);
    expect(ld.telephone).toBe("+5511900000009");
    // o telefone vem do mesmo número do botão "Chamar no WhatsApp" (Fatia 25B: a tela não mostra o número escrito)
    expect(container.querySelector('#onde-estamos a[href^="https://wa.me/5511900000009"]')).not.toBeNull();
    // sem Instagram na tela (design final), sem `sameAs` nos dados estruturados: o JSON-LD só diz o que a seção mostra
    expect(ld.sameAs).toBeUndefined();
  });

  test("A7: o robots bloqueia as rotas privadas e o sitemap lista as 6 páginas públicas", () => {
    const regra = [robots().rules].flat()[0];
    expect(regra.userAgent).toBe("*");
    expect(regra.allow).toBe("/");
    expect(regra.disallow).toEqual(
      expect.arrayContaining([
        "/painel",
        "/meus-agendamentos",
        "/minha-conta",
        "/agendar/pagamento",
        "/agendar/confirmacao",
        "/pagamento-simulado",
        "/api",
      ]),
    );
    expect(robots().sitemap).toMatch(/\/sitemap\.xml$/);
    const urls = sitemap().map((s) => new URL(s.url).pathname);
    expect(urls).toHaveLength(6);
    expect(urls.sort()).toEqual(["/", "/agendar", "/cadastro", "/entrar", "/privacidade", "/reserva"].sort());
    expect(ROTAS_PUBLICAS).toHaveLength(6);
  });
});
