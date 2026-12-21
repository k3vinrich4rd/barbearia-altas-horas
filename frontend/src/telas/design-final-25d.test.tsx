// Fatia 25D-1 (D-25D-1 a D-25D-8): o painel do design final, parte 1: menu, agenda do dia, reserva aberta e serviços (E01 a E03,
// E06, E07, F01 a F03). Hoje nos testes é terça 15/12/2026, como nos prints do PDF.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { EstadoDaSessao } from "@/api/bff";
import { NavegacaoDoPainel } from "@/componentes/NavegacaoDoPainel";
import { PendenciasProvider } from "@/componentes/PendenciasDoPainel";
import { BFF, erro, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, definirCaminho, zerarNavegacao } from "@/testes/navegacao";
import {
  agendamentoAdmin,
  barbeiroAdmin,
  colunaDoDia,
  gradeDoDia,
  resumoDoMes,
  servicoAdmin,
  SESSAO_BARBEIRO,
} from "@/testes/painel";
import { fixarRelogio, renderizar } from "@/testes/render";
import { PainelAgenda, numerosDoDia } from "./painel/PainelAgenda";
import { CadastroDeServicos } from "./painel/CadastroDeServicos";
import { duracaoEmTexto, pagamentoEmTexto } from "./painel/formatos-25d";
import type { AgendamentoAdmin, GradeDoDia } from "./painel/tipos";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const raiz = resolve(__dirname, "../..");
const DONO: EstadoDaSessao = {
  autenticado: true,
  usuario: { id: "u2", nome: "Eduardo Candido" },
  papeis: ["ADMIN"],
};
const EDUARDO = { id: "b0000000-0000-4000-8000-000000000001", nomeExibicao: "Eduardo Candido" };
const RAFAEL = { id: "b0000000-0000-4000-8000-000000000002", nomeExibicao: "Rafael Teste" };
const DIA = "2026-12-15";

const pagina = (total: number) => ({ itens: [], pagina: 0, tamanho: 1, total });
const pendencias = (total: number) =>
  servidor.use(http.get(`${BFF}/admin/pagamentos`, () => HttpResponse.json(pagina(total))));

const LUCIA = agendamentoAdmin({
  id: "r1000",
  inicio: `${DIA}T10:00:00-03:00`,
  fim: `${DIA}T12:00:00-03:00`,
  duracaoMin: 120,
  precoCentavos: 7500,
  barbeiro: EDUARDO,
  servicos: [
    { id: "s1", nome: "Corte Clássico / Social", duracaoMin: 60, precoCentavos: 4500 },
    { id: "s4", nome: "Barba Completa / Desenhada", duracaoMin: 60, precoCentavos: 3000 },
  ],
  pagamento: { metodo: "PIX", status: "PAGA", pagoEm: "2026-12-14T21:14:00-03:00" },
  cliente: { nome: "Lúcia Teste", whatsapp: "11988880001", comConta: true, atendimentos: 4 },
});
const MARCOS = agendamentoAdmin({
  id: "r0800",
  inicio: `${DIA}T08:00:00-03:00`,
  fim: `${DIA}T09:00:00-03:00`,
  duracaoMin: 60,
  precoCentavos: 5500,
  barbeiro: EDUARDO,
  servicos: [{ id: "s2", nome: "Corte Degradê / Fade / Navalhado", duracaoMin: 60, precoCentavos: 5500 }],
  pagamento: { metodo: "PIX", status: "PAGA", pagoEm: "2026-12-14T09:00:00-03:00" },
  cliente: { nome: "Marcos Teste", whatsapp: null, comConta: false, atendimentos: null },
});
const SEU_ANTONIO = agendamentoAdmin({
  id: "r1400",
  origem: "MANUAL",
  inicio: `${DIA}T14:00:00-03:00`,
  fim: `${DIA}T15:00:00-03:00`,
  duracaoMin: 60,
  precoCentavos: 4500,
  barbeiro: EDUARDO,
  servicos: [{ id: "s1", nome: "Corte Clássico / Social", duracaoMin: 60, precoCentavos: 4500 }],
  pagamento: null,
  cobrancaStatus: null,
  cliente: { nome: "Seu Antônio", whatsapp: null, comConta: false, atendimentos: null },
});
const CANCELADA = agendamentoAdmin({
  id: "r1500",
  status: "CANCELADO",
  inicio: `${DIA}T15:00:00-03:00`,
  fim: `${DIA}T16:00:00-03:00`,
  barbeiro: EDUARDO,
  cliente: { nome: "Cancelada Teste", whatsapp: null, comConta: false, atendimentos: null },
});

function agenda(colunas: ReturnType<typeof colunaDoDia>[], consultas: URL[] = []) {
  servidor.use(
    http.get(`${BFF}/admin/agenda/mes`, () => HttpResponse.json(resumoDoMes("2026-12"))),
    http.get(`${BFF}/admin/agenda/dia`, ({ request }) => {
      consultas.push(new URL(request.url));
      return HttpResponse.json(gradeDoDia(DIA, colunas));
    }),
    http.get(`${BFF}/admin/barbeiros`, () =>
      HttpResponse.json([barbeiroAdmin({ ...EDUARDO }), barbeiroAdmin({ ...RAFAEL })]),
    ),
  );
}

beforeEach(() => {
  zerarNavegacao();
  definirCaminho("/painel");
  definirBusca(`data=${DIA}`);
  pendencias(1);
});
afterEach(() => vi.useRealTimers());

function barra(sessao: EstadoDaSessao = DONO) {
  return renderizar(
    <PendenciasProvider>
      <NavegacaoDoPainel />
    </PendenciasProvider>,
    sessao,
  );
}
const links = () =>
  within(screen.getByRole("navigation", { name: "Painel" }))
    .getAllByRole("link")
    .map((l) => l.textContent);

describe("25D-1: menu do painel (E02, F01)", () => {
  test("A299: o ADMIN vê o item Equipe no menu (entre Cadastros e Férias e folgas), com ícone, apontando para /painel/equipe e marcado na página; o BARBEIRO não o vê", async () => {
    definirCaminho("/painel/equipe");
    barra();
    const nav = screen.getByRole("navigation", { name: "Painel" });
    const equipe = within(nav).getByRole("link", { name: "Equipe" });
    expect(equipe).toHaveAttribute("href", "/painel/equipe");
    expect(equipe).toHaveAttribute("aria-current", "page");
    expect(equipe.querySelector("svg[aria-hidden='true']")).not.toBeNull();
    expect(within(nav).getByRole("link", { name: "Cadastros" })).not.toHaveAttribute("aria-current");
    const nomes = links();
    expect(nomes.indexOf("Equipe")).toBe(nomes.indexOf("Cadastros") + 1);
    expect(nomes.indexOf("Férias e folgas")).toBe(nomes.indexOf("Equipe") + 1);
  });

  test("A74: a barra lateral na ordem do PDF, com ícone decorativo, marca, usuário e papel; o BARBEIRO vê só os dele", async () => {
    definirCaminho("/painel/cadastros");
    barra();
    expect(links()).toEqual([
      "Agenda",
      "Reserva manual",
      "Pendências",
      "Cadastros",
      "Equipe",
      "Férias e folgas",
      "Alcance",
      "Novidades",
      "Notificações",
      "Auditoria",
      "Voltar ao site",
    ]);
    const nav = screen.getByRole("navigation", { name: "Painel" });
    expect(nav.querySelectorAll("li a svg[aria-hidden='true']")).toHaveLength(10);
    expect(within(nav).getByRole("link", { name: "Cadastros" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Agenda" })).not.toHaveAttribute("aria-current");
    expect(nav).toHaveTextContent("PAINEL");
    expect(within(nav).getByText("Eduardo Candido")).toBeInTheDocument();
    expect(nav).toHaveTextContent("Dono");
    expect(screen.getByText("Você entrou como Dono/Admin")).toBeInTheDocument();
  });

  test("A74: o BARBEIRO vê Minha agenda, Agendar cliente, Alcance, Novidades e Notificações; o papel é Equipe", async () => {
    servidor.use(http.get(`${BFF}/admin/notificacoes`, () => HttpResponse.json({ naoLidas: 0, itens: [] })));
    barra(SESSAO_BARBEIRO);
    expect(links()).toEqual([
      "Minha agenda",
      "Agendar cliente",
      "Alcance",
      "Novidades",
      "Notificações",
      "Voltar ao site",
    ]);
    expect(screen.getByRole("navigation", { name: "Painel" })).toHaveTextContent("Equipe");
  });

  test("A75: o selo de Pendências mostra o total (número e palavra); com 0 ou erro some; o BARBEIRO não lê", async () => {
    barra();
    const link = await screen.findByRole("link", { name: "Pendências, 1 pendente" });
    expect(link).toContainElement(screen.getByTestId("selo-pendencias"));
    barraDesmontada();

    pendencias(0);
    barra();
    await waitFor(() => expect(screen.getByRole("link", { name: "Pendências" })).toBeInTheDocument());
    expect(screen.queryByTestId("selo-pendencias")).toBeNull();
    barraDesmontada();

    servidor.use(http.get(`${BFF}/admin/pagamentos`, () => erro(500, "ERRO_INTERNO")));
    barra();
    await waitFor(() => expect(screen.getByRole("link", { name: "Pendências" })).toBeInTheDocument());
    expect(screen.queryByTestId("selo-pendencias")).toBeNull();
    barraDesmontada();

    let leituras = 0;
    servidor.use(
      http.get(`${BFF}/admin/pagamentos`, () => {
        leituras++;
        return HttpResponse.json(pagina(3));
      }),
      http.get(`${BFF}/admin/notificacoes`, () => HttpResponse.json({ naoLidas: 0, itens: [] })),
    );
    barra(SESSAO_BARBEIRO);
    await screen.findByRole("link", { name: "Novidades" });
    expect(leituras).toBe(0);
  });

  test("A76: em /painel/menu a barra é a tela do celular (título, nome e papel); o topo tem o link Menu; o CSS só mostra a barra no celular ali", () => {
    definirCaminho("/painel/menu");
    barra();
    const nav = screen.getByRole("navigation", { name: "Painel" });
    expect(nav).toHaveAttribute("data-tela-menu", "true");
    expect(within(nav).getByRole("heading", { name: "Menu" })).toBeInTheDocument();
    expect(within(nav).getByText("Eduardo · Dono")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Menu" })).toHaveAttribute("href", "/painel/menu");
    expect(screen.getByRole("link", { name: "Menu" })).toHaveAttribute("aria-current", "page");

    const css = readFileSync(resolve(raiz, "src/estilos/design-final-painel.css"), "utf8");
    const celular = css.slice(css.indexOf("@media (max-width: 59.99rem)"), css.indexOf("@media (min-width: 60rem)"));
    expect(celular).toMatch(/\.painel-menu \{\s*display: none;/);
    expect(celular).toMatch(/\.painel-menu\[data-tela-menu\] \{\s*display: block;/);
    expect(celular).toMatch(/\.painel:has\(\.painel-menu\[data-tela-menu\]\) \.painel-conteudo \{\s*display: none;/);
    expect(css).toMatch(
      /@media \(min-width: 60rem\) \{\s*\.painel \{\s*grid-template-columns: var\(--medida-menu-lateral\)/,
    );
  });
});

function barraDesmontada() {
  // cada `barra()` da mesma prova é desmontada antes da próxima
  cleanup();
}

describe("25D-1: agenda do dia (E01, F01)", () => {
  beforeEach(() => fixarRelogio(`${DIA}T10:30:00-03:00`));

  test("A77: título do dia, subtítulo, botão e os números: cancelada não conta, manual não soma em pagos, livres e devolução pendente", async () => {
    agenda([colunaDoDia([MARCOS, LUCIA, SEU_ANTONIO, CANCELADA])]);
    renderizar(
      <PendenciasProvider>
        <PainelAgenda />
      </PendenciasProvider>,
      DONO,
    );
    expect(await screen.findByRole("heading", { name: "Terça-feira, 15 de dezembro" })).toBeInTheDocument();
    expect(screen.getByText("Todos os profissionais · clique num horário para ver a reserva")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Fechar horário do WhatsApp/ })).toHaveAttribute(
      "href",
      "/painel/reserva-manual",
    );
    const numeros = await screen.findByRole("list", { name: "Números do dia" });
    await waitFor(() =>
      expect(within(numeros).getByText("devolução pendente").previousElementSibling).toHaveTextContent("1"),
    );
    const de = (rotulo: string) => within(numeros).getByText(rotulo).previousElementSibling?.textContent;
    expect(de("atendimentos")).toBe("3"); // Marcos, Lúcia e Seu Antônio; a cancelada fica de fora
    expect(de("pagos")).toBe("R$ 130"); // 55 + 75; o manual não soma
    // 07:00 a 19:30 de 30 em 30, menos o almoço (2) e os horários ocupados (08:00: 2; 10:00: 4; 14:00: 2; a cancelada de 15:00 ainda ocupa o desenho de teste: 2)
    expect(de("livres")).toBe(String(26 - 2 - 10));
  });

  test("A77: a conta dos números, sem tela", () => {
    const g = gradeDoDia(DIA, [colunaDoDia([MARCOS, LUCIA, SEU_ANTONIO, CANCELADA])]);
    expect(numerosDoDia(g as unknown as GradeDoDia)).toEqual({ atendimentos: 3, pagosCentavos: 13000, livres: 14 });
  });

  test("A78: o ADMIN filtra por profissional com botões (grupo Profissional, aria-pressed); o BARBEIRO não vê os botões", async () => {
    const consultas: URL[] = [];
    agenda([colunaDoDia([MARCOS])], consultas);
    const { user, unmount } = renderizar(<PainelAgenda />, DONO);
    const grupo = await screen.findByRole("group", { name: "Profissional" });
    expect(await within(grupo).findByRole("button", { name: "Rafael Teste" })).toBeInTheDocument();
    expect(
      within(grupo)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Todos", "Eduardo", "Rafael"]);
    await user.click(within(grupo).getByRole("button", { name: "Rafael Teste" }));
    await waitFor(() => expect(consultas.at(-1)?.searchParams.get("barbeiroId")).toBe(RAFAEL.id));
    expect(within(grupo).getByRole("button", { name: "Rafael Teste" })).toHaveAttribute("aria-pressed", "true");
    expect(within(grupo).getByRole("button", { name: "Todos" })).toHaveAttribute("aria-pressed", "false");
    expect(await screen.findByText("Rafael Teste · clique num horário para ver a reserva")).toBeInTheDocument();
    unmount();

    renderizar(<PainelAgenda />, SESSAO_BARBEIRO);
    await screen.findByRole("rowheader", { name: "07:00" });
    expect(screen.queryByRole("group", { name: "Profissional" })).toBeNull();
  });

  test("A79: a reserva é um cartão com serviço e estado em palavra; de 2 horas mostra 'até 12:00' e depois 'Ocupado · cliente' com 2ª hora; livre fica apagado com Marcar aqui", async () => {
    agenda([colunaDoDia([MARCOS, LUCIA, SEU_ANTONIO])]);
    renderizar(<PainelAgenda />, DONO);
    const linhaDa = async (hora: string) => (await screen.findByRole("rowheader", { name: hora })).closest("tr")!;
    const as0800 = await linhaDa("08:00");
    expect(within(as0800).getByRole("button", { name: /Marcos Teste/ })).toHaveTextContent("Degradê · pago");
    const as1000 = await linhaDa("10:00");
    expect(within(as1000).getByRole("button", { name: /Lúcia Teste/ })).toHaveTextContent(
      "Corte + barba · até 12:00 · pago",
    );
    const as1100 = await linhaDa("11:00");
    expect(as1100).toHaveTextContent("Ocupado · Lúcia Teste");
    expect(as1100).toHaveTextContent("2ª hora");
    expect(within(as1100).queryByRole("button")).toBeNull();
    const as1400 = await linhaDa("14:00");
    expect(within(as1400).getByRole("button", { name: /Seu Antônio/ })).toHaveTextContent("marcado pelo Eduardo");
    const as0700 = await linhaDa("07:00");
    expect(as0700).toHaveTextContent(/livre/i);
    expect(within(as0700).getByRole("link", { name: /marcar aqui/i })).toBeInTheDocument();
  });

  test("A80: tocar na reserva abre a região Reserva com faixa, serviços, soma, pagamento e atendimento; sem esses dados as linhas somem", async () => {
    agenda([colunaDoDia([MARCOS, LUCIA])]);
    const { user } = renderizar(<PainelAgenda />, DONO);
    const celula = (await screen.findByRole("rowheader", { name: "10:00" })).closest("tr")!;
    await user.click(within(celula).getByRole("button", { name: /Lúcia Teste/ }));
    const reserva = await screen.findByRole("complementary", { name: "Reserva" });
    expect(within(reserva).getByRole("heading", { name: "Lúcia Teste" })).toBeInTheDocument();
    expect(reserva).toHaveTextContent("TER, 15/12 · 10:00 ÀS 12:00");
    expect(reserva).toHaveTextContent("Corte Clássico + Barba Completa");
    expect(reserva).toHaveTextContent("2 horas · com Eduardo");
    expect(reserva).toHaveTextContent("R$ 75");
    expect(reserva).toHaveTextContent("Pix · pago às 21:14 de ontem");
    expect(reserva).toHaveTextContent("Cliente com conta");
    expect(reserva).toHaveTextContent("4º atendimento");

    // sem conta, sem pagamento e sem WhatsApp: a reserva do Marcos mostra só o que há
    const marcos = (await screen.findByRole("rowheader", { name: "08:00" })).closest("tr")!;
    await user.click(within(marcos).getByRole("button", { name: /Marcos Teste/ }));
    const outra = await screen.findByRole("complementary", { name: "Reserva" });
    expect(outra).toHaveTextContent("1 hora · com Eduardo");
    expect(outra).toHaveTextContent("R$ 55");
    expect(outra).not.toHaveTextContent("com conta");
    expect(within(outra).queryByRole("link", { name: /Falar com/ })).toBeNull();
    // a API anterior (sem pagamento nem servicos): nada quebra
    expect(pagamentoEmTexto(agendamentoAdmin({ pagamento: undefined }) as unknown as AgendamentoAdmin)).toBeNull();
    expect(duracaoEmTexto(120)).toBe("2 horas");
    expect(duracaoEmTexto(45)).toBe("45 min");
  });

  test("A81: Atendimento feito faz o PATCH de sempre; Falar com abre o WhatsApp; Esc fecha e devolve o foco; o BARBEIRO não vê Cancelar pela barbearia", async () => {
    agenda([colunaDoDia([LUCIA])]);
    const corpos: Record<string, unknown>[] = [];
    servidor.use(
      http.patch(`${BFF}/admin/agendamentos/:id/status`, async ({ request }) => {
        corpos.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ ...LUCIA, status: "CONCLUIDO", version: 4 });
      }),
    );
    const { user, unmount } = renderizar(<PainelAgenda />, DONO);
    const linha = (await screen.findByRole("rowheader", { name: "10:00" })).closest("tr")!;
    const cartao = within(linha).getByRole("button", { name: /Lúcia Teste/ });
    await user.click(cartao);
    const reserva = await screen.findByRole("complementary", { name: "Reserva" });
    expect(within(reserva).getByRole("link", { name: "Falar com Lúcia" })).toHaveAttribute(
      "href",
      "https://wa.me/5511988880001",
    );
    expect(within(reserva).getByRole("button", { name: "Cancelar pela barbearia" })).toBeInTheDocument();
    expect(reserva).toHaveTextContent("Pede um motivo e libera o horário.");
    await user.click(within(reserva).getByRole("button", { name: "Atendimento feito" }));
    await waitFor(() => expect(corpos[0]).toEqual({ status: "CONCLUIDO", version: 3 }));
    expect(await screen.findByText("Atendimento concluído.")).toBeInTheDocument();

    // Esc fecha e o foco volta ao item que abriu
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("complementary", { name: "Reserva" })).toBeNull());
    expect(cartao).toHaveFocus();
    unmount();

    // o BARBEIRO não cancela
    agenda([colunaDoDia([LUCIA])]);
    const outro = renderizar(<PainelAgenda />, SESSAO_BARBEIRO);
    const linha2 = (await screen.findByRole("rowheader", { name: "10:00" })).closest("tr")!;
    await outro.user.click(within(linha2).getByRole("button", { name: /Lúcia Teste/ }));
    const r2 = await screen.findByRole("complementary", { name: "Reserva" });
    expect(within(r2).queryByRole("button", { name: "Cancelar pela barbearia" })).toBeNull();
    await outro.user.click(within(r2).getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("complementary", { name: "Reserva" })).toBeNull();
  });

  test("A82: a lista do dia (celular) mostra hora, cliente, 'Serviço (2 h) · barbeiro' e a etiqueta PAGO ou MARCADO; o nome abre a reserva por teclado", async () => {
    agenda([colunaDoDia([MARCOS, LUCIA, SEU_ANTONIO])]);
    const { user } = renderizar(<PainelAgenda />, DONO);
    await screen.findByRole("rowheader", { name: "10:00" });
    const lista = document.querySelector(".agenda-lista") as HTMLElement;
    const itens = within(lista)
      .getAllByRole("listitem")
      .filter((i) => i.getAttribute("data-estado") !== "continuacao" && i.getAttribute("data-estado") !== "livre");
    expect(itens).toHaveLength(3);
    expect(itens[0]).toHaveTextContent("08:00");
    expect(itens[0]).toHaveTextContent("Marcos Teste");
    expect(itens[0]).toHaveTextContent("PAGO");
    expect(itens[1]).toHaveTextContent("10:00");
    expect(itens[1]).toHaveTextContent("Corte + barba (2 h) · Eduardo");
    expect(itens[2]).toHaveTextContent("MARCADO");
    expect(itens[2]).toHaveTextContent("marcado no painel");
    const abrir = within(itens[1]).getByRole("button", { name: "Lúcia Teste" });
    abrir.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("complementary", { name: "Reserva" })).toBeInTheDocument();
    expect(abrir).toHaveAttribute("aria-expanded", "true");
  });
});

describe("25D-1: serviços e preços (E06, E07, F03)", () => {
  const CORTE = servicoAdmin({
    id: "s1",
    nome: "Corte Clássico / Social",
    precoCentavos: 4500,
    precoFormatado: "R$ 45,00",
    somaComOutro: true,
  });
  const MODERNO = servicoAdmin({
    id: "s3",
    nome: "Corte Moderno / Visagismo (Tesoura)",
    precoCentavos: 6000,
    precoFormatado: "R$ 60,00",
    somaComOutro: false,
  });
  const ANTIGO = servicoAdmin({ id: "s9", nome: "Hidratação", duracaoMin: 45, somaComOutro: true });

  test("A83: a tabela mostra Duração em horas, Preço sem centavos, Soma com outro e Ativo em sim ou não", async () => {
    servidor.use(http.get(`${BFF}/admin/servicos`, () => HttpResponse.json([CORTE, MODERNO, ANTIGO])));
    renderizar(<CadastroDeServicos />, DONO);
    const tabela = await screen.findByRole("table", { name: /Serviços/ });
    expect(
      within(tabela)
        .getAllByRole("columnheader")
        .map((c) => c.textContent),
    ).toEqual(["Serviço", "Duração", "Preço", "Soma com outro", "Ativo"]);
    const linhas = within(tabela).getAllByRole("row").slice(1);
    expect(linhas[0]).toHaveTextContent("Corte Clássico / Social1 horaR$ 45simsim");
    expect(linhas[1]).toHaveTextContent("Corte Moderno / Visagismo (Tesoura)1 horaR$ 60nãosim");
    expect(linhas[2]).toHaveTextContent("45 min");
  });

  test("A84: Novo serviço tem Nome, Preço, Duração (1 ou 2 horas) e as chaves; o POST leva duracaoMin e somaComOutro; o PUT leva o que está na tela", async () => {
    const posts: Record<string, unknown>[] = [];
    const puts: Record<string, unknown>[] = [];
    servidor.use(
      http.get(`${BFF}/admin/servicos`, () => HttpResponse.json([CORTE, MODERNO, ANTIGO])),
      http.post(`${BFF}/admin/servicos`, async ({ request }) => {
        posts.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json(servicoAdmin({ id: "s7", ...posts[0], ativo: true, version: 0 }), { status: 201 });
      }),
      http.put(`${BFF}/admin/servicos/:id`, async ({ request }) => {
        puts.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json(servicoAdmin({ ...puts.at(-1), version: 3 }));
      }),
    );
    const { user } = renderizar(<CadastroDeServicos />, DONO);
    await screen.findByRole("table", { name: /Serviços/ });

    await user.click(screen.getByRole("button", { name: "Novo serviço" }));
    const nome = screen.getByLabelText("Nome");
    expect(nome).toBeInTheDocument();
    const ativo = screen.getByRole("switch", { name: /^Ativo/ });
    expect(ativo).toBeChecked();
    expect(ativo).toBeDisabled(); // o serviço novo já nasce ativo (o POST não tem essa chave)
    const soma = screen.getByRole("switch", { name: /Pode somar com outro serviço/ });
    expect(soma).not.toBeChecked(); // A300: nasce desligada
    expect(screen.getByText("Sempre em horas cheias: 1 hora, 2 horas.")).toBeInTheDocument();
    await user.type(nome, "Pigmentação de barba");
    await user.click(screen.getByRole("checkbox", { name: "Cabelo" })); // A298: nenhuma categoria vem marcada
    await user.type(screen.getByLabelText("Preço (R$)"), "35");
    await user.selectOptions(screen.getByLabelText("Duração"), "2 horas");
    soma.focus();
    await user.keyboard(" "); // a chave liga e desliga por teclado
    expect(soma).toBeChecked();
    await user.selectOptions(screen.getByLabelText("Regra de sentido"), "NENHUM"); // A301: sem padrão
    await user.click(screen.getByRole("button", { name: "Salvar serviço" }));
    await waitFor(() =>
      expect(posts[0]).toEqual({
        nome: "Pigmentação de barba",
        duracaoMin: 120,
        precoCentavos: 3500,
        somaComOutro: true,
        categorias: ["CABELO"],
        grupoExclusivo: "NENHUM",
      }),
    );

    // editar o Moderno (não soma): a chave começa desligada e o PUT manda false; ligar manda true
    await user.click(await screen.findByRole("button", { name: "Editar Corte Moderno / Visagismo (Tesoura)" }));
    expect(screen.getByRole("switch", { name: /Pode somar com outro serviço/ })).not.toBeChecked();
    await user.click(screen.getByRole("button", { name: "Salvar serviço" }));
    await waitFor(() => expect(puts[0]).toMatchObject({ somaComOutro: false, ativo: true, version: 2 }));
    await user.click(await screen.findByRole("button", { name: "Editar Corte Moderno / Visagismo (Tesoura)" }));
    await user.click(screen.getByRole("switch", { name: /Pode somar com outro serviço/ }));
    await user.click(screen.getByRole("button", { name: "Salvar serviço" }));
    await waitFor(() => expect(puts[1]).toMatchObject({ somaComOutro: true }));

    // serviço antigo (45 min): a lista ganha a opção extra e a duração de hoje é mantida
    await user.click(await screen.findByRole("button", { name: "Editar Hidratação" }));
    const duracao = screen.getByLabelText("Duração");
    expect(
      within(duracao)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["1 hora", "2 horas", "45 min (ajuste para hora cheia)"]);
    expect(duracao).toHaveValue("45");
  });
});

describe("25D-1: visual", () => {
  function arquivos(dir: string): string[] {
    return readdirSync(dir).flatMap((n) => {
      const c = join(dir, n);
      return statSync(c).isDirectory() ? arquivos(c) : [c];
    });
  }

  test("A97: o CSS novo só usa tokens (nada de cor, px ou rem soltos fora de --medida-*) e o TSX do painel não usa style=", () => {
    const caminho = resolve(raiz, "src/estilos/design-final-painel.css");
    expect(existsSync(caminho)).toBe(true);
    const css = readFileSync(caminho, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
    expect(css).not.toMatch(/(^|[^\w.-])\d*\.?\d+px\b/m);
    for (const linha of css.split("\n")) {
      if (/^\s*--medida-/.test(linha) || /^\s*@media/.test(linha)) continue;
      expect(linha, linha).not.toMatch(/(^|[^\w.-])\d*\.?\d+(rem|em)\b/);
    }
    expect(css).not.toMatch(/\bcolor:\s*(red|blue|green|orange|yellow|purple|pink|teal|navy)\b/);
    const tsx = [
      ...arquivos(resolve(raiz, "src/telas/painel")),
      resolve(raiz, "src/componentes/NavegacaoDoPainel.tsx"),
      resolve(raiz, "src/componentes/PendenciasDoPainel.tsx"),
    ].filter((a) => a.endsWith(".tsx") && !a.endsWith(".test.tsx"));
    for (const arquivo of tsx) expect(readFileSync(arquivo, "utf8"), arquivo).not.toMatch(/<[A-Za-z][^>]*\sstyle\s*=/);
  });
});
