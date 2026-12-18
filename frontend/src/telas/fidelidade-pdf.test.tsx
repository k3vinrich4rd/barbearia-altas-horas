// Passada de fidelidade ao PDF (Fatia 25, critérios A200 em diante): fontes, menu entre 960 e 1200 px, os quatro itens do QA do
// PR #226, o painel ao lado da lista (F04, F06, F07) e o script do CORS.
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Dialogo } from "@/componentes/Dialogo";
import { POLITICA_PAGAMENTO, reserva } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { zerarNavegacao } from "@/testes/navegacao";
import { ANONIMO, CLIENTE, fixarRelogio, renderizar } from "@/testes/render";
import { Confirmacao } from "./Confirmacao";
import { MeusAgendamentos } from "./MeusAgendamentos";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const RAIZ = resolve(__dirname, "../../..");
const lerFront = (caminho: string) => readFileSync(resolve(RAIZ, "frontend", caminho), "utf8");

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

beforeEach(() => {
  zerarNavegacao();
  fixarRelogio();
  larguraDaTela(false);
});
afterEach(() => vi.useRealTimers());

describe("Fatia 25, passada de fidelidade: fontes", () => {
  test("A200: o Inter vem do next/font (sem CLS) e é a fonte do corpo; o mono é um token e vale no link do convite", () => {
    const layout = lerFront("src/app/layout.tsx");
    expect(layout).toMatch(/Inter\(\{[^}]*display: "optional"[^}]*variable: "--fonte-inter"/s);
    expect(layout).toMatch(/JetBrains_Mono\(\{[^}]*variable: "--fonte-mono"/s);
    // a Inter entra depois do evento load (não disputa a banda com a Playfair do LCP: orçamento do Lighthouse de 2,7 s)
    expect(layout).toMatch(/<FonteDoCorpo classe=\{inter\.variable\}/);
    expect(lerFront("src/componentes/FonteDoCorpo.tsx")).toMatch(/addEventListener\("load"/);
    const tokens = lerFront("src/estilos/tokens.css");
    expect(tokens).toMatch(/--font-sans: var\(--fonte-inter,/);
    expect(tokens).toMatch(/--font-mono: var\(--fonte-mono,/);
    expect(lerFront("src/estilos/design-final-painel-2.css")).toMatch(
      /\.convite-link-texto \{[^}]*font-family: var\(--font-mono\)/s,
    );
  });
});

describe("Fatia 25, passada de fidelidade: menu do cabeçalho", () => {
  test("A201: entre 60rem e 75rem o botão Menu continua visível (o menu não some) e o menu aberto vira um painel sob o cabeçalho, sem empurrar a página", () => {
    const css = lerFront("src/estilos/navegacao.css");
    expect(css).toMatch(
      /@media \(min-width: 60rem\) and \(max-width: 74\.999rem\) \{[^@]*\.botao-menu \{[^}]*display: inline-flex/s,
    );
    expect(css).toMatch(/\.menu-do-site\[data-aberto=\\?"true\\?"\] \.menu-principal \{[^}]*position: absolute/s);
    expect(css).toMatch(/\.cabecalho \{\s*position: relative/);
  });
});

describe("Fatia 25, passada de fidelidade: itens do QA do PR #226", () => {
  test("A202: o aviso 'Guarde o código' só aparece com a reserva paga; aguardando pagamento não mostra", async () => {
    const ID = reserva().id;
    servidor.use(
      http.get(`${BFF}/politica-pagamento`, () => HttpResponse.json(POLITICA_PAGAMENTO)),
      http.get(`${BFF}/visitante`, () => HttpResponse.json({ reservaId: ID, codigo: "CODIGO-ABC-123" })),
      http.get(`${BFF}/agendamentos/guest/${ID}`, () => HttpResponse.json(reserva({ status: "AGUARDANDO_PAGAMENTO" }))),
    );
    const sem = renderizar(<Confirmacao reservaId={ID} />, ANONIMO);
    await waitFor(() => expect(document.querySelector(".confirmacao-guarde, h1")).not.toBeNull());
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByText(/Guarde o código/)).toBeNull();
    sem.unmount();

    servidor.use(
      http.get(`${BFF}/agendamentos/guest/${ID}`, () =>
        HttpResponse.json(reserva({ status: "CONFIRMADO", expiraEm: null })),
      ),
    );
    renderizar(<Confirmacao reservaId={ID} />, ANONIMO);
    expect(await screen.findByText(/Guarde o código/)).toBeInTheDocument();
  });

  test("A203: com mais de uma página, o 'Próximo' e a ordem vêm da conta inteira: o horário mais próximo está na página 2 e fica em primeiro", async () => {
    const todas = Array.from({ length: 12 }, (_, i) =>
      reserva({
        id: `r-${String(i).padStart(2, "0")}`,
        status: "CONFIRMADO",
        expiraEm: null,
        // a API ordena por início decrescente: a página 0 traz os mais distantes e a página 1, os mais próximos
        inicio: `2026-12-${String(28 - i).padStart(2, "0")}T10:00:00-03:00`,
        fim: `2026-12-${String(28 - i).padStart(2, "0")}T11:00:00-03:00`,
      }),
    );
    servidor.use(
      http.get(`${BFF}/me/agendamentos`, ({ request }) => {
        const q = new URL(request.url).searchParams;
        const p = Number(q.get("pagina"));
        const t = Number(q.get("tamanho"));
        return HttpResponse.json({ pagina: p, tamanho: t, total: todas.length, itens: todas.slice(p * t, p * t + t) });
      }),
    );
    renderizar(<MeusAgendamentos />, CLIENTE);
    const secao = (await screen.findByRole("heading", { name: "Próximo" })).closest("section") as HTMLElement;
    await waitFor(() => expect(within(secao).getAllByRole("listitem").length).toBe(12));
    const primeiro = within(secao).getAllByRole("listitem")[0];
    expect(primeiro).toHaveTextContent("17/12");
  });

  test("A204: o 'agora' anda com o relógio: o link Pagar some quando o prazo da reserva passa, sem recarregar a tela", async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(new Date("2026-11-18T08:00:00-03:00"));
    servidor.use(
      http.get(`${BFF}/me/agendamentos`, () =>
        HttpResponse.json({
          pagina: 0,
          tamanho: 10,
          total: 1,
          itens: [reserva({ id: "a1", status: "AGUARDANDO_PAGAMENTO", expiraEm: "2026-11-18T08:03:00-03:00" })],
        }),
      ),
    );
    renderizar(<MeusAgendamentos />, CLIENTE);
    expect(await screen.findByRole("link", { name: "Pagar" })).toBeInTheDocument();
    await act(async () => {
      vi.setSystemTime(new Date("2026-11-18T08:04:00-03:00"));
      vi.advanceTimersByTime(15_000);
    });
    expect(screen.queryByRole("link", { name: "Pagar" })).toBeNull();
  });
});

describe("Fatia 25, passada de fidelidade: painel ao lado da lista (F04, F06, F07)", () => {
  // o diálogo abre depois de um clique, com a .painel-colunas da tela já no documento: aqui a tela monta primeiro e o diálogo entra em seguida
  const painel = (computador: boolean) => {
    larguraDaTela(computador);
    const tela = (aberto: boolean) => (
      <div className="painel-colunas">
        <div className="painel-colunas-lista">lista</div>
        {aberto && (
          <Dialogo titulo="Convite" aoFechar={() => undefined} lateral>
            <p>conteúdo</p>
          </Dialogo>
        )}
      </div>
    );
    const r = render(tela(false));
    r.rerender(tela(true));
    return r;
  };

  test("A205: no computador o diálogo lateral fica dentro da .painel-colunas, ao lado da lista e sem prender a página; no celular continua modal", () => {
    const { container, unmount } = painel(true);
    const coluna = container.querySelector(".painel-colunas") as HTMLElement;
    const dialogo = within(coluna).getByRole("dialog", { name: "Convite" });
    expect(dialogo).toHaveAttribute("aria-modal", "false");
    expect(coluna.querySelector(".painel-colunas-lista")?.nextElementSibling).toContainElement(dialogo);
    unmount();

    painel(false);
    expect(screen.getByRole("dialog", { name: "Convite" })).toHaveAttribute("aria-modal", "true");
    expect(document.body.querySelector(".dialogo-fundo.painel-lateral")).toBeNull();
    expect(lerFront("src/estilos/fidelidade.css")).toMatch(
      /@media \(min-width: 60rem\) \{[^@]*\.painel-colunas:has\(> \.painel-lateral\) \{[^}]*grid-template-columns: minmax\(0, 1fr\) var\(--medida-painel-lateral\)/s,
    );
  });
});

describe("Fatia 25, passada de fidelidade: verificar-no-ar.sh", () => {
  test("A206: a conferência do CORS compara o nome do cabeçalho sem diferenciar maiúsculas e o valor exato", () => {
    const saida = execFileSync("sh", ["scripts/testar-verificar-no-ar.sh"], { cwd: RAIZ, encoding: "utf8" });
    expect(saida).toMatch(/tudo certo/);
  });
});
