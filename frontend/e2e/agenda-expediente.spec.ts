import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { primeiroServicoDaLista } from "./apoio";

// C8 (Fatia 15, E16 a E19) com a API real: o seed tem a jornada de terça a sábado, das 7h às 22h (último horário às 21h) com o vão das 12h às 13h.
// Fatia 25C-1: a fila "Próximo dia livre" só traz dias com horário; domingo e segunda (fechados) nunca aparecem nela.
test("AF-10, AF-11 e AF-13: domingo e segunda ficam fora da fila de dias, a faixa 'Fechado · 12h às 13h' no dia aberto e 0 violações do axe", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/agendar");
  await primeiroServicoDaLista(page).click();

  const fila = page.getByRole("radiogroup", { name: "Próximo dia livre" });
  await expect(fila.getByRole("radio").first()).toBeVisible();
  await expect(fila.getByRole("radio", { name: /^(dom|seg) \d+/ })).toHaveCount(0);
  await expect(fila.getByRole("radio", { checked: true })).toHaveCount(1);

  // o dia aberto mostra o vão do almoço como "Fechado", sem a palavra almoço, e o expediente
  const horarios = page.locator('section[aria-labelledby="passo-horario"]');
  await expect(horarios.getByText("Fechado · 12h às 13h")).toBeVisible();
  await expect(horarios.getByText(/^Atende das 7h às 22h$/)).toBeVisible();
  await expect(horarios.getByText(/almoço/i)).toHaveCount(0);

  for (const tamanho of [
    { width: 360, height: 800 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(tamanho);
    const resultado = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      resultado.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
      `/agendar ${tamanho.width}px`,
    ).toEqual([]);
  }
});
