import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Fatia 17 (docs/sdd/fatia-17-whatsapp-com-horarios-livres.md), A13: a home no celular, com o cartão 3 de "Como marcar".
// O número público do Eduardo vem de GET /barbeiros; aqui ele é simulado no BFF para o botão "Abrir o WhatsApp" existir.
test("A13: home a 390 px sem violação de acessibilidade; botões do cartão 3 com 44 px; Ver horários livres abre o modo WhatsApp", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.route("**/api/barbeiros", async (rota) => {
    const resposta = await rota.fetch();
    const lista = (await resposta.json()) as Record<string, unknown>[];
    await rota.fulfill({
      response: resposta,
      json: lista.map((b, i) => (i === 0 ? { ...b, whatsapp: "11900000001" } : b)),
    });
  });
  await page.goto("/#como-marcar");
  await page.waitForLoadState("networkidle");

  const cartao = page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: "Combinar com o Eduardo" }) });
  const horarios = cartao.getByRole("link", { name: "Ver horários livres" });
  await expect(horarios).toBeVisible();
  // Fatia 25B: o cartão 3 tem só "Ver horários livres"; o botão "Abrir o WhatsApp" saiu (o herói e "Onde estamos" têm o do Eduardo)
  await expect(cartao.getByRole("link", { name: /Abrir o WhatsApp/ })).toHaveCount(0);
  for (const botao of [horarios]) {
    const caixa = await botao.boundingBox();
    expect(caixa!.height).toBeGreaterThanOrEqual(44);
  }

  const resultado = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(resultado.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);

  await horarios.click();
  await expect(page).toHaveURL(/\/agendar\?via=whatsapp/);
  await expect(page.getByRole("heading", { level: 1, name: /^Horários livres/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Abrir o WhatsApp/ })).toBeVisible();
});
