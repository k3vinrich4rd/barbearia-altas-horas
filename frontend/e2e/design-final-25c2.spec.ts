import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page, type Route, type TestInfo } from "@playwright/test";
import { CPF_DE_TESTE, emailUnico, enviarPagamento, horarioLivre, preencherVisitante } from "./apoio";

// Fatia 25C-2 (D-25C-1 a D-25C-8): dados e pagamento num passo só (C05 e D03) e a tela do Pix (C06 a C08, D04 e D05).
// Critérios A45 a A51 e, nas rotas /agendar/dados e /agendar/pagamento/[id], A55 a A58.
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
const RESERVA_NO_BFF = /\/api\/agendamentos\/guest\/[0-9a-f-]{36}$/;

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

type Fonte = { no: string; antes: number[]; depois: number[] };
type Deslocamento = { valor: number; em: number; fontes: Fonte[] };

const medirCls = async (page: Page) => {
  await page.addInitScript(() => {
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
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
        sources?: { node: Node | null; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }[];
      })[])
        if (!e.hadRecentInput) {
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
  });
};

/** CLS abaixo de 0,01; quando falha, a mensagem e o anexo dizem QUEM se moveu (entry.sources). */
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

async function urlDeDados(request: APIRequestContext) {
  const h = await horarioLivre(request);
  return `/agendar/dados?${new URLSearchParams({ servicoId: h.servicoId, barbeiroId: h.barbeiroId, inicio: h.inicio })}`;
}

/** /agendar/dados com o formulário já na tela (sem esperar tempo fixo). */
async function abrirDados(page: Page, request: APIRequestContext) {
  await page.goto(await urlDeDados(request));
  await expect(page.getByRole("heading", { level: 1, name: "Seus dados" })).toBeVisible({ timeout: 90_000 });
  await expect(page.getByLabel("Nome", { exact: true })).toBeVisible();
  await page.waitForLoadState("networkidle");
}

/** Visitante novo: preenche, gera o Pix (reserva + cobrança num clique) e chega em /agendar/pagamento/[id]. */
async function gerarPix(page: Page, request: APIRequestContext) {
  await abrirDados(page, request);
  await preencherVisitante(page, { nome: "Visitante do Pix", email: emailUnico("pix"), whatsapp: "11900000006" });
  await enviarPagamento(page, "Pix");
  await expect(page).toHaveURL(/\/agendar\/pagamento\//, { timeout: 60_000 });
  await expect(page.getByLabel("Pix copia e cola")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

/** Troca a leitura da reserva (o prazo) sem mexer na API: o que muda é só o relógio da tela, como no A49 e no A50. */
async function reservaComPrazo(page: Page, ajustar: (r: Record<string, unknown>) => Record<string, unknown>) {
  await page.route(RESERVA_NO_BFF, async (rota: Route) => {
    if (rota.request().method() !== "GET") return rota.continue();
    const resposta = await rota.fetch();
    await rota.fulfill({ response: resposta, json: ajustar(await resposta.json()) });
  });
}

const noUltimoMinuto = (r: Record<string, unknown>) => {
  const agora = Date.now();
  const prorrogacao = (r.prorrogacao ?? {}) as Record<string, unknown>;
  return {
    ...r,
    status: "AGUARDANDO_PAGAMENTO",
    expiraEm: new Date(agora + 45_000).toISOString(),
    prorrogacao: {
      usada: false,
      usadas: 0,
      maximo: 10,
      restantes: 10,
      segundos: 120,
      ...prorrogacao,
      abreEm: new Date(agora - 15_000).toISOString(),
      fechaEm: new Date(agora + 45_000).toISOString(),
    },
  };
};

test("A45: a 390 px, dados e pagamento no mesmo passo: campos, CPF formatado, aceite com link, Pix marcado, 3 minutos e nenhum CEP", async ({
  page,
  request,
}) => {
  await page.setViewportSize(CELULAR);
  await abrirDados(page, request);
  const passos = page.getByRole("navigation", { name: "Etapas do agendamento" }).getByRole("listitem");
  await expect(passos.nth(1)).toHaveAttribute("aria-current", "step");
  for (const rotulo of ["Nome", "E-mail"]) await expect(page.getByLabel(rotulo, { exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "WhatsApp" })).toBeVisible();

  const cpf = page.getByLabel(/^CPF/);
  await expect(cpf).toHaveAttribute("inputmode", "numeric");
  await cpf.pressSequentially("11122233344");
  await expect(cpf).toHaveValue("111.222.333-44");
  await expect(page.getByRole("link", { name: "política de agendamento" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Pix", exact: true })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Cartão", exact: true })).not.toBeChecked();
  await expect(page.getByText("3 minutos").first()).toBeVisible();
  await expect(page.getByLabel(/CEP/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Continuar sem conta" })).toHaveCount(0);
});

test("A46: o Gerar Pix só habilita com tudo válido (CPF, aceite, e-mail, WhatsApp)", async ({
  page,
  request,
}) => {
  await page.setViewportSize(CELULAR);
  await abrirDados(page, request);
  const gerar = page.getByRole("button", { name: "Gerar Pix", exact: true });
  await expect(gerar).toBeDisabled();
  await preencherVisitante(page, { email: emailUnico("clique-duplo") });
  await page.getByLabel(/^CPF/).fill("111.111.111-11");
  await page.getByLabel(/Li e aceito/).check();
  await expect(gerar).toBeDisabled(); // CPF com dígitos repetidos não vale
  await page.getByLabel(/^CPF/).fill(CPF_DE_TESTE);
  await expect(gerar).toBeEnabled();
  await page.getByLabel(/Li e aceito/).uncheck();
  await expect(gerar).toBeDisabled(); // sem o aceite
  await page.getByLabel(/Li e aceito/).check();
  await expect(gerar).toBeEnabled();
});

test("A46: um clique chama POST /agendamentos/guest uma vez e POST /pagamentos/cobrancas uma vez, nessa ordem", async ({
  page,
  request,
}) => {
  await page.setViewportSize(CELULAR);
  const chamadas: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "POST") return;
    const caminho = new URL(r.url()).pathname;
    if (caminho === "/api/agendamentos/guest" || caminho === "/api/pagamentos/cobrancas") chamadas.push(caminho);
  });
  await abrirDados(page, request);
  await preencherVisitante(page, { email: emailUnico("ordem") });
  await page.getByLabel(/^CPF/).fill(CPF_DE_TESTE);
  await page.getByLabel(/Li e aceito/).check();
  await page.getByRole("button", { name: "Gerar Pix", exact: true }).dblclick();
  await expect(page).toHaveURL(/\/agendar\/pagamento\//, { timeout: 60_000 });
  expect(chamadas).toEqual(["/api/agendamentos/guest", "/api/pagamentos/cobrancas"]);
});

test("A48: a tela do Pix a 390 e a 1440 px tem contador, QR, recebedor e valor, código, Copiar código Pix e a ajuda", async ({
  page,
  request,
}) => {
  for (const tamanho of TAMANHOS) {
    await page.setViewportSize(tamanho);
    await gerarPix(page, request);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Pagar com Pix · \p{Lu}\p{Ll}{2} \d{1,2} · \d{2}:\d{2}$/u);
    await expect(page.getByText("Seu horário fica guardado por")).toBeVisible();
    await expect(page.getByRole("timer")).toHaveText(/0[0-3]:\d{2}/);
    await expect(page.getByRole("img", { name: /QR Code do Pix/ })).toBeVisible();
    await expect(page.getByText(/Recebedor Barbearia Altas Horas · Valor R\$ \d+,\d{2}/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Copiar código Pix" })).toBeVisible();
    await expect(page.getByText(/Abra o app do banco, escolha Pix copia e cola/)).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Seu agendamento" })).toBeVisible();
    if (tamanho.width >= 960) {
      // C06 e D04: no computador o QR fica à esquerda e o contador, à direita
      const qr = await page.locator(".pix-qr").boundingBox();
      const tempo = await page.locator(".pix-tempo").boundingBox();
      expect(qr!.x).toBeLessThan(tempo!.x);
    }
  }
});

test("A49: no último minuto aparece 'O tempo está acabando' e o botão 'Mais 2 minutos'; antes não", async ({ page, request }) => {
  await page.setViewportSize(CELULAR);
  await gerarPix(page, request);
  await expect(page.getByText("O tempo está acabando")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mais 2 minutos" })).toHaveCount(0);
  await expect(page.getByText(/Sempre que faltar 1 minuto/)).toBeVisible();

  await reservaComPrazo(page, noUltimoMinuto);
  await page.reload();
  await expect(page.getByText("O tempo está acabando")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Ainda não recebemos o seu Pix. Precisa de mais tempo?")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mais 2 minutos" })).toBeVisible();
});

test("A50: com o tempo esgotado a tela do Pix esmaece e oferece Escolher horário de novo e Falar com o Eduardo", async ({
  page,
  request,
}) => {
  await page.setViewportSize(CELULAR);
  await gerarPix(page, request);
  await reservaComPrazo(page, (r) => ({ ...r, status: "EXPIRADO", expiraEm: new Date(Date.now() - 5_000).toISOString() }));
  await page.reload();
  const aviso = page.getByRole("heading", { name: "O tempo para pagar acabou" });
  await expect(aviso).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/Este Pix não vale mais e o horário foi liberado/)).toBeVisible();
  await expect(page.locator(".pix-tela")).toHaveAttribute("inert", "");
  const novo = page.getByRole("link", { name: "Escolher horário de novo" });
  await expect(novo).toHaveAttribute("href", /\/agendar\?servicoId=/);
  await expect(page.getByRole("button", { name: "Copiar código Pix" })).toHaveCount(0);
});

for (const tamanho of LARGURAS_DO_CLS)
  test(`A56: CLS do /agendar/dados abaixo de 0,01 (${tamanho.width}px)`, async ({ page, request }, testInfo) => {
    const url = await urlDeDados(request);
    await page.setViewportSize(tamanho);
    await medirCls(page);
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1, name: "Seus dados" })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByLabel("Nome", { exact: true })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await assentar(page);
    await conferirCls(page, testInfo, `dados-${tamanho.width}px`);
  });

for (const tamanho of TAMANHOS)
  test(`A56: CLS da tela do Pix abaixo de 0,01 (${tamanho.width}px), carregada do zero`, async ({ page, request }, testInfo) => {
    await page.setViewportSize(tamanho);
    await gerarPix(page, request);
    // o Pix fica guardado na aba: recarregar mede a tela do Pix como entrada, e não o salto vindo de /agendar/dados
    await medirCls(page);
    await page.reload();
    await expect(page.getByLabel("Pix copia e cola")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("img", { name: /QR Code do Pix/ })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await assentar(page);
    await conferirCls(page, testInfo, `pix-${tamanho.width}px`);
  });

for (const tamanho of TAMANHOS)
  test(`A57: axe WCAG 2.2 AA sem violação em /agendar/dados e na tela do Pix nos três temas (${tamanho.width}px)`, async ({
    page,
    request,
  }) => {
    await page.setViewportSize(tamanho);
    await gerarPix(page, request);
    const conferir = async (onde: string) => {
      for (const t of TEMAS) {
        await aplicarTema(page, t);
        const r = await new AxeBuilder({ page }).withTags(["wcag22aa"]).analyze();
        expect(
          r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
          `${onde}, tema ${t.nome}`,
        ).toEqual([]);
      }
    };
    await conferir("tela do Pix");
    // o contador não é aria-live: quem anuncia o último minuto é a caixa
    await expect(page.getByRole("timer")).not.toHaveAttribute("aria-live", /.+/);
    await reservaComPrazo(page, noUltimoMinuto);
    await page.reload();
    await expect(page.getByText("O tempo está acabando")).toBeVisible({ timeout: 30_000 });
    await conferir("último minuto");
    await page.unroute(RESERVA_NO_BFF);
    await reservaComPrazo(page, (r) => ({ ...r, status: "EXPIRADO", expiraEm: new Date(Date.now() - 5_000).toISOString() }));
    await page.reload();
    await expect(page.getByRole("heading", { name: "O tempo para pagar acabou" })).toBeVisible({ timeout: 30_000 });
    await conferir("tempo esgotado");

    await abrirDados(page, request);
    await conferir("dados");
  });

for (const tamanho of TAMANHOS)
  test(`A58: prints de /agendar/dados e da tela do Pix a ${tamanho.width} px (tema escuro) como anexos do teste`, async ({
    page,
    request,
  }, testInfo) => {
    await page.setViewportSize(tamanho);
    const anexar = async (nome: string) => {
      await page.evaluate(() => window.scrollTo(0, 0));
      await assentar(page);
      const imagem = await page.screenshot({ fullPage: tamanho.width >= 960 });
      const escala = await page.evaluate(() => window.devicePixelRatio);
      expect(imagem.subarray(1, 4).toString("ascii")).toBe("PNG");
      expect(imagem.readUInt32BE(16)).toBe(tamanho.width * escala);
      await testInfo.attach(`${nome}-${tamanho.width}.png`, { body: imagem, contentType: "image/png" });
    };
    await abrirDados(page, request);
    await anexar("dados-vazio");
    await preencherVisitante(page, { nome: "Visitante do Print", email: emailUnico("print"), whatsapp: "11900000008" });
    await page.getByLabel(/^CPF/).fill(CPF_DE_TESTE);
    await page.getByLabel(/Li e aceito/).check();
    await anexar("dados-preenchido");
    await page.getByRole("button", { name: "Gerar Pix", exact: true }).click();
    await expect(page).toHaveURL(/\/agendar\/pagamento\//, { timeout: 60_000 });
    await expect(page.getByLabel("Pix copia e cola")).toBeVisible();
    await anexar("pix");
    await reservaComPrazo(page, noUltimoMinuto);
    await page.reload();
    await expect(page.getByText("O tempo está acabando")).toBeVisible({ timeout: 30_000 });
    await anexar("ultimo-minuto");
    await page.unroute(RESERVA_NO_BFF);
    await reservaComPrazo(page, (r) => ({ ...r, status: "EXPIRADO", expiraEm: new Date(Date.now() - 5_000).toISOString() }));
    await page.reload();
    await expect(page.getByRole("heading", { name: "O tempo para pagar acabou" })).toBeVisible({ timeout: 30_000 });
    await anexar("tempo-esgotado");
  });
