// Fatia 25, passada de fidelidade do agendamento, parte 2 (critérios A274 a A278): C03, D01, D04 e C04 como no PDF.
// Hoje nos testes é terça 15/12/2026, como nos prints do PDF.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BARBEIRO, CINCO_SERVICOS, SEIS_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, zerarNavegacao } from "@/testes/navegacao";
import { api as apiDoPagamento, montar } from "@/testes/pagamento";
import { fixarRelogio, renderizar } from "@/testes/render";
import { ordenarComoOCardapio } from "@/api/ordem-do-cardapio";
import { Agendar } from "./Agendar";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const [CORTE, DEGRADE, , BARBA, ACABAMENTO] = CINCO_SERVICOS;
/** O catálogo real (V22, D245): todos somam; a regra de sentido é o grupo exclusivo (um corte, uma barba principal). */
const CATALOGO = CINCO_SERVICOS.map((s) => ({ ...s, somaComOutro: true }));
const DONO = { id: BARBEIRO.id, nomeExibicao: "Eduardo Candido" };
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

const horarios = (data: string, horas: string[]) => horas.map((h) => `${data}T${h}:00:00-03:00`);

function usarApi(equipe = false) {
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(CATALOGO)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json([{ ...DONO, whatsapp: "11996941689" }])),
    http.get(`${BFF}/disponibilidade`, ({ request }) => {
      const url = new URL(request.url);
      const data = url.searchParams.get("data")!;
      const ids = (url.searchParams.get("servicoIds") ?? url.searchParams.get("servicoId") ?? "").split(",");
      const cheio = equipe && data === SABADO;
      return HttpResponse.json({
        data,
        fuso: "America/Sao_Paulo",
        servicoId: ids[0],
        servicoIds: ids,
        servicos: ids.map((id) => CATALOGO.find((s) => s.id === id)),
        duracaoMin: 60 * ids.length,
        precoCentavos: 0,
        ...(equipe ? { equipeLiberada: true, proximoHorarioDoDono: "2026-12-22T08:00:00-03:00" } : {}),
        barbeiros: [
          {
            barbeiroId: DONO.id,
            nomeExibicao: DONO.nomeExibicao,
            dono: true,
            horarios: cheio ? [] : horarios(data, ["08", "10"]),
          },
          ...(cheio
            ? [
                {
                  barbeiroId: "b0000000-0000-4000-8000-000000000002",
                  nomeExibicao: "Rafael Teste",
                  dono: false,
                  horarios: horarios(data, ["09", "11"]),
                },
              ]
            : []),
        ],
      });
    }),
  );
}

const texto = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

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

describe("Fatia 25, C03 no celular", () => {
  test("A274: em 'Adicionar serviço' os escolhidos vêm primeiro, 'Quanto tempo ocupa' mostra o total de cada etapa e a linha do WhatsApp fica dentro, abaixo de uma linha tracejada", async () => {
    larguraDaTela(false);
    const { user } = renderizar(<Agendar />);
    await user.click(await screen.findByRole("button", { name: "+ Adicionar outro serviço" }));
    const painel = await screen.findByRole("group", { name: "Adicionar serviço" });
    // a ordem do catálogo é Corte, Degradê, Moderno, Barba, Acabamento; marcando a Barba ela sobe para o segundo lugar
    await user.click(within(painel).getByRole("checkbox", { name: /Barba Completa/ }));
    const nomes = within(painel)
      .getAllByRole("checkbox")
      .map((c) => texto(c.closest("label")).split(" · ")[0]);
    expect(nomes[0]).toContain(CORTE.nome);
    expect(nomes[1]).toContain(BARBA.nome);
    expect(within(painel).getAllByRole("checkbox")).toHaveLength(5);
    expect(within(painel).getAllByRole("checkbox", { checked: true })).toHaveLength(2);
    expect(nomes.slice(2)).toEqual(
      expect.arrayContaining([expect.stringContaining(DEGRADE.nome), expect.stringContaining(ACABAMENTO.nome)]),
    );
    // "Quanto tempo ocupa": 1 h · R$ 45, depois 2 h · R$ 75 (a combinação atual, marcada)
    const bloco = within(painel)
      .getByRole("heading", { name: "Quanto tempo ocupa" })
      .closest(".quanto-tempo") as HTMLElement;
    const linhas = within(bloco).getAllByRole("listitem");
    expect(linhas).toHaveLength(2);
    expect(texto(linhas[0])).toMatch(/^Só .* 1 h · R\$ 45$/);
    expect(texto(linhas[1])).toMatch(/\+ .* 2 h · R\$ 75$/);
    expect(linhas[1]).toHaveAttribute("aria-current", "true");
    // o WhatsApp do Eduardo vem depois do bloco, ainda dentro do painel
    const link = within(painel).getByRole("link", { name: /Pergunte ao Eduardo no WhatsApp/ });
    expect(bloco.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(painel.contains(link)).toBe(true);
    const css = readFileSync(resolve(__dirname, "../estilos/globais.css"), "utf8");
    expect(css).toMatch(/\.linha-whatsapp \{[^}]*border-top: [^;]*dashed/s);
  });
});

describe("Fatia 25, D01 no computador", () => {
  test("A275: os serviços são cartões com caixa de marcar, até 4, um corte por horário", async () => {
    larguraDaTela(true);
    definirBusca(`servicoId=${CORTE.id}`);
    const { user } = renderizar(<Agendar />);
    const lista = await screen.findByRole("group", { name: "Serviços" });
    expect(screen.queryByRole("button", { name: "+ Adicionar outro serviço" })).toBeNull();
    expect(within(lista).getAllByRole("checkbox")).toHaveLength(3); // Corte, Degradê e Moderno; "Ver todos" abre o resto
    await user.click(screen.getByRole("button", { name: "+ Ver todos os serviços" }));
    const marcadas = () =>
      within(lista)
        .getAllByRole("checkbox", { checked: true })
        .map((c) => (c as HTMLInputElement).value);
    expect(marcadas()).toEqual([CORTE.id]);

    // marca a Barba e o Acabamento: três serviços; o Degradê e o Moderno são outros cortes e ficam desligados, com a nota
    await user.click(within(lista).getByRole("checkbox", { name: new RegExp(BARBA.nome.replace(/[()/]/g, "\\$&")) }));
    await user.click(
      within(lista).getByRole("checkbox", { name: new RegExp(ACABAMENTO.nome.replace(/[()/]/g, "\\$&")) }),
    );
    expect(marcadas().sort()).toEqual([CORTE.id, ACABAMENTO.id, BARBA.id].sort());
    const degrade = within(lista).getByRole("checkbox", { name: new RegExp(DEGRADE.nome.replace(/[()/]/g, "\\$&")) });
    expect(degrade).toBeDisabled();
    expect(texto(degrade.closest("label"))).toContain("Só um corte por horário");
    // o resumo soma os três
    const cartao = screen.getByRole("complementary", { name: "Seu agendamento" });
    await waitFor(() => expect(within(cartao).getByText("3 horas")).toBeInTheDocument());

    // desmarcar tira só aquele; o último marcado não sai (sempre sobra um serviço)
    await user.click(
      within(lista).getByRole("checkbox", { name: new RegExp(ACABAMENTO.nome.replace(/[()/]/g, "\\$&")) }),
    );
    expect(marcadas().sort()).toEqual([CORTE.id, BARBA.id].sort());
    await user.click(within(lista).getByRole("checkbox", { name: new RegExp(BARBA.nome.replace(/[()/]/g, "\\$&")) }));
    await user.click(within(lista).getByRole("checkbox", { name: new RegExp(CORTE.nome.replace(/[()/]/g, "\\$&")) }));
    expect(marcadas()).toEqual([CORTE.id]);
    const css = readFileSync(resolve(__dirname, "../estilos/fidelidade-agendar.css"), "utf8");
    expect(css).toMatch(/\.opcoes-multi \{[^}]*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/s);
  });

  test("A275: no celular a lista continua com seleção única (rádio) e o botão 'Adicionar outro serviço'", async () => {
    larguraDaTela(false);
    definirBusca("");
    renderizar(<Agendar />);
    const lista = await screen.findByRole("radiogroup", { name: "Serviços" });
    expect(within(lista).getAllByRole("radio")).toHaveLength(5);
    expect(screen.queryByRole("group", { name: "Serviços" })).toBeNull();
  });
});

describe("Fatia 25, D04 no computador", () => {
  test("A276: o botão 'Copiar código Pix' fica na coluna do QR, embaixo do código, e é o único; no celular ele é o do cartão lateral", async () => {
    apiDoPagamento();
    larguraDaTela(true);
    const { unmount } = montar({}, { pix: true });
    const botao = await screen.findByRole("button", { name: "Copiar código Pix" });
    expect(screen.getAllByRole("button", { name: "Copiar código Pix" })).toHaveLength(1);
    const detalhes = document.querySelector(".pix-detalhes") as HTMLElement;
    expect(detalhes.contains(botao)).toBe(true);
    expect(
      within(screen.getByRole("complementary", { name: "Seu agendamento" })).queryByRole("button", {
        name: "Copiar código Pix",
      }),
    ).toBeNull();
    const codigo = screen.getByLabelText("Pix copia e cola");
    expect(codigo.compareDocumentPosition(botao) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    unmount();

    larguraDaTela(false);
    montar({}, { pix: true });
    const noCelular = await screen.findByRole("button", { name: "Copiar código Pix" });
    expect(screen.getAllByRole("button", { name: "Copiar código Pix" })).toHaveLength(1);
    expect(screen.getByRole("complementary", { name: "Seu agendamento" }).contains(noCelular)).toBe(true);
  });
});

describe("Fatia 25, C04 no celular", () => {
  test("A277: o próximo horário do Eduardo fica dentro do cartão dele, com o botão logo abaixo e a equipe depois", async () => {
    larguraDaTela(false);
    definirBusca(`servicoId=${CORTE.id}&data=${SABADO}`);
    usarApi(true);
    renderizar(<Agendar />);
    const caixa = (await screen.findByText("Os horários do Eduardo neste dia já estão completos")).closest(
      ".caixa-equipe",
    ) as HTMLElement;
    expect(
      within(caixa).getByText("O próximo horário disponível com ele é terça, 22/12, às 08:00"),
    ).toBeInTheDocument();
    const botao = screen.getByRole("button", { name: "Agendar com o Eduardo na terça, 22" });
    const equipe = screen.getByText("Ou no sábado, com a equipe");
    expect(caixa.compareDocumentPosition(botao) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(botao.compareDocumentPosition(equipe) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // a conferência com o PDF usa a mesma resposta (dia cheio do Eduardo com o próximo horário dele)
    const fonte = readFileSync(resolve(__dirname, "../../scripts/fidelidade/telas-agendar.mjs"), "utf8");
    expect(fonte).toContain('proximoHorarioDoDono: "2026-12-22T08:00:00-03:00"');
  });
});

describe("Fatia 25, ordem do cardápio", () => {
  test("A278: os oficiais seguem o cardápio (D245: por categoria) pelo ID fixo, os criados no painel vêm depois em ordem alfabética, sem mudar a entrada", () => {
    const [corte, degrade, moderno, barba, acabamento, descoloracao] = SEIS_SERVICOS;
    const novo = (id: string, nome: string) => ({ ...corte, id, nome });
    const alfabetica = [descoloracao, acabamento, barba, corte, degrade, moderno]; // como a API devolve (ORDER BY nome)
    const renomeado = { ...barba, nome: "Zé da barba" }; // o nome muda no painel; o ID manda
    const entrada = [
      novo("x-2", "Óleo"),
      ...alfabetica.map((s) => (s === barba ? renomeado : s)),
      novo("x-1", "ácido"),
    ];
    const copia = [...entrada];
    const saida = ordenarComoOCardapio(entrada);
    expect(saida.map((s) => s.id)).toEqual(
      [corte, degrade, moderno, acabamento, barba, descoloracao].map((s) => s.id).concat(["x-1", "x-2"]),
    );
    expect(entrada).toEqual(copia);
  });
});
