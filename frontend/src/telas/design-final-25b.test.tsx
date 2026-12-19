// Fatia 25B (D237): a home como nas telas A01 a A08 (computador) e B01 a B08 (celular) do design final de 07/12/2026.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import Home from "@/app/page";
import { Menu } from "@/componentes/Menu";
import { Rodape } from "@/componentes/Rodape";
import { BARBEIRO, SEIS_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirCaminho } from "@/testes/navegacao";
import { ANONIMO, CLIENTE, ADMIN, renderizar } from "@/testes/render";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const raiz = resolve(__dirname, "../..");
const css = ["globais.css", "navegacao.css", "design-final.css"]
  .map((a) => readFileSync(resolve(raiz, "src/estilos", a), "utf8"))
  .join("\n");
const WHATSAPP = "11996941689";

function usarApi(comWhatsapp = true) {
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(SEIS_SERVICOS)),
    http.get(`${BFF}/barbeiros`, () =>
      HttpResponse.json([comWhatsapp ? { ...BARBEIRO, whatsapp: WHATSAPP } : BARBEIRO]),
    ),
  );
}

async function home(comWhatsapp = true) {
  usarApi(comWhatsapp);
  definirCaminho("/");
  const r = renderizar(<Home />);
  await screen.findByText("Descoloração / Platinado (química)");
  if (comWhatsapp) await waitFor(() => expect(r.container.querySelector("#inicio a[href*='wa.me']")).not.toBeNull());
  return r.container;
}

const texto = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

describe("Fatia 25B: a home do design final (D237)", () => {
  test("A11: as seções vêm na ordem do PDF, numeradas 01 a 05 (decorativo); sem FAQ, alcance nem linha do tempo clicável", async () => {
    const pagina = await home();
    const ids = Array.from(pagina.querySelectorAll("main > section, section")).map((s) => s.id);
    expect(ids).toEqual([
      "inicio",
      "numeros",
      "como-marcar",
      "servicos",
      "o-salao",
      "quem-somos",
      "pagamento",
      "onde-estamos",
      "sua-vez",
    ]);
    for (const sel of ["#duvidas", "#alcance", ".antes-de-pagar", ".linha-do-tempo", "details.duvida"])
      expect(pagina.querySelector(sel), sel).toBeNull();
    const numeros = ["como-marcar", "servicos", "o-salao", "quem-somos", "onde-estamos"].map((id) => {
      const n = pagina.querySelector(`#${id} .numero-secao`)!;
      expect(n, id).toHaveAttribute("aria-hidden", "true");
      return n.textContent;
    });
    expect(numeros).toEqual(["01", "02", "03", "04", "05"]);
    // o número fica fora do nome do título
    for (const nome of [
      "Três jeitos de garantir o seu horário",
      "Tabela de preços",
      "Onde o Eduardo atende",
      "Mais de 30 anos de tesoura e navalha",
      "Jardim Bonança, Osasco",
    ])
      expect(screen.getByRole("heading", { level: 2, name: nome })).toBeInTheDocument();
  });

  test("A12: o herói tem o rótulo, o título com o trecho em itálico, os dois botões, os três fatos, a foto com o selo e o xadrez", async () => {
    const pagina = await home();
    const heroi = pagina.querySelector("#inicio")!;
    expect(texto(heroi.querySelector(".sobretitulo"))).toBe("Barbearia em Osasco · desde 1997");
    const h1 = within(heroi as HTMLElement).getByRole("heading", {
      level: 1,
      name: "Seu horário com o Eduardo, garantido.",
    });
    expect(h1.querySelector("em")!.textContent).toBe("garantido.");
    expect(texto(heroi.querySelector(".destaque"))).toBe(
      "Escolha o serviço, veja os horários livres e pague na hora, por Pix ou cartão, com conta ou sem cadastro. Pagou, o horário é seu.",
    );
    const principal = within(heroi as HTMLElement).getByRole("link", { name: "Agendar sem cadastro" });
    expect(principal).toHaveAttribute("href", "/agendar");
    expect(principal).toHaveClass("botao-principal");
    const whats = within(heroi as HTMLElement).getByRole("link", { name: /Combinar pelo WhatsApp/ });
    expect(whats.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/55119/);
    expect(whats).toHaveClass("botao-secundario");
    expect(whats).not.toHaveClass("botao-principal");
    const fatos = Array.from(heroi.querySelectorAll(".fatos-heroi li")).map((li) => texto(li));
    expect(fatos).toEqual([
      "Ter a sáb 7h às 22h · último horário às 21h",
      "60 min por atendimento",
      "Pix ou cartão confirmação na hora",
    ]);
    const selo = heroi.querySelector(".selo-1997")!;
    expect(selo).toHaveAttribute("aria-hidden", "true");
    expect(texto(selo)).toBe("Est. 1997 Osasco");
    expect(heroi.querySelector("figure.foto-heroi img")).not.toBeNull();
    expect(heroi.lastElementChild).toHaveClass("xadrez");
    expect(texto(heroi)).not.toContain("★ 19 ✂ 97 ★");
    expect(texto(heroi)).not.toMatch(/Próximo horário livre/i);
  });

  test("A12: sem número de WhatsApp vindo da API, o botão 'Combinar pelo WhatsApp' não existe", async () => {
    const pagina = await home(false);
    await waitFor(() =>
      expect(screen.getAllByRole("link", { name: "Agendar sem cadastro" }).length).toBeGreaterThan(0),
    );
    expect(within(pagina as HTMLElement).queryByRole("link", { name: /Combinar pelo WhatsApp/ })).toBeNull();
  });

  test("A13: cabeçalho com a marca, o menu do PDF e Entrar e Agendar; com sessão, os links da conta; sem Consultar reserva", () => {
    definirCaminho("/");
    const { unmount } = renderizar(<Menu />, ANONIMO);
    const marca = screen.getByRole("link", { name: /Altas Horas/ });
    expect(texto(marca)).toBe("Altas Horas Barbearia · Osasco");
    const principal = screen.getByRole("navigation", { name: "Principal" });
    const links = within(principal).getAllByRole("link");
    expect(links.map((l) => texto(l))).toEqual(["Como marcar", "Serviços", "O salão", "Trajetória", "Onde estamos"]);
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/#como-marcar",
      "/#servicos",
      "/#o-salao",
      "/#quem-somos",
      "/#onde-estamos",
    ]);
    const entrar = screen.getByRole("link", { name: "Entrar" });
    expect(entrar).toHaveAttribute("href", "/entrar");
    expect(entrar).toHaveClass("botao-secundario");
    const agendar = screen.getByRole("link", { name: "Agendar" });
    expect(agendar).toHaveAttribute("href", "/agendar");
    expect(agendar).toHaveClass("botao-principal");
    expect(screen.queryByRole("link", { name: "Consultar reserva" })).toBeNull();
    expect(screen.getByRole("button", { name: "Menu" })).toBeInTheDocument();
    unmount();

    renderizar(<Menu />, ADMIN);
    expect(screen.queryByRole("link", { name: "Entrar" })).toBeNull();
    const conta = screen.getByRole("navigation", { name: "Conta" });
    expect(
      within(conta)
        .getAllByRole("link")
        .map((l) => texto(l)),
    ).toEqual(["Painel", "Meus agendamentos", "Meus dados"]);
    expect(within(conta).getByRole("button", { name: "Sair" })).toBeInTheDocument();
  });

  test("A13: nas telas de tarefa o cabeçalho não tem o botão Agendar", () => {
    definirCaminho("/agendar");
    renderizar(<Menu />, ANONIMO);
    expect(screen.queryByRole("link", { name: "Agendar" })).toBeNull();
    definirCaminho("/");
  });

  test("A14: quatro números fixos, a frase em itálico e o rótulo; nada de total de clientes", async () => {
    const pagina = await home();
    const secao = pagina.querySelector("#numeros")!;
    const itens = Array.from(secao.querySelectorAll(".numeros li")).map((li) => [
      texto(li.querySelector(".numero")),
      texto(li.querySelector(".legenda")),
    ]);
    expect(itens).toEqual([
      ["1997", "atendendo em Osasco"],
      ["30+", "anos de ofício"],
      ["2", "prêmios em 2017"],
      ["1", "cliente por vez"],
    ]);
    expect(texto(secao.querySelector(".frase"))).toBe("Um cliente por vez. Hora marcada. Do jeito que é desde 1997.");
    expect(texto(secao.querySelector(".rotulo-frase"))).toBe("Barbearia Altas Horas · Jardim Bonança");
    expect(css).toMatch(/\.frase \{[^}]*font-style: italic;/);
  });

  test("A15: Como marcar tem os três cartões i., ii. e iii., o do meio invertido com 'Mais rápido', e os quatro passos", async () => {
    const pagina = await home();
    const secao = pagina.querySelector("#como-marcar")!;
    expect(texto(secao.querySelector(".secao-apoio"))).toBe(
      "Escolha o que for mais prático para você. Nos três, o Eduardo atende um cliente por vez.",
    );
    const cartoes = Array.from(secao.querySelectorAll(".tres-jeitos > li"));
    expect(cartoes).toHaveLength(3);
    const lido = cartoes.map((c) => [
      texto(c.querySelector(".numeral-romano")),
      texto(c.querySelector(".rotulo-jeito")),
      texto(c.querySelector("h3")),
      texto(c.querySelector("p:not(.numeral-romano):not(.rotulo-jeito):not(.jeito-acoes)")),
      Array.from(c.querySelectorAll("a")).map((a) => {
        const copia = a.cloneNode(true) as HTMLElement;
        copia.querySelectorAll("[aria-hidden]").forEach((e) => e.remove());
        return texto(copia);
      }),
    ]);
    expect(lido).toEqual([
      [
        "i.",
        "Com conta",
        "Criar conta e agendar",
        "Pague pelo site e acompanhe seus horários em Meus agendamentos.",
        ["Criar conta ou entrar"],
      ],
      [
        "ii.",
        "Sem cadastro",
        "Agendar sem cadastro",
        "Só nome, e-mail e WhatsApp. Pague pelo site e receba o link da reserva.",
        ["Agendar sem cadastro"],
      ],
      [
        "iii.",
        "Pelo WhatsApp",
        "Combinar com o Eduardo",
        "Veja os horários livres do Eduardo e peça o seu na conversa. O pagamento é combinado direto com ele.",
        ["Ver horários livres"],
      ],
    ]);
    expect(cartoes[1].querySelector("article")).toHaveClass("jeito-invertido");
    expect(texto(cartoes[1].querySelector(".etiqueta-rapido"))).toBe("Mais rápido");
    expect(cartoes[0].querySelector(".etiqueta-rapido")).toBeNull();
    expect(cartoes[2].querySelector("a[href*='wa.me']")).toBeNull();
    const regra = css.match(/\.jeito-invertido \{([^}]*)\}/)?.[1] ?? "";
    expect(regra).toMatch(/background: var\(--acao-fundo\);/);
    expect(regra).toMatch(/color: var\(--acao-texto\);/);
    const passos = Array.from(secao.querySelectorAll(".passos li")).map((li) => texto(li));
    expect(passos).toEqual([
      "Primeiro escolha o serviço",
      "Depois veja os horários livres",
      "Em seguida pague por Pix ou cartão",
      "Pronto receba a confirmação",
    ]);
  });

  test("A16: a tabela de preços tem os seis serviços da API na ordem do PDF (lida linha a linha: duas colunas no computador, uma no celular), com ícone em círculo, duração, preço em serifa e o link Agendar", async () => {
    const pagina = await home();
    const secao = pagina.querySelector("#servicos")!;
    expect(texto(secao.querySelector(".secao-apoio"))).toBe(
      "Todos os atendimentos têm 60 minutos, com um cliente por vez.",
    );
    const linhas = Array.from(secao.querySelectorAll(".tabela-precos > li"));
    expect(linhas.map((l) => texto(l.querySelector(".linha-servico-nome")))).toEqual([
      "Corte Clássico / Social",
      "Corte Degradê / Fade / Navalhado",
      "Corte Moderno / Visagismo (Tesoura)",
      "Acabamento (Pezinho) / Sobrancelha",
      "Barba Completa / Desenhada",
      "Descoloração / Platinado (química)",
    ]);
    expect(linhas.map((l) => texto(l.querySelector(".preco")))).toEqual([
      "R$ 45",
      "R$ 55",
      "R$ 60",
      "R$ 20",
      "R$ 30",
      "R$ 80",
    ]);
    for (const l of linhas) {
      expect(texto(l.querySelector(".hora"))).toBe("60 min");
      expect(l.querySelectorAll(".icone-circulo > svg.icone-desenho")).toHaveLength(1);
      const link = l.querySelector("a.agendar-servico")!;
      expect(texto(link)).toBe("Agendar");
      expect(link.getAttribute("href")).toMatch(/^\/agendar\?servicoId=6f1c2a8e-/);
      expect(link.getAttribute("aria-label")).toMatch(/^Agendar .{6,}/);
    }
    expect(css).toMatch(/\.preco \{[^}]*font-family: var\(--font-display\);/);
    expect(css).toMatch(
      /\.icone-circulo \{[^}]*border: var\(--traco-1\) solid var\(--borda-forte\);[^}]*border-radius: 50%;/,
    );
  });

  test("A16: enquanto a lista carrega, a faixa 'Abrindo a agenda do Eduardo…' ocupa o lugar dos serviços", async () => {
    servidor.use(
      http.get(`${BFF}/servicos`, async () => {
        await new Promise((r) => setTimeout(r, 150));
        return HttpResponse.json(SEIS_SERVICOS);
      }),
      http.get(`${BFF}/barbeiros`, () => HttpResponse.json([BARBEIRO])),
    );
    sessionStorage.clear();
    renderizar(<Home />);
    expect(screen.getByText("Abrindo a agenda do Eduardo… os horários aparecem em instantes.")).toBeInTheDocument();
    await screen.findByText("Corte Clássico / Social");
    expect(screen.queryByText(/Abrindo a agenda do Eduardo/)).toBeNull();
  });

  test("A12: a foto do herói é horizontal (3:2), recortada da mesma imagem com aspect-ratio e object-fit, e mantém largura e altura do arquivo (sem CLS)", async () => {
    const pagina = await home();
    const foto = pagina.querySelector<HTMLImageElement>("#inicio figure.foto-heroi img")!;
    expect(foto).toHaveAttribute("width", "928");
    expect(foto).toHaveAttribute("height", "1160");
    expect(foto.getAttribute("src")).toContain("fachada-frente.webp");
    const regra = css.match(/\.foto-heroi img \{([^}]*)\}/g)?.join("\n") ?? "";
    expect(regra).toMatch(/aspect-ratio:\s*3 \/ 2;/);
    expect(regra).toMatch(/object-fit:\s*cover;/);
    expect(regra).not.toMatch(/filter|blur/);
  });

  test("A16: a 390 px o link de cada serviço cobre a linha toda e a palavra 'Agendar' fica só para leitor de tela; a 1440 ela aparece", async () => {
    const pagina = await home();
    const links = Array.from(pagina.querySelectorAll<HTMLAnchorElement>("#servicos a.agendar-servico"));
    expect(links).toHaveLength(6);
    for (const l of links) {
      expect(l.querySelector(".agendar-texto")!.textContent).toBe("Agendar");
      expect(l.getAttribute("aria-label")).toMatch(/^Agendar .{6,}/);
    }
    const abaixo = css.match(/@media \(max-width: 59\.99rem\) \{[\s\S]*?\n\}\n/)?.[0] ?? "";
    expect(abaixo).toMatch(/\.agendar-servico \{[^}]*position: absolute;[^}]*inset: 0;/);
    expect(abaixo).toMatch(/\.agendar-texto \{[^}]*clip-path: inset\(50%\);/);
    // a regra só vale abaixo de 60 rem: a 1440 o link segue na própria coluna, com a palavra à vista
    expect(abaixo).not.toMatch(/min-width/);
  });

  test("A17: O salão tem as cinco fotos com as legendas do PDF, só de arquivos aprovados e com alt, e o divisor com tesoura ao fim", async () => {
    const pagina = await home();
    const secao = pagina.querySelector("#o-salao")!;
    expect(texto(secao.querySelector(".secao-apoio"))).toBe(
      "Cadeiras reformadas, um cliente por vez e o mesmo logo de 1997 na porta.",
    );
    const figuras = Array.from(secao.querySelectorAll(".grade-salao figure"));
    expect(figuras.map((f) => texto(f.querySelector("figcaption")))).toEqual([
      "O Eduardo e o logo de 1997",
      "O salão reformado",
      "A fachada",
      "No dia a dia",
      "Os prêmios de 2017",
    ]);
    const aprovadas = readFileSync(resolve(raiz, "src/fotos-no-repositorio.test.ts"), "utf8");
    for (const f of figuras) {
      const img = f.querySelector("img")!;
      const arquivo = decodeURIComponent(img.getAttribute("src")!)
        .replace(/^.*\/assets\//, "")
        .replace(/&.*$/, "");
      expect(existsSync(resolve(raiz, "../docs/assets", arquivo)), arquivo).toBe(true);
      expect(aprovadas, arquivo).toContain(`"${arquivo}"`);
      expect(img.getAttribute("alt")!.length, arquivo).toBeGreaterThan(20);
      expect(img.getAttribute("alt")).not.toMatch(/cliente|criança/i);
      expect(img.getAttribute("width")).toBeTruthy();
      expect(img.getAttribute("height")).toBeTruthy();
    }
    // depois da seção vem o divisor com tesoura, decorativo
    const divisor = secao.nextElementSibling!;
    expect(divisor.tagName.toLowerCase()).toBe("svg");
    expect(divisor).toHaveClass("ornamento-divisor");
    expect(divisor).toHaveAttribute("aria-hidden", "true");
  });

  test("A18: Quem somos tem a foto com legenda, o texto, a linha do tempo de 4 pontos, os dois prêmios e o play", async () => {
    const pagina = await home();
    const secao = pagina.querySelector("#quem-somos")!;
    expect(texto(secao.querySelector("figure figcaption"))).toBe("Eduardo Candido · Barbeiro desde 1994");
    expect(texto(secao.querySelector(".texto-trajetoria"))).toBe(
      "O Eduardo Candido começou no ofício em 1994 e abriu a Altas Horas em 1997, no Jardim Bonança, em Osasco. O logo de 1997 continua na porta. Em 2017, o trabalho dele foi reconhecido duas vezes.",
    );
    const pontos = Array.from(secao.querySelectorAll(".linha-do-tempo-final li")).map((li) => texto(li));
    expect(pontos).toEqual([
      "1994 Começa no ofício",
      "1997 Abre a Altas Horas",
      "2017 Dois prêmios",
      "Hoje Agenda on-line, 24 horas",
    ]);
    const premios = Array.from(secao.querySelectorAll(".premios li")).map((li) => [
      texto(li),
      li.querySelectorAll("img").length,
    ]);
    expect(premios).toEqual([
      ["Prêmio Barbeiros do Brasil 2017", 1],
      ["Prêmio Master Barber Êxito Profissional · 2017", 1],
    ]);
    const play = within(secao as HTMLElement).getByRole("button", { name: /Ouvir a trajetória/ });
    expect(play).toHaveClass("botao-play");
    expect(secao.querySelector("audio")).toBeNull(); // o áudio só entra ao apertar (VZ-1)
    expect(secao.querySelector("button .icone-play, button svg")).not.toBeNull();
  });

  test("A19: a faixa de pagamento tem os quatro itens da transcrição", async () => {
    const pagina = await home();
    const itens = Array.from(pagina.querySelectorAll("#pagamento li")).map((li) => texto(li));
    expect(itens).toEqual([
      "Pix em 3 minutos e mais tempo, se precisar",
      "Pagou, é seu horário reservado na hora",
      "Na sua agenda arquivo para o calendário",
      "Dúvida? fale direto com o Eduardo",
    ]);
  });

  test("A20: os dados de Onde estamos ficam em uma coluna (o dl global tem duas)", () => {
    expect(css).toMatch(/\.dados-local\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  });

  test("A20: Onde estamos tem a fachada em traço, os dados, os dois botões e o JSON-LD", async () => {
    const pagina = await home();
    const secao = pagina.querySelector("#onde-estamos")!;
    const desenho = secao.querySelector("figure svg.fachada-ilustrada")!;
    expect(desenho).toHaveAttribute("role", "img");
    expect(desenho.getAttribute("aria-label") ?? texto(desenho.querySelector("title"))).toMatch(/fachada/i);
    expect(desenho.textContent).toContain("313");
    expect(secao.querySelector("img")).toBeNull();
    // simplificada: nada de prédio vizinho, calçada nem traço em cor
    expect(desenho.querySelector(".traco-azul, .tinta-vermelha, .traco-calcada, .predio-vizinho")).toBeNull();
    expect(desenho.querySelectorAll("path, rect, circle, line").length).toBeLessThan(60);
    const dados = Array.from(secao.querySelectorAll(".dados-local dt")).map((d) => texto(d));
    expect(dados).toEqual(["Endereço", "Horário", "Contato"]);
    expect(texto(secao.querySelector(".dados-local"))).toContain(
      "Rua São Judas Tadeu, 313 Jardim Bonança · Osasco · SP",
    );
    expect(texto(secao.querySelector(".dados-local"))).toContain("Terça a sábado 7h às 22h · último horário às 21h");
    expect(texto(secao.querySelector(".dados-local"))).toContain("Almoço 12h às 13h");
    expect(texto(secao.querySelector(".dados-local"))).toContain("Domingo e segunda fechado");
    expect(texto(secao.querySelector(".dados-local"))).toContain("WhatsApp do Eduardo");
    const mapa = within(secao as HTMLElement).getByRole("link", { name: /Abrir no mapa/ });
    expect(mapa).toHaveClass("botao-principal");
    expect(mapa.getAttribute("href")).toMatch(/google\.com\/maps/);
    const zap = await within(secao as HTMLElement).findByRole("link", { name: /Chamar no WhatsApp/ });
    expect(zap).toHaveClass("botao-secundario");
    expect(secao.querySelector('script[type="application/ld+json"]')).not.toBeNull();
    for (const sai of ["Instagram", "@altashoras", "Horário de funcionamento", "A porta da barbearia"])
      expect(texto(secao), sai).not.toContain(sai);
  });

  test("A21: a chamada final tem o rótulo, o título e os três botões", async () => {
    const pagina = await home();
    const secao = pagina.querySelector("#sua-vez")!;
    expect(texto(secao.querySelector(".sobretitulo"))).toBe("Sua vez");
    const h2 = within(secao as HTMLElement).getByRole("heading", {
      level: 2,
      name: "Marque agora. Leva menos de um minuto.",
    });
    expect(h2.querySelector("em")!.textContent).toBe("Leva menos de um minuto.");
    const botoes = Array.from(secao.querySelectorAll("a.botao")).map((a) => [
      texto(a),
      a.className.includes("botao-principal"),
    ]);
    expect(botoes).toEqual([
      ["Agendar sem cadastro", true],
      ["Criar conta ou entrar", false],
      ["Combinar pelo WhatsApp", false],
    ]);
  });

  test("A21: a fileira de botões não herda o limite de 70ch do parágrafo, para os três caberem em uma linha a 1440 px", () => {
    const regra = css.match(/\.acoes-centro \{([^}]*)\}/)?.[1] ?? "";
    expect(regra).toMatch(/max-width:\s*none;/);
  });

  test("A29: os botões do herói só ficam lado a lado a partir de 64 rem (a 960 px o WhatsApp, que chega depois, quebrava a linha e dava CLS 0,0186)", () => {
    const bloco60 = css.match(/@media \(min-width: 60rem\) \{[\s\S]*?\n\}\n/g)?.join("\n") ?? "";
    expect(bloco60).not.toMatch(/\.acoes-heroi/);
    const bloco64 = css.match(/@media \(min-width: 64rem\) \{[\s\S]*?\n\}\n/g)?.join("\n") ?? "";
    expect(bloco64).toMatch(/\.acoes-heroi \{[^}]*flex-direction: row;[^}]*min-height: 0;/);
    // abaixo de 64 rem a altura dos dois botões fica reservada
    expect(css).toMatch(/\.acoes-heroi \{[^}]*min-height: calc\(var\(--space-12\) \* 2 \+ var\(--space-3\)\);/);
  });

  test("A22: o rodapé tem o copyright e os links do PDF; sem BETA, crédito, selo nem Voltar ao topo; Consultar reserva fica", () => {
    definirCaminho("/");
    const { unmount } = renderizar(<Rodape />, ANONIMO);
    const rodape = screen.getByRole("contentinfo");
    expect(texto(rodape.querySelector(".rodape-copyright"))).toBe(
      "© Barbearia Altas Horas · Rua São Judas Tadeu, 313 · Osasco · desde 1997",
    );
    expect(
      within(rodape)
        .getAllByRole("link")
        .map((l) => texto(l)),
    ).toEqual(["Consultar reserva", "Privacidade", "Meus agendamentos", "Entrar"]);
    expect(within(rodape).getByRole("link", { name: "Privacidade" })).toHaveAttribute("href", "/privacidade");
    expect(within(rodape).getByRole("link", { name: "Consultar reserva" })).toHaveAttribute("href", "/reserva");
    for (const sai of ["Beta", "BETA", "Agenda online feita por", "Kevin", "★ 19 ✂ 97 ★", "Voltar ao topo"])
      expect(texto(rodape), sai).not.toContain(sai);
    expect(rodape.querySelector(".etiqueta")).toBeNull();
    unmount();
    renderizar(<Rodape />, CLIENTE);
    expect(screen.queryByRole("link", { name: "Entrar" })).toBeNull();
    expect(screen.getByRole("link", { name: "Meus agendamentos" })).toBeInTheDocument();
  });

  test("A24: o ícone de cada serviço fica num círculo de contorno fino (diferença 2 da 25A)", async () => {
    const pagina = await home();
    const circulos = pagina.querySelectorAll("#servicos .icone-circulo");
    expect(circulos).toHaveLength(SEIS_SERVICOS.length);
    for (const c of Array.from(circulos)) expect(c).toHaveAttribute("aria-hidden", "true");
  });

  test("A25: sem total de clientes, contador de atendimentos nem próximo horário livre; os números são os fixos, os preços e as durações", async () => {
    const pagina = await home();
    const t = texto(pagina);
    for (const proibido of [
      /Próximo horário livre/i,
      /atendimentos realizados/i,
      /clientes atendidos/i,
      /mais de [\d.]+ clientes/i,
      /\d+º atendimento/i,
    ])
      expect(t).not.toMatch(proibido);
    // todo número de 3 dígitos ou mais com cara de contador: só 1997 e 2017 (anos) e os preços
    const contagens = (t.replace(/R\$ \d+/g, "").match(/\b\d{3,}\b/g) ?? []).filter(
      (n) => !["1994", "1997", "2017", "313"].includes(n),
    );
    expect(contagens.filter((n) => n.length === 3)).toEqual([]);
  });

  test("A27: sem atributo style na home nem nos componentes novos", async () => {
    const pagina = await home();
    // o único `style` é o `color: transparent` que o next/image põe nas fotos (a CSP `style-src 'self'` não o libera: o navegador só registra um aviso por imagem, sem efeito visual; ver 6b da spec)
    expect(pagina.querySelectorAll("[style]:not(img)")).toHaveLength(0);
    for (const img of Array.from(pagina.querySelectorAll("img[style]")))
      expect(img.getAttribute("style")!.replace(/\s/g, "")).toMatch(/^color:transparent;?$/);
    for (const arq of [
      "Menu",
      "Rodape",
      "ComoMarcar",
      "OndeEstamos",
      "ListaDeServicos",
      "SecoesDaHome",
      "FachadaIlustrada",
    ])
      expect(readFileSync(resolve(raiz, `src/componentes/${arq}.tsx`), "utf8"), arq).not.toMatch(/\sstyle\s*=\s*[{"']/);
  });
});

describe("Fatia 25B: faixas visíveis no alto contraste (A28)", () => {
  test("A28: no alto contraste do site e nas cores forçadas, a faixa tracejada e o xadrez têm borda de cor do texto", () => {
    const css = readFileSync(resolve(raiz, "src/estilos/design-final.css"), "utf8");
    const alto = css.match(
      /:root\[data-contraste="alto"\] \.faixa-tracejada,\s*:root\[data-contraste="alto"\] \.xadrez \{([^}]*)\}/,
    );
    expect(alto, "regra do alto contraste").not.toBeNull();
    expect(alto![1]).toMatch(/border-block:\s*var\(--traco-1\) solid var\(--texto\);/);
    const forcado = css.match(/@media \(forced-colors: active\) \{[\s\S]*?\.faixa-tracejada,\s*\.xadrez \{([^}]*)\}/);
    expect(forcado, "regra das cores forçadas").not.toBeNull();
    expect(forcado![1]).toMatch(/border-block:\s*var\(--traco-1\) solid CanvasText;/);
  });
});

describe("Fatia 25: retrato de Quem somos em 4:5 (A59)", () => {
  test("A59: o CSS recorta o retrato quadrado em 4:5 (aspect-ratio e object-fit cover) e a imagem não usa style", () => {
    const css = readFileSync(resolve(raiz, "src/estilos/design-final.css"), "utf8");
    const regra = css.match(/\.retrato-eduardo img \{([^}]*)\}/);
    expect(regra, "regra do retrato").not.toBeNull();
    expect(regra![1]).toMatch(/aspect-ratio:\s*4\s*\/\s*5;/);
    expect(regra![1]).toMatch(/object-fit:\s*cover;/);
    expect(regra![1]).toMatch(/object-position:\s*\d+% \d+%;/);
    expect(regra![1]).not.toMatch(/style/);
  });
});
