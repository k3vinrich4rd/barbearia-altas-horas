import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { API_URL, entrarComoAdmin, horarioLivre } from "./apoio";

// Fatia 25D-1 (D-25D-1 a D-25D-8): o painel do design final contra a API real, com o usuário admin de teste que os outros E2E do
// painel já usam (apoio.ts: ADMIN_EMAIL e as senhas de teste do CI; nenhuma senha real). Menu, agenda do dia, reserva aberta e serviços.
const CELULAR = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const TAMANHOS = [CELULAR, DESKTOP];
const TEMAS = [
  { nome: "escuro", tema: "escuro", contraste: undefined },
  { nome: "claro", tema: "claro", contraste: undefined },
  { nome: "alto contraste", tema: "escuro", contraste: "alto" },
] as const;

/** Entra no tamanho padrão (a página de login é a mesma) e só depois muda o tamanho: a sessão fica no cookie. */
async function entrarEmTamanho(page: Page, tamanho: { width: number; height: number }) {
  await entrarComoAdmin(page);
  await page.setViewportSize(tamanho);
}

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
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));
  });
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

/** O corpo da página do painel já com os dados: sem esqueleto e sem rede pendente. */
async function esperarPainel(page: Page, rota: string) {
  await page.goto(rota);
  await expect(page.locator("main :is(h1, h2):visible").first()).toBeVisible();
  await page
    .locator("[aria-busy='true']")
    .first()
    .waitFor({ state: "detached", timeout: 30_000 })
    .catch(() => undefined);
  await page.waitForLoadState("networkidle");
}

const ROTAS_DO_CLS = ["/painel", "/painel/cadastros"];

for (const tamanho of TAMANHOS)
  for (const rota of ROTAS_DO_CLS)
    test(`A85: CLS de ${rota} abaixo de 0,01 (${tamanho.width}px)`, async ({ page }, testInfo) => {
      await entrarEmTamanho(page, tamanho);
      await medirCls(page);
      await esperarPainel(page, rota);
      await conferirCls(page, testInfo, `${rota}-${tamanho.width}`);
    });

for (const tamanho of TAMANHOS)
  test(`A85: axe wcag22aa sem violações em /painel, /painel/cadastros e /painel/menu nos três temas (${tamanho.width}px)`, async ({
    page,
  }) => {
    await entrarEmTamanho(page, tamanho);
    for (const rota of [...ROTAS_DO_CLS, "/painel/menu"]) {
      await esperarPainel(page, rota);
      for (const t of TEMAS) {
        await aplicarTema(page, t);
        const r = await new AxeBuilder({ page }).withTags(["wcag22aa"]).analyze();
        expect(
          r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
          `${rota} tema ${t.nome}`,
        ).toEqual([]);
      }
    }
  });

test("A74: a barra lateral lista o menu na ordem do PDF, com a marca, o nome e o papel de quem entrou (1440px)", async ({
  page,
}) => {
  await entrarEmTamanho(page, DESKTOP);
  await esperarPainel(page, "/painel");
  const menu = page.getByRole("navigation", { name: "Painel" });
  await expect(menu).toBeVisible();
  const itens = await menu.getByRole("link").allInnerTexts();
  expect(itens.map((t) => t.split("\n")[0].trim())).toEqual([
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
  await expect(menu.getByRole("link", { name: "Agenda" })).toHaveAttribute("aria-current", "page");
  await expect(menu).toContainText("PAINEL");
  await expect(menu).toContainText("Dono");
});

test("A76: no celular a barra só aparece em /painel/menu, aberta pelo link Menu do topo (390px)", async ({ page }) => {
  await entrarEmTamanho(page, CELULAR);
  await esperarPainel(page, "/painel");
  const menu = page.getByRole("navigation", { name: "Painel" });
  await expect(menu).toBeHidden();
  await page.getByRole("link", { name: "Painel, abrir o menu" }).click();
  await expect(page).toHaveURL(/\/painel\/menu$/);
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("heading", { name: "Menu" })).toBeVisible();
  await menu.getByRole("link", { name: "Cadastros" }).click();
  await expect(page).toHaveURL(/\/painel\/cadastros$/);
  await expect(menu).toBeHidden();
});

test("A86, A302: o admin vê a agenda do dia com os números, abre uma reserva, confere o menu e cria um serviço que não soma com outro", async ({
  page,
  request,
}) => {
  await entrarEmTamanho(page, DESKTOP);
  await esperarPainel(page, "/painel");
  const numeros = page.getByRole("list", { name: "Números do dia" });
  await expect(numeros).toBeVisible();
  for (const rotulo of ["atendimentos hoje", "pagos", "horários livres", "devolução pendente"])
    await expect(numeros.getByText(rotulo, { exact: true })).toBeVisible();
  // no computador os botões por profissional ficam escondidos (F01 não os mostra); no celular valem (E01)
  await expect(page.locator('[role="group"][aria-label="Profissional"] button[aria-pressed="true"]')).toHaveText("Todos");

  // a reserva aberta: o teste cria a sua própria reserva (reserva manual) num horário livre da API e abre o cartão dela;
  // sem cartão o teste falha, em vez de pular
  const horario = await horarioLivre(request, { aPartirDeDias: 5, ultimo: true });
  const servicos: { id: string; nome: string }[] = await (await request.get(`${API_URL}/servicos`)).json();
  const servico = servicos.find((s) => s.id === horario.servicoId);
  await page.goto("/painel/reserva-manual");
  const formulario = page.getByRole("main");
  await formulario.getByRole("checkbox", { name: servico?.nome ?? "" }).check();
  const barbeiro = formulario.getByLabel("Profissional");
  if ((await barbeiro.count()) > 0) await barbeiro.selectOption(horario.barbeiroId);
  await formulario.getByText("Outro dia ou horário").click();
  await formulario.getByLabel("Dia").fill(horario.dia);
  await formulario.getByLabel("Horário", { exact: true }).fill(horario.hora);
  await formulario.getByLabel("Nome (opcional)").fill(`Reserva A86 ${Date.now()}`);
  await page.getByRole("button", { name: "Fechar horário" }).click();
  await expect(page).toHaveURL(new RegExp(`/painel\\?data=${horario.dia}`));
  const cartoes = page.locator("button.grade-cartao");
  await expect(cartoes.first()).toBeVisible();
  await cartoes.first().click();
  const reserva = page.getByRole("complementary", { name: "Reserva" });
  await expect(reserva).toBeVisible();
  await expect(
    reserva
      .getByRole("button", { name: "Não compareceu" })
      .or(reserva.getByRole("button", { name: "Fechar" }))
      .first(),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(reserva).toHaveCount(0);

  // serviço novo que não soma com outro
  const nome = `Serviço E2E 25D ${Date.now()}`;
  await page.goto("/painel/cadastros");
  // a tabela vem da API depois da hidratação
  await expect(page.getByRole("table", { name: /Serviços/ })).toBeVisible();
  // no computador o painel "Novo serviço" já está aberto ao lado da tabela; no celular abre pelo botão
  const novo = page.getByRole("button", { name: "Novo serviço" });
  if (await novo.isVisible()) await novo.click();
  await page.getByLabel("Nome").fill(nome);
  await page.getByLabel("Preço (R$)").fill("35");
  await page.getByLabel("Duração").selectOption("60");
  const cabelo = page.getByRole("checkbox", { name: "Cabelo" });
  await expect(cabelo).not.toBeChecked(); // A298: nenhuma categoria vem marcada
  // A302: clique de mouse logo depois de digitar o preço; a ajuda do campo não pode sumir e mexer o formulário
  await page.getByLabel("Preço (R$)").focus();
  await cabelo.click();
  await expect(cabelo).toBeChecked();
  const soma = page.getByRole("switch", { name: /Pode somar com outro serviço/ });
  await expect(soma).not.toBeChecked(); // A300: nasce desligada
  await soma.focus();
  await page.keyboard.press("Space");
  await expect(soma).toBeChecked();
  await page.keyboard.press("Space");
  await expect(soma).not.toBeChecked();
  await expect(page.getByLabel("Regra de sentido")).toHaveValue(""); // A301: sem regra padrão
  await page.getByLabel("Regra de sentido").selectOption("NENHUM");
  await page.getByRole("button", { name: "Salvar serviço" }).click();
  const linha = page.getByRole("row").filter({ hasText: nome });
  await expect(linha).toBeVisible();
  await expect(linha).toContainText("1 hora");
  await expect(linha).toContainText("R$ 35");
  await expect(linha.getByRole("cell").nth(2)).toHaveText("não");
  await expect(linha.getByRole("cell").nth(3)).toHaveText("sim");

  // não deixa o serviço de teste no cardápio: desativa (nenhum serviço é apagado)
  await page.getByRole("button", { name: `Editar ${nome}` }).click();
  const ativo = page.getByRole("switch", { name: /^Ativo/ });
  await expect(ativo).toBeChecked();
  await ativo.focus();
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: "Salvar serviço" }).click();
  await expect(page.getByRole("row").filter({ hasText: nome }).getByRole("cell").nth(3)).toHaveText("não");
});
