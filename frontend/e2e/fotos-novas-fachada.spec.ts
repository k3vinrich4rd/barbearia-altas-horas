import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

// Fatia 21 (D229): fotos novas da fachada no herói e em "Onde estamos", a 360 e 1280 px.
const CELULAR = { width: 360, height: 800 };
const DESKTOP = { width: 1280, height: 800 };
const ALT_FACHADA =
  "Fachada da Barbearia Altas Horas, no número 313 da Rua São Judas Tadeu, com o logo nas portas de vidro.";
const ALT_RUA = "Prédio da barbearia visto da rua, com o número 313 na parede.";

type Caixa = { x: number; y: number; width: number; height: number };
const cruza = (a: Caixa, b: Caixa) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function carregada(foto: Locator) {
  await expect.poll(() => foto.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
}

/** A foto aparece inteira: a caixa desenhada tem a mesma proporção do arquivo (nada recortado, nada esticado). */
async function semRecorte(foto: Locator, nome: string) {
  const { natural, caixa, ajuste } = await foto.evaluate((el: HTMLImageElement) => ({
    natural: el.naturalWidth / el.naturalHeight,
    caixa: el.getBoundingClientRect().width / el.getBoundingClientRect().height,
    ajuste: getComputedStyle(el).objectFit,
  }));
  expect(ajuste, nome).not.toBe("cover");
  expect(Math.abs(natural - caixa), nome).toBeLessThan(0.01);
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

    test(`A1: o herói mostra a fachada de perto inteira, em 4:5 (${tamanho.width}px)`, async ({ page }) => {
      const foto = page.locator("#inicio").getByRole("img", { name: ALT_FACHADA });
      await expect(foto).toBeVisible();
      await carregada(foto);
      expect(await foto.evaluate((el: HTMLImageElement) => el.naturalWidth / el.naturalHeight)).toBeCloseTo(0.8, 2);
      await semRecorte(foto, "fachada");
    });

    test(`A3: Onde estamos mostra o prédio visto da rua inteiro, em 3:4 (${tamanho.width}px)`, async ({ page }) => {
      const foto = page.locator("#onde-estamos").getByRole("img", { name: ALT_RUA });
      await foto.scrollIntoViewIfNeeded();
      await expect(foto).toBeVisible();
      await carregada(foto);
      expect(await foto.evaluate((el: HTMLImageElement) => el.naturalWidth / el.naturalHeight)).toBeCloseTo(0.75, 2);
      await semRecorte(foto, "rua");
    });

    test(`A5: a fachada aparece sem filtro nem desfoque (${tamanho.width}px)`, async ({ page }) => {
      const foto = page.locator("#inicio").getByRole("img", { name: ALT_FACHADA });
      expect(await foto.evaluate((el) => getComputedStyle(el).filter)).toBe("none");
    });

    test(`A6: a barra Agendar horário não cobre a base das fotos novas (bounding box, ${tamanho.width}px)`, async ({
      page,
    }) => {
      await barraNaoCobre(page, page.locator("#inicio").getByRole("img", { name: ALT_FACHADA }), "fachada");
      await barraNaoCobre(page, page.locator("#onde-estamos").getByRole("img", { name: ALT_RUA }), "rua");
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

// A7: a 360 px a primeira dobra mostra o título e o topo da foto; o LCP pode ser o <h1> (texto) ou a fachada.
// Se for imagem, tem de ser a fachada. A foto do herói, a imagem que o celular baixa primeiro, pesa até 200 KB.
test("A7: no celular a foto do herói pesa até 200 KB, o LCP de imagem é a fachada e os dois alts vêm no HTML do servidor", async ({
  page,
  request,
}) => {
  const html = await (await request.get("/")).text();
  expect(html).toContain(`alt="${ALT_FACHADA}"`);
  expect(html).toContain(`alt="${ALT_RUA}"`);
  await page.setViewportSize(CELULAR);
  await page.addInitScript(() => {
    const w = window as unknown as { __lcp: string };
    new PerformanceObserver((lista) => {
      const ultimo = lista.getEntries().at(-1) as unknown as { url?: string; element?: Element };
      w.__lcp = ultimo.url || "";
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const lcp = await page.evaluate(() => (window as unknown as { __lcp: string }).__lcp);
  if (lcp) expect(lcp).toContain("fachada-frente.webp");
  const foto = page.locator("#inicio").getByRole("img", { name: ALT_FACHADA });
  await carregada(foto);
  const bytes = await foto.evaluate((el: HTMLImageElement) => {
    const r = performance.getEntriesByName(el.currentSrc)[0] as PerformanceResourceTiming | undefined;
    return r ? r.encodedBodySize || r.decodedBodySize : -1;
  });
  expect(bytes).toBeGreaterThan(0);
  expect(bytes).toBeLessThanOrEqual(200 * 1024);
});
