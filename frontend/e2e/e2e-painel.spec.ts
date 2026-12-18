import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { cadastrarCliente, emailUnico, entrarComoAdmin, horarioLivre, reservaPagaDeVisitante } from "./apoio";

// A59: o painel contra a API real. O admin entra, troca a senha inicial (obrigatória antes de qualquer tela), vê a reserva
// que o teste criou na agenda, cancela com motivo, resolve a devolução, confere a auditoria e abre o alcance.
test("A59: troca da senha inicial, agenda, cancelar com motivo, devolução, auditoria sem IP e alcance; o cliente não entra no painel", async ({
  page,
  request,
  browser,
}) => {
  // 1. a reserva paga do visitante (a cobrança fica PAGA)
  const horario = await horarioLivre(request);
  const nome = await reservaPagaDeVisitante(page, horario);
  await page.context().clearCookies();

  // 2. admin: a troca da senha inicial vem antes de qualquer tela
  await entrarComoAdmin(page);
  await expect(page.getByRole("navigation", { name: "Painel" })).toBeVisible();
  for (const item of ["Agenda", "Reserva manual", "Pendências", "Cadastros", "Auditoria", "Alcance"])
    await expect(page.getByRole("navigation", { name: "Painel" }).getByRole("link", { name: item })).toBeVisible();

  // 3. a agenda do dia da reserva mostra o visitante (confirmado, com a cobrança paga) e nunca e-mail nem CPF
  await page.goto(`/painel?data=${horario.dia}`);
  // PDF (F01, F02): a grade mostra o cliente; a reserva abre ao lado, com o pagamento e as ações
  const celula = page.getByRole("table").getByRole("button", { name: nome });
  await expect(celula).toBeVisible();
  await expect(celula).toContainText("pago");
  await expect(page.locator("main")).not.toContainText(/@|\d{3}\.\d{3}\.\d{3}-\d{2}/);
  await celula.click();
  const reserva = page.getByRole("complementary", { name: "Reserva" });
  await expect(reserva).toContainText("Pago com Pix");

  // 4. cancelar com motivo: o horário volta a ficar livre na agenda
  await reserva.getByRole("button", { name: "Cancelar pela barbearia" }).click();
  await page.getByLabel("Motivo do cancelamento").fill("Barbeiro com imprevisto (teste E2E)");
  await page.getByRole("button", { name: "Confirmar cancelamento" }).click();
  await expect(page.getByRole("table").getByRole("button", { name: nome })).toHaveCount(0);

  // 5. a pendência de devolução aparece (a cobrança foi para DEVOLUCAO_PENDENTE) e é resolvida
  await page.goto("/painel/pendencias");
  // 25D-2 (A89): cada devolução é um cartão na lista "Cobranças a devolver"
  const aDevolver = page.getByRole("list", { name: "Cobranças a devolver" });
  const linha = aDevolver.getByRole("listitem").filter({ hasText: nome });
  await expect(linha).toBeVisible();
  await expect(linha).toContainText(/cancelado pela barbearia em \d{2}\/\d{2}/);
  await linha.getByRole("button", { name: /Registrar devolução/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Registrar devolução" }).click();
  await expect(page.getByText("Devolução registrada.")).toBeVisible();
  await expect(aDevolver.getByRole("listitem").filter({ hasText: nome })).toHaveCount(0);
  // na API a cobrança virou DEVOLVIDA
  const devolvidas = await (await page.request.get("/api/admin/pagamentos?status=DEVOLVIDA&tamanho=50")).json();
  expect(devolvidas.itens.some((c: { contato?: { nome?: string } }) => c.contato?.nome === nome)).toBe(true);

  // 6. a auditoria mostra as duas ações, sem IP
  await page.goto("/painel/auditoria");
  const tabela = page.getByRole("table");
  await expect(tabela).toContainText("Reserva cancelada pela barbearia");
  await expect(tabela).toContainText("Devolução registrada");
  await expect(page.getByRole("columnheader", { name: /IP/i })).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);

  // 7. o alcance abre com o período padrão, sem erro
  await page.goto("/painel/alcance");
  await expect(page.getByRole("heading", { name: "Alcance por região" })).toBeVisible();
  // o anunciador de rotas do Next também é um alert, mas vazio: erro de verdade tem texto
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
  await expect(page.getByRole("table").or(page.getByText("Ainda não há clientes suficientes"))).toBeVisible();

  // 8. o cliente (conta comum) não entra em /painel
  const contexto = await browser.newContext();
  const outra = await contexto.newPage();
  await cadastrarCliente(outra, emailUnico("cliente-painel"));
  await outra.goto("/painel");
  await expect(outra.getByRole("heading", { name: "Acesso negado" })).toBeVisible();
  await expect(outra.getByRole("navigation", { name: "Painel" })).toHaveCount(0);
  await contexto.close();
});

test("A59: reserva manual do painel trava o horário, aparece na agenda com a etiqueta e some da disponibilidade", async ({
  page,
  request,
}) => {
  const horario = await horarioLivre(request);
  await entrarComoAdmin(page);
  await page.goto("/painel/reserva-manual");
  // O rodapé do site também tem uma região "Horário" (PDF, pág. 2): os campos são buscados só dentro do conteúdo principal.
  const formulario = page.getByRole("main");
  await formulario.getByRole("checkbox").first().check();
  const barbeiro = formulario.getByLabel("Profissional");
  if ((await barbeiro.count()) > 0) await barbeiro.selectOption(horario.barbeiroId);
  await formulario.getByText("Outro dia ou horário").click();
  await formulario.getByLabel("Dia").fill(horario.dia);
  await formulario.getByLabel("Horário", { exact: true }).fill(horario.hora);
  const nome = `Manual E2E ${Date.now()}`;
  await formulario.getByLabel("Nome (opcional)").fill(nome);
  await formulario.getByLabel("Observação (opcional)").fill("Combinado pelo WhatsApp.");
  await expect(page).toHaveTitle(/Fechar horário do WhatsApp/);
  await page.getByRole("button", { name: "Fechar horário" }).click();
  await expect(page).toHaveURL(new RegExp(`/painel\\?data=${horario.dia}`));
  // a grade mostra o cliente com "marcado pelo ..."; a observação e a ausência de cobrança estão na reserva aberta
  const celula = page.getByRole("table").getByRole("button", { name: nome });
  await expect(celula).toBeVisible();
  await expect(celula.locator("xpath=ancestor::tr")).toContainText("marcado pelo");
  await celula.click();
  const reserva = page.getByRole("complementary", { name: "Reserva" });
  await expect(reserva).toContainText("Combinado pelo WhatsApp.");
  // sem cobrança nem pagamento: nenhum bloco de pagamento (nem o selo PAGO) na reserva. A nota fixa do "Cancelar pela barbearia"
  // ("A devolução do Pix aparece em Pendências de pagamento") é do botão e não conta como pagamento da reserva.
  await expect(reserva.locator(".rv-pagamento")).toHaveCount(0);
  await expect(reserva).not.toContainText(/Pago com|PAGO/);
  // o app deixa de oferecer o horário
  const d = await (
    await request.get(`${process.env.API_URL ?? "http://localhost:8080"}/disponibilidade`, {
      params: { servicoId: horario.servicoId, data: horario.dia },
    })
  ).json();
  const doBarbeiro = d.barbeiros.find((b: { barbeiroId: string }) => b.barbeiroId === horario.barbeiroId);
  expect(doBarbeiro.horarios).not.toContain(horario.inicio);
});

test("PF-5: axe (WCAG 2.2 AA) no painel, em 360×800 e em 1280×800, inclusive na tela de fechar horário", async ({
  page,
}) => {
  await entrarComoAdmin(page);
  for (const rota of ["/painel", "/painel/reserva-manual"]) {
    for (const { width, height } of [
      { width: 360, height: 800 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize({ width, height });
      // a cor do aviso entra com transição; sem movimento, o axe mede a cor final
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(rota);
      await page.waitForLoadState("networkidle");
      for (const tema of ["escuro", "claro"] as const) {
        await page.evaluate((t) => (document.documentElement.dataset.theme = t), tema);
        const resultado = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        const graves = resultado.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(graves, `${rota} ${width}x${height} tema ${tema}: ${JSON.stringify(graves, null, 2)}`).toEqual([]);
      }
    }
  }
});
