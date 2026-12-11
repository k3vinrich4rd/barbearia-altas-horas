import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

// Fatia 22 (D231): a caixa segue a proporção da foto, a 360 e a 1280, sem faixa dos lados.
const CELULAR = { width: 360, height: 800 };
const DESKTOP = { width: 1280, height: 800 };
const ALT_RUA = "Prédio da barbearia visto da rua, com o número 313 na parede.";
// Fatia 23 (A12): em "Onde estamos" a foto da rua virou a fachada desenhada, que preenche a caixa.
const ALT_DESENHO =
  "Desenho em linhas da fachada da Barbearia Altas Horas: duas portas de vidro com o logo de 1997, o número 313 na parede e a grade acima das portas.";

type Caixa = { x: number; y: number; width: number; height: number };
const cruza = (a: Caixa, b: Caixa) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function carregada(foto: Locator) {
  await expect.poll(() => foto.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
}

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

    test(`A1: a foto do Eduardo na moto preenche a caixa, na proporção do arquivo (${tamanho.width}px)`, async ({
      page,
    }) => {
      // Fatia 25B: a foto de "Quem somos" é o retrato quadrado do Eduardo (a da moto saiu da home)
      const foto = page.locator("#quem-somos figure.retrato-eduardo img");
      await foto.scrollIntoViewIfNeeded();
      await expect(foto).toBeVisible();
      await carregada(foto);
      expect(await foto.evaluate((el: HTMLImageElement) => el.naturalWidth / el.naturalHeight)).toBeCloseTo(1, 2);
      // Fatia 25 (A59): o arquivo é quadrado, mas a caixa mostra 4:5 por recorte CSS (largura/altura ~0,8)
      const medido = await foto.evaluate((el: HTMLImageElement) => {
        const r = el.getBoundingClientRect();
        const caixa = el.closest("figure")!.getBoundingClientRect();
        return { w: r.width, h: r.height, caixaW: caixa.width, ajuste: getComputedStyle(el).objectFit };
      });
      expect(medido.ajuste).toBe("cover");
      expect(Math.abs(medido.w / medido.h - 0.8), "proporção do retrato 4:5").toBeLessThan(0.01);
      expect(Math.abs(medido.w - medido.caixaW), "sem faixa lateral").toBeLessThan(1.5);
    });

    test(`A2: a fachada desenhada preenche a caixa de Onde estamos, no lugar da foto da rua (Fatia 23, A12; ${tamanho.width}px)`, async ({
      page,
    }) => {
      const desenho = page.locator("#onde-estamos").getByRole("img", { name: ALT_DESENHO });
      await desenho.scrollIntoViewIfNeeded();
      await expect(desenho).toBeVisible();
      await expect(page.locator("#onde-estamos").getByRole("img", { name: ALT_RUA })).toHaveCount(0);
      const medido = await desenho.evaluate((el) => {
        const d = el.getBoundingClientRect();
        const caixa = el.closest("figure")!.getBoundingClientRect();
        return { d: { w: d.width, h: d.height }, caixa: { w: caixa.width, h: caixa.height } };
      });
      // Fatia 25B: o desenho fica num quadro com 24 px de respiro de cada lado e largura máxima de 22 rem (352 px)
      expect(Math.abs(medido.d.w - Math.min(medido.caixa.w - 48, 352)), "largura no quadro").toBeLessThan(1.5);
      expect(Math.abs(medido.d.w / medido.d.h - 4 / 3), "proporção").toBeLessThan(0.02);
    });

    test(`A3: a barra Agendar horário não cobre as duas fotos e o axe fica em 0 (${tamanho.width}px)`, async ({
      page,
    }) => {
      const eduardo = page.locator("#quem-somos figure.retrato-eduardo img");
      const rua = page.locator("#onde-estamos").getByRole("img", { name: ALT_DESENHO });
      await barraNaoCobre(page, eduardo, "retrato do eduardo");
      await barraNaoCobre(page, rua, "fachada desenhada");
      const r = await new AxeBuilder({ page }).withTags(["wcag22aa"]).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    });
  });
}
