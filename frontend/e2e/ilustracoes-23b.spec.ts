import { gzipSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ALT_DA_FACHADA_ILUSTRADA } from "../src/componentes/FachadaIlustrada";

// Fatia 23B (D232): a fachada desenhada em "Onde estamos" e os ornamentos de barbearia, a 360, 768 e 1280 px.
const CELULAR = { width: 360, height: 800 };
const TABLET = { width: 768, height: 1024 };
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

test("A11: no celular o poste e a cadeira não aparecem; a partir do tablet aparecem em Quem somos, estáticos", async ({
  page,
}) => {
  await page.setViewportSize(CELULAR);
  await homePronta(page);
  await expect(page.locator("#quem-somos svg.poste")).toBeHidden();
  await expect(page.locator("#quem-somos svg.cadeira")).toBeHidden();
  for (const tamanho of [TABLET, DESKTOP]) {
    await page.setViewportSize(tamanho);
    const poste = page.locator("#quem-somos svg.poste");
    await poste.scrollIntoViewIfNeeded();
    await expect(poste).toBeVisible();
    await expect(page.locator("#quem-somos svg.cadeira")).toBeVisible();
    const estilo = await poste.evaluate((el) => ({
      animacao: getComputedStyle(el).animationName,
      vermelho: getComputedStyle(el.querySelector(".faixa-vermelha")!).fill,
      azul: getComputedStyle(el.querySelector(".faixa-azul")!).fill,
    }));
    expect(estilo.animacao).toBe("none");
    expect(estilo.vermelho).toBe("rgb(209, 58, 58)");
    expect(estilo.azul).toBe("rgb(63, 116, 201)");
  }
});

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
    expect(Math.abs(medida.d[0] - medida.figura)).toBeLessThan(1.5);
    // preenche: a figura ocupa a largura da sua coluna, sem faixa vazia ao lado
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
    imagens.filter((u) => /\/assets\//.test(u) && !/(fachada-frente|eduardo-|trajetoria\/|premios\/|logo-)/.test(u)),
  ).toEqual([]);
  expect(imagens.filter((u) => /fachada-rua/.test(u))).toEqual([]);
});

for (const t of TEMAS) {
  test(`A14: faixas do poste, destaques e traços dos desenhos novos passam de 3:1 contra o fundo (tema ${t.nome})`, async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await homePronta(page);
    await rolarTudo(page);
    await aplicarTema(page, t);
    const razoes = await page.evaluate(() => {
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
      const razao = (cor: string, el: Element) => {
        const [a, b] = [lum(rgb(cor)), lum(fundo(el.closest("svg")!.parentElement))].sort((x, y) => y - x);
        return (a + 0.05) / (b + 0.05);
      };
      const medir = (sel: string, prop: "fill" | "stroke" | "color") =>
        Array.from(document.querySelectorAll(sel)).map((el) => ({
          sel,
          razao: razao(getComputedStyle(el)[prop], el),
        }));
      return [
        ...medir("svg.poste .faixa-vermelha", "fill"),
        ...medir("svg.poste .faixa-azul", "fill"),
        ...medir("svg.ornamento", "color"),
        ...medir("svg.ornamento .tinta-destaque", "color"),
        ...medir(".fachada-ilustrada", "color"),
        ...medir(".fachada-ilustrada .traco-azul", "stroke"),
        ...medir(".fachada-ilustrada .traco-suave", "stroke"),
        ...medir(".fachada-ilustrada .tinta-vermelha", "fill"),
      ];
    });
    for (const sel of [
      "faixa-vermelha",
      "faixa-azul",
      "svg.ornamento",
      "tinta-destaque",
      "traco-azul",
      "tinta-vermelha",
    ])
      expect(
        razoes.some((r) => r.sel.includes(sel)),
        sel,
      ).toBe(true);
    for (const r of razoes) expect(r.razao, `${r.sel} (${t.nome})`).toBeGreaterThanOrEqual(3);
  });
}

// A14: com o sistema em alto contraste (forced-colors), a cor do desenho tem de ser a do texto imposto pelo sistema
// (CanvasText) e diferente do fundo imposto (Canvas), nos dois esquemas do sistema. Não basta comparar com a `color`
// do próprio svg: o Chromium não impõe a `color` de um <svg> que a define sozinha (ficava branco sobre branco).
for (const esquema of ["light", "dark"] as const) {
  test(`A14: no alto contraste do sistema (${esquema}), todo desenho usa CanvasText e contrasta com o fundo Canvas`, async ({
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
        // os ícones de 32 px seguem o texto onde estão (CanvasText, ou LinkText dentro de um link): cor do pai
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
      const faixa = document.querySelector<HTMLElement>(".faixa-poste");
      const fundo = faixa ? getComputedStyle(faixa).backgroundImage : "";
      return { canvasText, canvas, ruins: Array.from(new Set(ruins)), vistos, fundo };
    });
    expect(r.canvasText).not.toBe(r.canvas);
    for (const g of [
      "poste",
      "cadeira",
      "ornamento-kit",
      "ornamento-divisor",
      "canto",
      "fachada-ilustrada",
      "icone-desenho",
    ])
      expect(r.vistos[g] ?? 0, `${g} presente em ${JSON.stringify(r.vistos)}`).toBeGreaterThan(0);
    expect(r.ruins).toEqual([]);
    // a faixa do poste é um gradiente: sem o vermelho e o azul do poste
    expect(r.fundo).not.toMatch(/209,\s*58,\s*58|63,\s*116,\s*201/);
    // o Chromium já tira o gradiente em forced-colors ("none"); se um navegador o mantiver, só com as cores do sistema
    if (r.fundo !== "none") {
      expect(r.fundo).toContain(r.canvasText);
      expect(r.fundo).toContain(r.canvas);
    }
  });
}

for (const tamanho of [CELULAR, DESKTOP]) {
  test(`A15: divisor, kit, faixa e cantos não cobrem texto; sem rolagem horizontal; textura só na faixa (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    await rolarTudo(page);
    const medida = await page.evaluate(() => {
      const cruza = (a: DOMRect, b: DOMRect) =>
        a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
      const ornamentos = Array.from(document.querySelectorAll<Element>("svg.ornamento, .faixa-poste")).filter(
        (el) => el.getBoundingClientRect().width > 0,
      );
      const linhas: { texto: string; caixa: DOMRect }[] = [];
      const andarilho = document.createTreeWalker(document.querySelector("main")!, NodeFilter.SHOW_TEXT);
      for (let n = andarilho.nextNode(); n; n = andarilho.nextNode()) {
        if (!n.textContent?.trim() || n.parentElement?.closest("svg")) continue;
        const r = document.createRange();
        r.selectNodeContents(n);
        for (const caixa of Array.from(r.getClientRects()))
          linhas.push({ texto: n.textContent.trim().slice(0, 20), caixa });
      }
      const problemas: string[] = [];
      for (const o of ornamentos) {
        const caixa = o.getBoundingClientRect();
        for (const l of linhas)
          if (cruza(caixa, l.caixa)) problemas.push(`${o.getAttribute("class")} cobre "${l.texto}"`);
        if (getComputedStyle(o).pointerEvents !== "none" && o.tagName.toLowerCase() === "svg")
          problemas.push(`${o.getAttribute("class")}: clicável`);
      }
      // textura: nenhum fundo com gradiente atrás de texto na home, fora da faixa
      const comTextura = Array.from(document.querySelectorAll<HTMLElement>("main *")).filter(
        (el) =>
          /gradient/.test(getComputedStyle(el).backgroundImage) &&
          !el.classList.contains("faixa-poste") &&
          !el.classList.contains("faixa-fechado"),
      );
      return {
        n: ornamentos.length,
        rolagem: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        problemas,
        textura: comTextura.map((el) => el.className),
      };
    });
    expect(medida.n).toBeGreaterThanOrEqual(5); // divisor, 2 cantos, kit e faixa (mais poste e cadeira no desktop)
    expect(medida.rolagem, "rolagem horizontal").toBeLessThanOrEqual(0);
    expect(medida.problemas).toEqual([]);
    expect(medida.textura).toEqual([]);
  });
}

test("A16: a 360 px o LCP continua o título do herói e o CLS fica em 0; o fim da home usa content-visibility auto", async ({
  page,
}) => {
  await page.setViewportSize(CELULAR);
  await page.addInitScript(() => {
    const w = window as unknown as { __lcp: string[]; __cls: number };
    w.__lcp = [];
    w.__cls = 0;
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as (PerformanceEntry & { element?: Element | null })[]) {
        const el = e.element;
        w.__lcp.push(el ? (el.closest("h1") ? "h1" : `${el.tagName.toLowerCase()}.${el.className}`) : "?");
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[])
        if (!e.hadRecentInput) w.__cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await homePronta(page);
  await page.waitForTimeout(1500);
  const { lcp, cls } = await page.evaluate(() => {
    const w = window as unknown as { __lcp: string[]; __cls: number };
    return { lcp: w.__lcp, cls: w.__cls };
  });
  expect(lcp.at(-1)).toBe("h1");
  expect(cls).toBeLessThan(0.001);
  const visibilidade = await page.evaluate(
    () => getComputedStyle(document.querySelector(".encerramento-home")!).contentVisibility,
  );
  expect(visibilidade).toBe("auto");
  const topo = await page.evaluate(() => {
    const h1 = document.querySelector("#t-inicio")!.getBoundingClientRect().top + window.scrollY;
    return Array.from(document.querySelectorAll("main svg.ornamento")).filter(
      (s) => s.getBoundingClientRect().height > 0 && s.getBoundingClientRect().top + window.scrollY < h1,
    ).length;
  });
  expect(topo).toBe(0);
});

for (const tamanho of [CELULAR, DESKTOP]) {
  test(`A17: axe WCAG 2.2 AA sem violação na home com a fachada desenhada e os ornamentos (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await homePronta(page);
    await rolarTudo(page);
    await semViolacao(page);
  });
}

// Registro da QA do PR #201: no /agendar a 1280 a lista de serviços empurrava o "Dia" (CLS 0,023, anterior à Fatia 23).
// A lista agora reserva a altura de 2 linhas de cartões também no computador.
test("A16: no /agendar a 1280 px a lista de serviços não empurra o Dia (CLS abaixo de 0,01)", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[])
        if (!e.hadRecentInput) w.__cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/agendar");
  await page.locator("label.opcao svg.icone-desenho").first().waitFor({ timeout: 90_000 });
  await page.waitForTimeout(1500);
  const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
  expect(cls).toBeLessThan(0.01);
});

test("A15: a 360 o fecho da home fica perto do rodapé (até 24 px de respiro), sem mexer no computador", async ({
  page,
}) => {
  const respiro = async () =>
    page.evaluate(() => {
      const faixa = document.querySelector(".faixa-poste")!.getBoundingClientRect();
      const rodape = document.querySelector("footer")!.getBoundingClientRect();
      return Math.round(rodape.top - faixa.bottom);
    });
  await page.setViewportSize(CELULAR);
  await homePronta(page);
  await rolarTudo(page);
  expect(await respiro()).toBeLessThanOrEqual(24);
  await page.setViewportSize(DESKTOP);
  await homePronta(page);
  await rolarTudo(page);
  expect(await respiro()).toBeGreaterThanOrEqual(48);
});
