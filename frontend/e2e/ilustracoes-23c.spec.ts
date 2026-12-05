import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { cadastrarCliente } from "./apoio";

// Fatia 23C (D232): vazios ilustrados da agenda, selo da confirmação e estilos de corte e barba, a 360 e 1280 px.
const CELULAR = { width: 360, height: 800 };
const DESKTOP = { width: 1280, height: 800 };
const TEMAS = [
  { nome: "escuro", tema: "escuro", contraste: undefined },
  { nome: "claro", tema: "claro", contraste: undefined },
  { nome: "alto contraste", tema: "escuro", contraste: "alto" },
] as const;
const ID_FALSO = "c0000000-0000-4000-8000-0000000000c1";
const REM = 16;

async function aplicarTema(page: Page, t: (typeof TEMAS)[number]) {
  await page.evaluate(({ tema, contraste }) => {
    const html = document.documentElement;
    html.dataset.theme = tema;
    if (contraste) html.dataset.contraste = contraste;
    else delete html.dataset.contraste;
  }, t);
}

const semViolacao = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(["wcag22aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
};

/** Próximo domingo (a barbearia fecha) a partir de hoje, no fuso de São Paulo. */
function proximoDomingo(): string {
  const d = new Date();
  for (let n = 1; n <= 8; n++) {
    const c = new Date(d.getTime() + n * 86_400_000);
    const iso = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(c);
    if (new Date(`${iso}T12:00:00Z`).getUTCDay() === 0) return iso;
  }
  throw new Error("sem domingo");
}

/** Dia aberto sem nenhum horário (cheio): a API responde assim para qualquer data, só neste teste. */
async function diaSempreCheio(page: Page) {
  await page.route("**/api/disponibilidade**", async (rota) => {
    const url = new URL(rota.request().url());
    const data = url.searchParams.get("data")!;
    const hora = (h: string) => `${data}T${h}:00-03:00`;
    await rota.fulfill({
      json: {
        data,
        fuso: "America/Sao_Paulo",
        servicoId: url.searchParams.get("servicoId"),
        duracaoMin: 30,
        barbeiros: [
          {
            barbeiroId: "b0000000-0000-4000-8000-0000000000b1",
            nomeExibicao: "Eduardo Candido",
            horarios: [],
            expediente: {
              aberto: true,
              motivoFechado: null,
              inicio: hora("09:00"),
              fim: hora("20:00"),
              almoco: { inicio: hora("12:00"), fim: hora("13:00") },
            },
          },
        ],
      },
    });
  });
}

async function primeiroServico(page: Page): Promise<string> {
  const lista = await (await page.request.get("/api/servicos")).json();
  return lista[0].id as string;
}

/** O desenho aparece antes do texto, com o tamanho do token, sem cobrir texto e sem rolagem horizontal. */
async function conferirVazio(page: Page, desenho: string, texto: string | RegExp, largura: number) {
  const svg = page.locator(`svg[data-desenho="${desenho}"]`);
  await svg.scrollIntoViewIfNeeded();
  await expect(svg).toBeVisible();
  const medida = await svg.evaluate(
    (el, alvo) => {
      const caixa = el.getBoundingClientRect();
      const bloco = el.parentElement!;
      const texto = Array.from(bloco.querySelectorAll("p")).find((p) =>
        typeof alvo === "string" ? p.textContent?.includes(alvo) : new RegExp(alvo.fonte).test(p.textContent ?? ""),
      );
      const t = texto?.getBoundingClientRect();
      return {
        largura: caixa.width,
        altura: caixa.height,
        antes: t ? caixa.bottom <= t.top + 1 : false,
        rolagem: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        clicavel: getComputedStyle(el).pointerEvents,
      };
    },
    typeof texto === "string" ? texto : { fonte: texto.source },
  );
  expect(Math.abs(medida.largura - largura)).toBeLessThan(1);
  expect(medida.altura).toBeGreaterThan(0);
  expect(medida.antes, "o desenho fica acima do texto, sem cobri-lo").toBe(true);
  expect(medida.rolagem).toBeLessThanOrEqual(0);
  expect(medida.clicavel).toBe("none");
}

for (const tamanho of [CELULAR, DESKTOP]) {
  test(`A19: dia cheio (relógio) e dia fechado (cadeira vazia) no /agendar, antes do texto (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    const servicoId = await primeiroServico(page);
    // dia fechado: o domingo, pela API real
    await page.goto(`/agendar?servicoId=${servicoId}&data=${proximoDomingo()}`);
    await expect(page.getByText("Fechado nesse dia. Veja o próximo dia com horário.")).toBeVisible({ timeout: 90_000 });
    await conferirVazio(page, "cadeira-vazia", "Fechado nesse dia.", 7.5 * REM);
    await semViolacao(page);
    // dia cheio: resposta só deste teste
    await diaSempreCheio(page);
    await page.goto(`/agendar?servicoId=${servicoId}&data=${proximoDomingo()}`);
    await expect(page.getByText("Esse dia já está cheio. Veja o próximo dia com horário.")).toBeVisible({
      timeout: 90_000,
    });
    await conferirVazio(page, "relogio-de-parede", "Esse dia já está cheio.", 7.5 * REM);
    await expect(page.getByRole("button", { name: "Ver o próximo dia com horário" })).toBeVisible();
    await semViolacao(page);
  });

  test(`A20: sem agendamentos, a agenda aberta vem antes do texto em Meus agendamentos (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await cadastrarCliente(page);
    await expect(page.getByText(/Você ainda não tem agendamentos/)).toBeVisible({ timeout: 90_000 });
    await conferirVazio(page, "agenda-aberta", /Você ainda não tem agendamentos/, 7.5 * REM);
    await semViolacao(page);
  });

  test(`A21: o selo de horário garantido fica acima do título da confirmação (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await cadastrarCliente(page);
    const reserva = {
      id: ID_FALSO,
      status: "CONFIRMADO",
      origem: "CLIENTE",
      servico: { id: "6f1c2a8e-0000-4000-8000-000000000002", nome: "Corte Degradê", duracaoMin: 60 },
      barbeiro: { id: "b0000000-0000-4000-8000-0000000000b1", nomeExibicao: "Eduardo Candido" },
      inicio: "2026-12-22T10:00:00-03:00",
      fim: "2026-12-22T11:00:00-03:00",
      precoCentavos: 5500,
      precoFormatado: "R$ 55,00",
      expiraEm: null,
      motivoCancelamento: null,
      version: 0,
    };
    await page.route(`**/api/agendamentos/${ID_FALSO}`, (rota) => rota.fulfill({ json: reserva }));
    await page.goto(`/agendar/confirmacao/${ID_FALSO}`);
    await expect(page.getByText(/Valor pago: R\$ 55,00/)).toBeVisible({ timeout: 90_000 });
    const selo = page.locator('svg[data-desenho="selo-garantido"]');
    await expect(selo).toBeVisible();
    const medida = await selo.evaluate((el) => {
      const s = el.getBoundingClientRect();
      const h1 = document.querySelector("h1")!.getBoundingClientRect();
      return {
        largura: s.width,
        acima: s.bottom <= h1.top + 1,
        rolagem: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    // sem fundo, borda nem canto arredondado próprios (uma classe .selo de outra parte do site já pintou o selo de branco)
    const caixa = await selo.evaluate((el) => {
      const c = getComputedStyle(el);
      return { fundo: c.backgroundColor, borda: c.borderTopWidth, raio: c.borderTopLeftRadius, padding: c.paddingTop };
    });
    expect(caixa).toEqual({ fundo: "rgba(0, 0, 0, 0)", borda: "0px", raio: "0px", padding: "0px" });
    expect(Math.abs(medida.largura - 7 * REM)).toBeLessThan(1);
    expect(medida.acima).toBe(true);
    expect(medida.rolagem).toBeLessThanOrEqual(0);
    await expect(page.locator('svg[data-desenho="calendario-marcado"]')).toBeVisible();
    await semViolacao(page);
  });

  test(`A22: os seis estilos de corte e barba aparecem em "O que fazemos", com o nome escrito (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await page.goto("/");
    const grupo = page.getByRole("group", { name: "Estilos da casa" });
    await grupo.scrollIntoViewIfNeeded();
    await expect(grupo.locator("figure")).toHaveCount(6);
    const medida = await grupo.evaluate((el) => {
      const colunas = new Set(
        Array.from(el.querySelectorAll("figure")).map((f) => Math.round(f.getBoundingClientRect().left)),
      );
      const problemas: string[] = [];
      for (const f of Array.from(el.querySelectorAll("figure"))) {
        const svg = f.querySelector("svg")!.getBoundingClientRect();
        const nome = f.querySelector("figcaption")!.getBoundingClientRect();
        if (svg.bottom > nome.top + 1) problemas.push(`${f.textContent} cobre o nome`);
        if (Math.abs(svg.width - 80) > 1) problemas.push(`${f.textContent}: ${svg.width}px`);
      }
      return {
        colunas: colunas.size,
        problemas,
        rolagem: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(medida.colunas).toBe(tamanho.width < 768 ? 3 : 6);
    expect(medida.problemas).toEqual([]);
    expect(medida.rolagem).toBeLessThanOrEqual(0);
    await semViolacao(page);
  });
}

test("A24: nenhuma foto de cliente: a home só pede imagens aprovadas e as telas da agenda não têm <img>", async ({
  page,
}) => {
  const imagens: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "image") imagens.push(decodeURIComponent(r.url()));
  });
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 400) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 30));
    }
  });
  await page.waitForTimeout(500);
  const pedidas = imagens.filter((u) => /\/assets\//.test(u));
  expect(pedidas.length).toBeGreaterThan(0);
  for (const u of pedidas)
    expect(u, u).toMatch(
      /\/assets\/(fachada-frente\.webp|eduardo-candido[-a-z]*\.(png|jpg)|trajetoria\/[a-z0-9-]+\.jpg|premios\/|logo-)/,
    );
  expect(await page.locator("#servicos img, #como-marcar img").count()).toBe(0);
  const servicoId = await primeiroServico(page);
  await page.goto(`/agendar?servicoId=${servicoId}&data=${proximoDomingo()}`);
  await expect(page.getByText("Fechado nesse dia. Veja o próximo dia com horário.")).toBeVisible({ timeout: 90_000 });
  expect(await page.locator("main img").count()).toBe(0);
});

for (const t of TEMAS) {
  test(`A25: desenhos da 23C passam de 3:1 contra o fundo (tema ${t.nome})`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    const servicoId = await primeiroServico(page);
    const medir = async () =>
      page.evaluate(() => {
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
        const saida: { sel: string; razao: number }[] = [];
        for (const svg of Array.from(document.querySelectorAll("svg.vazio, svg.selo-horario, svg.estilo-desenho"))) {
          const d = svg.getAttribute("data-desenho")!;
          saida.push({ sel: `${d} traço`, razao: razao(getComputedStyle(svg).color, svg) });
          for (const el of Array.from(svg.querySelectorAll(".tinta-destaque, .tinta-agenda")))
            saida.push({ sel: `${d} ${el.getAttribute("class")}`, razao: razao(getComputedStyle(el).color, el) });
          for (const el of Array.from(svg.querySelectorAll(".traco-borda")))
            saida.push({ sel: `${d} traço-borda`, razao: razao(getComputedStyle(el).stroke, el) });
        }
        return saida;
      });
    await page.goto("/");
    await page.getByRole("group", { name: "Estilos da casa" }).scrollIntoViewIfNeeded();
    await aplicarTema(page, t);
    const estilos = await medir();
    expect(estilos.length).toBeGreaterThanOrEqual(12);
    await page.goto(`/agendar?servicoId=${servicoId}&data=${proximoDomingo()}`);
    await expect(page.getByText("Fechado nesse dia. Veja o próximo dia com horário.")).toBeVisible({ timeout: 90_000 });
    await aplicarTema(page, t);
    const vazios = await medir();
    expect(vazios.length).toBeGreaterThanOrEqual(2);
    for (const r of [...estilos, ...vazios]) expect(r.razao, `${r.sel} (${t.nome})`).toBeGreaterThanOrEqual(3);
  });
}

/** Em forced-colors, todo svg.ornamento da página pinta com CanvasText e nenhuma linha ou preenchimento é igual ao fundo (Canvas). */
async function pinturaForcada(page: Page, nome: string, minimo: number) {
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
    const svgs = Array.from(document.querySelectorAll<SVGSVGElement>("svg.ornamento")).filter(
      (el) => el.getBoundingClientRect().width > 0,
    );
    for (const svg of svgs) {
      const grupo = svg.getAttribute("data-desenho") ?? "?";
      if (getComputedStyle(svg).color !== canvasText) ruins.push(`${grupo}: color=${getComputedStyle(svg).color}`);
      for (const el of [svg, ...Array.from(svg.querySelectorAll<SVGElement>("path,rect,circle,ellipse,line,g"))]) {
        const estilo = getComputedStyle(el);
        for (const prop of ["fill", "stroke"] as const) {
          const pintura = estilo[prop];
          if (pintura === "none" || pintura === "rgba(0, 0, 0, 0)") continue;
          if (pintura !== canvasText) ruins.push(`${grupo} ${el.tagName} ${prop}=${pintura}`);
          if (pintura === canvas) ruins.push(`${grupo} ${el.tagName} ${prop}=${pintura} igual ao fundo`);
        }
      }
    }
    return { total: svgs.length, ruins: Array.from(new Set(ruins)), canvasText, canvas };
  });
  expect(r.canvasText).not.toBe(r.canvas);
  expect(r.total, `${nome}: desenhos na tela`).toBeGreaterThanOrEqual(minimo);
  expect(r.ruins, nome).toEqual([]);
}

for (const esquema of ["light", "dark"] as const) {
  test(`A25: no alto contraste do sistema (${esquema}), os desenhos da 23C usam CanvasText e contrastam com o fundo Canvas`, async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: "active", colorScheme: esquema });
    await page.setViewportSize(DESKTOP);
    await page.goto("/");
    await page.getByRole("group", { name: "Estilos da casa" }).scrollIntoViewIfNeeded();
    await pinturaForcada(page, "estilos da casa", 6);
    const servicoId = await primeiroServico(page);
    await page.goto(`/agendar?servicoId=${servicoId}&data=${proximoDomingo()}`);
    await expect(page.getByText("Fechado nesse dia.")).toBeVisible({ timeout: 90_000 });
    await pinturaForcada(page, "cadeira vazia", 1);
    await diaSempreCheio(page);
    await page.goto(`/agendar?servicoId=${servicoId}&data=${proximoDomingo()}`);
    await expect(page.getByText("Esse dia já está cheio.")).toBeVisible({ timeout: 90_000 });
    await pinturaForcada(page, "relógio", 1);
    await cadastrarCliente(page);
    await expect(page.getByText(/Você ainda não tem agendamentos/)).toBeVisible({ timeout: 90_000 });
    await pinturaForcada(page, "agenda aberta", 1);
    await page.route(`**/api/agendamentos/${ID_FALSO}`, (rota) =>
      rota.fulfill({
        json: {
          id: ID_FALSO,
          status: "CONFIRMADO",
          origem: "CLIENTE",
          servico: { id: "6f1c2a8e-0000-4000-8000-000000000002", nome: "Corte Degradê", duracaoMin: 60 },
          barbeiro: { id: "b0000000-0000-4000-8000-0000000000b1", nomeExibicao: "Eduardo Candido" },
          inicio: "2026-12-22T10:00:00-03:00",
          fim: "2026-12-22T11:00:00-03:00",
          precoCentavos: 5500,
          precoFormatado: "R$ 55,00",
          expiraEm: null,
          motivoCancelamento: null,
          version: 0,
        },
      }),
    );
    await page.goto(`/agendar/confirmacao/${ID_FALSO}`);
    await expect(page.getByText(/Valor pago: R\$ 55,00/)).toBeVisible({ timeout: 90_000 });
    await pinturaForcada(page, "selo e calendário", 2);
  });
}

test("A25: a 360 px o LCP da home continua o título do herói com os estilos da casa", async ({ page }) => {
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
  await page.goto("/");
  await page.locator("#servicos .lista-servicos svg.icone-desenho").first().waitFor({ timeout: 90_000 });
  await page.waitForTimeout(1500);
  const lcp = await page.evaluate(() => (window as unknown as { __lcp: string[] }).__lcp);
  expect(lcp.at(-1)).toBe("h1");
});
