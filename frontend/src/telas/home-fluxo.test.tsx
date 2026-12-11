import { screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import Home from "@/app/page";
import { Rodape } from "@/componentes/Rodape";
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

  // A7 substituído pela Fatia 21 (A2, D230): o herói ganhou a foto da fachada; cada foto continua aparecendo 1× só.
  test("A7: a fachada de perto aparece 1×, só no herói; em onde-estamos a porta é desenhada (Fatia 23, A12)", async () => {
    usarApi();
    const { container } = await renderizarHome();
    const com = (nome: string) =>
      [...container.querySelectorAll("img")].filter((img) => img.getAttribute("src")?.includes(nome));
    // Fatia 23 (A12): o prédio visto da rua virou desenho em onde-estamos; a foto da rua aparece 1×, em "O salão" (Fatia 25B)
    expect(com("fachada-rua-313")).toHaveLength(1);
    expect(container.querySelector("#o-salao")!.contains(com("fachada-rua-313")[0])).toBe(true);
    expect(container.querySelector("#onde-estamos img")).toBeNull();
    expect(container.querySelector("#onde-estamos svg.fachada-ilustrada")).not.toBeNull();
    expect(com("fachada-frente")).toHaveLength(1);
    expect(container.querySelector("#inicio")!.contains(com("fachada-frente")[0])).toBe(true);
    expect(com("salao-vitrine")).toEqual([]);
  });

  test("A6: um retrato do Eduardo, dentro de quem-somos; #barbeiro não existe", async () => {
    usarApi();
    const { container } = await renderizarHome();
    // o retrato é a foto de "Quem somos" (figure.retrato-eduardo); as fotos de "O salão" e os prêmios são outra coisa (25B, A17)
    const retratos = [...container.querySelectorAll("figure.retrato-eduardo img")];
    expect(retratos).toHaveLength(1);
    expect(container.querySelector("#quem-somos")!.contains(retratos[0])).toBe(true);
    expect(container.querySelector("#barbeiro")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Quem corta o seu cabelo" })).toBeNull();
  });
});
