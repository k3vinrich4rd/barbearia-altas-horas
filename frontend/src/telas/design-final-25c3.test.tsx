// Fatia 25C-3 (D-25C-9 a D-25C-11): confirmação (C09 e D06), WhatsApp com mensagem pronta (C10 e D07) e Meus agendamentos
// (C11 e D08) do design final de 07/12/2026. Critérios A52 a A54 do SDD da Fatia 25. Hoje nos testes é terça 15/12/2026.
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BARBEIRO, CINCO_SERVICOS, POLITICA_PAGAMENTO, reserva } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, zerarNavegacao } from "@/testes/navegacao";
import { ANONIMO, CLIENTE, fixarRelogio, renderizar } from "@/testes/render";
import { Agendar } from "./Agendar";
import { Confirmacao } from "./Confirmacao";
import { MeusAgendamentos } from "./MeusAgendamentos";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const NUMERO = "11996941689";
const CORTE = CINCO_SERVICOS[0];
const BARBA = CINCO_SERVICOS[3];
const texto = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

/** Liga ou desliga o "a partir de 60rem" (o jsdom não tem media query). */
function larguraDaTela(computador: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (consulta: string) => ({
      matches: computador && consulta.includes("60rem"),
      media: consulta,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }),
  });
}

const PAGA = (extra: Record<string, unknown> = {}) =>
  reserva({
    status: "CONFIRMADO",
    expiraEm: null,
    servico: { id: CORTE.id, nome: CORTE.nome, duracaoMin: 60 },
    servicos: [{ id: CORTE.id, nome: CORTE.nome, duracaoMin: 60, precoCentavos: 4500 }],
    inicio: "2026-12-15T10:00:00-03:00",
    fim: "2026-12-15T11:00:00-03:00",
    duracaoMin: 60,
    precoCentavos: 4500,
    precoFormatado: "R$ 45,00",
    pagamento: { metodo: "PIX", status: "PAGA", pagoEm: "2026-12-15T09:00:00-03:00" },
    ...extra,
  });

beforeEach(() => {
  zerarNavegacao();
  fixarRelogio("2026-12-15T08:00:00-03:00");
  servidor.use(
    http.get(`${BFF}/politica-pagamento`, () => HttpResponse.json(POLITICA_PAGAMENTO)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json([{ ...BARBEIRO, nomeExibicao: "Eduardo Candido", whatsapp: NUMERO }])),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  // @ts-expect-error o jsdom não define matchMedia: volta ao que era
  delete window.matchMedia;
});

function usarReservaDoVisitante(r: ReturnType<typeof PAGA>) {
  servidor.use(
    http.get(`${BFF}/agendamentos/guest/${r.id}`, () => HttpResponse.json(r)),
    http.get(`${BFF}/visitante`, () => HttpResponse.json({ reservaId: r.id, codigo: "K7Q-29M" })),
  );
}

describe("Fatia 25C-3: confirmação (C09 e D06)", () => {
  test("A52: no celular, 'Pagou, o horário é seu.' com o trecho em em, dia, hora e serviço, o código, os dois botões e o rodapé", async () => {
    larguraDaTela(false);
    const r = PAGA();
    usarReservaDoVisitante(r);
    renderizar(<Confirmacao reservaId={r.id} />, ANONIMO);

    const h1 = await screen.findByRole("heading", { level: 1 });
    expect(texto(h1)).toBe("Pagou, o horário é seu.");
    expect(h1.querySelector("em")).toHaveTextContent("seu.");
    expect(screen.getByText(/Terça, 15\/12, às 10:00 · Corte Clássico/)).toBeInTheDocument();
    const codigo = await screen.findByLabelText("Código");
    expect(codigo).toHaveValue("K7Q-29M");
    expect(codigo.closest(".codigo-reserva")).not.toBeNull();
    expect(screen.getByText("Guarde o código. O link da reserva foi para o seu e-mail.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Adicionar à minha agenda" })).toBeInTheDocument();
    const falar = screen.getByRole("link", { name: "Falar com o Eduardo (abre o WhatsApp)" });
    expect(falar).toHaveAttribute("href", `https://wa.me/55${NUMERO}`);
    expect(screen.getByRole("link", { name: "Voltar ao início" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("navigation", { name: "Etapas do agendamento" })).toHaveTextContent("3 · Confirmação");
  });

  test("A52: no computador a linha diz 'das 10:00 às 11:00' e o cartão traz Pagamento 'Pix · pago' e o total", async () => {
    larguraDaTela(true);
    const r = PAGA();
    usarReservaDoVisitante(r);
    renderizar(<Confirmacao reservaId={r.id} />, ANONIMO);

    expect(await screen.findByText(/Terça, 15\/12, das 10:00 às 11:00 · Corte Clássico/)).toBeInTheDocument();
    const cartao = screen.getByRole("complementary", { name: "Seu agendamento" });
    expect(texto(within(cartao).getByText("Pagamento").nextElementSibling)).toBe("Pix · pago");
    expect(texto(within(cartao).getByText("Total").nextElementSibling)).toBe("R$ 45");
    expect(within(cartao).getByRole("link", { name: "Voltar ao início" })).toBeInTheDocument();
  });

  test("A52: com vários serviços a confirmação mostra todos somados (nomes, duração e total)", async () => {
    larguraDaTela(true);
    const r = PAGA({
      servico: { id: CORTE.id, nome: CORTE.nome, duracaoMin: 60 },
      servicos: [
        { id: CORTE.id, nome: CORTE.nome, duracaoMin: 60, precoCentavos: 4500 },
        { id: BARBA.id, nome: BARBA.nome, duracaoMin: 60, precoCentavos: 3000 },
      ],
      fim: "2026-12-15T12:00:00-03:00",
      duracaoMin: 120,
      precoCentavos: 7500,
      precoFormatado: "R$ 75,00",
      pagamento: { metodo: "CARTAO_CREDITO", status: "PAGA", pagoEm: "2026-12-15T09:00:00-03:00" },
    });
    usarReservaDoVisitante(r);
    renderizar(<Confirmacao reservaId={r.id} />, ANONIMO);

    expect(await screen.findByText(/das 10:00 às 12:00 · Corte Clássico \/ Social \+ Barba Completa/)).toBeInTheDocument();
    const cartao = screen.getByRole("complementary", { name: "Seu agendamento" });
    expect(texto(within(cartao).getByText("Serviços").nextElementSibling)).toBe(
      `${CORTE.nome} + ${BARBA.nome}`,
    );
    expect(texto(within(cartao).getByText("Duração").nextElementSibling)).toBe("2 horas");
    expect(texto(within(cartao).getByText("Total").nextElementSibling)).toBe("R$ 75");
    expect(texto(within(cartao).getByText("Pagamento").nextElementSibling)).toBe("Cartão · pago");
  });

  test("A52: o .ics leva todos os serviços no título", async () => {
    larguraDaTela(false);
    const arquivos: Blob[] = [];
    URL.createObjectURL = vi.fn((b: Blob) => {
      arquivos.push(b);
      return "blob:teste";
    }) as typeof URL.createObjectURL;
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const r = PAGA({
      servicos: [
        { id: CORTE.id, nome: "Corte", duracaoMin: 60, precoCentavos: 4500 },
        { id: BARBA.id, nome: "Barba", duracaoMin: 60, precoCentavos: 3000 },
      ],
      fim: "2026-12-15T12:00:00-03:00",
    });
    usarReservaDoVisitante(r);
    const { user } = renderizar(<Confirmacao reservaId={r.id} />, ANONIMO);
    await user.click(await screen.findByRole("button", { name: "Adicionar à minha agenda" }));
    expect(await arquivos[0].text()).toContain("SUMMARY:Corte + Barba · Barbearia Altas Horas");
  });

  test("A52: com conta não há código do visitante, o rodapé leva ao início e a reserva ainda não paga não diz 'Pagou'", async () => {
    larguraDaTela(false);
    const r = PAGA({ status: "AGUARDANDO_PAGAMENTO", origem: "CLIENTE", pagamento: null });
    servidor.use(http.get(`${BFF}/agendamentos/${r.id}`, () => HttpResponse.json(r)));
    renderizar(<Confirmacao reservaId={r.id} />, CLIENTE);
    const h1 = await screen.findByRole("heading", { level: 1 });
    expect(texto(h1)).toBe("Sua reserva");
    expect(screen.queryByLabelText("Código")).toBeNull();
    expect(screen.getByText("Aguardando pagamento")).toBeInTheDocument();
    // issue 226: sem pagamento o horário ainda pode expirar, então não vai para a agenda; o contato continua
    expect(screen.queryByRole("button", { name: "Adicionar à minha agenda" })).toBeNull();
    expect(await screen.findByRole("link", { name: "Falar com o Eduardo (abre o WhatsApp)" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar ao início" })).toBeInTheDocument();
  });
});

/** Dias e horários livres de terça a sábado, como no teste da 25C-1. */
function usarDisponibilidade() {
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(CINCO_SERVICOS)),
    http.get(`${BFF}/disponibilidade`, ({ request }) => {
      const consulta = new URL(request.url).searchParams;
      const data = consulta.get("data")!;
      const aberto = ![0, 1].includes(new Date(`${data}T12:00:00Z`).getUTCDay());
      return HttpResponse.json({
        data,
        fuso: "America/Sao_Paulo",
        servicoId: consulta.get("servicoId"),
        duracaoMin: 60,
        barbeiros: [
          {
            barbeiroId: BARBEIRO.id,
            nomeExibicao: "Eduardo Candido",
            horarios: aberto ? ["08", "09", "10"].map((h) => `${data}T${h}:00:00-03:00`) : [],
          },
        ],
      });
    }),
  );
}

describe("Fatia 25C-3: WhatsApp com mensagem pronta (C10 e D07)", () => {
  test("A53: no celular, o aviso, o serviço com Trocar, a mensagem pronta é o texto exato do link e não há passos", async () => {
    larguraDaTela(false);
    usarDisponibilidade();
    definirBusca(`via=whatsapp&servicoId=${BARBA.id}`);
    const { user, container } = renderizar(<Agendar />, ANONIMO);

    expect(await screen.findByRole("heading", { level: 1, name: "Horários livres do Eduardo" })).toBeInTheDocument();
    expect(
      screen.getByText("Aqui você só consulta. O horário só fica seu quando o Eduardo confirmar."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Etapas do agendamento" })).toBeNull();
    expect(container.querySelector(".cartao-servico-nome")).toHaveTextContent(BARBA.nome);
    expect(screen.getByRole("button", { name: "Trocar" })).toBeInTheDocument();
    expect(screen.queryByText("Mensagem que vai pronta")).toBeNull();

    await user.click(await screen.findByRole("radio", { name: /^qua 16/ }));
    await user.click(await screen.findByRole("radio", { name: "09:00" }));
    await user.type(await screen.findByLabelText("Seu nome"), "Lúcia");

    const caixa = (await screen.findByText("Mensagem que vai pronta")).closest(".mensagem-pronta") as HTMLElement;
    const exibida = caixa.querySelector(".mensagem-pronta-texto")!.textContent!;
    const link = await screen.findByRole("link", { name: "Pedir este horário no WhatsApp (abre o WhatsApp)" });
    const href = link.getAttribute("href")!;
    expect(href.startsWith(`https://wa.me/55${NUMERO}?text=`)).toBe(true);
    expect(decodeURIComponent(href.slice(href.indexOf("text=") + 5))).toBe(exibida);
    expect(exibida).toContain("Meu nome é Lúcia.");
    expect(exibida).toContain(`Serviço: ${BARBA.nome}`);
    expect(exibida).toContain("Dia: quarta, 16/12, às 09:00");
    expect(link).toHaveAttribute("target", "_blank");
  });

  test("A53: no computador a lista de serviços fica (sem Trocar) e o cartão traz serviço, dia, com e total", async () => {
    larguraDaTela(true);
    usarDisponibilidade();
    definirBusca(`via=whatsapp&servicoId=${BARBA.id}`);
    const { user } = renderizar(<Agendar />, ANONIMO);
    await screen.findByRole("heading", { level: 1, name: "Horários livres do Eduardo" });
    expect(await screen.findByRole("radio", { name: new RegExp(BARBA.nome) })).toBeChecked();
    expect(screen.queryByRole("button", { name: "Trocar" })).toBeNull();
    await user.click(await screen.findByRole("radio", { name: /^qua 16/ }));
    await user.click(await screen.findByRole("radio", { name: "09:00" }));
    const cartao = screen.getByRole("complementary", { name: "Seu agendamento" });
    expect(texto(within(cartao).getByText("Dia").nextElementSibling)).toBe("Qua, 16/12 · 09:00");
    expect(texto(within(cartao).getByText("Total").nextElementSibling)).toBe("R$ 30");
    expect(within(cartao).getByRole("button", { name: "Pedir este horário no WhatsApp" })).toBeEnabled();
    expect(within(cartao).getByText("O Eduardo responde e fecha o horário com você.")).toBeInTheDocument();
  });
});

describe("Fatia 25C-3: Meus agendamentos (C11 e D08)", () => {
  const itens = () => [
    PAGA({ id: "r-proximo", inicio: "2026-12-22T10:00:00-03:00", fim: "2026-12-22T11:00:00-03:00" }),
    PAGA({
      id: "r-primeiro",
      inicio: "2026-12-15T14:00:00-03:00",
      fim: "2026-12-15T15:00:00-03:00",
      pagamento: { metodo: "CARTAO_CREDITO", status: "PAGA", pagoEm: "2026-12-14T09:00:00-03:00" },
    }),
    PAGA({
      id: "r-atendido",
      status: "CONCLUIDO",
      inicio: "2026-11-15T09:00:00-03:00",
      fim: "2026-11-15T10:00:00-03:00",
      servico: { id: BARBA.id, nome: BARBA.nome, duracaoMin: 60 },
      servicos: [{ id: BARBA.id, nome: BARBA.nome, duracaoMin: 60, precoCentavos: 3000 }],
      precoCentavos: 3000,
      precoFormatado: "R$ 30,00",
    }),
  ];
  const usarLista = (lista: unknown[]) =>
    servidor.use(
      http.get(`${BFF}/me/agendamentos`, () =>
        HttpResponse.json({ pagina: 0, tamanho: 10, total: lista.length, itens: lista }),
      ),
    );

  test("A54: Próximo com o mais próximo em destaque, CONFIRMADO, preço, pago com cartão e Pix, Adicionar à agenda e Ver reserva", async () => {
    larguraDaTela(false);
    usarLista(itens());
    renderizar(<MeusAgendamentos />, CLIENTE);

    const proximo = (await screen.findByRole("heading", { level: 2, name: "Próximo" })).closest("section")!;
    const cartoes = within(proximo).getAllByRole("listitem");
    expect(cartoes).toHaveLength(2);
    // o mais próximo (15/12 às 14:00) vem primeiro e em destaque
    expect(cartoes[0]).toHaveAttribute("data-destaque", "true");
    expect(cartoes[1]).not.toHaveAttribute("data-destaque");
    expect(texto(cartoes[0])).toContain("Ter, 15/12 · 14:00");
    expect(texto(cartoes[0])).toContain("Confirmado");
    expect(texto(cartoes[0])).toContain(`${CORTE.nome} · R$ 45 · pago com cartão`);
    expect(texto(cartoes[1])).toContain("Ter, 22/12 · 10:00");
    expect(texto(cartoes[1])).toContain("pago com Pix");
    expect(within(cartoes[0]).getByRole("button", { name: "Adicionar à agenda: Ter, 15/12 · 14:00" })).toBeInTheDocument();
    // issue 226: o nome lido em voz alta diz de qual reserva é cada botão
    expect(within(cartoes[1]).getByRole("button", { name: "Adicionar à agenda: Ter, 22/12 · 10:00" })).toBeInTheDocument();
    expect(within(cartoes[0]).getByRole("link", { name: "Ver reserva: Ter, 15/12 · 14:00" })).toHaveAttribute(
      "href",
      "/agendar/confirmacao/r-primeiro",
    );
  });

  test("A54: Histórico com a etiqueta ATENDIDO e o atalho Agendar de novo (rodapé no celular)", async () => {
    larguraDaTela(false);
    usarLista(itens());
    renderizar(<MeusAgendamentos />, CLIENTE);

    const historico = (await screen.findByRole("heading", { level: 2, name: "Histórico" })).closest("section")!;
    const linha = within(historico).getByRole("listitem");
    expect(texto(linha)).toContain("Dom, 15/11 · 09:00");
    expect(texto(linha)).toContain("Atendido");
    expect(texto(linha)).toContain(`${BARBA.nome} · R$ 30 · pago com Pix`);
    const atalho = screen.getByRole("complementary", { name: "Atalhos" });
    const novo = within(atalho).getByRole("link", { name: "Agendar de novo" });
    const destino = new URL(novo.getAttribute("href")!, "http://localhost");
    expect(destino.pathname).toBe("/agendar");
    expect(destino.searchParams.get("servicoId")).toBe(BARBA.id);
  });

  test("A54: no computador o cartão Atalhos tem a nota do WhatsApp e o horário vai 'das 10:00 às 11:00' com o barbeiro", async () => {
    larguraDaTela(true);
    usarLista(itens());
    renderizar(<MeusAgendamentos />, CLIENTE);
    const atalhos = await screen.findByRole("complementary", { name: "Atalhos" });
    expect(within(atalhos).getByText("Para mudar um horário pago, fale com o Eduardo pelo WhatsApp.")).toBeInTheDocument();
    expect(within(atalhos).getByRole("button", { name: "Adicionar à agenda" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByText(/Ter, 15\/12 · 14:00 às 15:00/).length).toBeGreaterThan(0));
    expect(screen.getAllByText(/com Carlos Eduardo/).length).toBeGreaterThan(0);
  });

  test("A54: com vários serviços o Agendar de novo leva servicoIds e o cartão soma os nomes", async () => {
    larguraDaTela(false);
    usarLista([
      PAGA({
        status: "CONCLUIDO",
        servicos: [
          { id: CORTE.id, nome: "Corte", duracaoMin: 60, precoCentavos: 4500 },
          { id: BARBA.id, nome: "Barba", duracaoMin: 60, precoCentavos: 3000 },
        ],
        precoCentavos: 7500,
        precoFormatado: "R$ 75,00",
      }),
    ]);
    renderizar(<MeusAgendamentos />, CLIENTE);
    const historico = (await screen.findByRole("heading", { level: 2, name: "Histórico" })).closest("section")!;
    expect(texto(historico)).toContain("Corte + Barba · R$ 75");
    const link = within(historico).getByRole("link", { name: /Agendar de novo/ });
    const destino = new URL(link.getAttribute("href")!, "http://localhost");
    expect(destino.searchParams.get("servicoIds")).toBe(`${CORTE.id},${BARBA.id}`);
    expect(destino.searchParams.get("servicoId")).toBe(CORTE.id);
  });

  test("A54: sem agendamentos o atalho vira Agendar horário e o link vai a /agendar", async () => {
    larguraDaTela(false);
    usarLista([]);
    renderizar(<MeusAgendamentos />, CLIENTE);
    expect(await screen.findByText(/Você ainda não tem agendamentos/)).toBeInTheDocument();
    const atalho = screen.getByRole("complementary", { name: "Atalhos" });
    expect(within(atalho).getByRole("link", { name: "Agendar horário" })).toHaveAttribute("href", "/agendar");
  });
});
