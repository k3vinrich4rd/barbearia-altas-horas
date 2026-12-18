import { expect, test } from "@playwright/test";

// Passada de fidelidade (Fatia 25, A207): entre 960 e 1200 px o menu do cabeçalho não pode sumir.
// Em cada largura, ou os links aparecem direto no cabeçalho (1200 e mais) ou o botão Menu aparece e abre os mesmos links.
for (const largura of [960, 1024, 1100, 1200]) {
  test(`A207: a ${largura} px o menu do cabeçalho está acessível e o cabeçalho não muda de altura ao abrir`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto("/");
    const topo = page.locator("header.cabecalho");
    const botao = topo.getByRole("button", { name: "Menu", exact: true });
    const alturaAntes = (await topo.boundingBox())?.height ?? 0;
    if (await botao.isVisible()) {
      await botao.click();
      await expect(botao).toHaveAttribute("aria-expanded", "true");
    }
    for (const nome of ["Como marcar", "Serviços", "O salão", "Trajetória", "Onde estamos"]) {
      await expect(topo.getByRole("link", { name: nome, exact: true })).toBeVisible();
    }
    expect((await topo.boundingBox())?.height ?? 0).toBeCloseTo(alturaAntes, 0);
  });
}
