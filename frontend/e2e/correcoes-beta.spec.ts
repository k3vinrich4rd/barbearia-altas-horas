import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { cadastrarCliente, emailUnico, horarioLivre, type Horario } from "./apoio";

/** Fatia 20: correções de UX e front do beta. E2E a 360 e 1280 px. */
const CELULAR = { width: 360, height: 800 };
const DESKTOP = { width: 1280, height: 800 };
/** Na develop a faixa tinha padding-block de 8 px; aqui cai para 4 px. Teto registrado no teste (A13). */
const ALTURA_MAXIMA_FAIXA_A11Y_360 = 64;

async function semViolacoes(page: Page, nome: string) {
  const resultado = await new AxeBuilder({ page }).withTags(["wcag22aa"]).analyze();
  expect(
    resultado.violations.map(
      (v) =>
        `${v.id} (${v.impact}): ${v.nodes
          .slice(0, 3)
          .map((n) => n.target.join(" "))
          .join(" | ")}`,
    ),
    nome,
  ).toEqual([]);
}

async function barraDoResumo(page: Page) {
  return page.locator(".resumo-fixo").first();
}

function cruza(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

async function acimaDaBarra(alvo: Locator, barra: Locator, nome: string) {
  // scrollIntoViewIfNeeded pode ficar tentando até o timeout quando a barra fixa
  // cobre o alvo; o scroll nativo + a asserção abaixo é que comprovam o espaço.
  await alvo.evaluate((el) => el.scrollIntoView({ block: "end", inline: "nearest" }));
  const a = await alvo.boundingBox();
  const b = await barra.boundingBox();
  expect(a, nome).not.toBeNull();
  expect(b, `barra (${nome})`).not.toBeNull();
  expect(cruza(a!, b!), `${nome} não pode ficar atrás da barra`).toBe(false);
  expect(a!.y + a!.height, nome).toBeLessThanOrEqual(b!.y + 1);
}

async function urlDados(request: Parameters<typeof horarioLivre>[0], h?: Horario) {
  const horario = h ?? (await horarioLivre(request));
  return {
    horario,
    url: `/agendar/dados?${new URLSearchParams({
      servicoId: horario.servicoId,
      barbeiroId: horario.barbeiroId,
      inicio: horario.inicio,
    })}`,
  };
}

test("A5: em /agendar a 360 px o último serviço, a faixa de expediente e o último horário da tarde ficam acima da barra", async ({
  page,
}) => {
  await page.setViewportSize(CELULAR);
  await page.goto("/agendar");
  await page.waitForLoadState("networkidle");
  const barra = await barraDoResumo(page);
  await expect(barra).toBeVisible();

  const padding = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom));
  const caixaBarra = await barra.boundingBox();
  expect(caixaBarra, "barra visível").not.toBeNull();
  expect(padding, "scroll-padding-bottom ≥ altura da barra").toBeGreaterThanOrEqual(caixaBarra!.height - 1);

  const servicos = page.getByRole("radio");
  await expect(servicos.first()).toBeVisible();
  await acimaDaBarra(servicos.last(), barra, "último serviço");

  await servicos.first().check();
  const expediente = page.getByText(/^Atende das /).first();
  await expect(expediente).toBeVisible();
  await acimaDaBarra(expediente, barra, "faixa de expediente");

  // Depois das 18h de hoje só resta a faixa Noite; escolhe o próximo dia livre com Tarde.
  const tarde = page.getByRole("group", { name: "Tarde" });
  if (!(await tarde.isVisible())) {
    const diasLivres = page.locator(".dias-tira button[aria-pressed]").filter({ hasNotText: /Fechado/ });
    const n = await diasLivres.count();
    for (let i = 0; i < n; i += 1) {
      await diasLivres.nth(i).click();
      try {
        await tarde.waitFor({ state: "visible", timeout: 8_000 });
        break;
      } catch {
        // tenta o próximo dia livre
      }
    }
  }
  await expect(tarde).toBeVisible();
  const ultimoTarde = tarde.getByRole("button").last();
  await acimaDaBarra(ultimoTarde, barra, "último horário da tarde");
});

test("A6: em /agendar/dados a 360 px, com sessão, o aviso do WhatsApp fica acima da barra do resumo", async ({
  page,
  request,
}) => {
  await page.setViewportSize(CELULAR);
  await cadastrarCliente(page, emailUnico("dados"));
  const { url } = await urlDados(request);
  await page.goto(url);
  await page.waitForLoadState("networkidle");
  const aviso = page.getByText(/outra pessoa pode marcar pelo site/);
  await expect(aviso).toBeVisible();
  await acimaDaBarra(aviso, await barraDoResumo(page), "aviso do WhatsApp");
});

test("A7: na home a 360 px a base da foto da porta fica acima da barra Agendar horário", async ({ page }) => {
  await page.setViewportSize(CELULAR);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.locator("#onde-estamos").scrollIntoViewIfNeeded();
  const foto = page.locator("#onde-estamos img");
  await expect(foto).toBeVisible();
  const barra = page.locator(".barra-agendar");
  await expect(barra).toBeVisible();
  const padding = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom));
  const caixaBarra = await barra.boundingBox();
  expect(caixaBarra).not.toBeNull();
  expect(padding).toBeGreaterThanOrEqual(caixaBarra!.height - 1);
  await acimaDaBarra(foto, barra, "foto da porta");
});

test("A8: em /minha-conta a 360 px o consentimento de ofertas fica acima da barra Agendar horário", async ({
  page,
}) => {
  await page.setViewportSize(CELULAR);
  await cadastrarCliente(page, emailUnico("conta"));
  await page.goto("/minha-conta");
  await page.waitForLoadState("networkidle");
  const ofertas = page.getByRole("heading", { name: "Ofertas e novidades" });
  await expect(ofertas).toBeVisible();
  const texto = page.getByText(/ofertas e novidades/i).last();
  const barra = page.locator(".barra-agendar");
  await expect(barra).toBeVisible();
  await acimaDaBarra(texto, barra, "consentimento de ofertas");
});

test("A9: nas telas de tarefa a 360 px não há a barra Agendar horário; /agendar e /agendar/dados reservam o espaço do resumo", async ({
  page,
  request,
}) => {
  await page.setViewportSize(CELULAR);
  const { url } = await urlDados(request);
  for (const caminho of ["/agendar", url, "/entrar", "/cadastro"]) {
    await page.goto(caminho);
    await page.waitForLoadState("networkidle");
    await expect(page.locator(".barra-agendar"), caminho).toBeHidden();
  }
  for (const caminho of ["/agendar", url]) {
    await page.goto(caminho);
    await page.waitForLoadState("networkidle");
    await expect(page.locator(".resumo-fixo-espaco").first(), caminho).toBeAttached();
    const reserva = await page.locator(".resumo-fixo-espaco").first().evaluate((el) => (el as HTMLElement).offsetHeight);
    expect(reserva, caminho).toBeGreaterThan(0);
  }
});

test("A10: em /agendar a 360 e 1280, o dia 05/12/2026 aparece em pt-BR na tela, com lang e valor ISO", async ({
  page,
}) => {
  for (const tamanho of [CELULAR, DESKTOP]) {
    await page.setViewportSize(tamanho);
    await page.goto("/agendar");
    await page.waitForLoadState("networkidle");
    await page.getByRole("radio").first().check();
    const campo = page.getByLabel("Outro dia");
    await expect(campo).toHaveAttribute("lang", "pt-BR");
    await campo.fill("2026-12-05");
    await expect(campo).toHaveValue("2026-12-05");
    await expect(page.getByText(/Data escolhida: 05\/12\/2026/)).toBeVisible();
    await expect(page.getByText(/12\/05\/2026/)).toHaveCount(0);
  }
});

test("A13: o controle de Acessibilidade a 360 px tem 44 px, a faixa é mais baixa que o teto da develop e o painel está no mesmo lugar em /agendar e /entrar", async ({
  page,
}) => {
  const alturas: number[] = [];
  for (const caminho of ["/", "/agendar", "/entrar"]) {
    await page.setViewportSize(CELULAR);
    await page.goto(caminho);
    await page.waitForLoadState("networkidle");
    const botao = page.getByRole("button", { name: /Acessibilidade/ });
    await expect(botao, caminho).toBeVisible();
    const caixa = await botao.boundingBox();
    expect(caixa, `alvo em ${caminho}`).not.toBeNull();
    expect(caixa!.height, `altura do alvo em ${caminho}`).toBeGreaterThanOrEqual(44);
    expect(caixa!.width, `largura do alvo em ${caminho}`).toBeGreaterThanOrEqual(44);
    const faixa = page.locator(".painel-a11y");
    const faixaCaixa = await faixa.boundingBox();
    expect(faixaCaixa, caminho).not.toBeNull();
    alturas.push(faixaCaixa!.height);
    if (caminho === "/") {
      expect(faixaCaixa!.height, "faixa mais baixa que o teto registrado da develop").toBeLessThanOrEqual(
        ALTURA_MAXIMA_FAIXA_A11Y_360,
      );
    }
    const cabecalho = (await page.locator("header, .cabecalho, [class*='cabecalho']").first().boundingBox()) ?? {
      y: 0,
    };
    expect(faixaCaixa!.y, `painel no topo em ${caminho}`).toBeLessThanOrEqual((cabecalho.y ?? 0) + 8);
  }
  expect(new Set(alturas.map((h) => Math.round(h))).size, "altura parecida nas três telas").toBeLessThanOrEqual(2);
});

test("A14: os links wa.me da home e de /entrar levam a mensagem pronta, no mesmo número", async ({ page }) => {
  await page.setViewportSize(CELULAR);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.locator("#onde-estamos").scrollIntoViewIfNeeded();
  const naHome = page.locator("#onde-estamos a[href*='wa.me']");
  await expect(naHome).toBeVisible();
  const hrefHome = (await naHome.getAttribute("href")) ?? "";
  expect(hrefHome).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
  const destinoHome = new URL(hrefHome);
  const textoHome = destinoHome.searchParams.get("text") ?? "";
  expect(textoHome).toMatch(/Olá,.+Vim pelo site da Altas Horas e quero marcar um horário\./);
  expect(hrefHome).toBe(`https://wa.me${destinoHome.pathname}?text=${encodeURIComponent(textoHome)}`);

  await page.goto("/entrar");
  await page.waitForLoadState("networkidle");
  const noEntrar = page.getByRole("link", { name: /fale com o Eduardo no WhatsApp/ });
  await expect(noEntrar).toBeVisible();
  const hrefEntrar = (await noEntrar.getAttribute("href")) ?? "";
  expect(hrefEntrar).toBe(hrefHome);
});

test("A15: home, cadastro, entrar, agendar e dados (com sessão) a 360 e 1280 sem violação wcag22aa; alvos novos ≥ 44 px; barras sem transição com movimento reduzido; sem style= novo", async ({
  page,
  request,
}) => {
  const origem = resolve(__dirname, "..", "src");
  const arquivos = [
    "telas/Cadastro.tsx",
    "telas/Entrar.tsx",
    "telas/ReservaDados.tsx",
    "telas/Agendar.tsx",
    "telas/MinhaConta.tsx",
    "componentes/OndeEstamos.tsx",
    "componentes/ListaDeServicos.tsx",
    "componentes/EstadoDaConsulta.tsx",
    "componentes/Rodape.tsx",
    "app/cadastro/page.tsx",
    "app/entrar/page.tsx",
  ];
  for (const rel of arquivos) {
    const texto = readFileSync(resolve(origem, rel), "utf-8");
    expect(texto.includes("style={") || /style="[^"]+"/.test(texto), `style= novo em ${rel}`).toBe(false);
  }

  await page.emulateMedia({ reducedMotion: "reduce" });
  await cadastrarCliente(page, emailUnico("a15"));
  const { url } = await urlDados(request);

  for (const tamanho of [CELULAR, DESKTOP]) {
    await page.setViewportSize(tamanho);
    for (const caminho of ["/", "/cadastro", "/entrar", "/agendar", url]) {
      await page.goto(caminho);
      await page.waitForLoadState("networkidle");
      await semViolacoes(page, `${caminho} a ${tamanho.width} px`);
    }
  }

  await page.setViewportSize(CELULAR);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const acess = await page.getByRole("button", { name: /Acessibilidade/ }).boundingBox();
  expect(acess!.height).toBeGreaterThanOrEqual(44);
  expect(acess!.width).toBeGreaterThanOrEqual(44);
  const wa = page.locator("#onde-estamos a[href*='wa.me']");
  if (await wa.isVisible()) {
    const caixa = await wa.boundingBox();
    expect(caixa!.height).toBeGreaterThanOrEqual(44);
  }
  await page.goto("/entrar");
  const entrarWa = page.getByRole("link", { name: /fale com o Eduardo no WhatsApp/ });
  if (await entrarWa.isVisible()) {
    const caixa = await entrarWa.boundingBox();
    expect(caixa!.height).toBeGreaterThanOrEqual(44);
  }
  const criar = page.getByRole("button", { name: "Entrar" });
  const caixaEntrar = await criar.boundingBox();
  expect(caixaEntrar!.height).toBeGreaterThanOrEqual(44);

  for (const [caminho, seletor] of [
    ["/", ".barra-agendar"],
    ["/agendar", ".resumo-fixo"],
  ] as const) {
    await page.goto(caminho);
    await page.waitForLoadState("networkidle");
    const duracoes = await page.locator(seletor).first().evaluate((el) => {
      const s = getComputedStyle(el);
      return [s.transitionDuration, s.animationDuration];
    });
    for (const d of duracoes) expect(d, `${seletor} em ${caminho}`).toMatch(/^(0s|0ms)(, (0s|0ms))*$/);
  }
});

async function escolherPrimeiroHorarioNoModoWhatsapp(page: Page) {
  await page.goto("/agendar?via=whatsapp");
  await page.waitForLoadState("networkidle");
  await page.getByRole("radio").first().check();
  const chip = page.locator(".chip-horario:not(.chip-indisponivel)").first();
  await expect(chip).toBeVisible();
  await chip.click();
}

test("A18: a 360 e 1280, deslogado o Seu nome é obrigatório e o wa.me leva o nome; logado, o nome da sessão entra na mensagem, sem o campo", async ({
  page,
}) => {
  for (const tamanho of [CELULAR, DESKTOP]) {
    await page.setViewportSize(tamanho);
    await page.context().clearCookies();
    await escolherPrimeiroHorarioNoModoWhatsapp(page);
    const campo = page.getByLabel("Seu nome");
    await expect(campo).toBeVisible();
    await expect(campo).toHaveAttribute("autocomplete", "name");
    await expect(page.getByText("O nome só vai na mensagem do WhatsApp. Não guardamos.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Pedir este horário no WhatsApp (abre o WhatsApp)" })).toHaveCount(0);
    await page.getByRole("button", { name: "Pedir este horário no WhatsApp" }).click();
    await expect(page.getByText("Informe seu nome.")).toBeVisible();
    await expect(campo).toBeFocused();
    await campo.fill("Lúcia");
    const link = page.getByRole("link", { name: "Pedir este horário no WhatsApp (abre o WhatsApp)" });
    await expect(link).toBeVisible();
    const href = (await link.getAttribute("href")) ?? "";
    const texto = new URL(href).searchParams.get("text") ?? "";
    const encoded = href.slice(href.indexOf("text=") + 5);
    expect(encoded).toBe(encodeURIComponent(texto));
    expect(texto).toMatch(/^Olá, .+! Meu nome é Lúcia\./);
    expect(texto).toContain("Vi no site da Altas Horas e quero marcar:");
    expect(href).not.toContain("Lúcia");
  }

  await page.setViewportSize(CELULAR);
  const email = await cadastrarCliente(page, emailUnico("a18"));
  expect(email).toBeTruthy();
  await escolherPrimeiroHorarioNoModoWhatsapp(page);
  await expect(page.getByLabel("Seu nome")).toHaveCount(0);
  const link = page.getByRole("link", { name: "Pedir este horário no WhatsApp (abre o WhatsApp)" });
  await expect(link).toBeVisible();
  const texto = new URL((await link.getAttribute("href")) ?? "").searchParams.get("text") ?? "";
  expect(texto).toContain("Meu nome é Cliente de Teste.");
});

function sentinelaUnico(prefixo = "Ymara Quedil") {
  const sufixo = Date.now()
    .toString()
    .split("")
    .map((d) => "abcdefghij"[Number(d)])
    .join("");
  return `${prefixo} ${sufixo}`;
}

function fiscalizarNome(page: Page, sentinela: string) {
  const requisicoes: string[] = [];
  const consoles: string[] = [];
  const onRequest = (req: { url: () => string; method: () => string; headers: () => Record<string, string>; postData: () => string | null }) => {
    requisicoes.push(`${req.method()} ${req.url()}\n${JSON.stringify(req.headers())}\n${req.postData() ?? ""}`);
  };
  const onConsole = (msg: { text: () => string }) => {
    consoles.push(msg.text());
  };
  page.on("request", onRequest);
  page.on("console", onConsole);
  return {
    requisicoes,
    consoles,
    soltar() {
      page.off("request", onRequest);
      page.off("console", onConsole);
    },
  };
}

async function nenhumRastroNoNavegador(page: Page, sentinela: string) {
  const rastro = await page.evaluate(async (nome) => {
    const chaves = (storage: Storage) => {
      const pares: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const chave = storage.key(i);
        if (chave) pares.push(`${chave}=${storage.getItem(chave)}`);
      }
      return pares.join("\n");
    };
    const idb: string[] = [];
    if (typeof indexedDB !== "undefined" && typeof indexedDB.databases === "function") {
      const bases = await indexedDB.databases();
      idb.push(JSON.stringify(bases));
      for (const info of bases) {
        if (!info.name) continue;
        const db = await new Promise<IDBDatabase | null>((resolve) => {
          const aberto = indexedDB.open(info.name!, info.version);
          aberto.onsuccess = () => resolve(aberto.result);
          aberto.onerror = () => resolve(null);
        });
        if (!db) continue;
        for (const store of Array.from(db.objectStoreNames)) {
          const tx = db.transaction(store, "readonly");
          const dados = await new Promise<unknown>((resolve) => {
            const pedido = tx.objectStore(store).getAll();
            pedido.onsuccess = () => resolve(pedido.result);
            pedido.onerror = () => resolve(null);
          });
          idb.push(`${info.name}/${store}=${JSON.stringify(dados)}`);
        }
        db.close();
      }
    }
    return {
      local: chaves(localStorage),
      sessao: chaves(sessionStorage),
      cookie: document.cookie,
      idb: idb.join("\n"),
    };
  }, sentinela);
  expect(rastro.local, "localStorage").not.toContain(sentinela);
  expect(rastro.sessao, "sessionStorage").not.toContain(sentinela);
  expect(rastro.cookie, "document.cookie").not.toContain(sentinela);
  expect(rastro.idb, "IndexedDB").not.toContain(sentinela);
}

test("A18: o Seu nome não vai a storage, cookie, log, analytics nem a nenhuma requisição ao servidor, logado e deslogado; só aparece no href do wa.me, codificado", async ({
  page,
}) => {
  await page.setViewportSize(CELULAR);

  const sentinelaVisitante = sentinelaUnico();
  await page.context().clearCookies();
  await escolherPrimeiroHorarioNoModoWhatsapp(page);
  const fiscalVisitante = fiscalizarNome(page, sentinelaVisitante);
  try {
    const campo = page.getByLabel("Seu nome");
    await campo.fill(sentinelaVisitante);
    const link = page.getByRole("link", { name: "Pedir este horário no WhatsApp (abre o WhatsApp)" });
    await expect(link).toBeVisible();
    const href = (await link.getAttribute("href")) ?? "";
    expect(href).toContain(encodeURIComponent(sentinelaVisitante));
    expect(href).not.toContain(sentinelaVisitante);
    const texto = new URL(href).searchParams.get("text") ?? "";
    expect(texto).toContain(`Meu nome é ${sentinelaVisitante}.`);
    for (const trecho of fiscalVisitante.requisicoes) {
      expect(trecho, "requisição ao servidor não pode levar o nome").not.toContain(sentinelaVisitante);
      expect(trecho).not.toContain(encodeURIComponent(sentinelaVisitante));
    }
    expect(fiscalVisitante.consoles.join("\n")).not.toContain(sentinelaVisitante);
    await nenhumRastroNoNavegador(page, sentinelaVisitante);
  } finally {
    fiscalVisitante.soltar();
  }

  const sentinelaSessao = sentinelaUnico("Naira Velomo");
  await cadastrarCliente(page, emailUnico("a18priv"), { nome: sentinelaSessao });
  const fiscalSessao = fiscalizarNome(page, sentinelaSessao);
  try {
    await escolherPrimeiroHorarioNoModoWhatsapp(page);
    await expect(page.getByLabel("Seu nome")).toHaveCount(0);
    const link = page.getByRole("link", { name: "Pedir este horário no WhatsApp (abre o WhatsApp)" });
    await expect(link).toBeVisible();
    const href = (await link.getAttribute("href")) ?? "";
    expect(href).toContain(encodeURIComponent(sentinelaSessao));
    expect(href).not.toContain(sentinelaSessao);
    const texto = new URL(href).searchParams.get("text") ?? "";
    expect(texto).toContain(`Meu nome é ${sentinelaSessao}.`);
    for (const trecho of fiscalSessao.requisicoes) {
      expect(trecho, "requisição ao servidor não pode levar o nome").not.toContain(sentinelaSessao);
      expect(trecho).not.toContain(encodeURIComponent(sentinelaSessao));
    }
    expect(fiscalSessao.consoles.join("\n")).not.toContain(sentinelaSessao);
    await nenhumRastroNoNavegador(page, sentinelaSessao);
  } finally {
    fiscalSessao.soltar();
  }
});
