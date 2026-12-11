// Fatia 19, A13 a A15: ajuda no /entrar, textos mais claros e o aviso do dia fechado em /agendar.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import Home from "@/app/page";
import { DUVIDAS } from "@/conteudo/historia";
import { BARBEIRO, CINCO_SERVICOS, SEIS_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, zerarNavegacao } from "@/testes/navegacao";
import { fixarRelogio, renderizar } from "@/testes/render";
import { Agendar } from "./Agendar";
import { ConsultaVisitante } from "./ConsultaVisitante";
import { Entrar } from "./Entrar";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const WHATSAPP_PUBLICO = "11900000009";
const barbeiroPublico = { ...BARBEIRO, nomeExibicao: "Eduardo Candido", whatsapp: WHATSAPP_PUBLICO };

beforeEach(() => zerarNavegacao());
afterEach(() => vi.useRealTimers());

describe("textos do acabamento (Fatia 19)", () => {
  test("A13: /entrar mostra 'Esqueceu a senha?' com links para /reserva e para o WhatsApp público", async () => {
    servidor.use(http.get(`${BFF}/barbeiros`, () => HttpResponse.json([barbeiroPublico])));
    definirBusca("");
    renderizar(<Entrar />);
    const ajuda = (await screen.findByText(/Esqueceu a senha\?/)).closest("p")!;
    const whatsapp = await within(ajuda).findByRole("link", { name: /fale com o Eduardo no WhatsApp/ });
    expect(ajuda).toHaveTextContent(
      /Esqueceu a senha\? Consulte sua reserva pelo número e código, ou fale com o Eduardo no WhatsApp/,
    );
    expect(within(ajuda).getByRole("link", { name: "Consulte sua reserva" })).toHaveAttribute("href", "/reserva");
    expect(whatsapp).toHaveAttribute("href", expect.stringMatching(/^https:\/\/wa\.me\/5511900000009/));
    expect(whatsapp).toHaveAttribute("rel", "noopener noreferrer");
  });

  test("A14: 'Pague pelo site' (nenhum 'Pague no app'), a dica da /reserva e o prazo de pagamento explicado sem número fixo", async () => {
    servidor.use(
      http.get(`${BFF}/servicos`, () => HttpResponse.json(SEIS_SERVICOS)),
      http.get(`${BFF}/barbeiros`, () => HttpResponse.json([barbeiroPublico])),
      http.get(`${BFF}/alcance`, () =>
        HttpResponse.json({ atualizadoEm: "2026-11-27T00:00:00Z", totalCidades: 0, totalBairros: 0, regioes: [] }),
      ),
    );
    const { container, unmount } = renderizar(<Home />);
    await screen.findByText("Descoloração / Platinado (química)");
    const home = container.textContent ?? "";
    expect(home).not.toMatch(/Pague no app/);
    expect(home.match(/Pague pelo site/g)).toHaveLength(2);
    // (Fatia 25B: o bloco "Antes de pagar" saiu da home; o texto segue em conteudo/historia.ts)
    // o prazo é configurável no painel: a dúvida explica o contador e o pedido de mais tempo, sem número fixo (A19 da Fatia 14)
    const prazo = DUVIDAS.find((d) => d.pergunta === "E se eu não pagar no prazo?")?.resposta ?? "";
    expect(prazo).toMatch(/contador na tela de pagamento/);
    expect(prazo).toMatch(/pedir mais tempo/);
    expect(prazo).not.toMatch(/\d+\s*(min|minutos)/i);
    unmount();

    definirBusca("");
    renderizar(<ConsultaVisitante />);
    expect(screen.getByText("O número e o código estão na confirmação que você recebeu.")).toBeInTheDocument();
  });

  test("A15: a fila de dias não traz dia fechado (domingo e segunda); o domingo pedido em 'Outro dia' diz 'Fechado aos domingos e segundas.'", async () => {
    fixarRelogio("2026-12-01T08:00:00-03:00"); // ter 01/12/2026: a tira vai de ter 1 a seg 7
    definirBusca(`servicoId=${CINCO_SERVICOS[1].id}`);
    const aberto = (data: string) => ({
      aberto: true,
      motivoFechado: null,
      inicio: `${data}T09:00:00-03:00`,
      fim: `${data}T20:00:00-03:00`,
      almoco: null,
    });
    const fechado = { aberto: false, motivoFechado: "FORA_DO_EXPEDIENTE", inicio: null, fim: null, almoco: null };
    servidor.use(
      http.get(`${BFF}/servicos`, () => HttpResponse.json(CINCO_SERVICOS)),
      http.get(`${BFF}/barbeiros`, () => HttpResponse.json([BARBEIRO])),
      http.get(`${BFF}/disponibilidade`, ({ request }) => {
        const data = new URL(request.url).searchParams.get("data")!;
        const dia = new Date(`${data}T12:00:00Z`).getUTCDay();
        const fora = dia === 0 || dia === 1;
        return HttpResponse.json({
          data,
          fuso: "America/Sao_Paulo",
          servicoId: CINCO_SERVICOS[1].id,
          duracaoMin: 30,
          barbeiros: [
            {
              barbeiroId: BARBEIRO.id,
              nomeExibicao: BARBEIRO.nomeExibicao,
              horarios: fora ? [] : [`${data}T10:00:00-03:00`],
              expediente: fora ? fechado : aberto(data),
            },
          ],
        });
      }),
    );
    renderizar(<Agendar />);
    // Fatia 25C-1: a fila "Próximo dia livre" só traz dias com horário; domingo e segunda não entram
    const fila = await screen.findByRole("radiogroup", { name: "Próximo dia livre" });
    await waitFor(() => expect(within(fila).getByRole("radio", { name: /^ter 1/ })).toBeChecked());
    expect(
      within(fila)
        .getAllByRole("radio")
        .map((r) => r.closest("label")?.textContent),
    ).toEqual(["ter 1 dez", "qua 2 dez", "qui 3 dez", "sex 4 dez"]);
    expect(within(fila).queryByRole("radio", { name: /^dom/ })).toBeNull();
    // o domingo ainda se alcança por "Outro dia", e a tela diz que está fechado
    fireEvent.change(screen.getByLabelText("Outro dia"), { target: { value: "2026-12-06" } });
    expect(await screen.findByText("Fechado aos domingos e segundas.")).toHaveAttribute("role", "status");
  });
});
