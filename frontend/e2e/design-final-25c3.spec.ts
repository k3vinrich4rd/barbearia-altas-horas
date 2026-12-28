import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  API_URL,
  cadastrarCliente,
  emailUnico,
  escolherHorario,
  horarioLivre,
  pagarComPixESimular,
  preencherVisitante,
} from "./apoio";

// Fatia 25C-3: confirmação (C09 e D06), WhatsApp com mensagem pronta (C10 e D07) e Meus agendamentos (C11 e D08).
// Critérios A52 a A54 e, nas três rotas, A55 a A58.
const CELULAR = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const TAMANHOS = [CELULAR, DESKTOP];
const TEMAS = [
  { nome: "escuro", tema: "escuro", contraste: undefined },
  { nome: "claro", tema: "claro", contraste: undefined },
  { nome: "alto contraste", tema: "escuro", contraste: "alto" },
] as const;
/** O cartão lateral entra a 60rem = 960 px: medimos dos dois lados dele. */
const LARGURAS_DO_CLS = [
  { width: 360, height: 800 },
  CELULAR,
  { width: 768, height: 1024 },
  { width: 959, height: 900 },
  { width: 960, height: 900 },
  { width: 961, height: 900 },
  DESKTOP,
];

async function aplicarTema(page: Page, t: (typeof TEMAS)[number]) {
  await page.evaluate(({ tema, contraste }) => {
    const html = document.documentElement;
    html.dataset.theme = tema;
    if (contraste) html.dataset.contraste = contraste;
    else delete html.dataset.contraste;
  }, t);
}

/** Espera por condição (fontes carregadas e dois quadros pintados), não por tempo fixo, antes de ler o CLS ou tirar o print. */
const assentar = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));
  });

type Deslocamento = { valor: number; em: number; no: string[] };

const medirCls = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __cls: number; __clsEntradas: Deslocamento[] };
    w.__cls = 0;
    w.__clsEntradas = [];
    const nome = (n: Node | null) => {
      const e = n instanceof Element ? n : n?.parentElement;
      return e ? `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}.${(e.getAttribute("class") ?? "").trim().split(/\s+/).join(".")}` : "(sem nó)";
    };
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
        sources?: { node: Node | null }[];
      })[])
        if (!e.hadRecentInput) {
          w.__cls += e.value;
          w.__clsEntradas.push({
            valor: e.value,
            em: Math.round(e.startTime),
            no: (e.sources ?? []).map((f) => nome(f.node)),
          });
        }
    }).observe({ type: "layout-shift", buffered: true });
  });

/** CLS abaixo de 0,01; quando falha, a mensagem e o anexo dizem QUEM se moveu. */
async function conferirCls(page: Page, testInfo: TestInfo, rotulo: string) {
  const { cls, entradas } = await page.evaluate(() => {
    const w = window as unknown as { __cls: number; __clsEntradas: Deslocamento[] };
    return { cls: w.__cls, entradas: w.__clsEntradas };
  });
  if (cls >= 0.01)
    await testInfo.attach(`cls-${rotulo}.json`, {
      body: JSON.stringify({ rotulo, cls, entradas }, null, 1),
      contentType: "application/json",
    });
  expect(cls, `CLS ${rotulo}: ${JSON.stringify(entradas)}`).toBeLessThan(0.01);
}

/** Só preto, branco e cinzas, faixa tracejada no topo e no fim, título em Playfair e sem rolagem horizontal (A55). */
async function conferirVisual(page: Page) {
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
      for (const prop of ["color", "backgroundColor", "backgroundImage", "borderTopColor", "outlineColor", "fill", "stroke"] as const)
        if (saturada(e[prop])) ruins.push(`${el.tagName.toLowerCase()}.${el.getAttribute("class") ?? ""} ${prop}`);
    }
    const faixas = Array.from(document.querySelectorAll<HTMLElement>(".faixa-tracejada"));
    return {
      ruins: Array.from(new Set(ruins)),
      faixas: faixas.map((f) => getComputedStyle(f).backgroundImage),
      h1: getComputedStyle(document.querySelector("h1")!).fontFamily,
      rolagem: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  expect(r.ruins).toEqual([]);
  expect(r.faixas).toHaveLength(2);
  for (const f of r.faixas) expect(f).toMatch(/repeating-linear-gradient/);
  expect(r.h1).toMatch(/Playfair/i);
  expect(r.rolagem).toBeLessThanOrEqual(0);
}

async function conferirAxe(page: Page, onde: string) {
  for (const t of TEMAS) {
    await aplicarTema(page, t);
    const r = await new AxeBuilder({ page }).withTags(["wcag22aa"]).analyze();
    expect(
      r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
      `${onde}, tema ${t.nome}`,
    ).toEqual([]);
  }
}

/** Reserva do visitante pela tela, paga com Pix simulado, e chega na confirmação. */
async function reservaPagaDoVisitante(page: Page, request: Parameters<typeof horarioLivre>[0]) {
  await escolherHorario(page, await horarioLivre(request));
  await preencherVisitante(page, { nome: "Visitante da Confirmação", email: emailUnico("conf"), whatsapp: "11900000007" });
  await pagarComPixESimular(page);
  await expect(page.getByRole("heading", { level: 1, name: "Pagou, o horário é seu." })).toBeVisible();
}

async function prontoWhatsapp(page: Page) {
  const servicos = await (await page.request.get(`${API_URL}/servicos`)).json();
  await page.goto(`/agendar?via=whatsapp&servicoId=${servicos[0].id}`);
  await page.locator(".fila-dias input[type='radio']").first().waitFor({ timeout: 90_000 });
  await expect(page.locator(".dia-chip-espera")).toHaveCount(0);
  await page.locator(".chip-horario").first().waitFor({ timeout: 90_000 });
  await page.waitForLoadState("networkidle");
}

test("A52: confirmação do visitante a 390 e a 1440 px: título com em, dia e serviço, código tracejado, botões e Voltar ao início; CLS < 0,01", async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(240_000);
  await medirCls(page);
  await page.setViewportSize(CELULAR);
  await reservaPagaDoVisitante(page, request);
  for (const tamanho of TAMANHOS) {
    await page.setViewportSize(tamanho);
    await page.reload();
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toHaveText("Pagou, o horário é seu.");
    await expect(h1.locator("em")).toHaveText("seu.");
    await expect(page.locator(".confirmacao-linha")).toHaveText(
      tamanho.width >= 960
        ? /^\p{Lu}\p{Ll}+, \d{2}\/\d{2}, das \d{2}:\d{2} às \d{2}:\d{2} · .+/u
        : /^\p{Lu}\p{Ll}+, \d{2}\/\d{2}, às \d{2}:\d{2} · .+/u,
    );
    const codigo = page.locator(".codigo-reserva input");
    await expect(codigo).toHaveValue(/.+/);
    expect(await page.locator(".codigo-reserva").evaluate((e) => getComputedStyle(e).borderTopStyle)).toBe("dashed");
    expect(await codigo.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/mono|Consolas|Menlo/i);
    await expect(page.getByText("Guarde o código. O link da reserva foi para o seu e-mail.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Adicionar à minha agenda" })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Falar com o Eduardo/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Voltar ao início" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await assentar(page);
    await conferirCls(page, testInfo, `confirmacao-visitante-${tamanho.width}px`);
  }
});

test("A53: /agendar?via=whatsapp: aviso, serviço com Trocar (390) ou lista (1440), mensagem que vai pronta igual ao link e sem passos", async ({
  page,
}) => {
  test.setTimeout(180_000);
  for (const tamanho of TAMANHOS) {
    await page.setViewportSize(tamanho);
    await prontoWhatsapp(page);
    await expect(page.getByRole("heading", { level: 1, name: /^Horários livres do / })).toBeVisible();
    await expect(page.getByText(/^Aqui você só consulta\. O horário só fica seu quando o .+ confirmar\.$/)).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Etapas do agendamento" })).toHaveCount(0);
    if (tamanho.width < 960) await expect(page.getByRole("button", { name: "Trocar" })).toBeVisible();
    else await expect(page.getByRole("button", { name: "Trocar" })).toHaveCount(0);
    await page.locator(".chip-horario:not(.chip-indisponivel)").first().click();
    await page.getByLabel("Seu nome").fill("Lúcia");
    const caixa = page.locator(".mensagem-pronta");
    await expect(caixa.getByText("Mensagem que vai pronta")).toBeVisible();
    const exibida = (await caixa.locator(".mensagem-pronta-texto").textContent())!;
    expect(exibida).toContain("Meu nome é Lúcia.");
    const link = page.getByRole("link", { name: "Pedir este horário no WhatsApp (abre o WhatsApp)" });
    const href = (await link.getAttribute("href"))!;
    expect(href).toMatch(/^https:\/\/wa\.me\/55\d+\?text=/);
    expect(decodeURIComponent(href.slice(href.indexOf("text=") + 5))).toBe(exibida);
  }
});

test("A54: Meus agendamentos a 390 e a 1440 px: Próximo, CONFIRMADO, pago com Pix, Adicionar à agenda, Ver reserva, Agendar de novo e Atalhos; A55 a A58 nesta rota e na confirmação", async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(420_000);
  await cadastrarCliente(page, emailUnico("c3"));
  await escolherHorario(page, await horarioLivre(request));
  await pagarComPixESimular(page);
  await expect(page.getByRole("heading", { level: 1, name: "Pagou, o horário é seu." })).toBeVisible();
  const urlDaConfirmacao = new URL(page.url()).pathname;

  // A54
  for (const tamanho of TAMANHOS) {
    await page.setViewportSize(tamanho);
    await page.goto("/meus-agendamentos");
    const proximo = page.getByRole("region", { name: "Próximo" });
    await expect(proximo).toBeVisible();
    const cartao = proximo.getByRole("listitem").first();
    await expect(cartao).toHaveAttribute("data-destaque", "true");
    await expect(cartao).toContainText("Confirmado");
    await expect(cartao).toContainText(/R\$ \d+ · pago com Pix/);
    await expect(cartao.getByRole("button", { name: /^Adicionar à agenda ?: / })).toBeVisible();
    await expect(cartao.getByRole("link", { name: /^Ver reserva ?: / })).toHaveAttribute("href", /\/agendar\/confirmacao\//);
    const atalhos = page.getByRole("complementary", { name: "Atalhos" });
    await expect(atalhos.getByRole("link", { name: "Agendar de novo" })).toBeVisible();
    if (tamanho.width >= 960)
      await expect(atalhos.getByText("Para mudar um horário pago, fale com o Eduardo pelo WhatsApp.")).toBeVisible();
  }

  // issue 226: com a lista em erro, o cartão Atalhos some (o hidden vale mais que o display do rodapé fixo)
  await page.route("**/api/me/agendamentos**", (rota) => rota.fulfill({ status: 404, json: { status: 404, code: "NAO_ENCONTRADO" } }));
  await page.goto("/meus-agendamentos");
  await expect(page.locator("aside.atalhos")).toBeHidden();
  await expect(page.locator("aside.atalhos")).toHaveAttribute("hidden", "");
  await page.unroute("**/api/me/agendamentos**");

  // A55 a A58 nas duas rotas do cliente
  const rotas = [
    { nome: "meus-agendamentos", url: "/meus-agendamentos", pronta: () => expect(page.getByRole("region", { name: "Próximo" })).toBeVisible() },
    { nome: "confirmacao", url: urlDaConfirmacao, pronta: () => expect(page.getByRole("heading", { level: 1, name: "Pagou, o horário é seu." })).toBeVisible() },
  ];
  await medirCls(page);
  for (const rota of rotas) {
    for (const tamanho of LARGURAS_DO_CLS) {
      await page.setViewportSize(tamanho);
      await page.goto(rota.url);
      await rota.pronta();
      await page.waitForLoadState("networkidle");
      await assentar(page);
      await conferirCls(page, testInfo, `${rota.nome}-${tamanho.width}px`);
    }
    for (const tamanho of TAMANHOS) {
      await page.setViewportSize(tamanho);
      await page.goto(rota.url);
      await rota.pronta();
      await page.waitForLoadState("networkidle");
      await conferirVisual(page);
      await conferirAxe(page, `${rota.nome} a ${tamanho.width}px`);
      await aplicarTema(page, TEMAS[0]);
      await assentar(page);
      const imagem = await page.screenshot({ fullPage: tamanho.width >= 960 });
      expect(imagem.subarray(1, 4).toString("ascii")).toBe("PNG");
      await testInfo.attach(`${rota.nome}-${tamanho.width}.png`, { body: imagem, contentType: "image/png" });
    }
  }
});

test("A55 a A58: /agendar?via=whatsapp: visual, CLS < 0,01 de 360 a 1440 px, axe nos três temas e prints a 390 e 1440", async ({
  page,
}, testInfo) => {
  test.setTimeout(300_000);
  await medirCls(page);
  for (const tamanho of LARGURAS_DO_CLS) {
    await page.setViewportSize(tamanho);
    await prontoWhatsapp(page);
    await assentar(page);
    await conferirCls(page, testInfo, `whatsapp-${tamanho.width}px`);
  }
  for (const tamanho of TAMANHOS) {
    await page.setViewportSize(tamanho);
    await prontoWhatsapp(page);
    await page.locator(".chip-horario:not(.chip-indisponivel)").first().click();
    await page.getByLabel("Seu nome").fill("Lúcia");
    await expect(page.locator(".mensagem-pronta")).toBeVisible();
    await conferirVisual(page);
    await conferirAxe(page, `whatsapp a ${tamanho.width}px`);
    await aplicarTema(page, TEMAS[0]);
    await page.evaluate(() => window.scrollTo(0, 0));
    await assentar(page);
    const imagem = await page.screenshot({ fullPage: tamanho.width >= 960 });
    expect(imagem.subarray(1, 4).toString("ascii")).toBe("PNG");
    await testInfo.attach(`whatsapp-${tamanho.width}.png`, { body: imagem, contentType: "image/png" });
  }
});
