// Fatia 25 (fidelidade do painel ao PDF: telas E01 a E13 e F01 a F07). Critérios A208 a A214 da spec, um teste por critério.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { EstadoDaSessao } from "@/api/bff";
import { ehRotaDoPainel, SoForaDoPainel } from "@/componentes/FimDoPainel";
import { NavegacaoDoPainel } from "@/componentes/NavegacaoDoPainel";
import { PendenciasProvider } from "@/componentes/PendenciasDoPainel";
import { BARBEIRO, CINCO_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirCaminho, zerarNavegacao } from "@/testes/navegacao";
import { cobrancaAdmin, servicoAdmin } from "@/testes/painel";
import { fixarRelogio, renderizar } from "@/testes/render";
import { CadastroDeServicos } from "./CadastroDeServicos";
import { PainelPendencias } from "./PainelPendencias";
import { PainelReservaManual } from "./PainelReservaManual";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const raiz = resolve(__dirname, "../../..");
const css = readFileSync(resolve(raiz, "src/estilos/fidelidade-painel.css"), "utf8");
const DONO: EstadoDaSessao = { autenticado: true, usuario: { id: "u2", nome: "Eduardo Candido" }, papeis: ["ADMIN"] };

beforeEach(() => {
  zerarNavegacao();
  fixarRelogio();
});

describe("fidelidade do painel (A208 a A214)", () => {
  test("A208: nas rotas /painel o cabeçalho e o rodapé do site não aparecem; fora do painel continuam", () => {
    expect(ehRotaDoPainel("/painel")).toBe(true);
    expect(ehRotaDoPainel("/painel/pendencias")).toBe(true);
    expect(ehRotaDoPainel("/painelista")).toBe(false);
    expect(ehRotaDoPainel("/")).toBe(false);

    definirCaminho("/painel/agenda");
    const dentro = render(
      <SoForaDoPainel>
        <header>Cabeçalho do site</header>
      </SoForaDoPainel>,
    );
    expect(screen.queryByText("Cabeçalho do site")).toBeNull();
    dentro.unmount();

    definirCaminho("/reserva");
    render(
      <SoForaDoPainel>
        <header>Cabeçalho do site</header>
      </SoForaDoPainel>,
    );
    expect(screen.getByText("Cabeçalho do site")).toBeInTheDocument();
  });

  test("A209: o bloco do usuário na barra do painel traz o nome e o papel, o link Voltar ao site e o botão Sair", () => {
    definirCaminho("/painel/cadastros");
    renderizar(
      <PendenciasProvider>
        <NavegacaoDoPainel />
      </PendenciasProvider>,
      DONO,
    );
    const nav = screen.getByRole("navigation", { name: "Painel" });
    expect(within(nav).getByText("Eduardo Candido")).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Voltar ao site" })).toHaveAttribute("href", "/");
    expect(within(nav).getByRole("button", { name: "Sair" })).toBeInTheDocument();
  });

  test("A210: o título da tela não tem moldura (só sublinhado no foco) e os campos do painel têm o rótulo pequeno dentro da caixa", () => {
    expect(css).toMatch(/\.painel-conteudo h1:focus,\s*\.painel-conteudo h1:focus-visible \{[^}]*outline: 0;/);
    expect(css).toMatch(/\.painel-conteudo \.campo,\s*\.painel-lateral \.campo \{[^}]*border: var\(--traco-1\) solid/);
    expect(css).toMatch(/\.painel-lateral \.campo label \{[^}]*text-transform: uppercase;/);
  });

  test("A211: a reserva manual mostra o resumo dos serviços, o botão tracejado de outro serviço, DIA E HORA e o Profissional já escolhido", async () => {
    servidor.use(
      http.get(`${BFF}/servicos`, () => HttpResponse.json(CINCO_SERVICOS)),
      http.get(`${BFF}/barbeiros`, () => HttpResponse.json([BARBEIRO])),
    );
    const { user } = renderizar(<PainelReservaManual />, DONO);
    await screen.findByRole("group", { name: "Serviços" });
    await user.click(screen.getByRole("checkbox", { name: new RegExp(CINCO_SERVICOS[0].nome) }));
    expect(screen.getByRole("button", { name: "+ Adicionar outro serviço" })).toBeInTheDocument();
    expect(document.querySelector(".reserva-servicos-resumo")).toHaveTextContent("· 1 hora");
    expect(screen.getByLabelText("Profissional")).toHaveValue(BARBEIRO.id);
    expect(screen.getByRole("button", { name: "Escolher" })).toHaveAttribute("aria-controls", "m-horario-campos");
    expect(document.querySelector(".reserva-horario-cartao")).toHaveTextContent("Dia e hora");
    // o seletor tem os próximos 14 dias e as horas cheias; o campo de data nativo fica em "Outro dia ou horário"
    expect(within(screen.getByRole("group", { name: "Datas próximas" })).getAllByRole("button")).toHaveLength(14);
    await user.click(within(screen.getByRole("group", { name: "Datas próximas" })).getAllByRole("button")[1]);
    await user.click(within(screen.getByRole("group", { name: "Horas cheias" })).getByRole("button", { name: "15:00" }));
    expect(screen.getByRole("button", { name: "Trocar" })).toBeInTheDocument();
  });

  test("A212: as pendências escondem a paginação com uma página só e a seção de avisos do gateway sem aviso; o A DEVOLVER é só do celular", async () => {
    servidor.use(
      http.get(`${BFF}/admin/pagamentos`, ({ request }) => {
        const status = new URL(request.url).searchParams.get("status");
        return HttpResponse.json({
          itens: status === "DEVOLVIDA" ? [] : [cobrancaAdmin()],
          pagina: 0,
          tamanho: 10,
          total: status === "DEVOLVIDA" ? 0 : 1,
        });
      }),
      http.get(`${BFF}/admin/pagamentos/eventos`, () =>
        HttpResponse.json({ itens: [], pagina: 0, tamanho: 10, total: 0 }),
      ),
    );
    renderizar(<PainelPendencias />, DONO);
    const lista = await screen.findByRole("list", { name: "Cobranças a devolver" });
    expect(screen.queryByRole("button", { name: "Próxima" })).toBeNull();
    expect(screen.queryByText(/Página 1 de/)).toBeNull();
    expect(screen.queryByRole("heading", { name: "Avisos do gateway em revisão" })).toBeNull();
    expect(within(lista).getByText("A DEVOLVER")).toHaveClass("so-celular");
  });

  test("A213: Cadastros abre em Serviços e preços, com a tabela do PDF e o painel Novo serviço ao lado, sempre aberto", async () => {
    servidor.use(
      http.get(`${BFF}/admin/servicos`, () =>
        HttpResponse.json([servicoAdmin({ id: "s1", nome: "Corte Clássico / Social", somaComOutro: true })]),
      ),
    );
    renderizar(<CadastroDeServicos />, DONO);
    const tabela = await screen.findByRole("table", { name: /Serviços/ });
    expect(within(tabela).getAllByRole("columnheader").map((c) => c.textContent)).toEqual([
      "Serviço",
      "Duração",
      "Preço",
      "Soma com outro",
      "Ativo",
    ]);
    const formulario = screen.getByRole("form", { name: "Novo serviço" });
    expect(within(formulario).getByLabelText("Nome")).toBeInTheDocument();
    expect(within(formulario).getByText("Sempre em horas cheias: 1 hora, 2 horas.")).toBeInTheDocument();
    expect(within(formulario).getByRole("button", { name: "Salvar serviço" })).toBeInTheDocument();
  });

  test("A214: nas telas do celular o cabeçalho é a barra com o título e o contexto; só a agenda tem o topo Altas Horas · Painel", () => {
    expect(css).toMatch(/\.painel-topo:not\(\[data-raiz\]\) \.painel-marca \{\s*display: none;/);
    definirCaminho("/painel/pendencias");
    renderizar(
      <PendenciasProvider>
        <NavegacaoDoPainel />
      </PendenciasProvider>,
      DONO,
    );
    const topo = document.querySelector(".painel-topo")!;
    expect(topo).not.toHaveAttribute("data-raiz");
    expect(within(topo as HTMLElement).getByRole("link", { name: "Painel, abrir o menu" })).toHaveAttribute(
      "href",
      "/painel/menu",
    );
  });
});
