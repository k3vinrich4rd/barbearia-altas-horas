import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { render } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirCaminho, zerarNavegacao } from "@/testes/navegacao";
import { ANONIMO, CLIENTE, renderizar } from "@/testes/render";
import { BarraAgendar } from "./BarraAgendar";
import { Menu, SECOES_DA_HOME } from "./Menu";
import { PainelDeAcessibilidade } from "./PainelDeAcessibilidade";
import NaoEncontrada from "@/app/not-found";
import Home from "@/app/page";
import { OndeEstamos } from "./OndeEstamos";
import { formatarWhatsapp, Rodape } from "./Rodape";
import { ALT_DA_FACHADA_ILUSTRADA } from "@/componentes/FachadaIlustrada";

// Navegação (feature/ux-navegacao): menu com as âncoras do PDF, Disclosure no celular, rodapé do PDF.
vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

beforeEach(() => {
  zerarNavegacao();
});

describe("menu do site", () => {
  test("A13 (Fatia 16, F2): as 4 seções sem número na ordem da home, a conta agrupada e um único Agendar horário no fim", () => {
    renderizar(<Menu />, ANONIMO);
    const principal = screen.getByRole("navigation", { name: "Principal" });
    const links = within(principal).getAllByRole("link");
    // A2 (Fatia 17): sem número nos itens do menu
    expect(links.map((l) => l.textContent)).toEqual(["Quem somos", "O que fazemos", "Como marcar", "Onde estamos"]);
    expect(within(principal).getByRole("link", { name: "Quem somos" })).toHaveAttribute("href", "/#quem-somos");
    expect(within(principal).getByRole("link", { name: "Como marcar" })).toHaveAttribute("href", "/#como-marcar");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(SECOES_DA_HOME.map((s) => s.href));
    for (const fora of ["Serviços", "Barbeiro", "Galeria", "Trajetória", "Dúvidas", "Como funciona", "A história"]) {
      expect(within(principal).queryByRole("link", { name: fora }), fora).toBeNull();
    }
    const conta = screen.getByRole("navigation", { name: "Conta" });
    expect(
      within(conta)
        .getAllByRole("link")
        .map((l) => l.textContent),
    ).toEqual(["Consultar reserva", "Entrar ou criar conta"]);
    expect(within(conta).getByRole("link", { name: "Entrar ou criar conta" })).toHaveAttribute("href", "/entrar");
    const agendar = screen.getAllByRole("link", { name: "Agendar horário" });
    expect(agendar).toHaveLength(1);
    // dentro do painel do menu, depois das seções (no celular, o último item)
    expect(document.getElementById("menu-do-site")!.lastElementChild).toBe(agendar[0]);
  });

  test("A3 e A15 (Fatia 16, F2): na home o Agendar do topo fica só no menu do celular; nas telas de tarefa ele não existe", () => {
    definirCaminho("/");
    const home = renderizar(<Menu />, ANONIMO);
    expect(screen.getByRole("link", { name: "Agendar horário" })).toHaveClass("so-no-menu");
    home.unmount();
    for (const caminho of [
      "/agendar",
      "/agendar/dados",
      "/agendar/pagamento/r1",
      "/entrar",
      "/cadastro",
      "/pagamento-simulado/c1",
    ]) {
      definirCaminho(caminho);
      const r = renderizar(<Menu />, ANONIMO);
      expect(screen.queryByRole("link", { name: "Agendar horário" }), caminho).toBeNull();
      r.unmount();
    }
    definirCaminho("/privacidade");
    renderizar(<Menu />, ANONIMO);
    expect(screen.getByRole("link", { name: "Agendar horário" })).not.toHaveClass("so-no-menu");
  });

  test("o botão Menu é um Disclosure: aria-expanded alterna, Esc fecha e devolve o foco ao botão", async () => {
    const { user } = renderizar(<Menu />, ANONIMO);
    const botao = screen.getByRole("button", { name: "Menu" });
    expect(botao).toHaveAttribute("aria-expanded", "false");
    expect(botao).toHaveAttribute("aria-controls", "menu-do-site");
    await user.click(botao);
    expect(screen.getByRole("button", { name: "Fechar menu" })).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById("menu-do-site")).toHaveAttribute("data-aberto", "true");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("button", { name: "Menu" })).toHaveFocus();
  });

  test("marca a página atual com aria-current e mostra os links do cliente logado", async () => {
    definirCaminho("/meus-agendamentos");
    servidor.use(
      http.get(`${BFF}/sessao`, () =>
        HttpResponse.json({ autenticado: true, usuario: { id: "u", nome: "N" }, papeis: ["CLIENTE"] }),
      ),
    );
    renderizar(<Menu />, CLIENTE);
    expect(await screen.findByRole("link", { name: "Meus agendamentos" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Entrar" })).toBeNull();
  });
});

describe("barra fixa Agendar horário (Fatia 12, E8)", () => {
  test("A6 e A15: não há barra fixa nas telas de tarefa, no painel e em /reserva; nas outras ela leva a /agendar", () => {
    for (const caminho of [
      "/agendar",
      "/agendar/dados",
      "/agendar/pagamento/r1",
      "/entrar",
      "/cadastro",
      "/pagamento-simulado/c1",
      "/painel",
      "/painel/agenda",
      "/reserva",
    ]) {
      definirCaminho(caminho);
      const { container, unmount } = render(<BarraAgendar />);
      expect(container.querySelector(".barra-agendar"), caminho).toBeNull();
      unmount();
    }
    for (const caminho of ["/servicos", "/privacidade", "/meus-agendamentos"]) {
      definirCaminho(caminho);
      const { container, unmount } = render(<BarraAgendar />);
      expect(container.querySelector(".barra-agendar"), caminho).not.toBeNull();
      expect(container.querySelector(".barra-agendar"), caminho).toHaveAttribute("data-escondida", "false");
      expect(screen.getByRole("link", { name: "Agendar horário" }), caminho).toHaveAttribute("href", "/agendar");
      // axe "region" no celular: a barra fixa precisa ser um marco (landmark) próprio.
      expect(screen.getByRole("complementary", { name: "Agendar horário" }), caminho).toBeInTheDocument();
      unmount();
    }
  });

  test("A2 (Fatia 16, F2): na home a barra fica escondida e inert enquanto o herói ou Como marcar estão na tela", async () => {
    type Chamada = (e: { target: Element; isIntersecting: boolean }[]) => void;
    let avisar: Chamada = () => undefined;
    const observados: Element[] = [];
    class ObservadorFalso {
      constructor(cb: Chamada) {
        avisar = cb;
      }
      observe(e: Element) {
        observados.push(e);
      }
      disconnect() {}
    }
    vi.stubGlobal("IntersectionObserver", ObservadorFalso);
    try {
      definirCaminho("/");
      const { container } = render(
        <>
          <section id="inicio" />
          <section id="como-marcar" />
          <BarraAgendar />
        </>,
      );
      const barra = container.querySelector(".barra-agendar")!;
      expect(barra).toHaveAttribute("data-escondida", "true");
      expect(barra).toHaveAttribute("inert");
      expect(observados.map((e) => e.id)).toEqual(["inicio", "como-marcar"]);
      const [inicio, comoMarcar] = observados;
      act(() =>
        avisar([
          { target: inicio, isIntersecting: false },
          { target: comoMarcar, isIntersecting: false },
        ]),
      );
      expect(barra).toHaveAttribute("data-escondida", "false");
      expect(barra).not.toHaveAttribute("inert");
      act(() => avisar([{ target: comoMarcar, isIntersecting: true }]));
      expect(barra).toHaveAttribute("data-escondida", "true");
      expect(barra).toHaveAttribute("inert");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("A15: nas telas de tarefa o rodapé tem uma linha (Onde estamos e Política de privacidade), sem WhatsApp", () => {
    definirCaminho("/agendar");
    const { container } = renderizar(<Rodape />, ANONIMO);
    const links = within(container.querySelector("footer")!).getAllByRole("link");
    expect(links.map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Onde estamos", "/#onde-estamos"],
      ["Política de privacidade", "/privacidade"],
    ]);
    expect(container.querySelector('a[href^="https://wa.me/"]')).toBeNull();
  });
});

describe("painel de acessibilidade", () => {
  test("no celular, as opções ficam atrás de um botão Acessibilidade com aria-expanded", async () => {
    const user = userEvent.setup();
    render(<PainelDeAcessibilidade />);
    const alternar = screen.getByRole("button", { name: /Acessibilidade/ });
    expect(alternar).toHaveAttribute("aria-expanded", "false");
    await user.click(alternar);
    expect(alternar).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById("painel-a11y-opcoes")).toHaveAttribute("data-aberto", "true");
    expect(screen.getByRole("button", { name: "Alto contraste" })).toBeInTheDocument();
  });
});

describe("rodapé e Onde estamos (Fatia 16, F6)", () => {
  test('A20: "Onde estamos" (Fatia 16, A5) tem endereço, horário de terça a sábado, o mapa em nova aba (sem iframe), os Instagrams e o WhatsApp da API, formatado', async () => {
    servidor.use(
      http.get(`${BFF}/barbeiros`, () =>
        HttpResponse.json([{ id: "b1", nomeExibicao: "Eduardo Candido", whatsapp: "11900000000" }]),
      ),
    );
    const { container } = render(<OndeEstamos />);
    const onde = screen.getByRole("region", { name: "A porta da barbearia." });
    expect(onde).toHaveAttribute("id", "onde-estamos");
    expect(within(onde).getByText("Onde estamos")).toBeInTheDocument();
    expect(onde).toHaveTextContent("R. São Judas Tadeu, 313");
    expect(onde).toHaveTextContent("Osasco/SP");
    expect(onde).toHaveTextContent(/Terça a sábado, das 7h às 20h/);
    const mapa = within(onde).getByRole("link", { name: /Abrir no mapa/ });
    expect(mapa).toHaveAttribute("target", "_blank");
    expect(mapa).toHaveAttribute("rel", "noopener noreferrer");
    expect(mapa.getAttribute("href")).toContain("google.com/maps");
    expect(container.querySelector("iframe")).toBeNull();
    expect(screen.getByRole("link", { name: "@altashorascabeleireiros" })).toHaveAttribute(
      "href",
      "https://www.instagram.com/altashorascabeleireiros/",
    );
    expect(screen.getByRole("link", { name: "@eduardo_candido_barber" })).toBeInTheDocument();
    const whats = await screen.findByRole("link", { name: /\(11\) 90000-0000 \(abre o WhatsApp\)/ });
    expect(whats.getAttribute("href") ?? "").toMatch(/^https:\/\/wa\.me\/5511900000000\?text=/);
  });

  // Fatia 21 (A3, D230): a foto de "Onde estamos" passou a ser o prédio visto da rua
  test("A7: a porta fica em Onde estamos, desenhada no lugar da foto da rua (Fatia 23, A12)", () => {
    servidor.use(http.get(`${BFF}/barbeiros`, () => HttpResponse.json([])));
    render(<OndeEstamos />);
    const desenho = within(screen.getByRole("region", { name: "A porta da barbearia." })).getByRole("img", {
      name: ALT_DA_FACHADA_ILUSTRADA,
    });
    expect(desenho.tagName.toLowerCase()).toBe("svg");
    expect(desenho).toHaveAttribute("viewBox", "0 0 480 360");
  });

  test("sem número na API, a linha do WhatsApp some e o título do contato não muda", async () => {
    servidor.use(http.get(`${BFF}/barbeiros`, () => HttpResponse.json([])));
    render(<OndeEstamos />);
    expect(await screen.findByRole("heading", { name: "Contato" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /abre o WhatsApp/ })).toBeNull();
    expect(screen.queryByText(/\(11\)/)).toBeNull();
  });

  test("F6: na home o rodapé é enxuto: Consultar reserva, privacidade, voltar ao topo e o crédito; sem endereço, horário nem WhatsApp", () => {
    definirCaminho("/");
    const { container } = renderizar(<Rodape />, ANONIMO);
    const rodape = container.querySelector("footer")!;
    expect(
      within(rodape)
        .getAllByRole("link")
        .map((l) => [l.textContent, l.getAttribute("href")]),
    ).toEqual([
      ["Consultar reserva", "/reserva"],
      ["Política de privacidade", "/privacidade"],
      ["Voltar ao topo", "#conteudo"],
    ]);
    expect(rodape).toHaveTextContent(/Agenda online feita por Kevin Richard, filho do Eduardo\./);
    expect(rodape).not.toHaveTextContent(/São Judas Tadeu|Terça a sábado/);
    expect(rodape.querySelector('a[href^="https://wa.me/"]')).toBeNull();
    expect(rodape.querySelector("section")).toBeNull();
  });

  test("F6: fora da home (e fora das telas de tarefa), o rodapé começa com o link Onde estamos", () => {
    definirCaminho("/privacidade");
    const { container } = renderizar(<Rodape />, ANONIMO);
    const links = within(container.querySelector("footer")!).getAllByRole("link");
    expect(links[0]).toHaveTextContent("Onde estamos");
    expect(links[0]).toHaveAttribute("href", "/#onde-estamos");
  });

  test("formata o número público para exibição", () => {
    expect(formatarWhatsapp("11906941689")).toBe("(11) 90694-1689");
    expect(formatarWhatsapp("5511906941689")).toBe("+55 (11) 90694-1689");
    expect(formatarWhatsapp("1133334444")).toBe("(11) 3333-4444");
  });
});

describe("página não encontrada", () => {
  test("mostra o título e os caminhos de volta", () => {
    render(<NaoEncontrada />);
    expect(screen.getByRole("heading", { level: 1, name: "Página não encontrada" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar para o início" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Agendar horário" })).toHaveAttribute("href", "/agendar");
    expect(screen.getByRole("link", { name: "Consultar reserva" })).toHaveAttribute("href", "/reserva");
  });
});

describe("regiões da home", () => {
  test("a home com menu e rodapé não tem duas regiões ou navegações com o mesmo nome", () => {
    renderizar(
      <>
        <Menu />
        <main>
          <Home />
        </main>
        <Rodape />
      </>,
      ANONIMO,
    );
    const nomes = [
      ...screen.getAllByRole("region").map((r) => r.getAttribute("aria-label") ?? ""),
      ...screen.getAllByRole("navigation").map((n) => n.getAttribute("aria-label") ?? ""),
    ];
    // as seções nomeadas por aria-labelledby: pega o texto do título que as nomeia
    const porTitulo = screen.getAllByRole("region").map((r) => {
      const id = r.getAttribute("aria-labelledby");
      return id ? (document.getElementById(id)?.textContent ?? "") : "";
    });
    const todos = [...nomes, ...porTitulo].filter(Boolean);
    expect(todos.length).toBeGreaterThan(6);
    expect(new Set(todos).size).toBe(todos.length);
    expect(screen.getAllByRole("region", { name: "A porta da barbearia." })).toHaveLength(1);
    expect(screen.getAllByText("Horário de funcionamento")).toHaveLength(1);
  });
});
