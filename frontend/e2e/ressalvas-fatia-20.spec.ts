import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { cadastrarCliente, emailUnico, entrarComoAdmin, horarioLivre } from "./apoio";

/** Ressalvas da revisão da Fatia 20: painel de cadastros a 360 px e uma reserva só no fim de /agendar*. */
const TAMANHOS = [
  { width: 360, height: 800 },
  { width: 1280, height: 800 },
];
const VAZIO_MAXIMO = 120;

async function semViolacoes(page: Page, nome: string) {
  const r = await new AxeBuilder({ page }).withTags(["wcag22aa"]).analyze();
  expect(
    r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
    nome,
  ).toEqual([]);
}

/** Elementos de main que passam da borda direita, fora do conteúdo que rola dentro de .tabela-rolavel. */
async function cortadosADireita(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    return [...document.querySelectorAll("main *")]
      .filter((e) => {
        const b = e.getBoundingClientRect();
        if (b.width === 0) return false;
        const rolavel = e.closest(".tabela-rolavel");
        return (!rolavel || rolavel === e) && b.right > vw + 1;
      })
      .map((e) => `${e.tagName.toLowerCase()}.${e.className}`)
      .slice(0, 5);
  });
}

test("painel de cadastros a 360 e 1280: sem corte à direita nem rolagem lateral; tabela rola numa região com nome e foco; formulário em uma coluna", async ({
  page,
}) => {
  await entrarComoAdmin(page);
  for (const tamanho of TAMANHOS) {
    await page.setViewportSize(tamanho);
    await page.goto("/painel/cadastros");
    await page.waitForLoadState("networkidle");
    await page.getByText("Barbeiros, jornada e folgas").click(); // recolhido (PDF, F03)
    const rotulo = `${tamanho.width} px`;

    const larguras = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      vw: document.documentElement.clientWidth,
    }));
    expect(larguras.sw, `sem rolagem lateral a ${rotulo}`).toBeLessThanOrEqual(larguras.vw);

    const tabela = page.getByRole("region", { name: "Tabela de barbeiros" });
    await expect(tabela).toBeVisible();
    await expect(tabela).toHaveAttribute("tabindex", "0");
    const caixa = await tabela.boundingBox();
    expect(caixa!.x + caixa!.width, `tabela dentro da tela a ${rotulo}`).toBeLessThanOrEqual(tamanho.width + 1);

    const novo = page.getByRole("button", { name: "Novo barbeiro" });
    await novo.scrollIntoViewIfNeeded();
    const caixaNovo = (await novo.boundingBox())!;
    expect(caixaNovo.x + caixaNovo.width, `Novo barbeiro dentro da tela a ${rotulo}`).toBeLessThanOrEqual(
      tamanho.width + 1,
    );
    await novo.click();
    const form = page.getByRole("form", { name: "Novo barbeiro" });
    await expect(form).toBeVisible();
    expect(await cortadosADireita(page), `nada cortado à direita a ${rotulo}`).toEqual([]);

    const campos = form.locator("input:not([type=checkbox])");
    const xs = await campos.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
    expect(xs.length).toBeGreaterThan(1);
    expect(new Set(xs).size, `formulário em uma coluna a ${rotulo}`).toBe(1);

    await semViolacoes(page, `painel cadastros a ${rotulo}`);
  }
});

/**
 * Espaço vazio entre o último conteúdo de main e o rodapé, em px, com a página rolada até o fim (o resumo sticky
 * volta ao seu lugar no fluxo). O que é position: fixed não ocupa a página e fica de fora.
 */
async function vazioAntesDoRodape(page: Page) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  return page.evaluate(() => {
    const main = document.querySelector("main")!;
    const filhos = [...main.querySelectorAll("*")].filter((e) => {
      const b = e.getBoundingClientRect();
      const fixo = e.closest(".resumo-fixo, .barra-agendar");
      return b.height > 0 && !(fixo && getComputedStyle(fixo).position === "fixed");
    });
    const fim = Math.max(...filhos.map((e) => e.getBoundingClientRect().bottom));
    const rodape = document.querySelector("footer")!.getBoundingClientRect().top;
    return rodape - fim;
  });
}

test("/agendar e /agendar/dados a 360 e 1280: uma reserva só, menos de 120 px vazios antes do rodapé e o rodapé fora do resumo", async ({
  page,
  request,
}) => {
  await cadastrarCliente(page, emailUnico("reserva"));
  const h = await horarioLivre(request);
  const dados = `/agendar/dados?${new URLSearchParams({ servicoId: h.servicoId, barbeiroId: h.barbeiroId, inicio: h.inicio })}`;
  for (const tamanho of TAMANHOS) {
    await page.setViewportSize(tamanho);
    for (const caminho of ["/agendar", "/agendar?via=whatsapp", dados]) {
      await page.goto(caminho);
      await page.waitForLoadState("networkidle");
      const rotulo = `${caminho} a ${tamanho.width} px`;
      const vazio = await vazioAntesDoRodape(page);
      expect(vazio, `espaço vazio antes do rodapé em ${rotulo}`).toBeLessThan(VAZIO_MAXIMO);

      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const linha = page.getByRole("contentinfo").getByRole("link").last();
      const resumo = page.locator(".resumo-fixo").first();
      if ((await resumo.isVisible()) && (await resumo.evaluate((e) => getComputedStyle(e).position)) === "fixed") {
        const a = (await linha.boundingBox())!;
        const b = (await resumo.boundingBox())!;
        expect(a.y + a.height, `rodapé acima do resumo em ${rotulo}`).toBeLessThanOrEqual(b.y + 1);
      }
    }
  }
});
