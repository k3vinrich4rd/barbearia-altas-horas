import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import { API_URL, entrarComoAdmin } from "./apoio";

// Fatia 25D-2 (D-25D-9 a D-25D-14): fechar horário somado, pendências, férias, equipe e convite do design final contra a API real,
// com o usuário admin de teste que os outros E2E do painel já usam (apoio.ts; nenhuma senha real).
const CELULAR = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const TAMANHOS = [CELULAR, DESKTOP];
const TEMAS = [
  { nome: "escuro", tema: "escuro", contraste: undefined },
  { nome: "claro", tema: "claro", contraste: undefined },
  { nome: "alto contraste", tema: "escuro", contraste: "alto" },
] as const;
const ROTAS = ["/painel/pendencias", "/painel/reserva-manual", "/painel/folgas", "/painel/equipe"];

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

for (const tamanho of TAMANHOS)
  for (const rota of ROTAS)
    test(`A95: CLS de ${rota} abaixo de 0,01 (${tamanho.width}px)`, async ({ page }, testInfo) => {
      await entrarEmTamanho(page, tamanho);
      await medirCls(page);
      await esperarPainel(page, rota);
      await conferirCls(page, testInfo, `${rota}-${tamanho.width}`);
    });

for (const tamanho of TAMANHOS)
  test(`A95: axe wcag22aa sem violações em pendências, reserva manual, folgas e equipe nos três temas (${tamanho.width}px)`, async ({
    page,
  }) => {
    await entrarEmTamanho(page, tamanho);
    for (const rota of ROTAS) {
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

interface Soma {
  servicos: { id: string; nome: string }[];
  barbeiroId: string;
  dia: string;
  hora: string;
}

/** Dois serviços que somam e o primeiro dia (a partir do 6º dia, longe dos outros testes) com 2 horas seguidas livres, escolhidos pela própria API. */
async function horarioDeDuasHoras(request: APIRequestContext): Promise<Soma> {
  const catalogo: { id: string; nome: string; somaComOutro?: boolean }[] = await (
    await request.get(`${API_URL}/servicos`)
  ).json();
  const servicos = catalogo.filter((s) => s.somaComOutro !== false).slice(0, 2);
  expect(servicos, "o catálogo precisa de dois serviços que somam").toHaveLength(2);
  const ids = servicos.map((s) => s.id).join(",");
  for (let n = 6; n <= 28; n++) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + n);
    const dia = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
    const r = await request.get(`${API_URL}/disponibilidade`, { params: { servicoIds: ids, data: dia } });
    if (!r.ok()) continue;
    const corpo = await r.json();
    const barbeiro = corpo.barbeiros.find((b: { horarios: string[] }) => b.horarios.length > 0);
    if (!barbeiro) continue;
    const inicio: string = barbeiro.horarios[barbeiro.horarios.length - 1];
    return { servicos, barbeiroId: barbeiro.barbeiroId, dia, hora: inicio.slice(11, 16) };
  }
  throw new Error("a API não tem 2 horas seguidas livres nos próximos 28 dias");
}

test("A96: o admin fecha um horário de 2 horas com dois serviços pela tela (a grade mostra a 2ª hora como Ocupado) e abre a Equipe", async ({
  page,
  request,
}) => {
  const soma = await horarioDeDuasHoras(request);
  await entrarEmTamanho(page, DESKTOP);
  await esperarPainel(page, "/painel/reserva-manual");
  const formulario = page.getByRole("main");
  await formulario.getByRole("checkbox", { name: soma.servicos[0].nome }).check();
  await formulario.getByRole("button", { name: "+ Adicionar outro serviço" }).click();
  await formulario.getByRole("checkbox", { name: soma.servicos[1].nome }).check();
  const barbeiro = formulario.getByLabel("Profissional");
  if ((await barbeiro.count()) > 0) await barbeiro.selectOption(soma.barbeiroId);
  await formulario.getByText("Outro dia ou horário").click();
  await formulario.getByLabel("Dia").fill(soma.dia);
  await formulario.getByLabel("Horário", { exact: true }).fill(soma.hora);
  await expect(formulario.locator(".reserva-rodape-horas")).toHaveText("2 h");
  const nome = `Soma E2E ${Date.now()}`;
  await formulario.getByLabel("Nome do cliente (opcional)").fill(nome);
  await page.getByRole("button", { name: "Fechar horário" }).click();
  await expect(page).toHaveURL(new RegExp(`/painel\\?data=${soma.dia}`));

  // a reserva ocupa duas horas: a primeira é o cartão do cliente, a segunda diz "Ocupado" com "2ª hora"
  await expect(page.locator("button.grade-cartao").filter({ hasText: nome })).toBeVisible();
  const segunda = page.locator("td[data-estado='continuacao']").filter({ hasText: `Ocupado · ${nome}` });
  await expect(segunda).toBeVisible();
  await expect(segunda).toContainText("2ª hora");

  // a Equipe tem página própria, a partir de Cadastros (como no desenho F06)
  await page.goto("/painel/cadastros");
  await page.getByRole("link", { name: "Equipe: acessos e convites" }).click();
  await expect(page).toHaveURL(/\/painel\/equipe$/);
  await expect(page.getByRole("heading", { name: "Equipe", level: 1 })).toBeVisible();
  await expect(page.getByRole("list", { name: "Equipe" })).toBeVisible();
  await expect(
    page.getByText("Quando a sua agenda estiver completa, a equipe atende. Você acompanha todos os horários."),
  ).toBeVisible();
});
