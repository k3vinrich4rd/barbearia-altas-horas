import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import { API_URL, emailUnico, enviarPagamento, preencherVisitante } from "./apoio";

// Fatia 25E (D-25E-1 a D-25E-9): somar até 4 serviços em /agendar (um corte e uma barba principal por horário, D245) (C02, C03, D01). Roda contra a API real (contrato 1.15.0).
const CELULAR = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const TAMANHOS = [CELULAR, DESKTOP];
const TEMAS = [
  { nome: "escuro", tema: "escuro", contraste: undefined },
  { nome: "claro", tema: "claro", contraste: undefined },
  { nome: "alto contraste", tema: "escuro", contraste: "alto" },
] as const;

interface ServicoDaApi {
  id: string;
  nome: string;
  duracaoMin: number;
  precoCentavos: number;
  somaComOutro?: boolean;
  grupoExclusivo?: "CORTE" | "BARBA" | null;
}

/** O mesmo recorte do cartão: o trecho do nome antes da barra, sem o "(…)" do fim. */
const nomeCurto = (nome: string) =>
  nome
    .split(" / ")[0]
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim();
/** "R$ 75" ou "R$ 45,50", como a tela escreve. */
const brl = (centavos: number) =>
  `R$ ${(centavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: centavos % 100 ? 2 : 0 })}`;

async function catalogo(request: APIRequestContext): Promise<ServicoDaApi[]> {
  return (await request.get(`${API_URL}/servicos`)).json();
}

/** Três serviços que somam de verdade (D245): um corte, uma barba principal e um sem grupo, pois dois cortes não somam. */
async function servicosQueSomam(request: APIRequestContext) {
  const lista = (await catalogo(request)).filter((s) => s.somaComOutro !== false && s.duracaoMin === 60);
  const corte = lista.find((s) => s.grupoExclusivo === "CORTE");
  const barba = lista.find((s) => s.grupoExclusivo === "BARBA");
  const livre = lista.find((s) => !s.grupoExclusivo);
  expect(
    corte && barba && livre,
    "a API precisa ter um corte, uma barba principal e um serviço sem grupo",
  ).toBeTruthy();
  return [corte!, barba!, livre!];
}

const somarDias = (n: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
};

/** Primeiro dia (a partir de amanhã) com horário para os dois serviços juntos, escolhido pela própria API. */
async function horarioDeDuasHoras(request: APIRequestContext, ids: string[]) {
  for (let n = 1; n <= 28; n++) {
    const dia = somarDias(n);
    const r = await request.get(`${API_URL}/disponibilidade`, { params: { servicoIds: ids.join(","), data: dia } });
    if (!r.ok()) continue;
    const d = await r.json();
    expect(d.duracaoMin).toBe(120);
    const barbeiro = d.barbeiros.find((b: { horarios: string[] }) => b.horarios.length > 0);
    if (!barbeiro) continue;
    const inicio: string = barbeiro.horarios[Math.floor(barbeiro.horarios.length / 2)];
    return {
      dia,
      inicio,
      hora: inicio.slice(11, 16),
      barbeiroId: barbeiro.barbeiroId as string,
      precoCentavos: d.precoCentavos as number,
    };
  }
  throw new Error("a API não tem horário de 2 horas seguidas nos próximos 28 dias");
}

/** /agendar com dois serviços na URL e os dias e horários já na tela. */
async function agendarComDois(page: Page, ids: string[], dia?: string) {
  await page.goto(`/agendar?servicoId=${ids[0]}&servicoIds=${ids.join(",")}${dia ? `&data=${dia}` : ""}`);
  await page.locator(".fila-dias input[type='radio']").first().waitFor({ timeout: 90_000 });
  await expect(page.locator(".dia-chip-espera")).toHaveCount(0);
  await page.locator(".chip-horario").first().waitFor({ timeout: 90_000 });
  await page.waitForLoadState("networkidle");
}

const assentar = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));
  });

async function medirCls(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number; __clsFontes: string[] };
    w.__cls = 0;
    w.__clsFontes = [];
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
        sources?: { node: Node | null }[];
      })[])
        if (!e.hadRecentInput) {
          w.__cls += e.value;
          for (const f of e.sources ?? []) {
            const el = f.node instanceof Element ? f.node : f.node?.parentElement;
            w.__clsFontes.push(`${el?.tagName.toLowerCase()}.${el?.getAttribute("class") ?? ""}`);
          }
        }
    }).observe({ type: "layout-shift", buffered: true });
  });
}

async function conferirCls(page: Page, testInfo: TestInfo, rotulo: string) {
  const { cls, fontes } = await page.evaluate(() => {
    const w = window as unknown as { __cls: number; __clsFontes: string[] };
    return { cls: w.__cls, fontes: w.__clsFontes };
  });
  if (cls >= 0.01)
    await testInfo.attach(`cls-${rotulo}.json`, {
      body: JSON.stringify({ cls, fontes }),
      contentType: "application/json",
    });
  expect(cls, `CLS ${rotulo}: ${fontes.join(" | ")}`).toBeLessThan(0.01);
}

async function aplicarTema(page: Page, t: (typeof TEMAS)[number]) {
  await page.evaluate(({ tema, contraste }) => {
    const html = document.documentElement;
    html.dataset.theme = tema;
    if (contraste) html.dataset.contraste = contraste;
    else delete html.dataset.contraste;
  }, t);
}

test("A60: '+ Adicionar outro serviço' abre o painel, as caixas se marcam pelo teclado e o limite é 4 serviços (celular; no computador a lista já tem as caixas, D01)", async ({
  page,
  request,
}) => {
  const [corte] = await servicosQueSomam(request);
  await page.setViewportSize(CELULAR);
  await page.goto(`/agendar?servicoId=${corte.id}`);
  const abrir = page.getByRole("button", { name: "+ Adicionar outro serviço" });
  await abrir.waitFor({ timeout: 90_000 });
  await abrir.click();

  const painel = page.getByRole("group", { name: "Adicionar serviço" });
  await expect(painel).toBeVisible();
  const caixas = painel.getByRole("checkbox");
  const total = await caixas.count();
  expect(total).toBeGreaterThanOrEqual(3);
  await expect(painel.getByRole("checkbox", { checked: true })).toHaveCount(1);
  await expect(painel.getByRole("checkbox", { checked: true })).toBeDisabled();

  // pelo teclado: foco e Espaço marcam; com 4 no total as demais ficam desabilitadas
  const livres = painel.getByRole("checkbox", { checked: false, disabled: false });
  await expect(livres.first()).toBeEnabled();
  await livres.first().focus();
  await page.keyboard.press("Space");
  await expect(painel.getByRole("checkbox", { checked: true })).toHaveCount(2);
  await livres.first().focus();
  await page.keyboard.press("Space");
  await expect(painel.getByRole("checkbox", { checked: true })).toHaveCount(3);
  await livres.first().focus();
  await page.keyboard.press("Space");
  await expect(painel.getByRole("checkbox", { checked: true })).toHaveCount(4);
  for (const restante of await painel.getByRole("checkbox", { checked: false }).all())
    await expect(restante).toBeDisabled();
  await expect(painel).toContainText("Some até 4 serviços");
  await expect(painel.getByRole("heading", { name: "Quanto tempo ocupa" })).toBeVisible();
  await expect(painel.locator(".painel-somar-total")).toContainText("Total");
});

for (const tamanho of TAMANHOS)
  test(`A64: o cartão 'Seu agendamento' soma nome, duração e total de 2 serviços (${tamanho.width}px)`, async ({
    page,
    request,
  }) => {
    const [a, b] = await servicosQueSomam(request);
    await page.setViewportSize(tamanho);
    await agendarComDois(page, [a.id, b.id]);
    await page.locator(".chip-horario:not(.chip-indisponivel)").first().click();

    const cartao = page.getByRole("complementary", { name: "Seu agendamento" });
    const nomes = `${nomeCurto(a.nome)} + ${nomeCurto(b.nome)}`;
    const total = brl(a.precoCentavos + b.precoCentavos);
    await expect(cartao.locator(".seu-agendamento-linha")).toContainText(`${nomes} ${total}`);
    if (tamanho.width >= 960) {
      await expect(cartao.getByText("Duração", { exact: true })).toBeVisible();
      await expect(cartao.locator("dd").nth(1)).toHaveText("2 horas");
      await expect(cartao.locator(".seu-agendamento-total")).toHaveText(total);
    }
    await expect(page.getByText("Só aparecem horários com 2 horas livres seguidas.")).toBeVisible();
  });

for (const tamanho of TAMANHOS)
  test(`A70: CLS de /agendar com 2 serviços abaixo de 0,01 (${tamanho.width}px)`, async ({
    page,
    request,
  }, testInfo) => {
    const [a, b] = await servicosQueSomam(request);
    await page.setViewportSize(tamanho);
    await medirCls(page);
    await agendarComDois(page, [a.id, b.id]);
    await assentar(page);
    await conferirCls(page, testInfo, `${tamanho.width}px`);
  });

for (const tamanho of TAMANHOS)
  test(`A71: axe WCAG 2.2 AA sem violação em /agendar com 2 serviços e o painel aberto, nos três temas (${tamanho.width}px)`, async ({
    page,
    request,
  }) => {
    const [a, b] = await servicosQueSomam(request);
    await page.setViewportSize(tamanho);
    await agendarComDois(page, [a.id, b.id]);
    await page.locator(".chip-horario:not(.chip-indisponivel)").first().click();
    // celular: painel "Adicionar serviço"; computador: a lista de serviços já são cartões com caixa (D01)
    if (tamanho.width < 960) {
      await page.getByRole("button", { name: "+ Adicionar outro serviço" }).click();
      await expect(page.getByRole("group", { name: "Adicionar serviço" })).toBeVisible();
    } else {
      await expect(page.getByRole("group", { name: "Serviços" }).getByRole("checkbox", { checked: true })).toHaveCount(
        2,
      );
    }
    for (const t of TEMAS) {
      await aplicarTema(page, t);
      const r = await new AxeBuilder({ page }).withTags(["wcag22aa"]).analyze();
      expect(
        r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
        `tema ${t.nome}`,
      ).toEqual([]);
    }
  });

test("A72: reservar corte + barba pela tela dá uma reserva de 2 horas e o pagamento mostra o preço somado", async ({
  page,
  request,
}) => {
  const [a, b] = await servicosQueSomam(request);
  const horario = await horarioDeDuasHoras(request, [a.id, b.id]);
  const total = a.precoCentavos + b.precoCentavos;
  expect(horario.precoCentavos).toBe(total);

  await page.setViewportSize(DESKTOP);
  await agendarComDois(page, [a.id, b.id], horario.dia);
  await page.getByRole("radio", { name: horario.hora, exact: true }).first().click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page).toHaveURL(/\/agendar\/dados\?/);
  const url = new URL(page.url());
  expect(url.searchParams.get("servicoId")).toBe(a.id);
  expect(url.searchParams.get("servicoIds")).toBe(`${a.id},${b.id}`);

  await preencherVisitante(page, { nome: "Lúcia Teste", email: emailUnico("somar"), whatsapp: "11900000025" });
  const esperaReserva = page.waitForResponse(
    (r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/api/agendamentos/guest",
  );
  await enviarPagamento(page, "Pix");
  const resposta = await esperaReserva;
  expect(resposta.status(), await resposta.text()).toBe(201);

  // a reserva sai com os dois serviços e dura 2 horas
  const corpoEnviado = resposta.request().postDataJSON();
  expect(corpoEnviado.servicoIds).toEqual([a.id, b.id]);
  expect(corpoEnviado).not.toHaveProperty("servicoId");
  const reserva = await resposta.json();
  expect(reserva.servicos.map((s: ServicoDaApi) => s.id)).toEqual([a.id, b.id]);
  expect(reserva.duracaoMin).toBe(120);
  expect(reserva.precoCentavos).toBe(total);
  expect(new Date(reserva.fim).getTime() - new Date(reserva.inicio).getTime()).toBe(2 * 60 * 60 * 1000);

  // a tela de pagamento mostra o total somado
  await expect(page).toHaveURL(/\/agendar\/pagamento\//);
  // 25C-2: o cartão "Seu agendamento" mostra o total sem centavos quando é redondo
  const esperado = new RegExp(`^R\\$ ${Math.trunc(total / 100)}(,\\d{2})?$`);
  await expect(page.locator("dt", { hasText: "Total" }).locator("xpath=following-sibling::dd[1]")).toHaveText(esperado);
});
