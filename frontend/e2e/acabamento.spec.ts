import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { horarioLivre } from "./apoio";

// Fatia 19, A16: no celular (375 px), a home e /agendar/dados não têm violação de axe (WCAG 2.1 A e AA), "Abrir no mapa" e
// "Confirmo a data" têm alvo de toque de pelo menos 44 px e o manifesto público abre na home.
async function semViolacoes(page: Page, nome: string) {
  const resultado = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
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

/** Dia (AAAA-MM-DD) de hoje mais N dias, no fuso da barbearia. */
function diaMais(dias: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + dias);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
}

test("A16: home e /agendar/dados a 375 px sem violação, alvos de 44 px e manifesto com start_url '/'", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });

  // a home, com "Onde estamos" e o link do mapa
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await semViolacoes(page, "/ a 375 px");
  const mapa = page.getByRole("link", { name: "Abrir no mapa (nova aba)" });
  await mapa.scrollIntoViewIfNeeded();
  expect((await mapa.boundingBox())!.height, "alvo de 'Abrir no mapa'").toBeGreaterThanOrEqual(44);

  // /agendar/dados com data distante (mais de 30 dias): aparece "Confirmo a data"
  const horario = await horarioLivre(request);
  const distante = `${diaMais(45)}T10:00:00-03:00`;
  const dados = `/agendar/dados?${new URLSearchParams({ servicoId: horario.servicoId, barbeiroId: horario.barbeiroId, inicio: distante })}`;
  await page.goto(dados);
  await page.waitForLoadState("networkidle");
  // sem sessão, o formulário do visitante (com Confirmo a data e Reservar) só abre em "Continuar sem conta"
  await page.getByRole("button", { name: "Continuar sem conta", exact: true }).click();
  const confirmo = page.getByText("Confirmo a data", { exact: true });
  await confirmo.scrollIntoViewIfNeeded();
  expect((await confirmo.boundingBox())!.height, "alvo de 'Confirmo a data'").toBeGreaterThanOrEqual(44);
  await semViolacoes(page, "/agendar/dados (data distante) a 375 px");
  // o Reservar desabilitado explica por quê
  await expect(page.getByRole("button", { name: "Reservar", exact: true })).toBeDisabled();
  // com os campos vazios, o primeiro motivo é o que falta preencher (a ordem está em ReservaDados.tsx)
  await expect(page.getByText("Preencha nome, e-mail e WhatsApp para reservar.")).toBeVisible();

  // /agendar/dados com data próxima: a regra do pagamento antecipado fica sempre à vista
  await page.goto(
    `/agendar/dados?${new URLSearchParams({ servicoId: horario.servicoId, barbeiroId: horario.barbeiroId, inicio: horario.inicio })}`,
  );
  await page.getByRole("button", { name: "Continuar sem conta", exact: true }).click();
  await expect(
    page.getByText("Pagamento antecipado. Depois de pagar, não há cancelamento nem devolução."),
  ).toBeVisible();
  await semViolacoes(page, "/agendar/dados a 375 px");

  // o manifesto público abre na home (o do painel é outro)
  const manifesto = await (await request.get("/manifest.webmanifest")).json();
  expect(manifesto.start_url).toBe("/");
  const painel = await (await request.get("/manifest-painel.webmanifest")).json();
  expect(painel.start_url).toBe("/painel");
});
