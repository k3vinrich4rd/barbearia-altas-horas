import { screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { ServicosDaHome } from "@/componentes/ListaDeServicos";
import { SEIS_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { renderizar } from "@/testes/render";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

async function renderizarLista(servicos: typeof SEIS_SERVICOS) {
  servidor.use(http.get(`${BFF}/servicos`, () => HttpResponse.json(servicos)));
  renderizar(<ServicosDaHome />);
  const bloco = (await screen.findByRole("heading", { name: "Tabela de preços" })).closest("section")!;
  await within(bloco).findAllByRole("listitem");
  return bloco;
}

describe('"Serviços" na home (Fatia 16, F5; tabela de preços da Fatia 25B)', () => {
  test("A10: com todos os serviços da mesma duração, o apoio fala dela uma vez e cada linha mostra os minutos; nome e preço em cada linha, e o link da linha leva ao agendamento", async () => {
    const bloco = await renderizarLista(SEIS_SERVICOS);
    expect(bloco).toHaveAttribute("id", "servicos");
    expect(within(bloco).getByText("Serviços")).toBeInTheDocument();
    expect(
      within(bloco).getByText("Todos os atendimentos têm 60 minutos, com um cliente por vez."),
    ).toBeInTheDocument();

    const linhas = within(bloco).getAllByRole("listitem");
    expect(linhas).toHaveLength(6);
    for (const s of SEIS_SERVICOS) {
      const linha = linhas.find((l) => l.textContent?.includes(s.nome))!;
      expect(linha, s.nome).toBeDefined();
      expect(linha).toHaveTextContent("60 min");
      expect(linha).toHaveTextContent(s.precoFormatado.replace(",00", ""));
      expect(within(linha).getByRole("link", { name: `Agendar ${s.nome}` })).toHaveAttribute(
        "href",
        `/agendar?servicoId=${s.id}`,
      );
    }
    // a ordem é a do cardápio por categoria (D245): cabelo (clássico, degradê, moderno, acabamento), barba, tratamentos
    expect(linhas[4]).toHaveTextContent("Barba Completa / Desenhada");
    expect(linhas[5]).toHaveTextContent("Descoloração / Platinado (química)");
    expect(linhas[5]).toHaveTextContent("R$ 80");
    // a lista completa é esta: sem "Agendar este serviço" e sem "Ver todos"
    expect(within(bloco).queryByText(/Agendar este serviço/)).toBeNull();
    expect(within(bloco).queryByRole("link", { name: /Ver todos/ })).toBeNull();
    expect(within(bloco).getAllByRole("link")).toHaveLength(6);
  });

  test("A10: com durações diferentes, a duração aparece em cada linha e o apoio não cita minutos", async () => {
    const variados = SEIS_SERVICOS.map((s, i) => ({ ...s, duracaoMin: i === 0 ? 30 : 60 }));
    const bloco = await renderizarLista(variados);
    expect(within(bloco).getByText("Toque em um serviço para ver os horários.")).toBeInTheDocument();
    const linhas = within(bloco).getAllByRole("listitem");
    for (const s of variados) {
      const linha = linhas.find((l) => l.textContent?.includes(s.nome))!;
      expect(linha).toHaveTextContent(`${s.duracaoMin} min`);
      expect(linha).toHaveTextContent(s.precoFormatado.replace(",00", ""));
    }
    expect(within(bloco).queryByText(/Todos os atendimentos têm/)).toBeNull();
  });
});
