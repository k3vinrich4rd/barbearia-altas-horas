import { screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import Home from "@/app/page";
import { formatarWhatsapp, Rodape } from "@/componentes/Rodape";
import { BARBEIRO, SEIS_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { renderizar } from "@/testes/render";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

// Fatia 16 (fluxo sem repetição): cada informação num lugar só e nenhuma seção sem finalidade.
const WHATSAPP_PUBLICO = "11900000009";
function usarApi(alcance = { atualizadoEm: "2026-11-27T00:00:00Z", totalCidades: 0, totalBairros: 0, regioes: [] }) {
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(SEIS_SERVICOS)),
    http.get(`${BFF}/barbeiros`, () =>
      HttpResponse.json([{ ...BARBEIRO, nomeExibicao: "Eduardo Candido", whatsapp: WHATSAPP_PUBLICO }]),
    ),
    http.get(`${BFF}/alcance`, () => HttpResponse.json(alcance)),
  );
}

async function renderizarHome() {
  const r = renderizar(
    <>
      <Home />
      <Rodape />
    </>,
  );
  await screen.findByText("Descoloração / Platinado (química)");
  await new Promise((fim) => setTimeout(fim, 50));
  return r;
}

describe("home: fluxo sem repetição (Fatia 16)", () => {
  test("A8: sem dado de alcance, a seção 'De onde vêm nossos clientes' não existe (nem o 'Em breve')", async () => {
    usarApi();
    const { container } = await renderizarHome();
    expect(container.querySelector("#alcance")).toBeNull();
    expect(screen.queryByText(/Em breve/)).toBeNull();
  });

  test("A21: nenhum total de clientes na home (nem número de pessoas, nem de atendimentos)", async () => {
    usarApi();
    const { container } = await renderizarHome();
    expect(container.textContent).not.toMatch(/\d[\d.]*\s*(clientes|pessoas|atendimentos|cortes feitos)/i);
    expect(container.textContent).not.toMatch(/(clientes|pessoas) atendid/i);
  });

  test('A5: endereço, "Terça a sábado" e o WhatsApp formatado 1× cada, em onde-estamos; "Amor na ponta da tesoura" 1×; "Prêmio Barbeiros do Brasil" no máximo 2×, só em quem-somos', async () => {
    usarApi();
    const { container } = await renderizarHome();
    await screen.findByRole("link", { name: /\(11\) 90000-0009/ });
    const texto = container.textContent ?? "";
    const vezes = (t: string | RegExp, em = texto) => em.split(t).length - 1;
    const onde = container.querySelector("#onde-estamos")?.textContent ?? "";
    const whatsapp = formatarWhatsapp(WHATSAPP_PUBLICO);
    for (const fato of ["R. São Judas Tadeu, 313", "Terça a sábado", whatsapp]) {
      expect(vezes(fato), fato).toBe(1);
      expect(vezes(fato, onde), `${fato} em onde-estamos`).toBe(1);
    }
    expect(vezes("Amor na ponta da tesoura")).toBe(1);
    const quemSomos = container.querySelector("#quem-somos")?.textContent ?? "";
    expect(vezes("Prêmio Barbeiros do Brasil")).toBeLessThanOrEqual(2);
    expect(vezes("Prêmio Barbeiros do Brasil", quemSomos)).toBe(vezes("Prêmio Barbeiros do Brasil"));
  });

  // A7 substituído pela Fatia 21 (A2, D230): o herói ganhou a foto da fachada; cada foto continua aparecendo 1× só.
  test("A7: a fachada de perto aparece 1×, só no herói; em onde-estamos a porta é desenhada (Fatia 23, A12)", async () => {
    usarApi();
    const { container } = await renderizarHome();
    const com = (nome: string) =>
      [...container.querySelectorAll("img")].filter((img) => img.getAttribute("src")?.includes(nome));
    // Fatia 23 (A12): o prédio visto da rua virou desenho em onde-estamos; nenhuma img da rua na home
    expect(com("fachada-rua-313")).toEqual([]);
    expect(container.querySelector("#onde-estamos svg.fachada-ilustrada")).not.toBeNull();
    expect(com("fachada-frente")).toHaveLength(1);
    expect(container.querySelector("#inicio")!.contains(com("fachada-frente")[0])).toBe(true);
    expect(com("salao-vitrine")).toEqual([]);
  });

  test("A6: um retrato do Eduardo, dentro de quem-somos; #barbeiro não existe", async () => {
    usarApi();
    const { container } = await renderizarHome();
    // o retrato é a foto da seção; as fotos dos marcos da linha do tempo (.grade-fotos) são outra coisa (TF-1)
    const retratos = [...container.querySelectorAll("img")].filter(
      (img) => /^Eduardo Candido/.test(img.alt) && !img.closest(".grade-fotos"),
    );
    expect(retratos).toHaveLength(1);
    expect(container.querySelector("#quem-somos")!.contains(retratos[0])).toBe(true);
    expect(container.querySelector("#barbeiro")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Quem corta o seu cabelo" })).toBeNull();
  });

  test('A12: no máximo 2 links wa.me na home: o "Ou abrir o WhatsApp direto" (Como marcar) e o contato em onde-estamos; o rodapé não tem', async () => {
    usarApi();
    const { container } = await renderizarHome();
    await screen.findByRole("link", { name: /\(11\) 90000-0009/ });
    const links = [...container.querySelectorAll<HTMLAnchorElement>('a[href*="wa.me"]')];
    expect(links.length).toBeGreaterThanOrEqual(1);
    expect(links.length).toBeLessThanOrEqual(2);
    const comoMarcar = container.querySelector("#como-marcar")!;
    const onde = container.querySelector("#onde-estamos")!;
    for (const link of links) expect(comoMarcar.contains(link) || onde.contains(link), link.href).toBe(true);
    expect(container.querySelector("footer")!.querySelector('a[href*="wa.me"]')).toBeNull();
  });
});
