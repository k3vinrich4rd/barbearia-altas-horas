import { gzipSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Fatia 23A (D232): desenhos de barbearia e de agenda, a 360 e 1280 px, nos três temas.
const CELULAR = { width: 360, height: 800 };
const DESKTOP = { width: 1280, height: 800 };
const TEMAS = [
  { nome: "escuro", tema: "escuro", contraste: undefined },
  { nome: "claro", tema: "claro", contraste: undefined },
  { nome: "alto contraste", tema: "escuro", contraste: "alto" },
] as const;

async function aplicarTema(page: Page, t: (typeof TEMAS)[number]) {
  await page.evaluate(({ tema, contraste }) => {
    const html = document.documentElement;
    html.dataset.theme = tema;
    if (contraste) html.dataset.contraste = contraste;
    else delete html.dataset.contraste;
  }, t);
}

async function homePronta(page: Page) {
  await page.goto("/");
  await page.locator("#servicos .lista-servicos svg.icone-desenho").first().waitFor({ timeout: 90_000 });
  await page.waitForLoadState("networkidle");
}

async function agendarPronto(page: Page) {
  await page.goto("/agendar");
  await page.locator("label.opcao svg.icone-desenho").first().waitFor({ timeout: 90_000 });
}

/** Contraste de cada desenho contra o primeiro fundo opaco atrás dele (WCAG 1.4.11: 3:1). */
async function contrastes(page: Page, seletor: string) {
  return page.evaluate((sel) => {
    const rgb = (s: string) => (s.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const f = (c: number) => {
        const v = c / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const fundo = (el: Element | null): number[] => {
      for (let e = el; e; e = e.parentElement) {
        const c = rgb(getComputedStyle(e).backgroundColor);
        if (c.length >= 3 && (c.length < 4 || c[3] > 0.99)) return c.slice(0, 3);
      }
      return rgb(getComputedStyle(document.body).backgroundColor).slice(0, 3);
    };
    return Array.from(document.querySelectorAll<SVGElement>(sel)).map((svg) => {
      const [a, b] = [lum(rgb(getComputedStyle(svg).color)), lum(fundo(svg.parentElement))].sort((x, y) => y - x);
      return { icone: svg.getAttribute("data-icone"), razao: (a + 0.05) / (b + 0.05) };
    });
  }, seletor);
}

const semViolacao = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(["wcag22aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
};

test("A3: os <svg> da home, somados e comprimidos (gzip), cabem em 1,5 KB, e cada um tem até 3 KB", async ({
  page,
}) => {
  await page.setViewportSize(CELULAR);
  await homePronta(page);
  // só os ícones da 23A; a fachada e os ornamentos da 23B têm orçamento próprio (Fatia 23, A13)
  const svgs = await page.$$eval("main svg.icone", (lista) => lista.map((s) => s.outerHTML));
  expect(svgs.length).toBeGreaterThanOrEqual(11); // 6 serviços, 3 jeitos, pino e relógio
  for (const s of svgs) expect(Buffer.byteLength(s)).toBeLessThanOrEqual(3 * 1024);
  expect(gzipSync(svgs.join(""), { level: 9 }).length).toBeLessThanOrEqual(1536);
});

test("A2: na página real, os desenhos ficam fora da árvore de acessibilidade e não recebem foco", async ({ page }) => {
  await page.setViewportSize(CELULAR);
  await homePronta(page);
  const ruins = await page.$$eval("svg.icone", (lista) =>
    lista
      .filter(
        (s) =>
          s.getAttribute("aria-hidden") !== "true" ||
          s.getAttribute("focusable") !== "false" ||
          s.querySelector("title, desc") !== null ||
          s.hasAttribute("role"),
      )
      .map((s) => s.outerHTML.slice(0, 80)),
  );
  expect(ruins).toEqual([]);
  await expect(page.getByRole("heading", { name: "Horário de funcionamento" })).toBeVisible();
});

for (const t of TEMAS) {
  test(`A5: na home e no /agendar, todo desenho passa de 3:1 contra o fundo (tema ${t.nome})`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await homePronta(page);
    await aplicarTema(page, t);
    const home = await contrastes(page, "main svg.icone-desenho");
    expect(home.length).toBeGreaterThanOrEqual(11);
    for (const c of home) expect(c.razao, `${c.icone} (${t.nome})`).toBeGreaterThanOrEqual(3);

    await agendarPronto(page);
    await aplicarTema(page, t);
    const agenda = await contrastes(page, "main svg.icone");
    expect(agenda.length).toBeGreaterThanOrEqual(7); // 6 serviços e a tesoura do sobretítulo
    for (const c of agenda) expect(c.razao, `${c.icone} (${t.nome})`).toBeGreaterThanOrEqual(3);
  });

  test(`A6: no cartão de serviço marcado, o desenho continua visível, a 3:1 ou mais (tema ${t.nome})`, async ({
    page,
  }) => {
    await page.setViewportSize(CELULAR);
    await agendarPronto(page);
    await aplicarTema(page, t);
    const cartao = page.locator("label.opcao").filter({ has: page.locator('svg[data-icone="navalha"]') });
    await cartao.locator("input").check({ force: true });
    await expect(cartao.locator("input")).toBeChecked();
    const [c] = await contrastes(page, "label.opcao:has(input:checked) svg.icone-desenho");
    expect(c.icone).toBe("navalha");
    expect(c.razao).toBeGreaterThanOrEqual(3);
  });
}

for (const tamanho of [CELULAR, DESKTOP]) {
  test(`A7: sem rolagem horizontal, desenho de 32 px que não cobre texto, na home e no /agendar (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    for (const ir of [homePronta, agendarPronto]) {
      await ir(page);
      const medida = await page.evaluate(() => {
        const cruza = (a: DOMRect, b: DOMRect) =>
          a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
        const problemas: string[] = [];
        const desenhos = Array.from(document.querySelectorAll<SVGElement>("main svg.icone-desenho"));
        for (const svg of desenhos) {
          const caixa = svg.getBoundingClientRect();
          if (Math.abs(caixa.width - 32) > 0.5 || Math.abs(caixa.height - 32) > 0.5)
            problemas.push(`${svg.dataset.icone}: ${caixa.width}x${caixa.height}`);
          if (getComputedStyle(svg).pointerEvents !== "none") problemas.push(`${svg.dataset.icone}: clicável`);
          // nenhum texto do mesmo contêiner fica embaixo do desenho
          const pai = svg.parentElement!;
          const andarilho = document.createTreeWalker(pai, NodeFilter.SHOW_TEXT);
          for (let n = andarilho.nextNode(); n; n = andarilho.nextNode()) {
            if (!n.textContent?.trim()) continue;
            const r = document.createRange();
            r.selectNodeContents(n);
            for (const linha of Array.from(r.getClientRects()))
              if (cruza(caixa, linha))
                problemas.push(`${svg.dataset.icone} cobre "${n.textContent.trim().slice(0, 20)}"`);
          }
        }
        return {
          n: desenhos.length,
          rolagem: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          problemas,
        };
      });
      expect(medida.n).toBeGreaterThanOrEqual(6);
      expect(medida.rolagem, "rolagem horizontal").toBeLessThanOrEqual(0);
      expect(medida.problemas).toEqual([]);
    }
  });

  test(`A8: axe WCAG 2.2 AA sem violação na home e no /agendar com os desenhos (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    await page.locator("#onde-estamos").scrollIntoViewIfNeeded();
    await semViolacao(page);
    await agendarPronto(page);
    await semViolacao(page);
  });
}

test("A9: a 360 px o LCP da home continua sendo o título do herói, e nenhum desenho fica acima dele", async ({
  page,
}) => {
  await page.setViewportSize(CELULAR);
  await page.addInitScript(() => {
    const w = window as unknown as { __lcp: string[] };
    w.__lcp = [];
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as (PerformanceEntry & { element?: Element | null })[]) {
        const el = e.element;
        w.__lcp.push(el ? (el.closest("h1") ? "h1" : `${el.tagName.toLowerCase()}.${el.className}`) : "?");
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  await homePronta(page);
  await page.waitForTimeout(1500);
  const lcp = await page.evaluate(() => (window as unknown as { __lcp: string[] }).__lcp);
  expect(lcp.length).toBeGreaterThan(0);
  expect(lcp.at(-1)).toBe("h1");
  const topo = await page.evaluate(() => {
    const h1 = document.querySelector("#t-inicio")!.getBoundingClientRect().top + window.scrollY;
    return Array.from(document.querySelectorAll("main svg.icone-desenho")).filter(
      (s) => s.getBoundingClientRect().top + window.scrollY < h1,
    ).length;
  });
  expect(topo).toBe(0);
});
