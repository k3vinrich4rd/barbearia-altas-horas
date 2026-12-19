// Fatia 25C-1 (D-25C-4, D-25C-7, D-25C-8): /agendar como nas telas C02 (390 px) e D01 (1440 px) do design final de 07/12/2026.
// Hoje nos testes é terça 15/12/2026, como nos prints do PDF; a barbearia atende de terça a sábado.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BARBEIRO, CINCO_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, roteador, zerarNavegacao } from "@/testes/navegacao";
import { fixarRelogio, renderizar } from "@/testes/render";
import { Agendar } from "./Agendar";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const raiz = resolve(__dirname, "../..");
const css = ["globais.css", "navegacao.css", "design-final.css"]
  .filter((a) => existsSync(resolve(raiz, "src/estilos", a)))
  .map((a) => readFileSync(resolve(raiz, "src/estilos", a), "utf8"))
  .join("\n");

/** O texto de TODOS os blocos `@media <consulta> { ... }` (parse simples por chaves), sem pegar regras de outros blocos. */
function blocosDaMedia(consulta: string): string {
  const abertura = `@media ${consulta} {`;
  const blocos: string[] = [];
  for (let i = css.indexOf(abertura); i !== -1; i = css.indexOf(abertura, i + 1)) {
    let fundo = 1;
    let j = i + abertura.length;
    for (; j < css.length && fundo > 0; j++) fundo += css[j] === "{" ? 1 : css[j] === "}" ? -1 : 0;
    blocos.push(css.slice(i + abertura.length, j - 1));
  }
  return blocos.join("\n");
}

const WHATSAPP = "11996941689";
const CORTE = CINCO_SERVICOS[0];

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

/** Terça a sábado das 08:00 às 14:00 (13:00 é o almoço: vira horário indisponível); domingo e segunda fechados. */
function usarApi(
  opcoes: {
    diasAbertos?: (data: string, servicoId: string) => boolean;
    whatsapp?: boolean;
    limite?: string;
    pedidos?: string[];
  } = {},
) {
  const aberto = opcoes.diasAbertos ?? ((data: string) => ![0, 1].includes(new Date(`${data}T12:00:00Z`).getUTCDay()));
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(CINCO_SERVICOS)),
    http.get(`${BFF}/barbeiros`, () =>
      HttpResponse.json([opcoes.whatsapp === false ? BARBEIRO : { ...BARBEIRO, whatsapp: WHATSAPP }]),
    ),
    http.get(`${BFF}/disponibilidade`, ({ request }) => {
      const consulta = new URL(request.url).searchParams;
      const data = consulta.get("data")!;
      const servicoId = consulta.get("servicoId")!;
      opcoes.pedidos?.push(data);
      const horas = ["08", "09", "10", "11", "12", "14"];
      return HttpResponse.json({
        data,
        fuso: "America/Sao_Paulo",
        servicoId,
        duracaoMin: 60,
        ...(opcoes.limite ? { ultimaDataAgendavel: opcoes.limite } : {}),
        barbeiros: [
          {
            barbeiroId: BARBEIRO.id,
            nomeExibicao: BARBEIRO.nomeExibicao,
            horarios: aberto(data, servicoId) ? horas.map((h) => `${data}T${h}:00:00-03:00`) : [],
          },
        ],
      });
    }),
  );
}

const texto = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const nomesDasOpcoes = (grupo: HTMLElement) =>
  within(grupo)
    .getAllByRole("radio")
    .map((r) => texto(r.closest("label")));

beforeEach(() => {
  zerarNavegacao();
  fixarRelogio("2026-12-15T08:00:00-03:00");
  definirBusca(`servicoId=${CORTE.id}`);
  usarApi();
});
afterEach(() => {
  vi.useRealTimers();
  // @ts-expect-error o jsdom não define matchMedia: volta ao que era
  delete window.matchMedia;
});

describe("Fatia 25C-1: /agendar no celular (C02)", () => {
  test("A40: passos, cartão do serviço com Trocar, 4 dias livres e horários de hora cheia com os indisponíveis riscados e desabilitados", async () => {
    larguraDaTela(false);
    const { user } = renderizar(<Agendar />);

    // passos: o 1 é o atual
    const passos = screen.getByRole("navigation", { name: "Etapas do agendamento" });
    const itens = within(passos).getAllByRole("listitem");
    expect(itens.map((i) => texto(i).replace(/^etapa atual, /, ""))).toEqual([
      "1 · Horário",
      "2 · Pagamento",
      "3 · Confirmação",
    ]);
    expect(itens[0]).toHaveAttribute("aria-current", "step");
    expect(itens[1]).not.toHaveAttribute("aria-current");

    // serviço escolhido: cartão com nome, "60 min" e preço, e o link Trocar (sem a lista)
    const cartao = (await screen.findByText(CORTE.nome, { selector: ".cartao-servico-nome" })).closest("div")!;
    expect(texto(cartao)).toContain("60 min · R$ 45");
    expect(screen.queryByRole("radiogroup", { name: "Serviços" })).toBeNull();

    // "Próximo dia livre": 4 dias, o primeiro com horário já marcado
    const fila = await screen.findByRole("radiogroup", { name: "Próximo dia livre" });
    await waitFor(() => expect(within(fila).getAllByRole("radio")).toHaveLength(4));
    expect(nomesDasOpcoes(fila)).toEqual(["ter 15 dez", "qua 16 dez", "qui 17 dez", "sex 18 dez"]);
    await waitFor(() => expect(within(fila).getByRole("radio", { name: "ter 15 dez" })).toBeChecked());

    // horários de hora cheia; o 13:00 (o almoço) fica riscado e desabilitado
    expect(await screen.findByRole("heading", { name: "Horários de terça, 15" })).toBeInTheDocument();
    const horarios = await screen.findByRole("radiogroup", { name: "Horários de terça, 15" });
    const livres = within(horarios)
      .getAllByRole("radio")
      .filter((r) => !(r as HTMLInputElement).disabled)
      .map((r) => texto(r.closest("label")));
    expect(livres).toEqual(["08:00", "09:00", "10:00", "11:00", "12:00", "14:00"]);
    const riscado = within(horarios).getByRole("radio", { name: /^13:00/ });
    expect(riscado).toBeDisabled();
    expect(riscado.closest("label")).toHaveClass("chip-indisponivel");
    expect(css).toMatch(/\.chip-indisponivel \{[^}]*text-decoration: line-through;/);

    // Trocar reabre a lista de serviços, com o escolhido marcado; escolher outro volta ao cartão
    await user.click(screen.getByRole("button", { name: "Trocar" }));
    const lista = await screen.findByRole("radiogroup", { name: "Serviços" });
    expect(within(lista).getAllByRole("radio")).toHaveLength(5);
    expect(within(lista).getByRole("radio", { name: new RegExp(CORTE.nome.replace(/[()/]/g, "\\$&")) })).toBeChecked();
    await user.click(within(lista).getByRole("radio", { name: /Barba Completa/ }));
    expect(await screen.findByText(/Barba Completa/, { selector: ".cartao-servico-nome" })).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Serviços" })).toBeNull();
  });

  test("A40: sem serviço escolhido a tela mostra a lista de serviços (não o cartão)", async () => {
    larguraDaTela(false);
    definirBusca("");
    renderizar(<Agendar />);
    const lista = await screen.findByRole("radiogroup", { name: "Serviços" });
    expect(within(lista).getAllByRole("radio")).toHaveLength(5);
    expect(
      within(lista)
        .getAllByRole("radio")
        .filter((r) => (r as HTMLInputElement).checked),
    ).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Trocar" })).toBeNull();
  });

  test("A41: o rodapé diz 'Ter, 15/12 · 10:00 · serviço R$ 45' com os dados reais e o Continuar só habilita com horário", async () => {
    larguraDaTela(false);
    const { user } = renderizar(<Agendar />);
    const resumo = await screen.findByRole("complementary", { name: "Seu agendamento" });
    const continuar = within(resumo).getByRole("button", { name: "Continuar" });
    expect(continuar).toBeDisabled();
    expect(texto(resumo.querySelector(".seu-agendamento-linha"))).toBe("Escolha um horário");

    await user.click(await screen.findByRole("radio", { name: "10:00" }));
    expect(continuar).toBeEnabled();
    expect(texto(resumo.querySelector(".seu-agendamento-linha"))).toBe(`Ter, 15/12 · 10:00 · ${CORTE.nome} R$ 45`);

    await user.click(continuar);
    const destino = new URL(roteador.push.mock.calls[0][0], "http://x");
    expect(destino.pathname).toBe("/agendar/dados");
    expect(destino.searchParams.get("servicoId")).toBe(CORTE.id);
    expect(destino.searchParams.get("inicio")).toBe("2026-12-15T10:00:00-03:00");

    // abaixo de 60rem o mesmo elemento é o rodapé fixo
    expect(blocosDaMedia("(max-width: 59.999rem)")).toMatch(/\.resumo-fixo\.seu-agendamento \{[^}]*position: fixed;/);
  });
});

describe("Fatia 25C-1: /agendar no computador (D01)", () => {
  test("A42: fila de 8 dias, lista de serviços com o escolhido marcado e '+ Ver todos os serviços', e a linha do WhatsApp do Eduardo", async () => {
    larguraDaTela(true);
    const { user } = renderizar(<Agendar />);

    const fila = await screen.findByRole("radiogroup", { name: "Próximo dia livre" });
    await waitFor(() => expect(within(fila).getAllByRole("radio")).toHaveLength(8));
    expect(nomesDasOpcoes(fila)).toEqual([
      "ter 15 dez",
      "qua 16 dez",
      "qui 17 dez",
      "sex 18 dez",
      "sáb 19 dez",
      "ter 22 dez",
      "qua 23 dez",
      "qui 24 dez",
    ]);
    await waitFor(() => expect(within(fila).getByRole("radio", { name: "ter 15 dez" })).toBeChecked());

    // a lista de serviços (3 de início, cartões com caixa de marcar: D01) com o escolhido marcado, e "+ Ver todos os serviços" abre os demais
    const lista = await screen.findByRole("group", { name: "Serviços" });
    expect(within(lista).getAllByRole("checkbox")).toHaveLength(3);
    expect(within(lista).getByRole("checkbox", { name: new RegExp(CORTE.nome.replace(/[()/]/g, "\\$&")) })).toBeChecked();
    expect(screen.queryByRole("button", { name: "Trocar" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "+ Ver todos os serviços" }));
    expect(within(lista).getAllByRole("checkbox")).toHaveLength(5);
    expect(screen.queryByRole("button", { name: "+ Ver todos os serviços" })).toBeNull();

    // a linha do WhatsApp do Eduardo
    const link = await screen.findByRole("link", { name: "Pergunte ao Carlos no WhatsApp (abre o WhatsApp)" });
    expect(link).toHaveAttribute("href", `https://wa.me/55${WHATSAPP}`);
    expect(link.closest("p")).toHaveTextContent("Não achou o corte que quer? Pergunte ao Carlos no WhatsApp");
  });

  test("A42: com menos dias livres do que a fila comporta, mostra só os que existem e o link 'Ver mais dias'", async () => {
    larguraDaTela(true);
    // só quarta 16, quinta 17 e sexta 18 têm horário nos 14 dias lidos
    usarApi({ diasAbertos: (data) => ["2026-12-16", "2026-12-17", "2026-12-18"].includes(data) });
    renderizar(<Agendar />);
    const fila = await screen.findByRole("radiogroup", { name: "Próximo dia livre" });
    await waitFor(() => expect(within(fila).getAllByRole("radio")).toHaveLength(3));
    expect(nomesDasOpcoes(fila)).toEqual(["qua 16 dez", "qui 17 dez", "sex 18 dez"]);
    // o primeiro dia mostrado é o primeiro com horário livre (e já vem marcado)
    await waitFor(() => expect(within(fila).getByRole("radio", { name: "qua 16 dez" })).toBeChecked());
    expect(await screen.findByRole("button", { name: "Ver mais dias" })).toBeInTheDocument();
  });
});

describe("Fatia 25C-1: o cartão 'Seu agendamento'", () => {
  test("A43: a partir de 60rem é o cartão lateral sticky com Serviço, Duração, Com, Dia, Total e Continuar; sem escolha diz 'Escolha um horário ao lado'", async () => {
    larguraDaTela(true);
    const { user } = renderizar(<Agendar />);
    const cartao = await screen.findByRole("complementary", { name: "Seu agendamento" });
    expect(within(cartao).getByRole("heading", { name: "Seu agendamento" })).toBeVisible();
    for (const rotulo of ["Serviço", "Duração", "Com", "Dia", "Total"])
      expect(within(cartao).getByText(rotulo)).toBeInTheDocument();
    expect(texto(cartao)).toContain("Escolha um horário ao lado");
    expect(within(cartao).getByRole("button", { name: "Continuar" })).toBeDisabled();

    await user.click(await screen.findByRole("radio", { name: "10:00" }));
    const dados = cartao.querySelector("dl")!;
    const linha = (rotulo: string) => texto(within(dados).getByText(rotulo).nextElementSibling);
    expect(linha("Serviço")).toBe(CORTE.nome);
    expect(linha("Duração")).toBe("1 hora");
    expect(linha("Com")).toBe(BARBEIRO.nomeExibicao);
    expect(linha("Dia")).toBe("Ter, 15/12 · 10:00");
    expect(linha("Total")).toBe("R$ 45");
    expect(within(cartao).getByRole("button", { name: "Continuar" })).toBeEnabled();

    // sticky a partir de 60rem, com altura reservada
    expect(blocosDaMedia("(min-width: 60rem)")).toMatch(
      /\.resumo-fixo\.seu-agendamento \{[^}]*position: sticky;[^}]*min-height: var\(--medida-cartao-lateral\);/,
    );
  });

  test("A43: em qualquer largura há exatamente um elemento 'Seu agendamento' no DOM (o mesmo vira rodapé pelo CSS, sem cópia escondida)", async () => {
    for (const computador of [false, true]) {
      larguraDaTela(computador);
      const { container, unmount } = renderizar(<Agendar />);
      await screen.findByRole("radio", { name: "10:00" });
      expect(screen.getAllByRole("complementary", { name: "Seu agendamento" })).toHaveLength(1);
      expect(screen.queryAllByLabelText("Seu agendamento")).toHaveLength(1);
      expect(container.querySelectorAll("aside")).toHaveLength(1);
      expect(container.querySelectorAll(".seu-agendamento")).toHaveLength(1);
      unmount();
    }
  });
});

describe("Fatia 25C-1: teclado e leitor de tela", () => {
  test("A44: dias e horários são grupos de rádio e as setas mudam a escolha", async () => {
    larguraDaTela(true);
    const { user } = renderizar(<Agendar />);
    const fila = await screen.findByRole("radiogroup", { name: "Próximo dia livre" });
    await waitFor(() => expect(within(fila).getAllByRole("radio")).toHaveLength(8));
    const ter = within(fila).getByRole("radio", { name: "ter 15 dez" });
    await waitFor(() => expect(ter).toBeChecked());
    ter.focus();
    await user.keyboard("{ArrowRight}");
    expect(within(fila).getByRole("radio", { name: "qua 16 dez" })).toBeChecked();
    expect(ter).not.toBeChecked();
    await waitFor(() => expect(screen.getByRole("radiogroup", { name: "Horários de quarta, 16" })).toBeInTheDocument());

    const horarios = screen.getByRole("radiogroup", { name: "Horários de quarta, 16" });
    const dez = await within(horarios).findByRole("radio", { name: "10:00" });
    await user.click(dez);
    expect(dez).toBeChecked();
    await user.keyboard("{ArrowRight}");
    expect(within(horarios).getByRole("radio", { name: "11:00" })).toBeChecked();
    expect(dez).not.toBeChecked();
  });

  test("A44: o resumo tem uma região aria-live polite cujo texto muda uma vez por escolha", async () => {
    larguraDaTela(false);
    const { user } = renderizar(<Agendar />);
    const resumo = await screen.findByRole("complementary", { name: "Seu agendamento" });
    const regiao = resumo.querySelector('[aria-live="polite"]') as HTMLElement;
    expect(regiao).not.toBeNull();
    expect(resumo.querySelectorAll("[aria-live]")).toHaveLength(1);
    await screen.findByRole("radio", { name: "10:00" });

    const anunciado: string[] = [];
    const observador = new MutationObserver(() => {
      const atual = texto(regiao);
      if (anunciado.at(-1) !== atual) anunciado.push(atual);
    });
    observador.observe(regiao, { childList: true, characterData: true, subtree: true });
    await user.click(screen.getByRole("radio", { name: "10:00" }));
    await user.click(screen.getByRole("radio", { name: "11:00" }));
    await user.click(screen.getByRole("radio", { name: "11:00" })); // o mesmo horário de novo: nada muda
    observador.disconnect();

    expect(anunciado).toEqual([`Ter, 15/12 · 10:00 · ${CORTE.nome} R$ 45`, `Ter, 15/12 · 11:00 · ${CORTE.nome} R$ 45`]);
    // o contador do Pix não existe aqui, e o cartão não tem nenhuma outra região viva
    expect(resumo.querySelectorAll('[aria-live], [role="status"], [role="alert"]')).toHaveLength(1);
  });

  test("A44: trocar de dia (a escolha volta a 'Escolha um horário') não anuncia nada; só uma escolha definida é anunciada", async () => {
    larguraDaTela(true);
    const { user } = renderizar(<Agendar />);
    const resumo = await screen.findByRole("complementary", { name: "Seu agendamento" });
    const regiao = resumo.querySelector('[aria-live="polite"]') as HTMLElement;
    await user.click(await screen.findByRole("radio", { name: "10:00" }));
    expect(texto(regiao)).toBe(`Ter, 15/12 · 10:00 · ${CORTE.nome} R$ 45`);

    const anunciado: string[] = [];
    const observador = new MutationObserver(() => anunciado.push(texto(regiao)));
    observador.observe(regiao, { childList: true, characterData: true, subtree: true });
    await user.click(await screen.findByRole("radio", { name: "qua 16 dez" }));
    await screen.findByRole("radiogroup", { name: "Horários de quarta, 16" });
    // sem horário escolhido, a região fica vazia (o texto "Escolha um horário" existe na tela, mas não é anunciado)
    expect(texto(regiao)).toBe("");
    expect(anunciado.filter((t) => t !== "")).toEqual([]);
    expect(texto(resumo.querySelector(".seu-agendamento-linha"))).toBe("Escolha um horário ao lado");
    observador.disconnect();
  });
});

describe("Fatia 25C-1: correções da revisão", () => {
  test("Trocar: clicar no serviço já marcado, ou em 'Manter <serviço>', fecha a lista e devolve o foco ao Trocar", async () => {
    larguraDaTela(false);
    const { user } = renderizar(<Agendar />);
    await screen.findByText(CORTE.nome, { selector: ".cartao-servico-nome" });

    await user.click(screen.getByRole("button", { name: "Trocar" }));
    const lista = await screen.findByRole("radiogroup", { name: "Serviços" });
    const marcado = within(lista).getByRole("radio", { checked: true });
    await user.click(marcado);
    expect(screen.queryByRole("radiogroup", { name: "Serviços" })).toBeNull();
    expect(screen.getByRole("button", { name: "Trocar" })).toHaveFocus();
    expect(screen.getByText(CORTE.nome, { selector: ".cartao-servico-nome" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Trocar" }));
    await user.click(await screen.findByRole("button", { name: `Manter ${CORTE.nome}` }));
    expect(screen.queryByRole("radiogroup", { name: "Serviços" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Manter / })).toBeNull();
    expect(screen.getByRole("button", { name: "Trocar" })).toHaveFocus();
  });

  test("erro de rede nos dias não vira 'Sem horário livre': mostra o alerta e 'Tentar de novo' lê de novo", async () => {
    larguraDaTela(false);
    servidor.use(http.get(`${BFF}/disponibilidade`, () => HttpResponse.json({ code: "ERRO" }, { status: 500 })));
    const { user } = renderizar(<Agendar />);
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("Não foi possível carregar os dias.");
    expect(screen.queryByText("Sem horário livre nos próximos dias.")).toBeNull();
    expect(screen.queryByRole("button", { name: "Ver mais dias" })).toBeNull();

    usarApi();
    await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
    const fila = await screen.findByRole("radiogroup", { name: "Próximo dia livre" });
    await waitFor(() => expect(within(fila).getAllByRole("radio")).toHaveLength(4));
    expect(screen.queryByText("Não foi possível carregar os dias.")).toBeNull();
  });

  test("com o limite encurtando a janela no meio da leitura, nenhum dia é pedido de novo", async () => {
    larguraDaTela(false);
    const pedidos: string[] = [];
    usarApi({ limite: "2026-12-20", pedidos });
    renderizar(<Agendar />);
    const fila = await screen.findByRole("radiogroup", { name: "Próximo dia livre" });
    await waitFor(() => expect(within(fila).getAllByRole("radio")).toHaveLength(4));
    await screen.findByRole("radio", { name: "10:00" });
    // os 14 dias da janela, no máximo, e cada dia uma vez só (o primeiro dia livre ainda é lido para os horários e para o "próximo livre")
    const porDia = new Map<string, number>();
    for (const d of pedidos) porDia.set(d, (porDia.get(d) ?? 0) + 1);
    expect(porDia.size).toBeLessThanOrEqual(14);
    for (const [dia, vezes] of porDia) if (dia !== "2026-12-15") expect({ dia, vezes }).toEqual({ dia, vezes: 1 });
    expect(pedidos.length).toBeLessThanOrEqual(14 + 2);
  });

  test("o dia escolhido sozinho (próximo dia livre) é refeito quando o serviço muda; o dia escolhido pela pessoa não", async () => {
    larguraDaTela(false);
    // o corte tem horário a partir de ter 15; a barba só a partir de qui 17
    usarApi({
      diasAbertos: (data, servicoId) =>
        ![0, 1].includes(new Date(`${data}T12:00:00Z`).getUTCDay()) && (servicoId === CORTE.id || data >= "2026-12-17"),
    });
    const { user } = renderizar(<Agendar />);
    const fila = await screen.findByRole("radiogroup", { name: "Próximo dia livre" });
    await waitFor(() => expect(within(fila).getByRole("radio", { name: "ter 15 dez" })).toBeChecked());

    await user.click(screen.getByRole("button", { name: "Trocar" }));
    await user.click(await screen.findByRole("radio", { name: /Barba Completa/ }));
    await waitFor(() =>
      expect(
        within(screen.getByRole("radiogroup", { name: "Próximo dia livre" })).getByRole("radio", {
          name: "qui 17 dez",
        }),
      ).toBeChecked(),
    );
    expect(screen.getByLabelText("Outro dia")).toHaveValue("2026-12-17");

    // se a pessoa escolhe o dia, trocar o serviço não mexe nele
    await user.click(
      within(screen.getByRole("radiogroup", { name: "Próximo dia livre" })).getByRole("radio", { name: "sex 18 dez" }),
    );
    await user.click(screen.getByRole("button", { name: "Trocar" }));
    await user.click(await screen.findByRole("radio", { name: new RegExp(CORTE.nome.replace(/[()/]/g, "\\$&")) }));
    await waitFor(() => expect(screen.getByLabelText("Outro dia")).toHaveValue("2026-12-18"));
  });

  test("fuso: às 22:30 de 15/12 em São Paulo (01:30Z de 16/12) a fila começa em 15/12, não em 16/12", async () => {
    larguraDaTela(false);
    fixarRelogio("2026-12-15T22:30:00-03:00");
    renderizar(<Agendar />);
    const fila = await screen.findByRole("radiogroup", { name: "Próximo dia livre" });
    await waitFor(() => expect(within(fila).getAllByRole("radio")).toHaveLength(4));
    expect(nomesDasOpcoes(fila)[0]).toBe("ter 15 dez");
    await waitFor(() => expect(within(fila).getByRole("radio", { name: "ter 15 dez" })).toBeChecked());
  });

  test("'Ver mais dias' não repete o aviso de carregamento e a linha dos avisos sempre existe (CLS)", async () => {
    larguraDaTela(true);
    usarApi({ diasAbertos: (data) => ["2026-12-16", "2026-12-17", "2026-12-18"].includes(data) });
    const { container, user } = renderizar(<Agendar />);
    await screen.findByRole("button", { name: "Ver mais dias" });
    const rodape = container.querySelector(".fila-rodape");
    expect(rodape).not.toBeNull();

    const anuncios: string[] = [];
    const observador = new MutationObserver(() => {
      for (const s of container.querySelectorAll('.fila-dias-caixa [role="status"]'))
        if (texto(s)) anuncios.push(texto(s));
    });
    observador.observe(container, { childList: true, characterData: true, subtree: true });
    await user.click(screen.getByRole("button", { name: "Ver mais dias" }));
    await waitFor(() => expect(container.querySelector(".fila-dias")).toHaveAttribute("data-lendo", "false"));
    observador.disconnect();
    expect(anuncios).toEqual([]);
    // a linha continua no mesmo lugar, mesmo sem o botão visível
    expect(container.querySelector(".fila-rodape")).toBe(rodape);
    expect(css).toMatch(/\.fila-rodape \{[^}]*min-height: var\(--alvo-toque\);/);
  });
});

describe("Fatia 25C-1: aviso de espera sobre o corpo", () => {
  test("enquanto serviços e barbeiros não chegaram há um status 'Abrindo a agenda…' dentro do corpo; ao chegar, ele some e o corpo fica pronto", async () => {
    larguraDaTela(false);
    definirBusca("");
    let liberar!: () => void;
    const segura = new Promise<void>((ok) => (liberar = ok));
    servidor.use(
      http.get(`${BFF}/servicos`, async () => {
        await segura;
        return HttpResponse.json(CINCO_SERVICOS);
      }),
    );
    const { container } = renderizar(<Agendar />);
    const corpo = container.querySelector(".agendar-corpo")!;
    const aviso = within(corpo as HTMLElement).getByText(/Abrindo a agenda do Eduardo/);
    expect(aviso.closest("[role=status]")).toHaveClass("agendar-espera");
    expect(corpo).toHaveAttribute("data-pronto", "false");
    expect(css).toMatch(/\.agendar-espera \{[^}]*position: absolute;/);
    expect(css).toMatch(/\.agendar-corpo\[data-pronto="false"\][^{]*\{[^}]*visibility: hidden;/);

    liberar();
    await screen.findByRole("radiogroup", { name: "Serviços" });
    await waitFor(() => expect(corpo).toHaveAttribute("data-pronto", "true"));
    expect(screen.queryByText(/Abrindo a agenda do Eduardo/)).toBeNull();
  });
});
