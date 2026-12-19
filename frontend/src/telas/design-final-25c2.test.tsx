// Fatia 25C-2 (D-25C-1, D-25C-2, D-25C-3, D-25C-5, D-25C-6): dados e pagamento num passo só (C05 e D03) e a tela do Pix
// (C06 a C08, D04 e D05) do design final de 07/12/2026. Critérios A45 a A51 do SDD da Fatia 25.
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { limparCobrancasDaAba, lerCobranca } from "@/api/cobranca-da-aba";
import { irParaForaDoSite } from "@/api/navegar";
import { BARBEIRO, CINCO_SERVICOS, CPF_DE_TESTE, POLITICA_PAGAMENTO, reserva } from "@/testes/dados";
import { CPF_SINTETICO_DIGITOS } from "@/testes/cpf-sintetico";
import { BFF, erro, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, roteador, zerarNavegacao } from "@/testes/navegacao";
import { cobrancaPix, montar, api as apiDoPagamento } from "@/testes/pagamento";
import { preencherDados } from "@/testes/reserva-dados";
import { CLIENTE, fixarRelogio, renderizar } from "@/testes/render";
import { Pagamento } from "./Pagamento";
import { ReservaDados } from "./ReservaDados";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
vi.mock("qrcode", () => ({ default: { toDataURL: vi.fn(async () => "data:image/png;base64,QR") } }));
vi.mock("@/api/navegar", async (original) => ({
  ...(await original<typeof import("@/api/navegar")>()),
  irParaForaDoSite: vi.fn(),
}));
ligarServidor();

const INICIO = "2026-11-24T10:00:00-03:00";
const URL_DO_CARTAO = "https://checkout.exemplo.test/pagar/abc";
const WHATSAPP = "11996941689";
const mascara = (d: string) => `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
const formasDoCpf = [CPF_SINTETICO_DIGITOS, mascara(CPF_SINTETICO_DIGITOS), CPF_SINTETICO_DIGITOS.slice(0, 9)];
const temCpf = (texto: string) => formasDoCpf.some((f) => texto.includes(f));

beforeEach(() => {
  zerarNavegacao();
  fixarRelogio();
  vi.mocked(irParaForaDoSite).mockClear();
  definirBusca(
    new URLSearchParams({ servicoId: CINCO_SERVICOS[1].id, barbeiroId: BARBEIRO.id, inicio: INICIO }).toString(),
  );
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(CINCO_SERVICOS)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json([{ ...BARBEIRO, whatsapp: WHATSAPP }])),
    http.get(`${BFF}/me`, () =>
      HttpResponse.json({
        id: "u1",
        nome: "Cliente Teste",
        email: "cliente@exemplo.test",
        whatsapp: "11900000001",
        papeis: ["CLIENTE"],
      }),
    ),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  limparCobrancasDaAba();
});

/** Conta as chamadas de reserva e de cobrança e devolve as respostas combinadas. */
function usarApi(
  opcoes: { cobranca?: () => Response | Promise<Response>; reserva?: () => Response | Promise<Response> } = {},
) {
  const chamadas = {
    reservas: 0,
    cobrancas: [] as Record<string, unknown>[],
    ordem: [] as string[],
    chaves: [] as string[],
  };
  servidor.use(
    http.post(`${BFF}/agendamentos/guest`, () => {
      chamadas.reservas++;
      chamadas.ordem.push("reserva");
      return opcoes.reserva?.() ?? HttpResponse.json({ ...reserva(), tokenGuest: "x" }, { status: 201 });
    }),
    http.post(`${BFF}/agendamentos`, () => {
      chamadas.reservas++;
      chamadas.ordem.push("reserva");
      return opcoes.reserva?.() ?? HttpResponse.json(reserva({ origem: "CLIENTE" }), { status: 201 });
    }),
    http.post(`${BFF}/pagamentos/cobrancas`, async ({ request }) => {
      chamadas.ordem.push("cobranca");
      chamadas.chaves.push(request.headers.get("x-idempotency-key") ?? "");
      chamadas.cobrancas.push((await request.json()) as Record<string, unknown>);
      return opcoes.cobranca?.() ?? HttpResponse.json(cobrancaPix(), { status: 201 });
    }),
  );
  return chamadas;
}

describe("Fatia 25C-2: dados e pagamento num passo só (C05 e D03)", () => {
  test("A45: Nome, E-mail, WhatsApp, CPF, aceite com link, Pix marcado e Cartão, os 3 minutos e nenhum CEP", async () => {
    renderizar(<ReservaDados />);
    expect(await screen.findByRole("heading", { level: 1, name: "Seus dados" })).toBeInTheDocument();
    for (const rotulo of ["Nome", "E-mail", "WhatsApp"]) expect(screen.getByLabelText(rotulo)).toBeInTheDocument();

    // CPF (D-25C-3): rótulo do banco, formata enquanto digita, só números no teclado, sem preenchimento automático
    const cpf = screen.getByLabelText("CPF (o banco pede para o Pix)");
    expect(cpf).toHaveAttribute("inputmode", "numeric");
    expect(cpf).toHaveAttribute("autocomplete", "off");

    const aceite = screen.getByRole("checkbox", { name: /Li e aceito a política de agendamento/ });
    expect(aceite).not.toBeChecked();
    expect(screen.getByRole("link", { name: "política de agendamento" })).toHaveAttribute("href", "/privacidade");

    const grupo = screen.getByRole("group", { name: "Forma de pagamento" });
    expect(within(grupo).getByRole("radio", { name: "Pix" })).toBeChecked();
    expect(within(grupo).getByRole("radio", { name: "Cartão" })).not.toBeChecked();
    expect(screen.getByText(/Ao gerar o Pix, o horário fica guardado por/)).toHaveTextContent(
      "Ao gerar o Pix, o horário fica guardado por 3 minutos.",
    );
    expect(screen.getByText("3 minutos").tagName).toBe("STRONG");

    // D-25C-2: sem campo de CEP nem caixinha de região
    expect(screen.queryByRole("textbox", { name: /CEP/ })).toBeNull();
    expect(screen.queryByLabelText(/CEP/)).toBeNull();
    expect(screen.queryByRole("checkbox", { name: /bairro|região/i })).toBeNull();

    // Cartão muda o rótulo do CPF e o texto do prazo
    fireEvent.click(within(grupo).getByRole("radio", { name: "Cartão" }));
    expect(screen.getByLabelText("CPF (o banco pede para o pagamento)")).toBeInTheDocument();
    expect(screen.getByText(/O horário fica guardado por/)).toHaveTextContent("3 minutos");
  });

  test("A45: o CPF é formatado 000.000.000-00 enquanto a pessoa digita", async () => {
    const { user } = renderizar(<ReservaDados />);
    const cpf = await screen.findByLabelText(/^CPF/);
    await user.type(cpf, "11122233344");
    expect(cpf).toHaveValue("111.222.333-44");
    await user.clear(cpf);
    await user.type(cpf, "1112");
    expect(cpf).toHaveValue("111.2");
  });

  test("A45: com conta, nome, e-mail e WhatsApp vêm preenchidos", async () => {
    renderizar(<ReservaDados />, CLIENTE);
    expect(await screen.findByLabelText("Nome")).toHaveValue("Cliente Teste");
    expect(screen.getByLabelText("E-mail")).toHaveValue("cliente@exemplo.test");
    await waitFor(() => expect(screen.getByLabelText("WhatsApp")).toHaveValue("11900000001"));
  });

  test("A46: o botão diz Gerar Pix (ou Pagar com cartão) e só habilita com tudo válido, o CPF válido e o aceite marcado", async () => {
    const { user } = renderizar(<ReservaDados />);
    const botao = await screen.findByRole("button", { name: "Gerar Pix" });
    expect(botao).toBeDisabled();

    await user.type(screen.getByLabelText("Nome"), "Fulano de Tal");
    await user.type(screen.getByLabelText("E-mail"), "fulano-sem-arroba");
    await user.type(screen.getByLabelText("WhatsApp"), "11900000001");
    await user.type(screen.getByLabelText(/^CPF/), CPF_DE_TESTE);
    await user.click(screen.getByLabelText(/Li e aceito/));
    expect(botao).toBeDisabled(); // e-mail sem arroba
    await user.clear(screen.getByLabelText("E-mail"));
    await user.type(screen.getByLabelText("E-mail"), "fulano@exemplo.test");
    expect(botao).toBeEnabled();

    await user.clear(screen.getByLabelText(/^CPF/));
    await user.type(screen.getByLabelText(/^CPF/), "111.111.111-11"); // dígitos repetidos: não vale
    expect(botao).toBeDisabled();
    await user.clear(screen.getByLabelText(/^CPF/));
    await user.type(screen.getByLabelText(/^CPF/), CPF_DE_TESTE);
    expect(botao).toBeEnabled();
    await user.click(screen.getByLabelText(/Li e aceito/));
    expect(botao).toBeDisabled(); // sem o aceite
    await user.click(screen.getByLabelText(/Li e aceito/));

    await user.click(screen.getByRole("radio", { name: "Cartão" }));
    expect(screen.getByRole("button", { name: "Pagar com cartão" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Gerar Pix" })).toBeNull();
  });

  test("A46: um clique faz a reserva e depois a cobrança; com dois cliques rápidos a API recebe um POST de cada", async () => {
    const chamadas = usarApi();
    const { user } = renderizar(<ReservaDados />);
    await preencherDados(user);
    await user.dblClick(await screen.findByRole("button", { name: "Gerar Pix" }));
    await waitFor(() => expect(roteador.push).toHaveBeenCalledWith(`/agendar/pagamento/${reserva().id}`));
    expect(chamadas.reservas).toBe(1);
    expect(chamadas.cobrancas).toHaveLength(1);
    expect(chamadas.ordem).toEqual(["reserva", "cobranca"]);
    expect(chamadas.cobrancas[0]).toMatchObject({
      reservaId: reserva().id,
      metodo: "PIX",
      cpf: CPF_DE_TESTE,
      aceitePolitica: true,
      versaoPolitica: POLITICA_PAGAMENTO.versao,
    });
    // o Pix fica guardado só na aba (sem CPF) para a tela do pagamento
    expect(lerCobranca(reserva().id)?.pix?.copiaECola).toBe("SIMULADO-0001-ABCDEF");
    expect(lerCobranca(reserva().id)).not.toHaveProperty("cpfMascarado");
  });

  test("A46: com conta, a reserva é POST /agendamentos e o botão do cartão Seu agendamento envia o formulário", async () => {
    const chamadas = usarApi();
    const { user } = renderizar(<ReservaDados />, CLIENTE);
    await preencherDados(user, { conta: true });
    const cartao = screen.getByRole("complementary", { name: "Seu agendamento" });
    expect(within(cartao).getAllByRole("button")).toHaveLength(1);
    await user.click(within(cartao).getByRole("button", { name: "Gerar Pix" }));
    await waitFor(() => expect(roteador.push).toHaveBeenCalled());
    expect(chamadas.ordem).toEqual(["reserva", "cobranca"]);
    expect(chamadas.reservas).toBe(1);
  });

  test("A47: 400 CPF_INVALIDO mostra o erro no campo, o CPF não aparece em lugar nenhum, a reserva é a mesma e o novo clique não cria outra", async () => {
    const consoles = (["log", "info", "warn", "error"] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    let falha = true;
    const chamadas = usarApi({
      cobranca: () => (falha ? erro(400, "CPF_INVALIDO") : HttpResponse.json(cobrancaPix(), { status: 201 })),
    });
    const { user } = renderizar(<ReservaDados />);
    await preencherDados(user);
    await user.click(screen.getByRole("button", { name: "Gerar Pix" }));

    const campo = await screen.findByLabelText(/^CPF/);
    await waitFor(() => expect(campo).toHaveAttribute("aria-invalid", "true"));
    expect(campo).toHaveAccessibleDescription(/Esse CPF não confere/);
    await waitFor(() => expect(campo).toHaveFocus());
    expect(campo).toHaveValue(""); // o campo esvazia depois do envio, também no erro
    expect(temCpf(document.body.textContent ?? "")).toBe(false);
    expect(temCpf(document.body.innerHTML)).toBe(false);
    expect(document.querySelectorAll("[aria-live]").length).toBeGreaterThanOrEqual(0);
    for (const regiao of Array.from(document.querySelectorAll("[aria-live], [role=status], [role=alert]")))
      expect(temCpf(regiao.textContent ?? "")).toBe(false);
    expect(
      temCpf(
        consoles
          .flatMap((c) => c.mock.calls.flat())
          .map((a) => JSON.stringify(a) ?? String(a))
          .join(" "),
      ),
    ).toBe(false);
    expect(chamadas.reservas).toBe(1);
    // os outros dados ficam
    expect(screen.getByLabelText("Nome")).toHaveValue("Fulano de Tal");
    expect(screen.getByLabelText("E-mail")).toHaveValue("fulano@exemplo.test");

    falha = false;
    await user.type(campo, CPF_DE_TESTE);
    await user.click(screen.getByRole("button", { name: "Gerar Pix" }));
    await waitFor(() => expect(roteador.push).toHaveBeenCalledWith(`/agendar/pagamento/${reserva().id}`));
    expect(chamadas.reservas).toBe(1); // a mesma reserva
    expect(chamadas.cobrancas).toHaveLength(2);
    expect(chamadas.cobrancas[1].reservaId).toBe(reserva().id);
    expect(temCpf(window.location.href)).toBe(false);
  });

  test("A47: se o provedor falhar aparece o aviso de tente de novo, sem perder nome, e-mail e WhatsApp, e a reserva continua a mesma", async () => {
    let falha = true;
    const chamadas = usarApi({
      cobranca: () => (falha ? erro(502, "PROVEDOR_INDISPONIVEL") : HttpResponse.json(cobrancaPix(), { status: 201 })),
    });
    const { user } = renderizar(<ReservaDados />);
    await preencherDados(user);
    await user.click(screen.getByRole("button", { name: "Gerar Pix" }));
    await waitFor(() => expect(chamadas.cobrancas).toHaveLength(1));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveValue("Fulano de Tal");
    expect(screen.getByLabelText("E-mail")).toHaveValue("fulano@exemplo.test");
    expect(screen.getByLabelText("WhatsApp")).toHaveValue("(11) 90000-0001");
    expect(screen.getByLabelText(/^CPF/)).toHaveValue("");
    expect(screen.getByRole("button", { name: "Gerar Pix" })).toBeDisabled(); // falta o CPF de novo

    falha = false;
    await user.type(screen.getByLabelText(/^CPF/), CPF_DE_TESTE);
    await user.click(screen.getByRole("button", { name: "Gerar Pix" }));
    await waitFor(() => expect(roteador.push).toHaveBeenCalled());
    expect(chamadas.reservas).toBe(1);
  });
});

describe("Fatia 25C-2 com vários serviços (25E)", () => {
  test("A46: com servicoIds na URL o resumo soma nomes, duração e preço, e a reserva sai com servicoIds (visitante e conta); com um só, servicoId", async () => {
    const [CORTE, DEGRADE] = CINCO_SERVICOS;
    const corpos: Record<string, Record<string, unknown>> = {};
    usarApi();
    servidor.use(
      http.post(`${BFF}/agendamentos/guest`, async ({ request }) => {
        corpos.guest = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ ...reserva(), tokenGuest: "x" }, { status: 201 });
      }),
      http.post(`${BFF}/agendamentos`, async ({ request }) => {
        corpos.conta = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(reserva({ origem: "CLIENTE" }), { status: 201 });
      }),
    );
    const busca = (extra: string) =>
      definirBusca(`servicoId=${CORTE.id}${extra}&barbeiroId=${BARBEIRO.id}&inicio=${encodeURIComponent(INICIO)}`);

    busca(`&servicoIds=${CORTE.id},${DEGRADE.id}`);
    const visitante = renderizar(<ReservaDados />);
    const cartao = await screen.findByRole("complementary", { name: "Seu agendamento" });
    await within(cartao).findByText(`${CORTE.nome} + ${DEGRADE.nome}`, { selector: "dd" });
    expect(within(cartao).getByText("2 horas", { selector: "dd" })).toBeInTheDocument();
    expect(
      within(cartao).getByText(`R$ ${(CORTE.precoCentavos + DEGRADE.precoCentavos) / 100}`, { selector: "dd" }),
    ).toBeInTheDocument();
    await preencherDados(visitante.user);
    await visitante.user.click(screen.getByRole("button", { name: "Gerar Pix" }));
    await waitFor(() => expect(corpos.guest).toBeDefined());
    expect(corpos.guest.servicoIds).toEqual([CORTE.id, DEGRADE.id]);
    expect(corpos.guest).not.toHaveProperty("servicoId");
    visitante.unmount();
    limparCobrancasDaAba();

    const conta = renderizar(<ReservaDados />, CLIENTE);
    await preencherDados(conta.user, { conta: true });
    await conta.user.click(await screen.findByRole("button", { name: "Gerar Pix" }));
    await waitFor(() => expect(corpos.conta).toBeDefined());
    expect(corpos.conta.servicoIds).toEqual([CORTE.id, DEGRADE.id]);
    expect(corpos.conta).not.toHaveProperty("servicoId");
    conta.unmount();
    limparCobrancasDaAba();

    // um só serviço: a URL e o corpo ficam como antes
    delete corpos.conta;
    busca("");
    const unico = renderizar(<ReservaDados />, CLIENTE);
    await preencherDados(unico.user, { conta: true });
    await unico.user.click(await screen.findByRole("button", { name: "Gerar Pix" }));
    await waitFor(() => expect(corpos.conta).toBeDefined());
    expect(corpos.conta.servicoId).toBe(CORTE.id);
    expect(corpos.conta).not.toHaveProperty("servicoIds");
  });

  test("A46: lista torta (id fora do catálogo ou primeiro diferente do servicoId) mostra o aviso, bloqueia o pagamento e não manda nada", async () => {
    const [CORTE, DEGRADE] = CINCO_SERVICOS;
    const chamadas = usarApi();
    const fora = "00000000-0000-4000-8000-0000000000ff";
    for (const servicoIds of [`${CORTE.id},${fora},${DEGRADE.id}`, `${DEGRADE.id},${CORTE.id}`]) {
      definirBusca(
        `servicoId=${CORTE.id}&servicoIds=${servicoIds}&barbeiroId=${BARBEIRO.id}&inicio=${encodeURIComponent(INICIO)}`,
      );
      const { user, unmount } = renderizar(<ReservaDados />);
      const aviso = await screen.findByText(
        /Um dos serviços escolhidos não está mais disponível\. Volte e escolha de novo\./,
        {
          selector: "[role=alert] *, [role=alert]",
        },
      );
      expect(
        within(aviso.closest("[role=alert]") as HTMLElement).getByRole("link", { name: "Escolher horário" }),
      ).toHaveAttribute("href", "/agendar");
      await preencherDados(user);
      expect(screen.getByRole("button", { name: "Gerar Pix" })).toBeDisabled();
      unmount();
    }
    expect(chamadas.reservas).toBe(0);
  });

  test("A46: 'Alterar horário' devolve servicoId e servicoIds", async () => {
    const [CORTE, DEGRADE] = CINCO_SERVICOS;
    definirBusca(
      `servicoId=${CORTE.id}&servicoIds=${CORTE.id},${DEGRADE.id}&barbeiroId=${BARBEIRO.id}&inicio=${encodeURIComponent(INICIO)}`,
    );
    renderizar(<ReservaDados />);
    const cartao = await screen.findByRole("complementary", { name: "Seu agendamento" });
    await within(cartao).findByText(`${CORTE.nome} + ${DEGRADE.nome}`, { selector: "dd" });
    const voltar = new URL(screen.getByRole("link", { name: "Alterar horário" }).getAttribute("href")!, "http://x");
    expect(voltar.pathname).toBe("/agendar");
    expect(voltar.searchParams.get("servicoId")).toBe(CORTE.id);
    expect(voltar.searchParams.get("servicoIds")).toBe(`${CORTE.id},${DEGRADE.id}`);
  });
});

describe("Fatia 25C-2: chave de idempotência, cobrança em andamento e armazenamento da aba", () => {
  test("A46: trocar Pix por cartão ou mudar nome, e-mail ou WhatsApp zera a chave; sem mudar nada a repetição usa a mesma", async () => {
    const chaves: string[] = [];
    let reservas = 0;
    servidor.use(
      http.post(`${BFF}/agendamentos/guest`, () => {
        reservas++;
        return HttpResponse.json({ ...reserva(), tokenGuest: "x" }, { status: 201 });
      }),
      http.post(`${BFF}/pagamentos/cobrancas`, ({ request }) => {
        chaves.push(request.headers.get("x-idempotency-key") ?? "");
        return erro(502, "PROVEDOR_INDISPONIVEL");
      }),
    );
    const { user } = renderizar(<ReservaDados />);
    await preencherDados(user);
    const gerar = () => user.click(screen.getByRole("button", { name: /Gerar Pix|Pagar com cartão/ }));
    const cpf = () => user.type(screen.getByLabelText(/^CPF/), CPF_DE_TESTE);
    await gerar();
    await waitFor(() => expect(chaves).toHaveLength(1));
    await screen.findByRole("alert");
    await cpf();
    await gerar();
    await waitFor(() => expect(chaves).toHaveLength(2));
    expect(chaves[1]).toBe(chaves[0]); // repetição igual: mesma chave e mesma reserva
    expect(reservas).toBe(1);

    await screen.findByRole("alert");
    await user.click(screen.getByRole("radio", { name: "Cartão" })); // outro método: outro pedido
    await cpf();
    await gerar();
    await waitFor(() => expect(chaves).toHaveLength(3));
    expect(chaves[2]).not.toBe(chaves[1]);
    expect(reservas).toBe(1);

    await screen.findByRole("alert");
    await user.type(screen.getByLabelText("Nome"), "s"); // outro nome: outra reserva e outra chave
    await cpf();
    await gerar();
    await waitFor(() => expect(chaves).toHaveLength(4));
    expect(chaves[3]).not.toBe(chaves[2]);
    expect(reservas).toBe(2);
  });

  test("A47: COBRANCA_EM_ANDAMENTO leva à tela do pagamento da mesma reserva, sem aviso de erro", async () => {
    usarApi({ cobranca: () => erro(409, "COBRANCA_EM_ANDAMENTO") as never });
    const { user } = renderizar(<ReservaDados />);
    await preencherDados(user);
    await user.click(screen.getByRole("button", { name: "Gerar Pix" }));
    await waitFor(() => expect(roteador.push).toHaveBeenCalledWith(`/agendar/pagamento/${reserva().id}`));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("A51: o endereço do cartão que não vale não perde a cobrança: ela fica guardada na aba para a tela do pagamento", async () => {
    usarApi({
      cobranca: () =>
        HttpResponse.json(
          cobrancaPix({ metodo: "CARTAO_CREDITO", pix: null, cartao: { urlCheckout: "javascript:x" } }),
          {
            status: 201,
          },
        ),
    });
    const { user } = renderizar(<ReservaDados />);
    await user.click(await screen.findByRole("radio", { name: "Cartão" }));
    await preencherDados(user);
    await user.click(screen.getByRole("button", { name: "Pagar com cartão" }));
    expect(await screen.findByText(/não devolveu a página do cartão/)).toBeInTheDocument();
    expect(lerCobranca(reserva().id)).toBeDefined();
    expect(irParaForaDoSite).not.toHaveBeenCalled();
  });

  test("A51: o que está no sessionStorage só vale com o formato certo e da reserva da rota; EXPIRADO e CANCELADO apagam a entrada", async () => {
    const chave = `altas-horas:cobranca:${reserva().id}`;
    sessionStorage.setItem(chave, JSON.stringify({ ...cobrancaPix(), reservaId: "outra-reserva" }));
    expect(lerCobranca(reserva().id)).toBeUndefined();
    expect(sessionStorage.getItem(chave)).toBeNull();
    for (const lixo of [
      "não é json",
      "[]",
      JSON.stringify({ reservaId: reserva().id }),
      JSON.stringify({ ...cobrancaPix(), metodo: "BOLETO" }),
    ]) {
      sessionStorage.setItem(chave, lixo);
      expect(lerCobranca(reserva().id)).toBeUndefined();
    }

    for (const status of ["EXPIRADO", "CANCELADO"]) {
      apiDoPagamento({ status: () => status });
      montar({}, { pix: true });
      await screen.findByRole("heading", { name: /O tempo para pagar acabou|Pagamento|Pagar/ });
      await waitFor(() => expect(sessionStorage.getItem(chave)).toBeNull());
      cleanup();
    }
  });
});

describe("Fatia 25C-2: ajuda do botão", () => {
  test("A46: o motivo do botão desabilitado fica numa região aria-live=polite", async () => {
    renderizar(<ReservaDados />);
    const gerar = await screen.findByRole("button", { name: "Gerar Pix" });
    const ajuda = document.getElementById(gerar.getAttribute("aria-describedby") ?? "")!;
    expect(ajuda).toHaveAttribute("aria-live", "polite");
    expect(ajuda).toHaveTextContent("Preencha nome, e-mail e WhatsApp para continuar.");
  });
});

describe("Fatia 25C-2: tela do Pix (C06 e D04)", () => {
  test("A48: título, contador, QR, Recebedor e Valor, o código, Copiar código Pix e o texto de ajuda", async () => {
    apiDoPagamento();
    montar({}, { pix: true });
    expect(
      await screen.findByRole("heading", { level: 1, name: "Pagar com Pix · Ter 24 · 10:00" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Seu horário fica guardado por")).toBeInTheDocument();
    expect(screen.getByRole("timer", { name: "Tempo para pagar" })).toHaveTextContent("03:00");
    expect(await screen.findByRole("img", { name: /QR Code do Pix/ })).toBeInTheDocument();
    const recebedor = screen.getByText(/Recebedor/).closest(".pix-recebedor") as HTMLElement;
    expect(recebedor).toHaveTextContent("Recebedor Barbearia Altas Horas · Valor R$ 55,00");
    expect(screen.getByLabelText("Pix copia e cola")).toHaveValue("SIMULADO-0001-ABCDEF");
    expect(screen.getByRole("button", { name: "Copiar código Pix" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Abra o app do banco, escolha Pix copia e cola e cole o código. Confirmamos sozinhos assim que o Pix cair.",
      ),
    ).toBeInTheDocument();
    // o cartão lateral (um só elemento) com o total e sem botão de reserva
    const cartao = screen.getByRole("complementary", { name: "Seu agendamento" });
    expect(within(cartao).getByText("R$ 55", { selector: "dd" })).toBeInTheDocument();
    expect(screen.getAllByRole("complementary")).toHaveLength(1);
    // QR e contador, na ordem do celular (contador, QR, detalhes); no computador o CSS põe o QR à esquerda
    const tela = document.querySelector(".pix-tela")!;
    expect(Array.from(tela.children).map((c) => c.className)).toEqual(["pix-tempo", "pix-qr", "pix-detalhes"]);
  });

  test("A48: copiar usa a área de transferência; se ela falhar o código fica selecionado para copiar à mão", async () => {
    apiDoPagamento();
    const { user } = montar({}, { pix: true });
    const botao = await screen.findByRole("button", { name: "Copiar código Pix" });
    await user.click(botao);
    expect(await screen.findByText("Copiado")).toBeInTheDocument();

    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("negado"));
    await user.click(botao);
    expect(await screen.findByText(/O código está selecionado/)).toBeInTheDocument();
    const codigo = screen.getByLabelText("Pix copia e cola") as HTMLInputElement;
    expect(codigo).toHaveFocus();
    expect(codigo.selectionEnd! - codigo.selectionStart!).toBe(codigo.value.length);
  });

  test("A48: com mais de um serviço o cartão junta os nomes com ' + ' e soma a duração (D-25C-7)", async () => {
    servidor.use(
      http.get(`${BFF}/politica-pagamento`, () => HttpResponse.json(POLITICA_PAGAMENTO)),
      http.get(`${BFF}/agendamentos/guest/:id`, () =>
        HttpResponse.json(
          reserva({
            servicos: [
              { id: CINCO_SERVICOS[0].id, nome: "Corte", duracaoMin: 60, precoCentavos: 4500 },
              { id: CINCO_SERVICOS[1].id, nome: "Barba", duracaoMin: 60, precoCentavos: 3000 },
            ],
            duracaoMin: 120,
            precoCentavos: 7500,
            precoFormatado: "R$ 75,00",
          }),
        ),
      ),
    );
    montar({}, { pix: true });
    const cartao = await screen.findByRole("complementary", { name: "Seu agendamento" });
    await within(cartao).findByText("Corte + Barba", { selector: "dd" });
    expect(within(cartao).getByText("2 horas", { selector: "dd" })).toBeInTheDocument();
    expect(within(cartao).getByText("R$ 75", { selector: "dd" })).toBeInTheDocument();
    expect(within(cartao).getByText("Serviços")).toBeInTheDocument();
  });
});

describe("Fatia 25C-2: último minuto (C07 e D05)", () => {
  const PRAZO = "2026-12-01T10:03:00-03:00";
  const janela = (extra: Record<string, unknown> = {}) => ({
    usada: false,
    usadas: 0,
    maximo: 10,
    restantes: 10,
    segundos: 120,
    abreEm: "2026-12-01T10:02:00-03:00",
    fechaEm: PRAZO,
    ...extra,
  });
  function servir(prorrogacao: object, resposta?: () => Response) {
    servidor.use(
      http.get(`${BFF}/politica-pagamento`, () => HttpResponse.json(POLITICA_PAGAMENTO)),
      http.get(`${BFF}/agendamentos/guest/:id`, () => HttpResponse.json(reserva({ expiraEm: PRAZO, prorrogacao }))),
      http.post(
        `${BFF}/agendamentos/guest/:id/prorrogacao`,
        () => resposta?.() ?? HttpResponse.json(reserva({ expiraEm: PRAZO, prorrogacao }), { status: 201 }),
      ),
    );
  }

  test("A49: faltando 1 minuto aparece a caixa O tempo está acabando e o botão Mais 2 minutos, com a linha das 10 vezes", async () => {
    fixarRelogio("2026-12-01T10:02:10-03:00");
    servir(janela());
    montar({}, { pix: true });
    expect(await screen.findByText("O tempo está acabando")).toBeInTheDocument();
    expect(screen.getByText("Ainda não recebemos o seu Pix. Precisa de mais tempo?")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Mais 2 minutos" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Acrescentar/ })).toBeNull();
    expect(
      screen.getByText("Sempre que faltar 1 minuto, você pode pedir mais tempo, até 10 vezes."),
    ).toBeInTheDocument();
    // o contador em si não é aria-live: quem anuncia é a caixa (A57)
    expect(screen.getByRole("timer")).not.toHaveAttribute("aria-live");
    expect(screen.getByText("O tempo está acabando").parentElement).toHaveAttribute("role", "status");
  });

  test("A49: com 3 de 10 pedidos feitos e a API sem restantes ('usada'), a caixa não diz 'já pediu 10 vezes'", async () => {
    fixarRelogio("2026-12-01T10:02:10-03:00");
    servir(janela({ usada: true, usadas: 3, restantes: 0 }));
    montar({}, { pix: true });
    await screen.findByText("O tempo está acabando");
    expect(screen.queryByText(/Você já pediu mais tempo 10 vezes/)).toBeNull();
  });

  test("A49: antes do último minuto não há caixa nem botão, só a linha de dica", async () => {
    fixarRelogio("2026-12-01T10:01:30-03:00");
    servir(janela());
    montar({}, { pix: true });
    await screen.findByRole("timer");
    expect(screen.queryByText("O tempo está acabando")).toBeNull();
    expect(screen.queryByRole("button", { name: "Mais 2 minutos" })).toBeNull();
    expect(screen.getByText(/Sempre que faltar 1 minuto/)).toBeInTheDocument();
  });

  test("A49: depois do 10º pedido o botão some e aparece 'Você já pediu mais tempo 10 vezes' (também com 422 PRORROGACAO_ESGOTADA)", async () => {
    fixarRelogio("2026-12-01T10:02:10-03:00");
    servir(janela({ usada: true, usadas: 10, restantes: 0 }));
    montar({}, { pix: true });
    expect(await screen.findByText("Você já pediu mais tempo 10 vezes.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mais 2 minutos" })).toBeNull();
    cleanup();

    servir(janela({ usadas: 9, restantes: 1 }), () => erro(422, "PRORROGACAO_ESGOTADA") as never);
    const { user } = montar({}, { pix: true });
    await user.click(await screen.findByRole("button", { name: "Mais 2 minutos" }));
    expect(await screen.findByText("Você já pediu mais tempo 10 vezes.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mais 2 minutos" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("Fatia 25C-2: tempo esgotado (C08)", () => {
  test("A50: com o prazo vencido a tela do Pix fica esmaecida e inerte, e aparecem Escolher horário de novo e Falar com o Eduardo", async () => {
    apiDoPagamento({ status: () => "EXPIRADO" });
    montar({}, { pix: true });
    const aviso = await screen.findByRole("heading", { name: "O tempo para pagar acabou" });
    const secao = aviso.closest("section")!;
    expect(secao).toHaveTextContent(
      "Este Pix não vale mais e o horário foi liberado. Se ainda estiver livre, é só escolher de novo.",
    );
    await waitFor(() => expect(secao).toHaveFocus());
    // o Pix fica sem uso: esmaecido, inerte e sem o botão de copiar
    const tela = document.querySelector(".pix-tela")!;
    expect(tela).toHaveAttribute("data-esmaecido");
    expect(tela).toHaveAttribute("inert");
    expect(screen.queryByRole("button", { name: "Copiar código Pix" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Simular pagamento" })).toBeNull();
    expect(screen.getByText("Tempo esgotado")).toBeInTheDocument();

    const novo = screen.getByRole("link", { name: "Escolher horário de novo" });
    expect(novo).toHaveAttribute("href", `/agendar?servicoId=${reserva().servico.id}`);
    const eduardo = await screen.findByRole("link", { name: /Falar com o Eduardo/ });
    expect(eduardo).toHaveAttribute("href", `https://wa.me/55${WHATSAPP}`);
    expect(eduardo).toHaveAttribute("target", "_blank");
  });

  test("A50: 422 RESERVA_EXPIRADA na prorrogação também leva ao tempo esgotado", async () => {
    fixarRelogio("2026-12-01T10:02:59-03:00");
    servidor.use(
      http.get(`${BFF}/politica-pagamento`, () => HttpResponse.json(POLITICA_PAGAMENTO)),
      http.get(`${BFF}/agendamentos/guest/:id`, () =>
        HttpResponse.json(
          reserva({
            expiraEm: "2026-12-01T10:03:00-03:00",
            prorrogacao: {
              usada: false,
              usadas: 0,
              maximo: 10,
              restantes: 10,
              segundos: 120,
              abreEm: "2026-12-01T10:02:00-03:00",
              fechaEm: "2026-12-01T10:03:00-03:00",
            },
          }),
        ),
      ),
      http.post(`${BFF}/agendamentos/guest/:id/prorrogacao`, () => erro(422, "RESERVA_EXPIRADA")),
    );
    const { user } = montar({}, { pix: true });
    await user.click(await screen.findByRole("button", { name: "Mais 2 minutos" }));
    expect(await screen.findByRole("heading", { name: "O tempo para pagar acabou" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Escolher horário de novo" })).toBeInTheDocument();
  });
});

describe("Fatia 25C-2: cartão (A51)", () => {
  const cobrancaCartao = () =>
    HttpResponse.json(
      cobrancaPix({
        metodo: "CARTAO_CREDITO",
        pix: null,
        cartao: { urlCheckout: URL_DO_CARTAO, expiraEm: "2026-11-18T08:03:00-03:00" },
      }),
      { status: 201 },
    );

  test("A51: com Cartão, o clique leva ao urlCheckout na mesma aba, com o campo do CPF vazio e o aviso do prazo", async () => {
    const chamadas = usarApi({ cobranca: cobrancaCartao });
    const { user } = renderizar(<ReservaDados />);
    await user.click(await screen.findByRole("radio", { name: "Cartão" }));
    expect(screen.getByText(/Você paga o cartão na página do provedor/)).toHaveTextContent("3 minutos");
    await preencherDados(user);
    const campo = screen.getByLabelText(/^CPF/) as HTMLInputElement;

    await user.click(screen.getByRole("button", { name: "Pagar com cartão" }));
    await waitFor(() => expect(irParaForaDoSite).toHaveBeenCalledWith(URL_DO_CARTAO));
    await waitFor(() => expect(campo).toHaveValue("")); // o campo esvazia junto com a saída da página
    expect(chamadas.cobrancas[0]).toMatchObject({ metodo: "CARTAO_CREDITO" });
    expect(roteador.push).not.toHaveBeenCalled();
    expect(temCpf(document.body.innerHTML)).toBe(false);
    // o endereço do checkout fica só na aba, para a volta
    expect(lerCobranca(reserva().id)?.cartao?.urlCheckout).toBe(URL_DO_CARTAO);
  });

  test("A51: só endereço http(s) vale como checkout; outro esquema vira aviso e a pessoa não sai", async () => {
    usarApi({
      cobranca: () =>
        HttpResponse.json(
          cobrancaPix({ metodo: "CARTAO_CREDITO", pix: null, cartao: { urlCheckout: "javascript:alert(1)" } }),
          { status: 201 },
        ),
    });
    const { user } = renderizar(<ReservaDados />);
    await user.click(await screen.findByRole("radio", { name: "Cartão" }));
    await preencherDados(user);
    await user.click(screen.getByRole("button", { name: "Pagar com cartão" }));
    expect(await screen.findByText(/não devolveu a página do cartão/)).toBeInTheDocument();
    expect(irParaForaDoSite).not.toHaveBeenCalled();
  });

  test("A51: voltando para /agendar/pagamento/[id] a tela mostra o status real: aguardando (Pagar com cartão de novo, mesmo link)", async () => {
    apiDoPagamento({ status: () => "AGUARDANDO_PAGAMENTO" });
    servidor.use(http.get(`${BFF}/barbeiros`, () => HttpResponse.json([BARBEIRO])));
    const { guardarCobranca } = await import("@/api/cobranca-da-aba");
    guardarCobranca(reserva().id, {
      id: "c0000000-0000-4000-8000-000000000001",
      reservaId: reserva().id,
      status: "PENDENTE",
      metodo: "CARTAO_CREDITO",
      valorCentavos: 5500,
      cartao: { urlCheckout: URL_DO_CARTAO },
    });
    renderizar(<Pagamento reservaId={reserva().id} />, { autenticado: false });
    expect(
      await screen.findByRole("heading", { level: 1, name: "Pagar com cartão · Ter 24 · 10:00" }),
    ).toBeInTheDocument();
    const cartao = screen.getByRole("complementary", { name: "Seu agendamento" });
    expect(within(cartao).getByRole("link", { name: "Pagar com cartão" })).toHaveAttribute("href", URL_DO_CARTAO);
    expect(screen.getByText(/paga o cartão na página do provedor/)).toBeInTheDocument();
  });

  test("A51: voltando confirmada vai para a confirmação; expirada mostra o tempo esgotado (A50)", async () => {
    let status = "CONFIRMADO";
    apiDoPagamento({ status: () => status });
    montar({}, { pix: true });
    await waitFor(() => expect(roteador.push).toHaveBeenCalledWith(`/agendar/confirmacao/${reserva().id}`));
    cleanup();

    status = "EXPIRADO";
    montar({}, { pix: true });
    expect(await screen.findByRole("heading", { name: "O tempo para pagar acabou" })).toBeInTheDocument();
  });

  test("A51: sem o Pix guardado na aba (link do e-mail) e ainda aguardando, pede o CPF de novo com Gerar Pix e Pagar com cartão", async () => {
    apiDoPagamento({ status: () => "AGUARDANDO_PAGAMENTO" });
    const { user } = montar();
    expect(
      await screen.findByRole("heading", { level: 1, name: "Pague para garantir seu horário" }),
    ).toBeInTheDocument();
    expect(await screen.findByLabelText(/^CPF/)).toHaveValue("");
    expect(screen.getByRole("button", { name: "Gerar Pix" })).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: "Cartão" }));
    expect(screen.getByRole("button", { name: "Pagar com cartão" })).toBeDisabled();
    await act(async () => undefined);
  });
});
