import { gzipSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ALT_DA_FACHADA_ILUSTRADA } from "../src/componentes/FachadaIlustrada";

// Fatia 23B (D232): a fachada desenhada em "Onde estamos" e o divisor, a 360 e 1280 px. Poste, cadeira, kit, cantos e a
// faixa do poste saíram na Fatia 25A (D234); A11, A14, A15 e A16 passaram para a Fatia 25 (e2e/design-final-25a.spec.ts).
const CELULAR = { width: 360, height: 800 };
const DESKTOP = { width: 1280, height: 800 };
async function homePronta(page: Page) {
  await page.goto("/");
  await page.locator("#servicos .lista-servicos svg.icone-desenho").first().waitFor({ timeout: 90_000 });
  await page.waitForLoadState("networkidle");
}

/** Rola a página inteira devagar, para o content-visibility desenhar tudo. */
async function rolarTudo(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 400) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 30));
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await page.waitForTimeout(300);
}

const semViolacao = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(["wcag22aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
};

for (const tamanho of [CELULAR, DESKTOP]) {
  test(`A12: a fachada desenhada ocupa a caixa de Onde estamos, em 4:3, com o alt descritivo (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    const desenho = page.locator("#onde-estamos").getByRole("img", { name: ALT_DA_FACHADA_ILUSTRADA });
    await desenho.scrollIntoViewIfNeeded();
    await expect(desenho).toBeVisible();
    const medida = await desenho.evaluate((el) => {
      const d = el.getBoundingClientRect();
      const figura = el.closest("figure")!.getBoundingClientRect();
      // a trilha da grade onde a figura mora (no celular, uma só; no computador, a coluna larga de 1.6fr)
      const grade = el.closest("figure")!.parentElement!;
      const trilhas = getComputedStyle(grade).gridTemplateColumns.split(" ").map(parseFloat).filter(Number.isFinite);
      const coluna = trilhas.length ? Math.max(...trilhas) : grade.getBoundingClientRect().width;
      return { d: [d.width, d.height], figura: figura.width, coluna };
    });
    expect(Math.abs(medida.d[0] / medida.d[1] - 4 / 3)).toBeLessThan(0.02);
    // Fatia 25B: o desenho fica num quadro com 24 px de respiro de cada lado e largura máxima de 22 rem (352 px)
    expect(Math.abs(medida.d[0] - Math.min(medida.figura - 48, 352))).toBeLessThan(1.5);
    // a figura ocupa a largura da sua coluna, sem faixa vazia ao lado
    expect(medida.figura).toBeGreaterThan(medida.coluna * 0.98);
    await expect(page.locator("#onde-estamos img")).toHaveCount(0);
  });
}

test("A13: cada desenho tem até 3 KB (a fachada até 6 KB), os svg da home comprimidos cabem em 6 KB e nenhuma imagem nova é pedida", async ({
  page,
}) => {
  const imagens: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "image") imagens.push(decodeURIComponent(r.url()));
  });
  await page.setViewportSize(DESKTOP);
  await homePronta(page);
  await rolarTudo(page);
  const svgs = await page.$$eval("main svg", (lista) =>
    lista.map((s) => ({ fachada: s.classList.contains("fachada-ilustrada"), html: s.outerHTML })),
  );
  expect(svgs.filter((s) => s.fachada)).toHaveLength(1);
  for (const s of svgs) expect(Buffer.byteLength(s.html)).toBeLessThanOrEqual((s.fachada ? 6 : 3) * 1024);
  expect(gzipSync(svgs.map((s) => s.html).join(""), { level: 9 }).length).toBeLessThanOrEqual(6 * 1024);
  expect(
    imagens.filter(
      (u) => /\/assets\//.test(u) && !/(fachada-frente|fachada-rua-313|eduardo-|trajetoria\/|premios\/|logo-)/.test(u),
    ),
  ).toEqual([]);
  // a foto da rua aparece só em "O salão" (Fatia 25B), nunca em "Onde estamos"
  expect(imagens.filter((u) => /fachada-rua/.test(u)).length).toBeLessThanOrEqual(1);
});

for (const tamanho of [CELULAR, DESKTOP]) {
  test(`A17: axe WCAG 2.2 AA sem violação na home com a fachada desenhada e o divisor (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    await rolarTudo(page);
    await semViolacao(page);
  });
}
