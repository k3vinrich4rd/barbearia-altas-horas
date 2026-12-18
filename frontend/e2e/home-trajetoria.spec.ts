import { expect, test } from "@playwright/test";

// A home conta a história da barbearia (1994, 1997, 2017, hoje) com interações que precisam funcionar no navegador
// de verdade e só com o teclado: a narração em áudio e o painel de acessibilidade.
test("home: Quem somos (linha do tempo e prêmios), narração pelo teclado e tema claro no navegador de verdade", async ({
  page,
}) => {
  const pedidosAudio: string[] = [];
  page.on("request", (r) => {
    if (/\/assets\/audio\/historia\.(opus|mp3|vtt)(\?|$)/.test(r.url())) pedidosAudio.push(r.url());
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Seu horário com o Eduardo, garantido.");
  // Fatia 25B: "Quem somos" tem o retrato, o texto curto, a linha do tempo de 4 pontos e os dois prêmios (sem botões, sem FAQ)
  const trajetoria = page.locator("#quem-somos");
  await expect(trajetoria.getByRole("heading", { level: 2 })).toHaveText("Mais de 30 anos de tesoura e navalha");
  await expect(trajetoria.locator("ol.linha-do-tempo-final > li")).toHaveCount(4);
  await expect(trajetoria.locator("ul.premios > li")).toHaveCount(2);
  await expect(trajetoria.getByRole("button", { pressed: true })).toHaveCount(0);
  await expect(page.locator("#duvidas")).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "escuro");
  await expect(page.locator("#galeria")).toHaveCount(0);

  // VZ-1, VZ-2 e VZ-7: o áudio só baixa ao apertar Ouvir; play, pausa e posição pelo teclado
  expect(pedidosAudio, pedidosAudio.join(" ")).toEqual([]);
  await expect(page.locator("#quem-somos audio")).toHaveCount(0);
  const ouvir = page.getByRole("button", { name: /Ouvir a trajetória/ });
  await ouvir.focus();
  await page.keyboard.press("Enter");
  const audio = page.locator("#quem-somos audio");
  await expect(audio).toHaveAttribute("preload", "none");
  await expect(audio).toHaveAttribute("controls");
  await expect(page.getByRole("button", { name: "Pausar" })).toBeVisible();
  expect(pedidosAudio.some((u) => u.includes("/assets/audio/historia."))).toBe(true);
  await expect(page.locator("#quem-somos").getByRole("status")).toHaveText("Lendo a trajetória em voz alta.");
  await audio.focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: /Ouvir a trajetória/ })).toBeVisible();
  await expect(page.locator("#quem-somos").getByRole("status")).toHaveText("Leitura parada.");

  // painel de acessibilidade: tema claro e sem animação mudam o <html> e marcam o botão
  const painel = page.getByRole("region", { name: "Recursos de acessibilidade" });
  await painel.getByRole("button", { name: "Tema claro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "claro");
  await expect(painel.getByRole("button", { name: "Tema claro" })).toHaveAttribute("aria-pressed", "true");
  await painel.getByRole("button", { name: "Sem animação" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-movimento", "reduzido");
});

test("o Chromium escolhe o Opus (audio/ogg; codecs=opus) e não baixa o MP3", async ({ page }) => {
  const pedidosAudio: string[] = [];
  page.on("request", (r) => {
    if (/\/assets\/audio\/historia\.(opus|mp3|vtt)(\?|$)/.test(r.url())) pedidosAudio.push(r.url());
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Ouvir a trajetória/ }).click();
  const audio = page.locator("#quem-somos audio");
  await expect(audio.locator('source[type="audio/ogg; codecs=opus"]')).toHaveAttribute(
    "src",
    "/assets/audio/historia.opus",
  );
  await expect.poll(() => pedidosAudio.some((u) => u.includes("/assets/audio/historia.opus"))).toBe(true);
  expect(
    pedidosAudio.filter((u) => u.includes("/assets/audio/historia.mp3")),
    pedidosAudio.join(" "),
  ).toEqual([]);
});

test("os controles nativos só aparecem depois do primeiro Ouvir, sem baixar o áudio antes", async ({ page }) => {
  const pedidosAudio: string[] = [];
  page.on("request", (r) => {
    if (/\/assets\/audio\/historia\.(opus|mp3|vtt)(\?|$)/.test(r.url())) pedidosAudio.push(r.url());
  });
  await page.goto("/");
  await expect(page.locator("#quem-somos audio")).toHaveCount(0);
  expect(pedidosAudio, pedidosAudio.join(" ")).toEqual([]);
  await page.getByRole("button", { name: /Ouvir a trajetória/ }).click();
  const audio = page.locator("#quem-somos audio");
  await expect(audio).toBeVisible();
  await expect(audio).toHaveAttribute("controls");
  expect(pedidosAudio.some((u) => u.includes("/assets/audio/historia."))).toBe(true);
});

test("se o arquivo não carrega, oferece ler com a voz do aparelho e não fala sozinho", async ({ page }) => {
  await page.route(/\/assets\/audio\/historia\.(opus|mp3)(\?|$)/, (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: /Ouvir a trajetória/ }).click();
  await expect(page.locator("#quem-somos").getByRole("status")).toHaveText(
    "Não deu para carregar o áudio. Ler com a voz do aparelho?",
  );
  await expect(page.getByRole("button", { name: "Ler com a voz do aparelho" })).toBeVisible();
  expect(await page.evaluate(() => window.speechSynthesis?.speaking ?? false)).toBe(false);
  await page.getByRole("button", { name: "Ler com a voz do aparelho" }).click();
  await expect(page.getByRole("button", { name: "Pausar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ler com a voz do aparelho" })).toHaveCount(0);
});

test("pausar durante o carregamento não oferece o fallback e o status não fica em erro", async ({ page }) => {
  await page.route(/\/assets\/audio\/historia\.opus(\?|$)/, async (route) => {
    await new Promise((r) => setTimeout(r, 2500));
    await route.continue();
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Ouvir a trajetória/ }).click();
  await expect(page.locator("#quem-somos").getByRole("status")).toHaveText("Carregando o áudio…");
  await page.getByRole("button", { name: "Pausar" }).click();
  await expect(page.getByRole("button", { name: "Ler com a voz do aparelho" })).toHaveCount(0);
  await expect(page.locator("#quem-somos").getByRole("status")).not.toHaveText(/Não deu para carregar/);
  await expect(page.locator("#quem-somos").getByRole("status")).toHaveText("Leitura parada.");
});

test("se o áudio não responde, reserva o MP3 e depois oferece o fallback, sem falar sozinho", async ({ page }) => {
  const pedidosAudio: string[] = [];
  page.on("request", (r) => {
    if (/\/assets\/audio\/historia\.(opus|mp3)(\?|$)/.test(r.url())) pedidosAudio.push(r.url());
  });
  await page.route(/\/assets\/audio\/historia\.(opus|mp3)(\?|$)/, () => new Promise(() => undefined));
  await page.goto("/");
  await page.getByRole("button", { name: /Ouvir a trajetória/ }).click();
  await expect(page.locator("#quem-somos").getByRole("status")).toHaveText("Carregando o áudio…");
  await expect
    .poll(() => pedidosAudio.some((u) => u.includes("/assets/audio/historia.mp3")), { timeout: 12_000 })
    .toBe(true);
  await expect(page.locator("#quem-somos").getByRole("status")).toHaveText("Carregando o áudio…");
  await expect(page.getByRole("button", { name: "Ler com a voz do aparelho" })).toHaveCount(0);
  await expect(page.locator("#quem-somos").getByRole("status")).toHaveText(
    "Não deu para carregar o áudio. Ler com a voz do aparelho?",
    { timeout: 25_000 },
  );
  await expect(page.getByRole("button", { name: "Ler com a voz do aparelho" })).toBeVisible();
  expect(await page.evaluate(() => window.speechSynthesis?.speaking ?? false)).toBe(false);
});

test("o .opus é servido com Content-Type audio/ogg", async ({ request }) => {
  const resposta = await request.get("/assets/audio/historia.opus");
  expect(resposta.ok(), `status ${resposta.status()}`).toBeTruthy();
  expect(resposta.headers()["content-type"] ?? "").toMatch(/^audio\/ogg\b/i);
});
