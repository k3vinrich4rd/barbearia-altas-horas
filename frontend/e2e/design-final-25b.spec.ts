import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Fatia 25B (D237): a home como nas telas A01 a A08 e B01 a B08, a 390 e 1440 px (as larguras do PDF).
const CELULAR = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const TAMANHOS = [CELULAR, DESKTOP];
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
  await page.locator("#servicos .tabela-precos svg.icone-desenho").first().waitFor({ timeout: 90_000 });
  await page.waitForLoadState("networkidle");
}

/** Rola a página inteira devagar, para o content-visibility desenhar tudo. */
async function rolarTudo(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 400) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 30));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(300);
}

test("A11: a 390 e 1440 px as seções descem na ordem do PDF, sem se sobrepor e sem rolagem horizontal", async ({
  page,
}) => {
  for (const tamanho of TAMANHOS) {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    await rolarTudo(page);
    const r = await page.evaluate(() => {
      const ids = [
        "inicio",
        "numeros",
        "como-marcar",
        "servicos",
        "o-salao",
        "quem-somos",
        "pagamento",
        "onde-estamos",
        "sua-vez",
      ];
      const caixas = ids.map((id) => {
        const c = document.getElementById(id)!.getBoundingClientRect();
        return { id, topo: c.top + window.scrollY, base: c.bottom + window.scrollY };
      });
      return { caixas, rolagem: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    for (let i = 1; i < r.caixas.length; i++)
      expect(r.caixas[i].topo, `${r.caixas[i].id} a ${tamanho.width}px`).toBeGreaterThanOrEqual(
        r.caixas[i - 1].base - 1,
      );
    expect(r.rolagem).toBeLessThanOrEqual(0);
  }
});

test("A13: a 1440 o cabeçalho mostra o menu, Entrar e Agendar; a 390, a marca, Entrar e o botão Menu", async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await homePronta(page);
  const topo = page.locator("header.cabecalho");
  for (const nome of ["Como marcar", "Serviços", "O salão", "Trajetória", "Onde estamos"])
    await expect(topo.getByRole("link", { name: nome, exact: true })).toBeVisible();
  await expect(topo.getByRole("link", { name: "Entrar", exact: true })).toBeVisible();
  await expect(topo.getByRole("link", { name: "Agendar", exact: true })).toBeVisible();
  await expect(topo.getByRole("button", { name: "Menu" })).toBeHidden();
  const ordem = await topo.evaluate((h) => {
    const x = (t: string) =>
      Array.from(h.querySelectorAll("a"))
        .find((a) => a.textContent?.trim() === t)!
        .getBoundingClientRect().left;
    return [x("Como marcar"), x("Onde estamos"), x("Entrar"), x("Agendar")];
  });
  expect(ordem).toEqual([...ordem].sort((a, b) => a - b));
  await page.setViewportSize(CELULAR);
  await homePronta(page);
  await expect(topo.getByRole("link", { name: "Entrar", exact: true })).toBeVisible();
  await expect(topo.getByRole("link", { name: "Como marcar", exact: true })).toBeHidden();
  await topo.getByRole("button", { name: "Menu" }).click();
  await expect(topo.getByRole("link", { name: "Como marcar", exact: true })).toBeVisible();
  await topo.getByRole("link", { name: "Serviços", exact: true }).click();
  await expect(page).toHaveURL(/#servicos$/);
  for (const id of ["como-marcar", "servicos", "o-salao", "quem-somos", "onde-estamos"])
    await expect(page.locator(`#${id}`)).toHaveCount(1);
});

for (const tamanho of TAMANHOS)
  test(`A15: os três cartões ficam lado a lado a 1440 e empilhados a 390; o do meio é invertido (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    const r = await page.evaluate(() => {
      const cartoes = Array.from(document.querySelectorAll<HTMLElement>("#como-marcar .tres-jeitos > li article"));
      const c = cartoes.map((a) => a.getBoundingClientRect());
      const meio = getComputedStyle(cartoes[1]);
      const lado = getComputedStyle(cartoes[0]);
      return {
        n: cartoes.length,
        lado: c[0].top === c[1].top && c[1].top === c[2].top,
        empilhado: c[0].bottom <= c[1].top + 1 && c[1].bottom <= c[2].top + 1,
        fundoMeio: meio.backgroundColor,
        textoMeio: meio.color,
        fundoLado: lado.backgroundColor,
      };
    });
    expect(r.n).toBe(3);
    if (tamanho.width >= 1000) expect(r.lado).toBe(true);
    else expect(r.empilhado).toBe(true);
    expect(r.fundoMeio).not.toBe(r.fundoLado);
    expect(r.fundoMeio).not.toBe(r.textoMeio);
  });

for (const tamanho of TAMANHOS)
  test(`A16: a tabela de preços tem duas colunas a 1440 e uma a 390, com preço e link Agendar visíveis (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    const r = await page.evaluate(() => {
      const itens = Array.from(document.querySelectorAll<HTMLElement>("#servicos .tabela-precos > li"));
      const esquerdas = new Set(itens.map((i) => Math.round(i.getBoundingClientRect().left)));
      const sem = itens.filter((i) => {
        const p = i.querySelector(".preco")!.getBoundingClientRect();
        const a = i.querySelector("a.agendar-servico")!.getBoundingClientRect();
        return !p.width || !a.width;
      });
      return { n: itens.length, colunas: esquerdas.size, sem: sem.length };
    });
    expect(r.n).toBe(6);
    expect(r.colunas).toBe(tamanho.width >= 1000 ? 2 : 1);
    expect(r.sem).toBe(0);
  });

test("A17: as fotos de O salão carregam inteiras (tamanho natural maior que zero) e cabem na largura", async ({
  page,
}) => {
  for (const tamanho of TAMANHOS) {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    await rolarTudo(page);
    const r = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLImageElement>("#o-salao img")).map((i) => ({
        ok: i.complete && i.naturalWidth > 0,
        cabe: i.getBoundingClientRect().right <= window.innerWidth + 1,
      })),
    );
    expect(r).toHaveLength(5);
    for (const f of r) expect(f).toEqual({ ok: true, cabe: true });
  }
});

for (const tamanho of TAMANHOS)
  test(`A20: a fachada desenhada fica ao lado dos dados a 1440 e acima deles a 390 (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    const r = await page.evaluate(() => {
      const f = document.querySelector("#onde-estamos svg.fachada-ilustrada")!.getBoundingClientRect();
      const d = document.querySelector("#onde-estamos .dados-local")!.getBoundingClientRect();
      return {
        aoLado: f.right <= d.left + 1 && Math.abs(f.top - d.top) < f.height,
        acima: f.bottom <= d.top + 1,
        larguraDaFachada: f.width,
      };
    });
    if (tamanho.width >= 1000) expect(r.aoLado).toBe(true);
    else expect(r.acima).toBe(true);
    expect(r.larguraDaFachada).toBeGreaterThan(200);
  });

for (const tamanho of TAMANHOS)
  test(`A23: o xadrez do herói vai de uma ponta à outra da tela, sem rolagem lateral (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    const r = await page.evaluate(() => {
      const c = document.querySelector("#inicio .xadrez")!.getBoundingClientRect();
      return {
        esquerda: Math.round(c.left),
        direita: Math.round(c.right),
        largura: document.documentElement.clientWidth,
        rolagem: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(r.esquerda).toBe(0);
    expect(r.direita).toBe(r.largura);
    expect(r.rolagem).toBeLessThanOrEqual(0);
  });

for (const tamanho of TAMANHOS)
  test(`A24: os ícones dos serviços ficam em círculos iguais, com o desenho dentro (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    const r = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>("#servicos .icone-circulo")).map((c) => {
        const caixa = c.getBoundingClientRect();
        const s = getComputedStyle(c);
        const dentro = c.querySelector("svg")!.getBoundingClientRect();
        return {
          quadrado: Math.abs(caixa.width - caixa.height) < 1,
          largura: Math.round(caixa.width),
          borda: s.borderTopStyle,
          raio: s.borderTopLeftRadius,
          dentro:
            dentro.left >= caixa.left &&
            dentro.right <= caixa.right &&
            dentro.top >= caixa.top &&
            dentro.bottom <= caixa.bottom,
        };
      }),
    );
    expect(r).toHaveLength(6);
    for (const c of r) {
      expect(c.quadrado).toBe(true);
      expect(c.borda).toBe("solid");
      expect(c.dentro).toBe(true);
      expect(c.raio).toMatch(/50%|\d{2,}px/);
    }
    expect(new Set(r.map((c) => c.largura)).size).toBe(1);
  });

for (const esquema of ["light", "dark"] as const)
  test(`A26: com cores forçadas (${esquema}) o círculo, o selo, a fachada e o cartão invertido usam as cores do sistema`, async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await page.emulateMedia({ forcedColors: "active", colorScheme: esquema });
    await homePronta(page);
    await rolarTudo(page);
    const r = await page.evaluate(() => {
      const pegar = (v: string) => {
        const t = document.createElement("div");
        t.style.color = v;
        document.body.appendChild(t);
        const c = getComputedStyle(t).color;
        t.remove();
        return c;
      };
      const canvasText = pegar("CanvasText");
      const canvas = pegar("Canvas");
      const ruins: string[] = [];
      const vistos: Record<string, number> = {};
      for (const [grupo, seletor] of [
        ["circulo", "#servicos .icone-circulo"],
        ["selo", "#inicio .selo-1997"],
        ["fachada", "#onde-estamos svg.fachada-ilustrada"],
        ["cartao-invertido", "#como-marcar .jeito-invertido"],
      ] as const) {
        for (const el of Array.from(document.querySelectorAll(seletor))) {
          vistos[grupo] = (vistos[grupo] ?? 0) + 1;
          const e = getComputedStyle(el);
          if (grupo === "cartao-invertido") {
            if (e.color === e.backgroundColor) ruins.push(`${grupo}: texto igual ao fundo`);
            continue;
          }
          const bordas = [e.borderTopColor, e.borderTopStyle === "none" ? "" : "x"];
          const pinturas =
            grupo === "fachada" ? [e.color, e.stroke] : [e.color, bordas[1] ? e.borderTopColor : e.color];
          for (const p of pinturas) if (p === canvas && p !== canvasText) ruins.push(`${grupo}: pinta com Canvas`);
        }
      }
      return { vistos, ruins, canvasText, canvas };
    });
    expect(r.canvasText).not.toBe(r.canvas);
    for (const g of ["circulo", "selo", "fachada", "cartao-invertido"]) expect(r.vistos[g] ?? 0, g).toBeGreaterThan(0);
    expect(r.ruins).toEqual([]);
  });

const medirCls = async (page: Page) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number; __lcp: string[] };
    w.__cls = 0;
    w.__lcp = [];
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[])
        if (!e.hadRecentInput) w.__cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as (PerformanceEntry & { element?: Element })[])
        w.__lcp.push(e.element?.tagName.toLowerCase() ?? "?");
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
};

for (const tamanho of TAMANHOS)
  test(`A27: CLS da home abaixo de 0,01 e o LCP real é o título (${tamanho.width}px)`, async ({ page }) => {
    await page.setViewportSize(tamanho);
    await medirCls(page);
    await homePronta(page);
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => {
      const w = window as unknown as { __cls: number; __lcp: string[] };
      return { __cls: w.__cls, __lcp: w.__lcp };
    });
    expect(r.__cls).toBeLessThan(0.01);
    if (tamanho.width < 500) expect(r.__lcp.at(-1)).toBe("h1");
  });

for (const tamanho of TAMANHOS)
  test(`A27: sem atributo style e axe WCAG 2.2 AA sem violação nos três temas (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    await rolarTudo(page);
    // o anunciador de rotas do próprio Next (next-route-announcer) é o único elemento com style e não é nosso
    expect(
      await page.locator("body [style]:not(img):not(next-route-announcer):not(#__next-route-announcer__)").count(),
    ).toBe(0);
    const estilos = await page.$$eval("body img[style]", (l) =>
      l.map((i) => i.getAttribute("style")!.replace(/\s/g, "")),
    );
    for (const e of estilos) expect(e).toMatch(/^color:transparent;?$/);
    for (const t of TEMAS) {
      await aplicarTema(page, t);
      const r = await new AxeBuilder({ page }).withTags(["wcag22aa"]).analyze();
      expect(
        r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
        t.nome,
      ).toEqual([]);
    }
  });

// A28: as faixas tracejada e xadrez são só fundo; no alto contraste do site e nas cores forçadas do sistema o fundo some
// ou perde a forma, então cada uma ganha uma borda visível (a cor do texto, ou CanvasText).
const BORDAS_DAS_FAIXAS = async (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll(".faixa-tracejada, .xadrez")).map((el) => {
      const e = getComputedStyle(el);
      return {
        faixa: el.className,
        topo: e.borderTopStyle !== "none" ? Number.parseFloat(e.borderTopWidth) : 0,
        base: e.borderBottomStyle !== "none" ? Number.parseFloat(e.borderBottomWidth) : 0,
        cor: e.borderTopColor,
        fundo: getComputedStyle(document.body).backgroundColor,
      };
    }),
  );

for (const tamanho of TAMANHOS)
  test(`A28: no alto contraste do site as faixas têm borda visível (${tamanho.width}px)`, async ({ page }) => {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    await aplicarTema(page, TEMAS[2]);
    const faixas = await BORDAS_DAS_FAIXAS(page);
    expect(faixas.length).toBeGreaterThanOrEqual(3); // tracejada no topo e no fim, xadrez do herói
    for (const f of faixas) {
      expect(f.topo, f.faixa).toBeGreaterThanOrEqual(1);
      expect(f.base, f.faixa).toBeGreaterThanOrEqual(1);
      expect(f.cor, f.faixa).not.toBe(f.fundo);
    }
  });

for (const esquema of ["light", "dark"] as const)
  test(`A28: com cores forçadas (${esquema}) as faixas têm borda visível, mesmo sem o fundo`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.emulateMedia({ forcedColors: "active", colorScheme: esquema });
    await homePronta(page);
    const faixas = await BORDAS_DAS_FAIXAS(page);
    expect(faixas.length).toBeGreaterThanOrEqual(3);
    for (const f of faixas) {
      expect(f.topo, f.faixa).toBeGreaterThanOrEqual(1);
      expect(f.base, f.faixa).toBeGreaterThanOrEqual(1);
      expect(f.cor, f.faixa).not.toBe(f.fundo);
    }
  });

// A29: o CLS (abaixo de 0,01) nas quatro larguras, na home e no /agendar
const LARGURAS_DO_CLS = [{ width: 360, height: 800 }, CELULAR, { width: 768, height: 1024 }, DESKTOP];

for (const tamanho of LARGURAS_DO_CLS) {
  test(`A29: CLS da home abaixo de 0,01 (${tamanho.width}px)`, async ({ page }) => {
    await page.setViewportSize(tamanho);
    await medirCls(page);
    await homePronta(page);
    await rolarTudo(page);
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    expect(r).toBeLessThan(0.01);
  });

  test(`A29: CLS do /agendar abaixo de 0,01 (${tamanho.width}px)`, async ({ page }) => {
    await page.setViewportSize(tamanho);
    await medirCls(page);
    await page.goto("/agendar");
    await page.locator("label.opcao").first().waitFor({ timeout: 90_000 });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    expect(r).toBeLessThan(0.01);
  });
}
