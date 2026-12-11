// Fatia 16, F3: herói enxuto e "Como marcar" (A8 em parte, A11, A12 em parte; spec 09, TJ-1, TJ-3 a TJ-5).
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import Home from "@/app/page";
import { ComoMarcar } from "@/componentes/ComoMarcar";
import { FOTO_DA_FACHADA, SUBTITULO_DA_HOME } from "@/conteudo/historia";
import { BARBEIRO, SEIS_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { SessaoProvider } from "@/componentes/Sessao";
import { CLIENTE, renderizar } from "@/testes/render";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const COM_WHATSAPP = [{ ...BARBEIRO, nomeExibicao: "Eduardo Candido", whatsapp: "11996941689" }];

function api(barbeiros: unknown[]) {
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(SEIS_SERVICOS)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json(barbeiros)),
    http.get(`${BFF}/alcance`, () =>
      HttpResponse.json({ atualizadoEm: "2026-11-27T00:00:00Z", totalCidades: 0, totalBairros: 0, regioes: [] }),
    ),
  );
}

describe("home: herói enxuto (Fatia 16, F3)", () => {
  test("TJ-1 e A8: subtítulo do PDF e um botão principal; sem Como funciona nem o endereço; no herói, só a foto da fachada (Fatia 21)", async () => {
    api(COM_WHATSAPP);
    const { container } = renderizar(<Home />);
    await screen.findByText("Descoloração / Platinado (química)");
    const heroi = container.querySelector("#inicio") as HTMLElement;

    expect(within(heroi).getByText(SUBTITULO_DA_HOME)).toBeInTheDocument();
    expect(heroi).not.toHaveTextContent("sem esperar resposta no WhatsApp");
    expect(within(heroi).getAllByRole("link", { name: "Agendar sem cadastro" })).toHaveLength(1);
    // Fatia 21 (A1, D230): a foto da fachada substitui o selo do logo; é a única imagem do herói
    expect(
      within(heroi)
        .getAllByRole("img")
        .map((img) => img.getAttribute("alt")),
    ).toEqual([FOTO_DA_FACHADA.alt]);
    expect(heroi).not.toHaveTextContent("São Judas Tadeu");
    expect(screen.queryByRole("list", { name: "Como funciona" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Antes de agendar" })).toBeNull();
  });
});

describe("home: Como marcar (Fatia 16, F3)", () => {
  test("A11: três cartões na ordem do PDF; só Agendar sem cadastro é principal; cada botão leva ao lugar certo", async () => {
    api(COM_WHATSAPP);
    renderizar(<ComoMarcar />);
    const secao = screen.getByRole("region", { name: "Três jeitos de garantir o seu horário" });
    expect(within(secao).getByText("Como marcar")).toBeInTheDocument();
    const cartoes = within(secao).getAllByRole("article");
    expect(cartoes.map((c) => within(c).getByRole("heading", { level: 3 }).textContent)).toEqual([
      "Criar conta e agendar",
      "Agendar sem cadastro",
      "Combinar com o Eduardo",
    ]);
    expect(within(cartoes[0]).getByRole("link", { name: "Criar conta ou entrar" })).toHaveAttribute("href", "/entrar");
    expect(within(cartoes[1]).getByRole("link", { name: "Agendar sem cadastro" })).toHaveAttribute("href", "/agendar");
    expect(within(cartoes[2]).getByRole("link", { name: "Ver horários livres" })).toHaveAttribute(
      "href",
      "/agendar?via=whatsapp",
    );
    expect(secao.querySelectorAll(".botao-principal")).toHaveLength(1);
    expect(within(cartoes[1]).getByRole("link", { name: "Agendar sem cadastro" })).toHaveClass("botao-principal");
  });

  test("A4: sem número público na API, só Ver horários livres aparece no cartão 3", async () => {
    api([{ ...BARBEIRO, nomeExibicao: "Eduardo Candido", whatsapp: null }]);
    renderizar(<ComoMarcar />);
    await waitFor(() => expect(screen.getByRole("link", { name: "Ver horários livres" })).toBeInTheDocument());
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("link", { name: /Abrir o WhatsApp/ })).toBeNull();
    expect(screen.queryByText(/WhatsApp direto/)).toBeNull();
  });

  test("A5: os cartões 1 e 2 continuam com Com conta e Sem cadastro e as mesmas ações", async () => {
    api(COM_WHATSAPP);
    renderizar(<ComoMarcar />);
    const cartoes = screen.getAllByRole("article");
    expect(within(cartoes[0]).getByText("Com conta")).toBeInTheDocument();
    expect(within(cartoes[1]).getByText("Sem cadastro")).toBeInTheDocument();
    expect(within(cartoes[0]).getByRole("link", { name: "Criar conta ou entrar" })).toHaveAttribute("href", "/entrar");
    expect(within(cartoes[1]).getByRole("link", { name: "Agendar sem cadastro" })).toHaveAttribute("href", "/agendar");
    expect(within(cartoes[0]).queryByRole("link", { name: /WhatsApp/ })).toBeNull();
    expect(within(cartoes[1]).queryByRole("link", { name: /WhatsApp/ })).toBeNull();
  });
});

describe("Como marcar: cartão 1 com sessão (Fatia 16, decisão 6)", () => {
  const cartao1 = () => screen.getByRole("heading", { level: 3, name: "Criar conta e agendar" }).closest("article")!;
  const acaoDoCartao1 = () => within(cartao1()).getByRole("link");

  test('A29: com sessão, o cartão 1 mostra "Meus agendamentos" (para /meus-agendamentos) no lugar de "Criar conta ou entrar"; sem sessão, o contrário; o resto do cartão não muda', () => {
    const { unmount } = renderizar(<ComoMarcar />, CLIENTE);
    expect(acaoDoCartao1()).toHaveAccessibleName("Meus agendamentos");
    expect(acaoDoCartao1()).toHaveAttribute("href", "/meus-agendamentos");
    expect(screen.queryByRole("link", { name: "Criar conta ou entrar" })).toBeNull();
    // sem CLS: o outro rótulo fica reservado no mesmo botão, invisível e fora da leitura
    const reserva = acaoDoCartao1().querySelector(".rotulo-reserva")!;
    expect(reserva).toHaveTextContent("Criar conta ou entrar");
    expect(reserva).toHaveAttribute("aria-hidden", "true");
    const comSessao = {
      classe: acaoDoCartao1().className,
      texto: cartao1().querySelector("p:not(.jeito-acoes):not(.sobretitulo)")!.textContent,
    };
    unmount();

    renderizar(<ComoMarcar />);
    expect(acaoDoCartao1()).toHaveAccessibleName("Criar conta ou entrar");
    expect(acaoDoCartao1()).toHaveAttribute("href", "/entrar");
    expect(screen.queryByRole("link", { name: "Meus agendamentos" })).toBeNull();
    // mesmo botão, mesma classe e o mesmo texto do cartão nos dois estados: nada além do rótulo e do destino muda
    expect(acaoDoCartao1().className).toBe(comSessao.classe);
    expect(cartao1().querySelector("p:not(.jeito-acoes):not(.sobretitulo)")!.textContent).toBe(comSessao.texto);
    // os outros cartões não dependem da sessão
    expect(screen.getByRole("link", { name: "Agendar sem cadastro" })).toHaveAttribute("href", "/agendar");
  });

  test("A29: a sessão vem de /api/sessao (mesmo BFF do menu, sem cache); carregando ou com erro, o cartão fica no estado sem sessão", async () => {
    const pedidos: Request[] = [];
    let responder = () => HttpResponse.json({ error: "x" }, { status: 500 });
    servidor.use(
      http.get(`${BFF}/sessao`, ({ request }) => {
        pedidos.push(request);
        return responder();
      }),
    );
    render(
      <SessaoProvider>
        <ComoMarcar />
      </SessaoProvider>,
    );
    // carregando: estado sem sessão (é o mesmo HTML do servidor)
    expect(acaoDoCartao1()).toHaveAccessibleName("Criar conta ou entrar");
    await waitFor(() => expect(pedidos).toHaveLength(1));
    expect(pedidos[0].cache).toBe("no-store");
    expect(pedidos[0].credentials).toBe("same-origin");
    await new Promise((fim) => setTimeout(fim, 20));
    expect(acaoDoCartao1()).toHaveAccessibleName("Criar conta ou entrar");

    // volta do bfcache (pageshow com persisted): pergunta de novo
    responder = () =>
      HttpResponse.json({ autenticado: true, usuario: { id: "u1", nome: "Cliente" }, papeis: ["CLIENTE"] });
    act(() => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });
    await waitFor(() => expect(acaoDoCartao1()).toHaveAccessibleName("Meus agendamentos"));
    expect(pedidos).toHaveLength(2);
  });

  test("A29: depois do logout, ao voltar pelo bfcache, o cartão 1 aparece sem sessão; um pageshow sem persisted não pergunta de novo", async () => {
    let autenticado = true;
    let pedidos = 0;
    servidor.use(
      http.get(`${BFF}/sessao`, () => {
        pedidos++;
        return HttpResponse.json(
          autenticado ? { autenticado, usuario: { id: "u1", nome: "Cliente" }, papeis: ["CLIENTE"] } : { autenticado },
        );
      }),
    );
    render(
      <SessaoProvider>
        <ComoMarcar />
      </SessaoProvider>,
    );
    await waitFor(() => expect(acaoDoCartao1()).toHaveAccessibleName("Meus agendamentos"));

    autenticado = false; // saiu em outra aba ou em outra página
    act(() => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: false }));
    });
    await new Promise((fim) => setTimeout(fim, 20));
    expect(pedidos).toBe(1);
    expect(acaoDoCartao1()).toHaveAccessibleName("Meus agendamentos");

    act(() => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });
    await waitFor(() => expect(acaoDoCartao1()).toHaveAccessibleName("Criar conta ou entrar"));
    expect(acaoDoCartao1()).toHaveAttribute("href", "/entrar");
    expect(pedidos).toBe(2);
  });
});
