// Fatia 17 (docs/sdd/fatia-17-whatsapp-com-horarios-livres.md), A6 a A11: /agendar?via=whatsapp só consulta os horários
// livres e leva o pedido para o WhatsApp, sem reserva e sem pagamento.
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BARBEIRO, CINCO_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, roteador, zerarNavegacao } from "@/testes/navegacao";
import { ANONIMO, fixarRelogio, renderizar } from "@/testes/render";
import { Agendar } from "./Agendar";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const NUMERO = "11900000001";
const EDUARDO = { ...BARBEIRO, nomeExibicao: "Eduardo Candido", whatsapp: NUMERO };
const SERVICO = CINCO_SERVICOS[0]; // Corte Clássico / Social · R$ 45,00 · 60 min na fixture
const SEXTA = "2026-11-27T07:00:00-03:00";
const posts: string[] = [];

function api(barbeiros: unknown[] = [EDUARDO]) {
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(CINCO_SERVICOS)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json(barbeiros)),
    http.get(`${BFF}/disponibilidade`, ({ request }) => {
      const data = new URL(request.url).searchParams.get("data");
      return HttpResponse.json({
        data,
        fuso: "America/Sao_Paulo",
        barbeiros: [
          {
            barbeiroId: EDUARDO.id,
            nomeExibicao: EDUARDO.nomeExibicao,
            horarios: data === "2026-11-27" ? [SEXTA, "2026-11-27T08:00:00-03:00"] : [],
          },
        ],
      });
    }),
    http.post(`${BFF}/agendamentos`, () => {
      posts.push("/agendamentos");
      return HttpResponse.json({}, { status: 201 });
    }),
    http.post(`${BFF}/agendamentos/guest`, () => {
      posts.push("/agendamentos/guest");
      return HttpResponse.json({}, { status: 201 });
    }),
  );
}

beforeEach(() => {
  zerarNavegacao();
  posts.length = 0;
  definirBusca("via=whatsapp");
  fixarRelogio("2026-11-26T10:00:00-03:00");
});
afterEach(() => vi.useRealTimers());

async function escolherHorario(user: ReturnType<typeof renderizar>["user"]) {
  await user.click(await screen.findByRole("radio", { name: new RegExp(SERVICO.nome) }));
  // Âncora no começo: o botão "Próximo livre: sex 27/11 às 07:00" também contém "sex 27".
  await user.click(await screen.findByRole("button", { name: /^sex 27/ }));
  await user.click(await screen.findByRole("button", { name: "07:00" }));
}

const textoDoLink = (href: string) => decodeURIComponent(href.slice(href.indexOf("text=") + 5));
const pedido = () => screen.findByRole("link", { name: "Pedir este horário no WhatsApp (abre o WhatsApp)" });

describe("modo WhatsApp de /agendar (Fatia 17)", () => {
  test("A6: título do Eduardo, o aviso, o botão Abrir o WhatsApp no topo; sem passos e sem a nota de pagamento antecipado", async () => {
    api();
    const { container } = renderizar(<Agendar />, ANONIMO);
    expect(await screen.findByRole("heading", { level: 1, name: "Horários livres do Eduardo" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Aqui você só consulta. Escolha o serviço e o horário e mande o pedido pelo WhatsApp. O horário só fica seu quando o Eduardo confirmar, e o pagamento é combinado direto com ele.",
      ),
    ).toBeInTheDocument();
    const abrir = await screen.findByRole("link", { name: "Abrir o WhatsApp do Eduardo (abre o WhatsApp)" });
    expect(abrir.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/55\d+\?text=/);
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1.compareDocumentPosition(abrir) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelector("ol.passos, [aria-label='Passos da reserva']")).toBeNull();
    expect(screen.queryByText(/Pagamento antecipado por Pix/)).toBeNull();
    expect(screen.queryByRole("heading", { name: "Agende seu horário" })).toBeNull();
  });

  test("A7: escolhido o serviço e o horário, não navega para /agendar/dados; aparece o campo Seu nome e o botão do pedido", async () => {
    api();
    const { user } = renderizar(<Agendar />, ANONIMO);
    await escolherHorario(user);
    expect(screen.getByLabelText("Seu nome")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pedir este horário no WhatsApp" })).toBeEnabled();
    expect(screen.queryByRole("link", { name: "Pedir este horário no WhatsApp (abre o WhatsApp)" })).toBeNull();
    expect(roteador.push).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Continuar" })).toBeNull();
  });

  test("A8: com o nome Lúcia, o href do pedido é wa.me/55… com exatamente a mensagem da decisão 5", async () => {
    api();
    const { user } = renderizar(<Agendar />, ANONIMO);
    await escolherHorario(user);
    await user.type(await screen.findByLabelText("Seu nome"), "Lúcia");
    const link = await pedido();
    const href = link.getAttribute("href")!;
    expect(href.startsWith(`https://wa.me/55${NUMERO}?text=`)).toBe(true);
    expect(textoDoLink(href)).toBe(
      [
        "Olá, Eduardo! Meu nome é Lúcia.",
        "Vi no site da Altas Horas e quero marcar:",
        `• Serviço: ${SERVICO.nome} (${SERVICO.precoFormatado} · ${SERVICO.duracaoMin} min)`,
        "• Dia: sexta, 27/11, às 07:00",
        "Esse horário ainda está livre?",
      ].join("\n"),
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  test("A9: sem nome, o pedido ainda não é um link wa.me e o Reservar este horário segue no lugar", async () => {
    api();
    const { user } = renderizar(<Agendar />, ANONIMO);
    await escolherHorario(user);
    expect(screen.queryByRole("link", { name: "Pedir este horário no WhatsApp (abre o WhatsApp)" })).toBeNull();
    expect(screen.getByRole("button", { name: "Pedir este horário no WhatsApp" })).toBeEnabled();
    expect(await screen.findByRole("link", { name: "Reservar este horário" })).toBeInTheDocument();
  });

  test("A10: pedir pelo WhatsApp não chama POST /agendamentos nem /agendamentos/guest", async () => {
    api();
    const { user } = renderizar(<Agendar />, ANONIMO);
    await escolherHorario(user);
    await user.type(await screen.findByLabelText("Seu nome"), "Lúcia");
    await user.click(await pedido());
    await new Promise((r) => setTimeout(r, 50));
    expect(posts).toEqual([]);
    expect(roteador.push).not.toHaveBeenCalled();
  });

  test('A11: "Reservar este horário" leva a /agendar/dados com o mesmo serviço, barbeiro e início', async () => {
    api();
    const { user } = renderizar(<Agendar />, ANONIMO);
    await escolherHorario(user);
    const reservar = await screen.findByRole("link", { name: "Reservar este horário" });
    const url = new URL(reservar.getAttribute("href")!, "http://x");
    expect(url.pathname).toBe("/agendar/dados");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      servicoId: SERVICO.id,
      barbeiroId: EDUARDO.id,
      inicio: SEXTA,
    });
    expect(within(reservar.closest("p") as HTMLElement).getByText(/Prefere pagar pelo app\?/)).toBeInTheDocument();
    await waitFor(() => expect(posts).toEqual([]));
  });
});
