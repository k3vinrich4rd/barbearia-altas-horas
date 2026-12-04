import { expect, test } from "@playwright/test";
import { cadastrarCliente, emailUnico } from "./apoio";

test("A16 e A17: em Meus dados o cliente vê o WhatsApp do cadastro, troca com a máscara, o formato errado foca o campo e a troca vale depois de recarregar", async ({
  page,
}) => {
  await cadastrarCliente(page, emailUnico("whatsapp"));
  await page.goto("/minha-conta");

  const numero = page.locator("dt", { hasText: "WhatsApp" }).locator("xpath=following-sibling::dd[1]");
  await expect(numero).toHaveText("(11) 90000-0001");

  await page.getByRole("button", { name: "Alterar WhatsApp" }).click();
  const campo = page.locator("#whatsapp");
  await expect(campo).toBeFocused();
  await expect(campo).toHaveAttribute("type", "tel");

  // formato errado: erro, foco no campo, aria-invalid, e nada muda no número
  await campo.fill("");
  await campo.pressSequentially("119000");
  await page.getByRole("button", { name: "Salvar WhatsApp" }).click();
  await expect(page.getByText("O WhatsApp deve ter de 10 a 13 dígitos.")).toBeVisible();
  await expect(campo).toBeFocused();
  await expect(campo).toHaveAttribute("aria-invalid", "true");

  // troca de verdade pela API, com a máscara
  await campo.fill("");
  await campo.pressSequentially("21987654321");
  await expect(campo).toHaveValue("(21) 98765-4321");
  await page.getByRole("button", { name: "Salvar WhatsApp" }).click();
  await expect(page.getByText("WhatsApp atualizado.")).toBeVisible();
  await expect(numero).toHaveText("(21) 98765-4321");

  // vale depois de recarregar e a API devolve só dígitos, sem cache
  await page.reload();
  await expect(numero).toHaveText("(21) 98765-4321");
  const resposta = await page.request.get("/api/me");
  expect((await resposta.json()).whatsapp).toBe("21987654321");
  expect(resposta.headers()["cache-control"]).toContain("no-store");
});
