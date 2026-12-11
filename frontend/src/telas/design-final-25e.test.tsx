// Fatia 25E (D-25E-1 a D-25E-9): somar até 3 serviços e a equipe só com o dia do Eduardo completo em /agendar (C02, C03, C04, D01, D02).
// Hoje nos testes é terça 15/12/2026, como nos prints do PDF; a barbearia atende de terça a sábado.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "@/api/cliente";
import { mensagemDoErro } from "@/api/mensagens";
import { BARBEIRO, CINCO_SERVICOS } from "@/testes/dados";
import { BFF, erro, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, roteador, zerarNavegacao } from "@/testes/navegacao";
import { fixarRelogio, renderizar } from "@/testes/render";
import { Agendar, duracaoEmTexto } from "./Agendar";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const raiz = resolve(__dirname, "../..");
const css = ["globais.css", "navegacao.css", "design-final.css"]
  .filter((a) => existsSync(resolve(raiz, "src/estilos", a)))
  .map((a) => readFileSync(resolve(raiz, "src/estilos", a), "utf8"))
  .join("\n");

const [CORTE, DEGRADE, MODERNO, BARBA, ACABAMENTO] = CINCO_SERVICOS;
/** O catálogo da 1.15.0: o Moderno / visagismo não soma com outro (telas E06 e E07). */
const CATALOGO = CINCO_SERVICOS.map((s) => ({ ...s, somaComOutro: s.id !== MODERNO.id }));
const DONO = { id: BARBEIRO.id, nomeExibicao: "Eduardo Candido" };
const RAFAEL = { id: "b0000000-0000-4000-8000-000000000002", nomeExibicao: "Rafael Teste" };
const BIANCA = { id: "b0000000-0000-4000-8000-000000000003", nomeExibicao: "Bianca Teste" };
const SABADO = "2026-12-19";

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

const HORAS = ["08", "09", "10", "11", "12", "14"];
type Barbeiro = { id: string; nomeExibicao: string; dono: boolean; horarios: string[] };
interface Opcoes {
  pedidos?: URL[];
  /** O que a API devolve de `barbeiros`, por dia. O padrão é só o dono, com horários de terça a sábado. */
  barbeiros?: (data: string) => Barbeiro[];
  equipeLiberada?: (data: string) => boolean | undefined;
  proximoHorarioDoDono?: string | null;
}

const horariosDe = (data: string) => HORAS.map((h) => `${data}T${h}:00:00-03:00`);
const abertoNoDia = (data: string) => ![0, 1].includes(new Date(`${data}T12:00:00Z`).getUTCDay());

function usarApi(opcoes: Opcoes = {}) {
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(CATALOGO)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json([{ ...DONO, whatsapp: "11996941689" }])),
    http.get(`${BFF}/disponibilidade`, ({ request }) => {
      const url = new URL(request.url);
      opcoes.pedidos?.push(url);
      const data = url.searchParams.get("data")!;
      const ids = (url.searchParams.get("servicoIds") ?? url.searchParams.get("servicoId") ?? "").split(",");
      const liberada = opcoes.equipeLiberada?.(data);
      const barbeiros = opcoes.barbeiros?.(data) ?? [
        { ...DONO, dono: true, horarios: abertoNoDia(data) ? horariosDe(data) : [] },
      ];
      return HttpResponse.json({
        data,
        fuso: "America/Sao_Paulo",
        servicoId: ids[0],
        servicoIds: ids,
        servicos: ids.map((id) => CATALOGO.find((s) => s.id === id)),
        duracaoMin: 60 * ids.length,
        precoCentavos: ids.reduce((n, id) => n + (CATALOGO.find((s) => s.id === id)?.precoCentavos ?? 0), 0),
        ...(liberada === undefined ? {} : { equipeLiberada: liberada }),
        ...(opcoes.proximoHorarioDoDono === undefined ? {} : { proximoHorarioDoDono: opcoes.proximoHorarioDoDono }),
        barbeiros: barbeiros.map((b) => ({
          barbeiroId: b.id,
          nomeExibicao: b.nomeExibicao,
          dono: b.dono,
          horarios: b.horarios,
        })),
      });
    }),
  );
}

const texto = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
/** Os serviços que cada pedido de disponibilidade levou ("a,b" ou "a"), na ordem em que a tela pediu. */
const servicosDoPedido = (u: URL) => u.searchParams.get("servicoIds") ?? u.searchParams.get("servicoId");

beforeEach(() => {
  zerarNavegacao();
  fixarRelogio("2026-12-15T08:00:00-03:00");
  definirBusca(`servicoId=${CORTE.id}`);
  larguraDaTela(false);
  usarApi();
});
afterEach(() => {
  vi.useRealTimers();
  window.history.pushState({}, "", "/");
  // @ts-expect-error o jsdom não define matchMedia: volta ao que era
  delete window.matchMedia;
});

const abrirPainel = async (user: ReturnType<typeof renderizar>["user"]) => {
  await user.click(await screen.findByRole("button", { name: "+ Adicionar outro serviço" }));
  return screen.findByRole("group", { name: "Adicionar serviço" });
};
const caixa = (painel: HTMLElement, s: { nome: string }) =>
  within(painel).getByRole("checkbox", { name: new RegExp(`^${s.nome.replace(/[()/]/g, "\\$&")}, `) });

describe("Fatia 25E: somar serviços (C02, C03, D01)", () => {
  test("A62: a duração tem um formato só: 45 min, 1 hora, 2 horas, 1 h 05 (e 1 h, 2 h na versão curta)", () => {
    expect([45, 60, 120, 65, 90].map((m) => duracaoEmTexto(m))).toEqual([
      "45 min",
      "1 hora",
      "2 horas",
      "1 h 05",
      "1 h 30",
    ]);
    expect([60, 120, 65].map((m) => duracaoEmTexto(m, true))).toEqual(["1 h", "2 h", "1 h 05"]);
  });

  test("A60: '+ Adicionar outro serviço' abre o painel com uma caixa por serviço; o principal vem marcado e travado; até 3 no total", async () => {
    const { user } = renderizar(<Agendar />);
    const painel = await abrirPainel(user);
    expect(within(painel).getAllByRole("checkbox")).toHaveLength(5);

    // nome acessível "<nome>, +1 hora, R$ 30"; o principal diz "escolhido" e não se desmarca
    expect(caixa(painel, BARBA)).toHaveAccessibleName(`${BARBA.nome}, +1 hora, R$ 30`);
    expect(caixa(painel, CORTE)).toHaveAccessibleName(`${CORTE.nome}, serviço principal, já escolhido`);
    expect(caixa(painel, CORTE)).toBeChecked();
    expect(caixa(painel, CORTE)).toBeDisabled();

    await user.click(caixa(painel, BARBA));
    expect(caixa(painel, BARBA)).toBeChecked();

    // pelo teclado: foco na caixa e Espaço
    caixa(painel, ACABAMENTO).focus();
    await user.keyboard(" ");
    expect(caixa(painel, ACABAMENTO)).toBeChecked();

    // com 3 serviços as demais caixas ficam desabilitadas e o painel diz o limite
    expect(caixa(painel, DEGRADE)).toBeDisabled();
    expect(texto(painel)).toContain("Dá para somar até 3 serviços");
    await user.keyboard(" ");
    expect(caixa(painel, ACABAMENTO)).not.toBeChecked();
    expect(caixa(painel, DEGRADE)).toBeEnabled();
  });

  test("A61: serviço que não soma fica desabilitado com o motivo; principal que não soma desabilita o botão; nenhum pedido leva o que não soma", async () => {
    const pedidos: URL[] = [];
    usarApi({ pedidos });
    const { user } = renderizar(<Agendar />);
    const painel = await abrirPainel(user);
    const moderno = caixa(painel, MODERNO);
    expect(moderno).toBeDisabled();
    const motivo = document.getElementById(moderno.getAttribute("aria-describedby")!);
    expect(texto(motivo)).toBe("Não soma com outro serviço");
    await user.click(caixa(painel, BARBA));
    await waitFor(() => expect(pedidos.some((u) => servicosDoPedido(u) === `${CORTE.id},${BARBA.id}`)).toBe(true));
    expect(pedidos.every((u) => !(servicosDoPedido(u) ?? "").includes(MODERNO.id))).toBe(true);
  });

  test("A61: com o principal que não soma, o botão '+ Adicionar outro serviço' fica desabilitado e diz por quê", async () => {
    definirBusca(`servicoId=${MODERNO.id}`);
    renderizar(<Agendar />);
    const botao = await screen.findByRole("button", { name: "+ Adicionar outro serviço" });
    expect(botao).toBeDisabled();
    expect(texto(document.getElementById(botao.getAttribute("aria-describedby")!))).toBe(
      "Este serviço não soma com outro.",
    );
  });

  test("A62: 'Quanto tempo ocupa' soma horas e preço, o total fica no rodapé do painel e 'Ver horários' fecha e leva o foco aos horários", async () => {
    const { user } = renderizar(<Agendar />);
    const painel = await abrirPainel(user);
    await user.click(caixa(painel, BARBA));
    await user.click(caixa(painel, ACABAMENTO));

    const quanto = within(painel).getByRole("heading", { name: "Quanto tempo ocupa" }).closest("div")!;
    const itens = within(quanto).getAllByRole("listitem");
    expect(itens.map((i) => texto(i))).toEqual([
      "Só Corte Clássico 1 h · R$ 45",
      "Corte Clássico + Barba Completa 2 h · R$ 75",
      "Corte Clássico + Barba Completa + Acabamento 3 h · R$ 95",
    ]);
    expect(itens[2]).toHaveAttribute("aria-current", "true");
    expect(itens[1]).not.toHaveAttribute("aria-current");
    expect(texto(painel.querySelector(".painel-somar-total"))).toBe("Total R$ 95");

    await user.click(within(painel).getByRole("button", { name: "Ver horários" }));
    expect(screen.queryByRole("group", { name: "Adicionar serviço" })).toBeNull();
    const titulo = await screen.findByRole("heading", { name: /^Horários de/ });
    expect(document.activeElement).toBe(titulo);
  });

  test("A63: cada adicional tem 'Tirar <nome>'; tirar volta a soma e os pedidos, e o foco vai ao '+ Adicionar outro serviço'; o principal não tem 'Tirar'", async () => {
    const pedidos: URL[] = [];
    usarApi({ pedidos });
    definirBusca(`servicoId=${CORTE.id}&servicoIds=${CORTE.id},${BARBA.id}`);
    const { user } = renderizar(<Agendar />);
    const lista = await screen.findByRole("list", { name: "Serviços adicionais" });
    expect(within(lista).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /^Tirar/ })).toHaveLength(1);
    const resumo = await screen.findByRole("complementary", { name: "Seu agendamento" });
    expect(texto(resumo)).toContain("2 horas");

    pedidos.length = 0;
    await user.click(screen.getByRole("button", { name: `Tirar ${BARBA.nome}` }));
    expect(screen.queryByRole("list", { name: "Serviços adicionais" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "+ Adicionar outro serviço" }));
    expect(texto(resumo)).toContain("1 hora");
    expect(texto(resumo)).not.toContain("2 horas");
    await waitFor(() => expect(pedidos.length).toBeGreaterThan(0));
    const ultimo = pedidos.at(-1)!;
    expect(ultimo.searchParams.get("servicoId")).toBe(CORTE.id);
    expect(ultimo.searchParams.has("servicoIds")).toBe(false);
  });

  test("A64: com 2 serviços o cartão mostra Serviços, Duração '2 horas' e Total 'R$ 75', o rodapé soma e o aria-live anuncia a escolha", async () => {
    definirBusca(`servicoId=${CORTE.id}&servicoIds=${CORTE.id},${BARBA.id}`);
    const { user } = renderizar(<Agendar />);
    const resumo = await screen.findByRole("complementary", { name: "Seu agendamento" });
    await user.click(await screen.findByRole("radio", { name: "10:00" }));

    const dados = resumo.querySelector("dl")!;
    expect(texto(dados.querySelector("dt"))).toBe("Serviços");
    expect(texto(dados.querySelector("dd"))).toBe("Corte Clássico + Barba Completa");
    const pares = [...dados.querySelectorAll("dt")].map((dt) => [texto(dt), texto(dt.nextElementSibling)]);
    expect(pares).toContainEqual(["Duração", "2 horas"]);
    expect(texto(resumo.querySelector(".seu-agendamento-total"))).toBe("R$ 75");
    expect(texto(resumo.querySelector(".seu-agendamento-linha"))).toBe(
      "Ter, 15/12 · 10:00 · Corte Clássico + Barba Completa R$ 75",
    );
    expect(texto(resumo.querySelector("[aria-live='polite']"))).toBe(
      "Ter, 15/12 · 10:00 · Corte Clássico + Barba Completa R$ 75",
    );
  });

  test("A65: com 2 ou 3 serviços a fila, o próximo livre e os horários pedem servicoIds na ordem; com 1, servicoId; a nota de horas seguidas acompanha", async () => {
    const pedidos: URL[] = [];
    usarApi({ pedidos });
    const { user } = renderizar(<Agendar />);
    await screen.findByRole("radiogroup", { name: "Próximo dia livre" });
    expect(screen.queryByText(/livres seguidas/)).toBeNull();
    await waitFor(() => expect(pedidos.length).toBeGreaterThan(0));
    expect(
      pedidos.every((u) => u.searchParams.get("servicoId") === CORTE.id && !u.searchParams.has("servicoIds")),
    ).toBe(true);

    const painel = await abrirPainel(user);
    pedidos.length = 0;
    await user.click(caixa(painel, BARBA));
    expect(await screen.findByText("Só aparecem horários com 2 horas livres seguidas.")).toBeInTheDocument();
    await waitFor(() => expect(pedidos.length).toBeGreaterThan(3));
    expect(
      pedidos.every((u) => servicosDoPedido(u) === `${CORTE.id},${BARBA.id}` && !u.searchParams.has("servicoId")),
    ).toBe(true);

    await user.click(caixa(painel, ACABAMENTO));
    expect(await screen.findByText("Só aparecem horários com 3 horas livres seguidas.")).toBeInTheDocument();
    await waitFor(() =>
      expect(pedidos.some((u) => servicosDoPedido(u) === `${CORTE.id},${BARBA.id},${ACABAMENTO.id}`)).toBe(true),
    );
  });

  test("A66: Continuar leva servicoId (o primeiro) e servicoIds; com um só serviço a URL fica como antes", async () => {
    definirBusca(`servicoId=${CORTE.id}&servicoIds=${CORTE.id},${BARBA.id}`);
    const { user } = renderizar(<Agendar />);
    await user.click(await screen.findByRole("radio", { name: "10:00" }));
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    const destino = new URL(roteador.push.mock.calls[0][0], "http://x");
    expect(destino.pathname).toBe("/agendar/dados");
    expect(destino.searchParams.get("servicoId")).toBe(CORTE.id);
    expect(destino.searchParams.get("servicoIds")).toBe(`${CORTE.id},${BARBA.id}`);
    expect(destino.searchParams.get("inicio")).toBe("2026-12-15T10:00:00-03:00");
  });

  test("A66: com um só serviço Continuar não leva servicoIds", async () => {
    const { user } = renderizar(<Agendar />);
    await user.click(await screen.findByRole("radio", { name: "10:00" }));
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    const destino = new URL(roteador.push.mock.calls[0][0], "http://x");
    expect(destino.searchParams.get("servicoId")).toBe(CORTE.id);
    expect(destino.searchParams.has("servicoIds")).toBe(false);
  });

  test("A66: no passo de dados, a reserva (visitante e conta) sai com servicoIds e sem servicoId; sem servicoIds na URL o corpo não muda", async () => {
    const corpos: Record<string, Record<string, unknown>> = {};
    servidor.use(
      http.post(`${BFF}/agendamentos/guest`, async ({ request }) => {
        corpos.guest = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: "r1" }, { status: 201 });
      }),
      http.post(`${BFF}/agendamentos`, async ({ request }) => {
        corpos.conta = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: "r2" }, { status: 201 });
      }),
    );
    const base = { servicoId: CORTE.id, barbeiroId: DONO.id, inicio: "2026-12-15T10:00:00-03:00" };

    window.history.pushState({}, "", `/agendar/dados?servicoId=${CORTE.id}&servicoIds=${CORTE.id},${BARBA.id}`);
    await api().POST("/agendamentos/guest", {
      body: { ...base, nome: "Lúcia Teste", email: "l@exemplo.test", whatsapp: "11900000000" } as never,
    });
    await api().POST("/agendamentos", { body: base as never });
    for (const corpo of [corpos.guest, corpos.conta]) {
      expect(corpo.servicoIds).toEqual([CORTE.id, BARBA.id]);
      expect(corpo).not.toHaveProperty("servicoId");
      expect(corpo.inicio).toBe(base.inicio);
    }
    expect(corpos.guest.nome).toBe("Lúcia Teste");

    window.history.pushState({}, "", `/agendar/dados?servicoId=${CORTE.id}`);
    await api().POST("/agendamentos", { body: base as never });
    expect(corpos.conta).toEqual(base);
  });

  test("A66: a troca só vale quando o servicoId do corpo é o primeiro da URL; corpo vazio ou que não é JSON segue sem mexer", async () => {
    const corpos: unknown[] = [];
    servidor.use(
      http.post(`${BFF}/agendamentos`, async ({ request }) => {
        corpos.push(await request.text());
        return HttpResponse.json({ id: "r" }, { status: 201 });
      }),
    );
    window.history.pushState({}, "", `/agendar/dados?servicoId=${CORTE.id}&servicoIds=${CORTE.id},${BARBA.id}`);
    const outro = { servicoId: DEGRADE.id, barbeiroId: DONO.id, inicio: "2026-12-15T10:00:00-03:00" };
    await api().POST("/agendamentos", { body: outro as never });
    expect(JSON.parse(corpos[0] as string)).toEqual(outro);
    await api().POST("/agendamentos", { body: undefined as never });
    expect(corpos[1]).toBe("");
  });
});

describe("Fatia 25E: lista da URL e modo WhatsApp", () => {
  test("A65: id da URL que não está no catálogo sai da lista: o pedido e a soma mostrada são os mesmos", async () => {
    const pedidos: URL[] = [];
    usarApi({ pedidos });
    definirBusca(`servicoId=${CORTE.id}&servicoIds=${CORTE.id},00000000-0000-4000-8000-0000000000ff,${BARBA.id}`);
    renderizar(<Agendar />);
    const resumo = await screen.findByRole("complementary", { name: "Seu agendamento" });
    await waitFor(() => expect(texto(resumo)).toContain("2 horas"));
    await waitFor(() => expect(pedidos.at(-1) && servicosDoPedido(pedidos.at(-1)!)).toBe(`${CORTE.id},${BARBA.id}`));
  });

  test("A66: no modo WhatsApp com 2 serviços a mensagem lista os dois, com a duração e o preço somados", async () => {
    definirBusca(`via=whatsapp&servicoId=${CORTE.id}&servicoIds=${CORTE.id},${BARBA.id}`);
    const { user } = renderizar(<Agendar />);
    await user.click(await screen.findByRole("radio", { name: "10:00" }));
    await user.type(await screen.findByLabelText("Seu nome"), "Lúcia");
    const link = await screen.findByRole("link", { name: /Pedir este horário no WhatsApp/ });
    const mensagem = decodeURIComponent(new URL(link.getAttribute("href")!).searchParams.get("text")!);
    expect(mensagem).toContain(`${CORTE.nome} + ${BARBA.nome}`);
    expect(mensagem).toContain("R$ 75,00 · 120 min");
  });
});

describe("Fatia 25E: equipe só com o dia do Eduardo completo (C04, D02)", () => {
  const equipe = (data: string): Barbeiro[] => [
    { ...DONO, dono: true, horarios: [] },
    { ...RAFAEL, dono: false, horarios: ["09", "11", "15"].map((h) => `${data}T${h}:00:00-03:00`) },
    { ...BIANCA, dono: false, horarios: ["10", "14", "16"].map((h) => `${data}T${h}:00:00-03:00`) },
  ];

  test("A67: com equipeLiberada=false só o dono aparece, mesmo que a resposta traga a equipe, e não há caixa de aviso", async () => {
    usarApi({
      equipeLiberada: () => false,
      barbeiros: (data) => [
        { ...DONO, dono: true, horarios: horariosDe(data) },
        { ...RAFAEL, dono: false, horarios: [`${data}T09:00:00-03:00`] },
      ],
    });
    renderizar(<Agendar />);
    await screen.findByRole("radiogroup", { name: /^Horários de/ });
    expect(screen.getByRole("heading", { name: DONO.nomeExibicao })).toBeInTheDocument();
    expect(screen.queryByText(RAFAEL.nomeExibicao)).toBeNull();
    expect(screen.queryByText(/já estão completos/)).toBeNull();
  });

  test("A68: com equipeLiberada=true: caixa do Eduardo, próximo horário dele, botão que leva a esse dia e a equipe logo abaixo", async () => {
    definirBusca(`servicoId=${CORTE.id}&data=${SABADO}`);
    const pedidos: URL[] = [];
    usarApi({
      pedidos,
      equipeLiberada: (data) => (data === SABADO ? true : undefined),
      proximoHorarioDoDono: "2026-12-22T08:00:00-03:00",
      barbeiros: (data) => (data === SABADO ? equipe(data) : [{ ...DONO, dono: true, horarios: horariosDe(data) }]),
    });
    const { user } = renderizar(<Agendar />);

    expect(await screen.findByText("Sábado, 19 · com o Eduardo")).toBeInTheDocument();
    expect(screen.getByText("Os horários do Eduardo neste dia já estão completos")).toBeInTheDocument();
    expect(screen.getByText("O próximo horário disponível com ele é terça, 22/12, às 08:00")).toBeInTheDocument();
    expect(screen.getByText("Ou no sábado, com a equipe")).toBeInTheDocument();
    expect(screen.getAllByText("Equipe Altas Horas")).toHaveLength(2);
    const rafael = screen.getByRole("group", { name: /^Horários de Rafael Teste/ });
    expect(
      within(rafael)
        .getAllByRole("radio")
        .filter((r) => !(r as HTMLInputElement).disabled)
        .map((r) => texto(r.closest("label"))),
    ).toEqual(["09:00", "11:00", "15:00"]);
    const bianca = screen.getByRole("group", { name: /^Horários de Bianca Teste/ });
    expect(
      within(bianca)
        .getAllByRole("radio")
        .filter((r) => !(r as HTMLInputElement).disabled)
        .map((r) => texto(r.closest("label"))),
    ).toEqual(["10:00", "14:00", "16:00"]);
    expect(screen.queryByRole("heading", { name: DONO.nomeExibicao })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Agendar com o Eduardo na terça, 22" }));
    await waitFor(() => expect(pedidos.some((u) => u.searchParams.get("data") === "2026-12-22")).toBe(true));
    expect(await screen.findByRole("radio", { name: "ter 22 dez" })).toBeChecked();
    expect(screen.queryByText(/já estão completos/)).toBeNull();
    expect(await screen.findByRole("heading", { name: "Horários de terça, 22" })).toBeInTheDocument();
  });

  test("A68: sem próximo horário do dono (null) a caixa fica sem o texto do próximo e sem o botão; sem equipeLiberada na resposta não há caixa", async () => {
    definirBusca(`servicoId=${CORTE.id}&data=${SABADO}`);
    usarApi({ equipeLiberada: () => true, proximoHorarioDoDono: null, barbeiros: equipe });
    renderizar(<Agendar />);
    expect(await screen.findByText("Os horários do Eduardo neste dia já estão completos")).toBeInTheDocument();
    expect(screen.queryByText(/O próximo horário disponível/)).toBeNull();
    expect(screen.queryByRole("button", { name: /^Agendar com o Eduardo/ })).toBeNull();
    expect(screen.getByText("Ou no sábado, com a equipe")).toBeInTheDocument();
  });

  test("A68: resposta de API anterior (sem equipeLiberada) não mostra a caixa", async () => {
    definirBusca(`servicoId=${CORTE.id}&data=${SABADO}`);
    usarApi({ equipeLiberada: () => undefined, barbeiros: equipe });
    renderizar(<Agendar />);
    await screen.findByRole("radiogroup", { name: /^Horários de/ });
    expect(screen.queryByText(/já estão completos/)).toBeNull();
  });
});

describe("Fatia 25E: erros e visual", () => {
  test("A69: as mensagens de SERVICO_NAO_SOMA e EQUIPE_SO_COM_AGENDA_CHEIA são claras e a /agendar mostra a primeira como aviso", async () => {
    expect(mensagemDoErro({ code: "SERVICO_NAO_SOMA", status: 422 })).toBe(
      "Esse serviço não soma com outro. Tire-o da lista ou escolha só ele.",
    );
    expect(mensagemDoErro({ code: "EQUIPE_SO_COM_AGENDA_CHEIA", status: 422 })).toBe(
      "O barbeiro principal ainda tem horário neste dia. Escolha um dos horários dele ou outro dia.",
    );

    servidor.use(http.get(`${BFF}/disponibilidade`, () => erro(422, "SERVICO_NAO_SOMA")));
    definirBusca(`servicoId=${CORTE.id}&servicoIds=${CORTE.id},${MODERNO.id}&data=2026-12-15`);
    renderizar(<Agendar />);
    const aviso = await screen.findByText(/Esse serviço não soma com outro/);
    expect(aviso.closest("[role='alert'], .aviso")).not.toBeNull();
  });

  test("A73: as regras novas de CSS usam só tokens e o código novo não usa style=", () => {
    const bloco = css.slice(
      css.indexOf("Fatia 25E: somar até 3 serviços"),
      css.indexOf("/* Horários: altura reservada"),
    );
    expect(bloco.length).toBeGreaterThan(500);
    expect(bloco).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
    expect(bloco).not.toMatch(/:\s*-?\d*\.?\d+(px|rem|em)\b/);
    for (const arquivo of ["src/telas/Agendar.tsx", "src/api/servicos-da-reserva.ts"])
      expect(readFileSync(resolve(raiz, arquivo), "utf8")).not.toMatch(/\bstyle=/);
  });
});
