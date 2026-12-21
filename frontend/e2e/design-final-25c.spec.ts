import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { API_URL, primeiroServicoDaLista } from "./apoio";

// Fatia 25C-1 (D-25C-4, D-25C-8): /agendar como nas telas C02 (390 px) e D01 (1440 px) do design final de 07/12/2026.
const CELULAR = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const TAMANHOS = [CELULAR, DESKTOP];
const TEMAS = [
  { nome: "escuro", tema: "escuro", contraste: undefined },
  { nome: "claro", tema: "claro", contraste: undefined },
  { nome: "alto contraste", tema: "escuro", contraste: "alto" },
] as const;
/** Larguras do A56: o limite do cartão lateral é 60rem = 960 px, então medimos dos dois lados dele. */
const LARGURAS_DO_CLS = [
  { width: 360, height: 800 },
  CELULAR,
  { width: 768, height: 1024 },
  { width: 959, height: 900 },
  { width: 960, height: 900 },
  { width: 961, height: 900 },
  DESKTOP,
];
/** A mesma chave do painel de acessibilidade (A+): o passo 2 é o texto a 125%. */
const CHAVE_DAS_PREFERENCIAS = "altas-horas:preferencias";

async function aplicarTema(page: Page, t: (typeof TEMAS)[number]) {
  await page.evaluate(({ tema, contraste }) => {
    const html = document.documentElement;
    html.dataset.theme = tema;
    if (contraste) html.dataset.contraste = contraste;
    else delete html.dataset.contraste;
  }, t);
}

async function primeiroServico(page: Page): Promise<string> {
  const servicos = await (await page.request.get(`${API_URL}/servicos`)).json();
  return servicos[0].id as string;
}

/** /agendar com o primeiro serviço escolhido e os dias e horários já na tela. */
async function agendarPronto(page: Page) {
  const servicoId = await primeiroServico(page);
  await page.goto(`/agendar?servicoId=${servicoId}`);
  await page.locator(".fila-dias input[type='radio']").first().waitFor({ timeout: 90_000 });
  await expect(page.locator(".dia-chip-espera")).toHaveCount(0);
  await page.locator(".chip-horario").first().waitFor({ timeout: 90_000 });
  await page.waitForLoadState("networkidle");
}

/** Espera por condição (fontes carregadas e dois quadros pintados), não por tempo fixo, antes de ler o CLS ou tirar o print. */
const assentar = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));
  });

type Fonte = { no: string; antes: number[]; depois: number[] };
type Deslocamento = { valor: number; em: number; fontes: Fonte[] };

const medirCls = async (page: Page, opcoes: { semOZoomInicial?: boolean } = {}) => {
  await page.addInitScript((semOZoomInicial) => {
    const w = window as unknown as { __cls: number; __clsEntradas: Deslocamento[] };
    w.__cls = 0;
    w.__clsEntradas = [];
    const retangulo = (r: DOMRectReadOnly) => [r.x, r.y, r.width, r.height].map(Math.round);
    const nome = (n: Node | null) => {
      const e = n instanceof Element ? n : n?.parentElement;
      const titulo = e?.querySelector("h1, h2")?.textContent?.trim().slice(0, 24);
      return e
        ? `${e.tagName.toLowerCase()}${titulo ? `[${titulo}]` : ""}${e.id ? `#${e.id}` : ""}${e.getAttribute("class") ? `.${e.getAttribute("class")!.trim().split(/\s+/).join(".")}` : ""}`
        : "(sem nó)";
    };
    // O painel de acessibilidade aplica o zoom guardado ao montar (useEffect). Esse salto inicial é da preferência, não da
    // tela: com `semOZoomInicial` ele é descartado (ver o relatório da revisão: aplicar o zoom antes da pintura é outro item).
    let zoomEm = -Infinity;
    if (semOZoomInicial)
      new MutationObserver(() => {
        if (document.body?.style.zoom && zoomEm === -Infinity) zoomEm = performance.now();
      }).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ["style"] });
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
        sources?: { node: Node | null; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }[];
      })[])
        if (!e.hadRecentInput && !(e.startTime >= zoomEm - 50 && e.startTime <= zoomEm + 150)) {
          w.__cls += e.value;
          w.__clsEntradas.push({
            valor: e.value,
            em: Math.round(e.startTime),
            fontes: (e.sources ?? []).map((f) => ({
              no: nome(f.node),
              antes: retangulo(f.previousRect),
              depois: retangulo(f.currentRect),
            })),
          });
        }
    }).observe({ type: "layout-shift", buffered: true });
  }, opcoes.semOZoomInicial ?? false);
};

/** CLS abaixo de 0,01; quando passa, a mensagem do erro e o anexo dizem QUEM se moveu (entry.sources). */
async function conferirCls(page: Page, testInfo: TestInfo, rotulo: string) {
  const { cls, entradas } = await page.evaluate(() => {
    const w = window as unknown as { __cls: number; __clsEntradas: Deslocamento[] };
    return { cls: w.__cls, entradas: w.__clsEntradas };
  });
  if (cls >= 0.01) {
    const relatorio = JSON.stringify({ rotulo, cls, entradas }, null, 1);
    console.log(`CLS ${rotulo}: ${cls}\n${relatorio}`);
    await testInfo.attach(`cls-${rotulo}.json`, { body: relatorio, contentType: "application/json" });
  }
  expect(cls, `CLS ${rotulo}: ${JSON.stringify(entradas)}`).toBeLessThan(0.01);
}

test("A40: a 390 px, passos, cartão do serviço com Trocar, 4 dias livres e horários de hora cheia", async ({
  page,
}) => {
  await page.setViewportSize(CELULAR);
  await page.goto("/agendar");
  // sem serviço escolhido, a lista; escolhido, o cartão toma o lugar dela
  await page.locator("label.opcao").first().waitFor({ timeout: 90_000 });
  await primeiroServicoDaLista(page).click();

  const passos = page.getByRole("navigation", { name: "Etapas do agendamento" }).getByRole("listitem");
  await expect(passos).toHaveText([/1 · Horário/, /2 · Pagamento/, /3 · Confirmação/]);
  await expect(passos.nth(0)).toHaveAttribute("aria-current", "step");

  const cartao = page.locator(".cartao-servico");
  await expect(cartao).toBeVisible();
  await expect(cartao).toContainText("60 min");
  await expect(cartao).toContainText(/R\$ \d+/);
  await expect(page.getByRole("radiogroup", { name: "Serviços" })).toHaveCount(0);

  const dias = page.locator(".fila-dias input[type='radio']");
  await expect(dias.first()).toBeAttached({ timeout: 90_000 });
  await expect(page.locator(".dia-chip-espera")).toHaveCount(0);
  await expect(dias).toHaveCount(4);
  await expect(page.locator(".fila-dias .dia-chip").first()).toHaveText(/^[a-zçáéú]{3} \d{1,2} [a-z]{3}$/);

  const chips = page.locator(".chip-horario");
  await expect(chips.first()).toBeVisible({ timeout: 90_000 });
  for (const texto of await chips.allTextContents()) expect(texto.trim()).toMatch(/^\d{2}:00( indisponível)?$/);
  for (const riscado of await page.locator(".chip-indisponivel input").all()) await expect(riscado).toBeDisabled();

  // Trocar reabre a lista de serviços
  await page.getByRole("button", { name: "Trocar" }).click();
  await expect(page.getByRole("radiogroup", { name: "Serviços" })).toBeVisible();
});

test("A42: a 1440 px, fila de 8 dias, lista de serviços com + Ver todos os serviços e a linha do WhatsApp do Eduardo", async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  const servicoId = await primeiroServico(page);
  await page.goto(`/agendar?servicoId=${servicoId}`);
  const dias = page.locator(".fila-dias input[type='radio']");
  await expect(dias.first()).toBeAttached({ timeout: 90_000 });
  await expect(page.locator(".dia-chip-espera")).toHaveCount(0);
  await expect(dias).toHaveCount(8);
  await expect(dias.first()).toBeChecked();

  // D01: cartões com caixa de marcar (multisseleção até 4)
  const lista = page.getByRole("group", { name: "Serviços" });
  await expect(lista.getByRole("checkbox")).toHaveCount(3);
  await expect(lista.getByRole("checkbox", { checked: true })).toHaveCount(1);
  await page.getByRole("button", { name: "+ Ver todos os serviços" }).click();
  expect(await lista.getByRole("checkbox").count()).toBeGreaterThan(3);

  const link = page.getByRole("link", { name: /^Pergunte ao \S+ no WhatsApp/ });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", /^https:\/\/wa\.me\/55\d{10,11}$/);
  await expect(page.getByText("Não achou o corte que quer?")).toBeVisible();
});

for (const tamanho of TAMANHOS)
  test(`A43: um só 'Seu agendamento', ${tamanho.width >= 960 ? "cartão lateral sticky" : "rodapé fixo"} (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await agendarPronto(page);
    await expect(page.getByRole("complementary", { name: "Seu agendamento" })).toHaveCount(1);
    await expect(page.locator("aside")).toHaveCount(1);
    const cartao = page.getByRole("complementary", { name: "Seu agendamento" });
    const continuar = cartao.getByRole("button", { name: "Continuar" });
    await expect(continuar).toBeDisabled();

    if (tamanho.width >= 960) {
      await expect(cartao).toHaveCSS("position", "sticky");
      await expect(cartao.getByRole("heading", { name: "Seu agendamento" })).toBeVisible();
      await expect(cartao).toContainText("Escolha um horário ao lado");
    } else {
      await expect(cartao).toHaveCSS("position", "fixed");
      const caixa = await cartao.boundingBox();
      expect(caixa!.y + caixa!.height).toBeGreaterThanOrEqual(tamanho.height - 1);
      expect(Math.round(caixa!.width)).toBe(tamanho.width);
      await expect(cartao).toContainText("Escolha um horário");
    }

    await page.locator(".chip-horario:not(.chip-indisponivel)").first().click();
    await expect(continuar).toBeEnabled();
    const linha = cartao.locator(".seu-agendamento-linha");
    await expect(linha).toHaveText(/^[A-Z][a-zçáéú]{2}, \d{2}\/\d{2} · \d{2}:00 · .+ R\$ \d+/);
    if (tamanho.width >= 960) {
      for (const rotulo of ["Serviço", "Duração", "Com", "Dia", "Total"])
        await expect(cartao.getByText(rotulo, { exact: true })).toBeVisible();
    }
    // dias e horários são rádios: a seta muda a escolha
    const dia = page.locator(".fila-dias input[type='radio']").first();
    await dia.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".fila-dias input[type='radio']").nth(1)).toBeChecked();
  });

for (const tamanho of TAMANHOS)
  test(`A55: /agendar só em preto, branco e cinzas, com a faixa tracejada no topo e no fim e o título em Playfair (${tamanho.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(tamanho);
    await agendarPronto(page);
    const r = await page.evaluate(() => {
      const rgb = (s: string) => (s.match(/[\d.]+/g) ?? []).map(Number);
      const saturada = (s: string) =>
        (s.match(/rgba?\([^)]*\)/g) ?? []).some((c) => {
          const [r, g, b, a = 1] = rgb(c);
          return a > 0.05 && Math.max(r, g, b) - Math.min(r, g, b) > 30;
        });
      const ruins: string[] = [];
      for (const el of Array.from(document.querySelectorAll<Element>("body, body *"))) {
        if (el.closest("img, picture, video, iframe, noscript, script, style") || !el.getClientRects().length) continue;
        const e = getComputedStyle(el);
        for (const prop of [
          "color",
          "backgroundColor",
          "backgroundImage",
          "borderTopColor",
          "outlineColor",
          "fill",
          "stroke",
        ] as const)
          if (saturada(e[prop])) ruins.push(`${el.tagName.toLowerCase()}.${el.getAttribute("class") ?? ""} ${prop}`);
      }
      const faixas = Array.from(document.querySelectorAll<HTMLElement>(".faixa-tracejada"));
      const botao = document.querySelector<HTMLElement>(".seu-agendamento .botao-principal");
      const principal = getComputedStyle(botao!);
      return {
        ruins: Array.from(new Set(ruins)),
        faixas: faixas.map((f) => ({
          fundo: getComputedStyle(f).backgroundImage,
          oculta: f.getAttribute("aria-hidden"),
        })),
        h1: getComputedStyle(document.querySelector("h1")!).fontFamily,
        botaoFundo: principal.backgroundColor,
        botaoTexto: principal.color,
        rolagem: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(r.ruins).toEqual([]);
    expect(r.faixas).toHaveLength(2);
    for (const f of r.faixas) {
      expect(f.fundo).toMatch(/repeating-linear-gradient/);
      expect(f.oculta).toBe("true");
    }
    expect(r.h1).toMatch(/Playfair/i);
    expect(r.botaoFundo).not.toBe(r.botaoTexto);
    expect(r.rolagem).toBeLessThanOrEqual(0);
  });

for (const tamanho of LARGURAS_DO_CLS) {
  test(`A56: CLS do /agendar abaixo de 0,01 (${tamanho.width}px)`, async ({ page }, testInfo) => {
    await page.setViewportSize(tamanho);
    await medirCls(page);
    await agendarPronto(page);
    await assentar(page);
    await conferirCls(page, testInfo, `${tamanho.width}px`);
  });
}

// O A+ do painel de acessibilidade (zoom do corpo) é o jeito do projeto de ampliar o texto: a CSP proíbe style= e o
// Playwright não muda a fonte-base do navegador. Com o corpo a 125% o cartão lateral continua entrando em 960 px.
test("A56: CLS do /agendar abaixo de 0,01 a 960 px com o texto a 125% (A+ do painel de acessibilidade)", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 960, height: 900 });
  await page.addInitScript(
    ([chave]) =>
      window.localStorage.setItem(
        chave,
        JSON.stringify({ passo: 2, claro: false, contraste: false, semAnimacao: false }),
      ),
    [CHAVE_DAS_PREFERENCIAS],
  );
  await medirCls(page, { semOZoomInicial: true });
  await agendarPronto(page);
  await assentar(page);
  expect(await page.evaluate(() => document.body.style.zoom)).toBe("1.25");
  await conferirCls(page, testInfo, "960px-125");
});

for (const tamanho of TAMANHOS)
  test(`A57: axe WCAG 2.2 AA sem violação em /agendar nos três temas (${tamanho.width}px)`, async ({ page }) => {
    await page.setViewportSize(tamanho);
    await agendarPronto(page);
    await page.locator(".chip-horario:not(.chip-indisponivel)").first().click();
    for (const t of TEMAS) {
      await aplicarTema(page, t);
      const r = await new AxeBuilder({ page }).withTags(["wcag22aa"]).analyze();
      expect(
        r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
        `tema ${t.nome}`,
      ).toEqual([]);
    }
  });

for (const tamanho of TAMANHOS)
  test(`A58: print do /agendar a ${tamanho.width} px (tema escuro) como anexo do teste`, async ({ page }, testInfo) => {
    await page.setViewportSize(tamanho);
    await agendarPronto(page);
    await page.locator(".chip-horario:not(.chip-indisponivel)").first().click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator(".chip-horario input:checked")).toHaveCount(1);
    await assentar(page);
    const imagem = await page.screenshot({ fullPage: tamanho.width >= 960 });
    // PNG: a largura (4 bytes, big-endian) fica logo depois de "IHDR", no byte 16; tem de ser a do viewport (em pixels do aparelho)
    const escala = await page.evaluate(() => window.devicePixelRatio);
    expect(imagem.subarray(1, 4).toString("ascii")).toBe("PNG");
    expect(imagem.readUInt32BE(16)).toBe(tamanho.width * escala);
    expect(imagem.readUInt32BE(20)).toBeGreaterThanOrEqual(tamanho.height * escala);
    await testInfo.attach(`agendar-${tamanho.width}.png`, { body: imagem, contentType: "image/png" });
  });
