import { expect, test, type Page } from "@playwright/test";
import { emailUnico, enviarPagamento, escolherHorario, horarioLivre, preencherVisitante, statusDaReservaGuest } from "./apoio";

async function conferirPasso(page: Page, atual: 1 | 2 | 3) {
  const nav = page.getByRole("navigation", { name: "Etapas do agendamento" });
  await expect(nav).toBeVisible();
  const itens = nav.getByRole("listitem");
  await expect(itens).toHaveCount(3);
  await expect(itens.nth(atual - 1)).toHaveAttribute("aria-current", "step");
  await expect(itens.nth(atual - 1)).toContainText(["1 · Horário", "2 · Pagamento", "3 · Confirmação"][atual - 1]);
  if (atual > 1) {
    await expect(itens.nth(0)).toContainText("concluído");
    await expect(itens.nth(0)).toContainText("✓");
  }
  await expect(page.getByText("Etapa 3 · Confirmação")).toHaveCount(0);
}

const ROTULO_CONFIRMAR = "Ver a tela de confirmação (simula o pagamento aprovado)";

test("A63: o cartão simulado abre /pagamento-simulado/{cobrancaId} de verdade, confirma e chega à confirmação; sem o cookie dá erro e não redireciona", async ({
  page,
  request,
  browser,
}) => {
  const horario = await horarioLivre(request);

  // reserva de visitante pela tela
  await page.goto("/agendar");
  await escolherHorario(page, horario);
  await preencherVisitante(page, { nome: "Visitante do Cartão", email: emailUnico("cartao"), whatsapp: "11900000005" });
  await conferirPasso(page, 2);

  // cartão de crédito: a API devolve o urlCheckout do GatewaySimulado e a tela vai até ele na mesma aba (A51)
  const esperaReserva = page.waitForResponse(
    (r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/api/agendamentos/guest",
  );
  await enviarPagamento(page, "Cartão");
  const reservaId = (await (await esperaReserva).json()).id as string;
  await expect(page).toHaveURL(/\/pagamento-simulado\/[0-9a-f-]{36}$/);
  const caminho = new URL(page.url()).pathname;
  const cobrancaId = caminho.split("/").pop()!;

  // sem o cookie do visitante (outro navegador): erro na tela, sem redirecionar
  const semCookie = await browser.newContext();
  const outra = await semCookie.newPage();
  await outra.goto(`/pagamento-simulado/${cobrancaId}`);
  await outra.getByRole("button", { name: ROTULO_CONFIRMAR }).click();
  await expect(outra.getByRole("alert").filter({ hasText: "Entre na sua conta" })).toBeVisible();
  await expect(outra).toHaveURL(new RegExp(`/pagamento-simulado/${cobrancaId}$`));
  await semCookie.close();

  // o dono está na rota de verdade, sem campo de cartão, e confirma
  await expect(page).toHaveURL(new RegExp(`/pagamento-simulado/${cobrancaId}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pagamento com cartão");
  await conferirPasso(page, 2);
  await expect(page.locator('input[autocomplete^="cc-"]')).toHaveCount(0);
  await page.getByRole("button", { name: ROTULO_CONFIRMAR }).click();
  await expect(page).toHaveURL(new RegExp(`/agendar/confirmacao/${reservaId}`), { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Agendado! Seu horário está garantido." })).toBeVisible();
  await conferirPasso(page, 3);
  const codigo = await page.getByLabel("Código", { exact: true }).inputValue();
  expect(await statusDaReservaGuest(request, reservaId, codigo)).toBe("CONFIRMADO");
});
