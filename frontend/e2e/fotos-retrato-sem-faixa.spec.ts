import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { FOTO_SEM_DATA } from "../src/conteudo/historia";

// Fatia 22 (D231): a caixa segue a proporção da foto, a 360 e a 1280, sem faixa dos lados.
const CELULAR = { width: 360, height: 800 };
const DESKTOP = { width: 1280, height: 800 };
const ALT_RUA = "Prédio da barbearia visto da rua, com o número 313 na parede.";

type Caixa = { x: number; y: number; width: number; height: number };
const cruza = (a: Caixa, b: Caixa) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function carregada(foto: Locator) {
  await expect.poll(() => foto.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
}

/** A foto preenche a caixa: a img e a figure têm a mesma largura (sem faixa lateral) e a mesma proporção do arquivo. */
async function preencheACaixa(foto: Locator, nome: string) {
  await carregada(foto);
  const medido = await foto.evaluate((el: HTMLImageElement) => {
    const img = el.getBoundingClientRect();
    const caixa = (el.closest("figure") ?? el.parentElement)!.getBoundingClientRect();
    return {
      natural: el.naturalWidth / el.naturalHeight,
      img: { w: img.width, h: img.height },
      caixa: { w: caixa.width, h: caixa.height },
      ajuste: getComputedStyle(el).objectFit,
      filtro: getComputedStyle(el).filter,
    };
  });
  expect(medido.ajuste, nome).not.toBe("cover");
  expect(medido.filtro, nome).toBe("none");
  expect(Math.abs(medido.img.w - medido.caixa.w), `${nome}: faixa na largura`).toBeLessThan(1.5);
  expect(Math.abs(medido.img.w / medido.img.h - medido.natural), `${nome}: proporção da img`).toBeLessThan(0.01);
  expect(Math.abs(medido.caixa.w / medido.caixa.h - medido.natural), `${nome}: proporção da caixa`).toBeLessThan(0.02);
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
      const foto = page.locator("#quem-somos").getByRole("img", { name: FOTO_SEM_DATA.alt });
      await foto.scrollIntoViewIfNeeded();
      await expect(foto).toBeVisible();
      expect(await foto.evaluate((el: HTMLImageElement) => el.naturalWidth / el.naturalHeight)).toBeCloseTo(0.8, 2);
      await preencheACaixa(foto, "eduardo na moto");
    });

    test(`A2: a fachada da rua preenche a caixa, com 450×740, sem faixa (${tamanho.width}px)`, async ({ page }) => {
      const foto = page.locator("#onde-estamos").getByRole("img", { name: ALT_RUA });
      await foto.scrollIntoViewIfNeeded();
      await expect(foto).toBeVisible();
      await carregada(foto);
      expect(await foto.getAttribute("width")).toBe("450");
      expect(await foto.getAttribute("height")).toBe("740");
      expect(await foto.evaluate((el: HTMLImageElement) => el.naturalWidth / el.naturalHeight)).toBeCloseTo(
        450 / 740,
        2,
      );
      await preencheACaixa(foto, "fachada da rua");
    });

    test(`A3: a barra Agendar horário não cobre as duas fotos e o axe fica em 0 (${tamanho.width}px)`, async ({
      page,
    }) => {
      const eduardo = page.locator("#quem-somos").getByRole("img", { name: FOTO_SEM_DATA.alt });
      const rua = page.locator("#onde-estamos").getByRole("img", { name: ALT_RUA });
      await barraNaoCobre(page, eduardo, "eduardo na moto");
      await barraNaoCobre(page, rua, "fachada da rua");
      const r = await new AxeBuilder({ page }).withTags(["wcag22aa"]).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    });
  });
}
