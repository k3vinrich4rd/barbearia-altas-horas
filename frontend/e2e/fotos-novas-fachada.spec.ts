import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

// Fatia 21 (D230): fotos novas da fachada no herói e em "Onde estamos", a 360 e 1280 px.
const CELULAR = { width: 360, height: 800 };
const DESKTOP = { width: 1280, height: 800 };
const ALT_FACHADA =
  "Fachada da Barbearia Altas Horas, no número 313 da Rua São Judas Tadeu, com o logo nas portas de vidro.";
const ALT_RUA = "Prédio da barbearia visto da rua, com o número 313 na parede.";
// Fatia 23 (A12): em "Onde estamos" a foto da rua virou a fachada desenhada.
const ALT_DESENHO =
  "Desenho em linhas da fachada da Barbearia Altas Horas: duas portas de vidro com o logo de 1997, o número 313 na parede e a grade acima das portas.";

type Caixa = { x: number; y: number; width: number; height: number };
const cruza = (a: Caixa, b: Caixa) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function carregada(foto: Locator) {
  await expect.poll(() => foto.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
}

/**
 * Fatia 25B (D237, A12): o PDF pede a foto do herói horizontal. O arquivo segue em 4:5 (sem ampliar, sem desfoque) e a caixa
 * é um recorte 3:2 dele (aspect-ratio e object-fit), sem esticar: a imagem é recortada, nunca deformada.
 */
async function recorteHorizontal(foto: Locator, nome: string) {
  const { natural, caixa, ajuste } = await foto.evaluate((el: HTMLImageElement) => ({
    natural: el.naturalWidth / el.naturalHeight,
    caixa: el.getBoundingClientRect().width / el.getBoundingClientRect().height,
    ajuste: getComputedStyle(el).objectFit,
  }));
  expect(ajuste, nome).toBe("cover");
  expect(natural, nome).toBeCloseTo(0.8, 2);
  expect(caixa, nome).toBeCloseTo(1.5, 1);
}

/** A6: com a foto rolada até a base, a barra fixa está escondida ou fica inteira abaixo da foto. */
async function barraNaoCobre(page: Page, foto: Locator, nome: string) {
  await foto.evaluate((el) => el.scrollIntoView({ block: "end", inline: "nearest" }));
  await page.waitForTimeout(400);
  const a = await foto.boundingBox();
  expect(a, nome).not.toBeNull();
  const barra = page.locator(".barra-agendar");
  if ((await barra.count()) === 0 || !(await barra.isVisible())) return;
  const visivel = await barra.evaluate((el) => el.getAttribute("data-escondida") !== "true");
  if (!visivel) return;
  const b = (await barra.boundingBox())!;
  expect(cruza(a!, b), `${nome} não pode ficar atrás da barra`).toBe(false);
  expect(a!.y + a!.height, nome).toBeLessThanOrEqual(b.y + 1);
}

for (const tamanho of [CELULAR, DESKTOP]) {
  test.describe(`a ${tamanho.width}px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(tamanho);
      await page.goto("/");
      await page.waitForLoadState("networkidle");
    });

    test(`A1: o herói mostra a fachada de perto em recorte horizontal 3:2 do arquivo 4:5 (${tamanho.width}px)`, async ({
      page,
    }) => {
      const foto = page.locator("#inicio").getByRole("img", { name: ALT_FACHADA });
      await expect(foto).toBeVisible();
      await carregada(foto);
      await recorteHorizontal(foto, "fachada");
    });

    test(`A3: Onde estamos mostra a fachada desenhada inteira, no lugar da foto da rua (Fatia 23, A12; ${tamanho.width}px)`, async ({
      page,
    }) => {
      const desenho = page.locator("#onde-estamos").getByRole("img", { name: ALT_DESENHO });
      await desenho.scrollIntoViewIfNeeded();
      await expect(desenho).toBeVisible();
      await expect(page.locator("#onde-estamos").getByRole("img", { name: ALT_RUA })).toHaveCount(0);
      const caixa = (await desenho.boundingBox())!;
      expect(caixa.width / caixa.height).toBeCloseTo(4 / 3, 1);
    });

    test(`A5: a fachada aparece sem filtro nem desfoque (${tamanho.width}px)`, async ({ page }) => {
      const foto = page.locator("#inicio").getByRole("img", { name: ALT_FACHADA });
      expect(await foto.evaluate((el) => getComputedStyle(el).filter)).toBe("none");
    });

    test(`A6: a barra Agendar horário não cobre a base das fotos novas (bounding box, ${tamanho.width}px)`, async ({
      page,
    }) => {
      await barraNaoCobre(page, page.locator("#inicio").getByRole("img", { name: ALT_FACHADA }), "fachada");
      await barraNaoCobre(
        page,
        page.locator("#onde-estamos").getByRole("img", { name: ALT_DESENHO }),
        "fachada desenhada",
      );
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(400);
      const barra = page.locator(".barra-agendar");
      if (tamanho.width < 960) await expect(barra).toBeVisible();
      else expect((await barra.count()) === 0 || !(await barra.isVisible())).toBe(true);
    });

    test(`A6: axe WCAG 2.2 AA sem violação na home com as fotos novas (${tamanho.width}px)`, async ({ page }) => {
      await page.locator("#onde-estamos").scrollIntoViewIfNeeded();
      const r = await new AxeBuilder({ page }).withTags(["wcag22aa"]).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    });
  });
}

// A7: a 360 px o LCP é o título; a foto do herói não tem preload (nem link rel=preload, nem fetchpriority=high).
// A foto pesa até 200 KB e os dois textos alternativos (o alt da foto e o da fachada desenhada, Fatia 23) vêm no HTML.
test("A7: no celular a foto do herói não tem preload, pesa até 200 KB e os dois alts vêm no HTML do servidor", async ({
  page,
  request,
}) => {
  const html = await (await request.get("/")).text();
  expect(html).toContain(`alt="${ALT_FACHADA}"`);
  expect(html).toContain(`aria-label="${ALT_DESENHO}"`);
  // a foto da rua saiu de "Onde estamos" (Fatia 23); desde a 25B aparece 1× só, em "O salão"
  expect(html.split(`alt="${ALT_RUA}"`).length - 1).toBe(1);
  expect(html).not.toMatch(/rel=["']preload["'][^>]*fachada-frente/);
  expect(html).not.toMatch(/fachada-frente[^>]*rel=["']preload["']/);
  await page.setViewportSize(CELULAR);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const foto = page.locator("#inicio").getByRole("img", { name: ALT_FACHADA });
  await carregada(foto);
  await expect(foto).not.toHaveAttribute("fetchpriority", "high");
  const bytes = await foto.evaluate((el: HTMLImageElement) => {
    const r = performance.getEntriesByName(el.currentSrc)[0] as PerformanceResourceTiming | undefined;
    return r ? r.encodedBodySize || r.decodedBodySize : -1;
  });
  expect(bytes).toBeGreaterThan(0);
  expect(bytes).toBeLessThanOrEqual(200 * 1024);
});
