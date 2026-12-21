// Fatia 27 (D245), parte do front: catálogo de 22 serviços em 3 abas, um corte e uma barba principal por horário, até 4
// serviços, "Continuar" desabilitado visível e expediente até as 22h (último horário 21:00). Hoje nos testes é terça 15/12/2026.
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { dadosEstruturados } from "@/componentes/OndeEstamos";
import { ServicosDaHome } from "@/componentes/ListaDeServicos";
import { ordenarComoOCardapio } from "@/api/ordem-do-cardapio";
import { CATALOGO_22, idDoServico, NOMES_NA_ORDEM_DO_CARDAPIO } from "@/testes/catalogo-22";
import { BARBEIRO } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, zerarNavegacao } from "@/testes/navegacao";
import { fixarRelogio, renderizar } from "@/testes/render";
import { Agendar } from "./Agendar";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const CLASSICO = idDoServico(1);
const BARBA = idDoServico(4);
const ACABAMENTO = idDoServico(5);
const DESCOLORACAO = idDoServico(6);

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

const texto = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

function usarApi(horas: string[] = ["08", "10"]) {
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(CATALOGO_22)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json([{ ...BARBEIRO, whatsapp: "11996941689" }])),
    http.get(`${BFF}/disponibilidade`, ({ request }) => {
      const url = new URL(request.url);
      const data = url.searchParams.get("data")!;
      const ids = (url.searchParams.get("servicoIds") ?? url.searchParams.get("servicoId") ?? "").split(",");
      return HttpResponse.json({
        data,
        fuso: "America/Sao_Paulo",
        servicoId: ids[0],
        servicoIds: ids,
        servicos: ids.map((id) => CATALOGO_22.find((s) => s.id === id)),
        duracaoMin: 60 * ids.length,
        precoCentavos: 0,
        barbeiros: [
          {
            barbeiroId: BARBEIRO.id,
            nomeExibicao: BARBEIRO.nomeExibicao,
            horarios: horas.map((h) => `${data}T${h}:00:00-03:00`),
          },
        ],
      });
    }),
  );
}

beforeEach(() => {
  zerarNavegacao();
  fixarRelogio("2026-12-15T08:00:00-03:00");
  definirBusca(`servicoId=${CLASSICO}`);
  usarApi();
});
afterEach(() => {
  vi.useRealTimers();
  // @ts-expect-error o jsdom não define matchMedia: volta ao que era
  delete window.matchMedia;
});

const cartao = (lista: HTMLElement, nome: string) =>
  within(lista).getByRole("checkbox", { name: new RegExp(nome.replace(/[()/]/g, "\\$&")) });

describe("Fatia 27: catálogo, abas e regra de sentido", () => {
  test("A286: a ordem do cardápio tem os 22 serviços por categoria; a tabela de preços da home agrupa em Cabelo, Barba e Tratamentos, e o Acabamento / sobrancelha aparece uma vez, sob Cabelo, com 'também em Barba'", async () => {
    expect(ordenarComoOCardapio(CATALOGO_22).map((s) => s.nome)).toEqual(NOMES_NA_ORDEM_DO_CARDAPIO);
    servidor.use(http.get(`${BFF}/servicos`, () => HttpResponse.json(CATALOGO_22)));
    renderizar(<ServicosDaHome />);
    const bloco = (await screen.findByRole("heading", { name: "Tabela de preços" })).closest("section")!;
    const linhas = await within(bloco).findAllByRole("listitem");
    expect(linhas).toHaveLength(22);
    expect(linhas.map((l) => texto(l.querySelector(".linha-servico-nome")))).toEqual(NOMES_NA_ORDEM_DO_CARDAPIO);
    const grupos = within(bloco).getAllByRole("group");
    expect(grupos.map((g) => texto(g.querySelector("h3")))).toEqual(["Cabelo", "Barba", "Tratamentos"]);
    expect(grupos.map((g) => within(g).getAllByRole("listitem").length)).toEqual([12, 5, 5]);
    expect(within(bloco).queryByText("Rosto")).toBeNull();
    const acabamento = within(grupos[0]).getByText("Acabamento / sobrancelha").closest("li")!;
    expect(texto(acabamento)).toContain("também em Barba");
    expect(within(grupos[1]).queryByText("Acabamento / sobrancelha")).toBeNull();
    expect(within(grupos[0]).getByText("Corte infantil (até 12 anos)").closest("li")).toHaveTextContent("R$ 40");
  });

  test("A287: no computador a escolha de serviço tem abas Todos · Cabelo · Barba · Tratamentos (tablist, setas, Home e End); o Acabamento está em Cabelo e em Barba; os marcados ficam à vista em qualquer aba", async () => {
    larguraDaTela(true);
    const { user } = renderizar(<Agendar />);
    const abas = await screen.findByRole("tablist", { name: "Categorias de serviço" });
    expect(
      within(abas)
        .getAllByRole("tab")
        .map((a) => texto(a)),
    ).toEqual(["Todos", "Cabelo", "Barba", "Tratamentos"]);
    const todos = within(abas).getByRole("tab", { name: "Todos" });
    expect(todos).toHaveAttribute("aria-selected", "true");
    const painel = screen.getByRole("tabpanel");
    expect(within(painel).getAllByRole("checkbox")).toHaveLength(3); // os 3 destaques; "Ver todos" abre o resto
    expect(todos).toHaveAttribute("aria-controls", painel.id);

    await user.click(within(abas).getByRole("tab", { name: "Barba" }));
    const barba = within(screen.getByRole("tabpanel")).getAllByRole("checkbox");
    // as 5 de barba e o Acabamento / sobrancelha, mais o Corte clássico, que já está marcado e fica à vista
    expect(barba.map((c) => texto(c.closest("label")!.querySelector("strong")))).toEqual(
      expect.arrayContaining(["Acabamento / sobrancelha", "Barba completa / desenhada", "Corte clássico / social"]),
    );
    expect(barba).toHaveLength(7);

    await user.click(within(abas).getByRole("tab", { name: "Cabelo" }));
    expect(
      within(screen.getByRole("tabpanel")).getByRole("checkbox", { name: /Acabamento \/ sobrancelha/ }),
    ).toBeInTheDocument();
    await user.click(within(abas).getByRole("tab", { name: "Tratamentos" }));
    expect(within(screen.getByRole("tabpanel")).getAllByRole("checkbox")).toHaveLength(6); // 5 + o Corte clássico marcado

    // teclado: setas, Home e End movem a aba e o foco
    within(abas).getByRole("tab", { name: "Tratamentos" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(within(abas).getByRole("tab", { name: "Todos" })).toHaveAttribute("aria-selected", "true");
    expect(within(abas).getByRole("tab", { name: "Todos" })).toHaveFocus();
    await user.keyboard("{End}");
    expect(within(abas).getByRole("tab", { name: "Tratamentos" })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Home}");
    expect(within(abas).getByRole("tab", { name: "Todos" })).toHaveFocus();
  });

  test("A287: no celular (seleção única) e no modo WhatsApp a lista também tem as abas", async () => {
    larguraDaTela(false);
    definirBusca("");
    const { unmount } = renderizar(<Agendar />);
    const abas = await screen.findByRole("tablist", { name: "Categorias de serviço" });
    expect(within(abas).getAllByRole("tab")).toHaveLength(4);
    expect(within(await screen.findByRole("radiogroup", { name: "Serviços" })).getAllByRole("radio")).toHaveLength(22);
    unmount();

    larguraDaTela(true);
    definirBusca("via=whatsapp");
    const { user } = renderizar(<Agendar />);
    await user.click(await screen.findByRole("tab", { name: "Tratamentos" }));
    expect(within(screen.getByRole("radiogroup", { name: "Serviços" })).getAllByRole("radio")).toHaveLength(5);
  });

  test("A288: marcado um corte, os outros cortes ficam desligados com 'Só um corte por horário' (aria-describedby); marcada uma barba principal, as outras ficam com 'Só um serviço de barba principal por horário'; o resto soma", async () => {
    larguraDaTela(true);
    definirBusca(`servicoId=${CLASSICO}`);
    const { user } = renderizar(<Agendar />);
    const lista = await screen.findByRole("group", { name: "Serviços" });
    await user.click(screen.getByRole("button", { name: "+ Ver todos os serviços" }));
    const degrade = cartao(lista, "Degradê");
    expect(degrade).toBeDisabled();
    expect(texto(degrade.closest("label"))).toContain("Só um corte por horário");
    const nota = document.getElementById(degrade.getAttribute("aria-describedby")!);
    expect(texto(nota)).toBe("Só um corte por horário");
    expect(cartao(lista, "Corte na tesoura")).toBeDisabled();
    expect(cartao(lista, "Corte infantil")).toBeDisabled();
    expect(cartao(lista, "Pigmentação de cabelo")).toBeEnabled();

    await user.click(cartao(lista, "Barba completa"));
    const barboterapia = cartao(lista, "Barboterapia");
    expect(barboterapia).toBeDisabled();
    expect(texto(barboterapia.closest("label"))).toContain("Só um serviço de barba principal por horário");
    expect(cartao(lista, "Contorno de barba")).toBeDisabled();
    expect(cartao(lista, "Pigmentação de barba")).toBeEnabled();
    expect(cartao(lista, "Hidratação de barba")).toBeEnabled();
    expect(cartao(lista, "Acabamento / sobrancelha")).toBeEnabled();

    // desmarcar a barba solta as outras
    await user.click(cartao(lista, "Barba completa"));
    expect(cartao(lista, "Barboterapia")).toBeEnabled();
  });

  test("A288: no celular, trocar o serviço principal por outro corte tira o corte que estava junto; no painel de somar o outro corte fica desligado com a nota", async () => {
    larguraDaTela(false);
    definirBusca(`servicoId=${CLASSICO}`);
    const { user } = renderizar(<Agendar />);
    await user.click(await screen.findByRole("button", { name: "+ Adicionar outro serviço" }));
    const painel = screen.getByRole("group", { name: /Adicionar serviço/ });
    const tesoura = within(painel).getByRole("checkbox", { name: /Corte na tesoura/ });
    expect(tesoura).toBeDisabled();
    expect(texto(tesoura.closest("label"))).toContain("Só um corte por horário");
    expect(document.getElementById(tesoura.getAttribute("aria-describedby")!)).toHaveTextContent(
      "Só um corte por horário",
    );
    expect(within(painel).getByRole("checkbox", { name: /Barboterapia/ })).toBeEnabled();
    await user.click(within(painel).getByRole("checkbox", { name: /Barba completa/ }));
    expect(within(painel).getByRole("checkbox", { name: /Barboterapia/ })).toBeDisabled();
    expect(
      texto(
        within(painel)
          .getByRole("checkbox", { name: /Barboterapia/ })
          .closest("label"),
      ),
    ).toContain("Só um serviço de barba principal por horário");
  });

  test("A289: Descoloração + Corte clássico + Barba completa + Acabamento / sobrancelha = 4 h e R$ 205; o 5º serviço fica desligado (limite de 4)", async () => {
    larguraDaTela(true);
    definirBusca(`servicoId=${DESCOLORACAO}`);
    const { user } = renderizar(<Agendar />);
    const lista = await screen.findByRole("group", { name: "Serviços" });
    await user.click(screen.getByRole("button", { name: "+ Ver todos os serviços" }));
    await user.click(cartao(lista, "Corte clássico"));
    await user.click(cartao(lista, "Barba completa"));
    await user.click(cartao(lista, "Acabamento / sobrancelha"));
    const marcadas = within(lista)
      .getAllByRole("checkbox", { checked: true })
      .map((c) => (c as HTMLInputElement).value);
    expect(marcadas.sort()).toEqual([DESCOLORACAO, CLASSICO, BARBA, ACABAMENTO].sort());
    expect(cartao(lista, "Hidratação capilar")).toBeDisabled(); // o 5º: limite de 4
    const resumo = screen.getByRole("complementary", { name: "Seu agendamento" });
    await waitFor(() => expect(within(resumo).getByText("4 horas")).toBeInTheDocument());
    expect(texto(resumo)).toContain("R$ 205");
    expect(marcadas).toHaveLength(4);
  });

  test("A290: 'Continuar' desabilitado é branco com borda preta tracejada de 2px e texto preto (contraste de pelo menos 4,5:1), cursor not-allowed e sem hover; o habilitado não muda", async () => {
    larguraDaTela(true);
    renderizar(<Agendar />);
    const continuar = await screen.findByRole("button", { name: "Continuar" });
    expect(continuar).toBeDisabled();
    expect(continuar).toHaveClass("botao-principal");

    const css = readFileSync(resolve(__dirname, "../estilos/fidelidade-site.css"), "utf8").replace(/\r\n/g, "\n");
    const regra =
      css.match(
        /\.botao\.botao-principal:disabled,\s*\.botao\.botao-principal\[aria-disabled="true"\] \{([^}]*)\}/,
      )?.[1] ?? "";
    expect(regra).toMatch(/background: var\(--branco\);/);
    expect(regra).toMatch(/color: var\(--preto\);/);
    expect(regra).toMatch(/border: var\(--traco-2\) dashed var\(--preto\);/);
    expect(regra).toMatch(/cursor: not-allowed;/);
    const hover = css.match(/\.botao\.botao-principal:disabled:hover[^{]*\{([^}]*)\}/)?.[1] ?? "";
    expect(hover).toMatch(/transform: none;/);
    expect(hover).toMatch(/background: var\(--branco\);/);

    const tokens = readFileSync(resolve(__dirname, "../estilos/tokens.css"), "utf8");
    const traco2 = tokens.match(/--traco-2: (\d+)px/)?.[1];
    expect(traco2).toBe("2");
    const cor = (nome: string) => tokens.match(new RegExp(`${nome}: (#[0-9a-fA-F]{6})`))![1];
    const luz = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const f = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const [claro, escuro] = [luz(cor("--branco")), luz(cor("--preto"))];
    expect((claro + 0.05) / (escuro + 0.05)).toBeGreaterThanOrEqual(4.5);
    // o estilo habilitado (.botao-principal) continua o de antes
    const globais = readFileSync(resolve(__dirname, "../estilos/globais.css"), "utf8").replace(/\r\n/g, "\n");
    expect(globais).toMatch(/\.botao-principal \{\s*background: var\(--acao-fundo\);\s*color: var\(--acao-texto\);/);
  });

  test("A290: nenhum botão desabilitado do site ou do painel fica ilegível: toda regra :disabled tem cursor not-allowed, sem opacidade e sem o texto apagado", () => {
    const pasta = resolve(__dirname, "../estilos");
    const regras: string[] = [];
    for (const arq of readdirSync(pasta).filter((a) => a.endsWith(".css"))) {
      const css = readFileSync(resolve(pasta, arq), "utf8").replace(/\r\n/g, "\n");
      for (const m of css.matchAll(/([^{}]*(?::disabled|\[aria-disabled="true"\])[^{}]*)\{([^}]*)\}/g)) {
        if (!/:hover\s*$/.test(m[1].trim())) regras.push(`${arq}: ${m[1].trim()} {${m[2]}}`);
      }
    }
    expect(regras.length).toBeGreaterThanOrEqual(5);
    for (const r of regras) {
      expect(r, r).not.toMatch(/opacity:\s*0\.\d/);
      expect(r, r).not.toMatch(/--texto-suave|--texto-apagado|--cinza/);
      expect(r, r).toMatch(/cursor:\s*not-allowed|border(-style)?:[^;]*dashed/);
    }
  });

  test("A291: a noite vai de 18:00 a 21:00 (o expediente termina às 22h e o último horário começa às 21:00); Onde estamos e o JSON-LD dizem 7h às 22h", async () => {
    larguraDaTela(false);
    usarApi(["07", "12", "17", "18", "19", "20", "21"]);
    definirBusca(`servicoId=${CLASSICO}&data=2026-12-15`);
    renderizar(<Agendar />);
    const noite = await screen.findByRole("group", { name: "Noite" });
    expect(
      within(noite)
        .getAllByRole("radio")
        .map((r) => r.closest("label")?.textContent),
    ).toEqual(["18:00", "19:00", "20:00", "21:00"]);
    const ld = dadosEstruturados(undefined) as { openingHoursSpecification: { opens: string; closes: string }[] };
    expect(ld.openingHoursSpecification[0]).toMatchObject({ opens: "07:00", closes: "22:00" });
    const { OndeEstamos } = await import("@/componentes/OndeEstamos");
    render(<OndeEstamos />);
    expect(screen.getByRole("region", { name: "Jardim Bonança, Osasco" })).toHaveTextContent(
      "Terça a sábado 7h às 22h · último horário às 21h",
    );
  });
});
