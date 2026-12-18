import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Fatia 25A (D234): base visual do design final de 07/12/2026, a 390 e 1440 px (as larguras do PDF).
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
  await page.locator("#servicos .lista-servicos svg.icone-desenho").first().waitFor({ timeout: 90_000 });
  await page.waitForLoadState("networkidle");
}

async function agendarPronto(page: Page) {
  await page.goto("/agendar");
  await page.locator("label.opcao").first().waitFor({ timeout: 90_000 });
  await page.waitForLoadState("networkidle");
}

const PAGINAS = [
  { nome: "home", abrir: homePronta },
  { nome: "/agendar", abrir: agendarPronto },
] as const;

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

const semViolacao = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(["wcag22aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
};

for (const p of PAGINAS)
  for (const tamanho of TAMANHOS)
    for (const t of TEMAS)
      test(`A1: ${p.nome} sem cor saturada fora das fotos, desenhos a 3:1 ou mais (${tamanho.width}px, tema ${t.nome})`, async ({
        page,
      }) => {
        await page.setViewportSize(tamanho);
        await p.abrir(page);
        await rolarTudo(page);
        await aplicarTema(page, t);
        const r = await page.evaluate(() => {
          const rgb = (s: string) => (s.match(/[\d.]+/g) ?? []).map(Number);
          const saturada = (s: string) => {
            const cores = s.match(/rgba?\([^)]*\)/g) ?? [];
            return cores.some((c) => {
              const [r, g, b, a = 1] = rgb(c);
              return a > 0.05 && Math.max(r, g, b) - Math.min(r, g, b) > 30;
            });
          };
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
          const ruins: string[] = [];
          for (const el of Array.from(document.querySelectorAll<Element>("body, body *"))) {
            if (el.closest("img, picture, video, iframe, noscript, script, style")) continue;
            if (!el.getClientRects().length) continue;
            const e = getComputedStyle(el);
            for (const prop of [
              "color",
              "backgroundColor",
              "backgroundImage",
              "borderTopColor",
              "borderRightColor",
              "borderBottomColor",
              "borderLeftColor",
              "outlineColor",
              "fill",
              "stroke",
              "textDecorationColor",
            ] as const)
              if (saturada(e[prop]))
                ruins.push(`${el.tagName.toLowerCase()}.${el.getAttribute("class") ?? ""} ${prop}=${e[prop]}`);
          }
          const desenhos = Array.from(
            document.querySelectorAll<SVGElement>(
              "main svg.icone-desenho, main svg.ornamento, main svg.fachada-ilustrada",
            ),
          )
            .filter((s) => s.getClientRects().length)
            .map((s) => {
              const [a, b] = [lum(rgb(getComputedStyle(s).color)), lum(fundo(s.parentElement))].sort((x, y) => y - x);
              return { classe: s.getAttribute("class"), razao: (a + 0.05) / (b + 0.05) };
            });
          return { ruins: Array.from(new Set(ruins)), desenhos };
        });
        expect(r.ruins).toEqual([]);
        if (p.nome === "home") expect(r.desenhos.length).toBeGreaterThan(0);
        for (const d of r.desenhos) expect(d.razao, `${d.classe}`).toBeGreaterThanOrEqual(3);
      });

test("A2: a 390 o trecho em itálico do h1 usa a Playfair itálica do próprio domínio e o LCP continua o h1", async ({
  page,
}) => {
  const fontes: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "font") fontes.push(r.url());
  });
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
  const r = await page.evaluate(async () => {
    await document.fonts.ready;
    const em = document.querySelector("h1 em")!;
    const e = getComputedStyle(em);
    const familia = e.fontFamily;
    const italica = Array.from(document.fonts).some(
      (f) => /playfair/i.test(f.family) && f.style === "italic" && f.status === "loaded",
    );
    return {
      texto: em.textContent,
      estilo: e.fontStyle,
      peso: e.fontWeight,
      familia,
      italica,
      lcp: (window as unknown as { __lcp: string[] }).__lcp,
    };
  });
  expect(r.texto).toBe("garantido.");
  expect(r.estilo).toBe("italic");
  expect(r.peso).toBe("700");
  expect(r.familia).toMatch(/playfair/i);
  expect(r.italica).toBe(true);
  expect(r.lcp.at(-1)).toBe("h1");
  expect(fontes.length).toBeGreaterThan(0);
  for (const u of fontes) expect(new URL(u).host).toBe(new URL(page.url()).host);
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Seu horário com o Eduardo, garantido.");
});

for (const tamanho of TAMANHOS)
  test(`A3: botões em caixa normal; o principal é branco com texto preto no tema escuro e o secundário é contorno (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    const estilos = await page.$$eval(".botao", (lista) =>
      lista
        // o botão do cartão invertido ("Sem cadastro", 25B, A15) é preto sobre o cartão branco, de propósito
        .filter((b) => b.getClientRects().length && !b.closest(".jeito-invertido"))
        .map((b) => {
          const e = getComputedStyle(b);
          return {
            principal: b.classList.contains("botao-principal"),
            caixa: e.textTransform,
            fundo: e.backgroundColor,
            cor: e.color,
            borda: e.borderTopStyle,
          };
        }),
    );
    expect(estilos.some((e) => e.principal)).toBe(true);
    expect(estilos.some((e) => !e.principal)).toBe(true);
    for (const e of estilos) {
      expect(e.caixa).toBe("none");
      if (e.principal) {
        expect(e.fundo).toBe("rgb(255, 255, 255)");
        expect(e.cor).toMatch(/^rgb\((\d), \1, \1\)$|^rgb\(10, 10, 10\)$/);
      } else {
        expect(e.fundo).toBe("rgba(0, 0, 0, 0)");
        expect(e.borda).toBe("solid");
      }
    }
  });

for (const tamanho of TAMANHOS)
  test(`A4: faixa tracejada no topo e no fim, xadrez ao fim do herói, sem cobrir texto e sem rolagem horizontal (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    await rolarTudo(page);
    const r = await page.evaluate(() => {
      const cruza = (a: DOMRect, b: DOMRect) =>
        a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
      const faixas = Array.from(document.querySelectorAll<HTMLElement>(".faixa-tracejada, .xadrez"));
      const linhas: { texto: string; caixa: DOMRect }[] = [];
      const andarilho = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = andarilho.nextNode(); n; n = andarilho.nextNode()) {
        if (!n.textContent?.trim() || n.parentElement?.closest("svg, script, style")) continue;
        const rg = document.createRange();
        rg.selectNodeContents(n);
        for (const caixa of Array.from(rg.getClientRects()))
          linhas.push({ texto: n.textContent.trim().slice(0, 20), caixa });
      }
      const problemas: string[] = [];
      for (const f of faixas) {
        const c = f.getBoundingClientRect();
        if (c.height < 4 || c.width < 100) problemas.push(`${f.className}: ${c.width}x${c.height}`);
        if (f.getAttribute("aria-hidden") !== "true" || f.textContent !== "")
          problemas.push(`${f.className}: não decorativa`);
        for (const l of linhas) if (cruza(c, l.caixa)) problemas.push(`${f.className} cobre "${l.texto}"`);
      }
      const tracejadas = Array.from(document.querySelectorAll<HTMLElement>(".faixa-tracejada"));
      const xadrez = Array.from(document.querySelectorAll<HTMLElement>(".xadrez"));
      const main = document.querySelector("main")!.getBoundingClientRect();
      const rodape = document.querySelector("footer")!.getBoundingClientRect();
      return {
        problemas,
        tracejadas: tracejadas.map((t) => ({
          antesDoMain: t.getBoundingClientRect().bottom <= main.top + 0.5,
          depoisDoRodape: t.getBoundingClientRect().top >= rodape.bottom - 0.5,
          fundo: getComputedStyle(t).backgroundImage,
        })),
        xadrez: xadrez.map((x) => x.parentElement?.id ?? ""),
        rolagem: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(r.problemas).toEqual([]);
    expect(r.tracejadas).toHaveLength(2);
    expect(r.tracejadas[0].antesDoMain).toBe(true);
    expect(r.tracejadas[1].depoisDoRodape).toBe(true);
    for (const t of r.tracejadas) expect(t.fundo).toMatch(/repeating-linear-gradient/);
    expect(r.xadrez).toEqual(["inicio"]);
    expect(r.rolagem).toBeLessThanOrEqual(0);
  });

test("A4: no alto contraste do app as faixas usam só a cor do texto e a do fundo", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await homePronta(page);
  await aplicarTema(page, TEMAS[2]);
  const r = await page.evaluate(() => {
    const corpo = getComputedStyle(document.body);
    return {
      texto: corpo.color,
      fundo: corpo.backgroundColor,
      faixas: Array.from(document.querySelectorAll(".faixa-tracejada, .xadrez")).map(
        (f) => getComputedStyle(f).backgroundImage.match(/rgba?\([^)]*\)/g) ?? [],
      ),
    };
  });
  expect(r.faixas.length).toBe(3);
  for (const cores of r.faixas) {
    expect(cores.length).toBeGreaterThan(0);
    for (const c of cores) expect([r.texto, r.fundo]).toContain(c);
  }
});

// A6: com o sistema em alto contraste (forced-colors), cada desenho que fica pinta com CanvasText (os ícones dentro de
// link, com a cor do link) e nunca com a cor do fundo Canvas, nos dois esquemas do sistema.
for (const esquema of ["light", "dark"] as const)
  test(`A6: no alto contraste do sistema (${esquema}), ícones, divisor e fachada usam CanvasText e contrastam com Canvas`, async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: "active", colorScheme: esquema });
    await page.setViewportSize(DESKTOP);
    await homePronta(page);
    await rolarTudo(page);
    const r = await page.evaluate(() => {
      const sonda = (prop: string, valor: string) => {
        const d = document.createElement("div");
        d.style.setProperty(prop, valor);
        document.body.append(d);
        const cor = getComputedStyle(d).getPropertyValue(prop);
        d.remove();
        return cor;
      };
      const canvasText = sonda("color", "CanvasText");
      const canvas = sonda("background-color", "Canvas");
      const ruins: string[] = [];
      const vistos: Record<string, number> = {};
      for (const svg of Array.from(
        document.querySelectorAll<SVGSVGElement>("svg.ornamento, svg.fachada-ilustrada, svg.icone-desenho"),
      )) {
        const grupo = svg.classList.contains("icone-desenho")
          ? "icone-desenho"
          : (Array.from(svg.classList).find((c) => c !== "ornamento") ?? "outro");
        vistos[grupo] = (vistos[grupo] ?? 0) + 1;
        const esperada = svg.classList.contains("icone-desenho")
          ? getComputedStyle(svg.parentElement!).color
          : canvasText;
        if (getComputedStyle(svg).color !== esperada) ruins.push(`${grupo}: color=${getComputedStyle(svg).color}`);
        for (const el of [
          svg,
          ...Array.from(svg.querySelectorAll<SVGElement>("path,rect,circle,ellipse,line,polyline,polygon,text,g")),
        ]) {
          const estilo = getComputedStyle(el);
          for (const prop of ["fill", "stroke"] as const) {
            const pintura = estilo[prop];
            if (pintura === "none" || pintura === "rgba(0, 0, 0, 0)") continue;
            if (pintura !== esperada) ruins.push(`${grupo} ${el.tagName} ${prop}=${pintura}`);
            if (pintura === canvas) ruins.push(`${grupo} ${el.tagName} ${prop}=${pintura} igual ao fundo`);
          }
        }
      }
      return { canvasText, canvas, ruins: Array.from(new Set(ruins)), vistos };
    });
    expect(r.canvasText).not.toBe(r.canvas);
    for (const g of ["ornamento-divisor", "fachada-ilustrada", "icone-desenho"])
      expect(r.vistos[g] ?? 0, `${g} presente em ${JSON.stringify(r.vistos)}`).toBeGreaterThan(0);
    expect(r.ruins).toEqual([]);
  });

const medirCls = async (page: Page) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[])
        if (!e.hadRecentInput) w.__cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
};

for (const tamanho of TAMANHOS)
  test(`A9: CLS da home abaixo de 0,01 (${tamanho.width}px)`, async ({ page }) => {
    await page.setViewportSize(tamanho);
    await medirCls(page);
    await homePronta(page);
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThan(0.01);
  });

test("A9: CLS do /agendar a 1440 abaixo de 0,01", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await medirCls(page);
  await agendarPronto(page);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThan(0.01);
});

for (const p of PAGINAS)
  for (const tamanho of TAMANHOS)
    test(`A10: axe WCAG 2.2 AA sem violação em ${p.nome} nos três temas (${tamanho.width}px)`, async ({ page }) => {
      await page.setViewportSize(tamanho);
      await p.abrir(page);
      await rolarTudo(page);
      for (const t of TEMAS) {
        await aplicarTema(page, t);
        await semViolacao(page);
      }
    });
