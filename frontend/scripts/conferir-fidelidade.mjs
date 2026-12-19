// Conferência de fidelidade ao PDF (PR "fidelidade"): renderiza cada tela do site e do painel com uma API FALSA (as chamadas do
// navegador ao BFF, `/api/**`, são respondidas aqui; nenhum banco nem API real) e gera um PNG com a imagem do PDF à esquerda e
// a tela renderizada à direita em frontend/design/conferencia-fidelidade/.
//
// Uso (com o front no ar, por exemplo `npx next start -p 3100` depois do build):
//   BASE=http://localhost:3100 node scripts/conferir-fidelidade.mjs [A01 B03 ...]   (sem argumento: todas as telas)
// O relógio do navegador fica fixo em terça, 15/12/2026, 08:00 (a data dos prints do PDF).
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { TELAS } from "./fidelidade/telas.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(aqui, "..");
const BASE = process.env.BASE ?? "http://localhost:3100";
const PDF = join(raiz, "design/telas-versao-final");
const SAIDA = join(raiz, "design/conferencia-fidelidade");
mkdirSync(SAIDA, { recursive: true });

const pedidas = process.argv.slice(2);
const imagens = readdirSync(PDF).filter((f) => f.endsWith(".jpg"));
const imagemDe = (id) => imagens.find((f) => f.startsWith(`${id}-`));
const dataUrl = (arquivo) => `data:image/jpeg;base64,${readFileSync(join(PDF, arquivo)).toString("base64")}`;

const navegador = await chromium.launch();
const resultado = [];
for (const tela of TELAS) {
  if (pedidas.length && !pedidas.includes(tela.id)) continue;
  const contexto = await navegador.newContext({
    viewport: { width: process.env.LARGURA ? Number(process.env.LARGURA) : tela.largura, height: tela.altura ?? 900 },
    locale: "pt-BR",
    bypassCSP: true, // o `next start` tem CSP sem style inline; o script só injeta um estilo para esconder a barra de acessibilidade
    timezoneId: "America/Sao_Paulo",
    deviceScaleFactor: tela.grupo === "E" || tela.grupo === "C" ? 565 / 390 : tela.largura < 600 ? 694 / 390 : 1,
  });
  const pagina = await contexto.newPage();
  await pagina.clock.install({ time: new Date("2026-12-15T08:00:00-03:00") });
  await tela.api(pagina);
  await pagina.goto(`${BASE}${tela.url}`, { waitUntil: "networkidle" });
  // a fonte tem display "optional": na 1ª visita (cache frio) o navegador fica com a reserva; recarregar usa a fonte já baixada
  await pagina.reload({ waitUntil: "networkidle" });
  await pagina.clock.resume();
  if (tela.preparar) await tela.preparar(pagina);
  // o painel do PDF não tem a barra de acessibilidade (ela fica no produto) nem o indicador do next dev
  // agendamento (C e D): a tela em repouso, sem o foco que o site leva ao título ao abrir a rota
  if (tela.grupo === "C" || tela.grupo === "D") await pagina.evaluate(() => document.activeElement?.blur());
  await pagina.evaluate(() => window.scrollTo(0, 0));
  if (tela.rolar) await pagina.evaluate((alvo) => document.querySelector(alvo)?.scrollIntoView({ block: "start" }), tela.rolar);
  if (!tela.grupo) {
    // imagens com loading=lazy: rola a página inteira para carregá-las antes da captura
    await pagina.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 500) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
      window.scrollTo(0, 0);
    });
    await pagina.waitForLoadState("networkidle");
  }
  if (tela.grupo) await pagina.addStyleTag({ content: ".painel-a11y, nextjs-portal { display: none !important }" });
  await pagina.waitForTimeout(600);
  const arquivoTela = join(SAIDA, `${tela.id}-tela.png`);
  if (tela.recorte) {
    const caixa = await tela.recorte(pagina);
    await pagina.screenshot({ path: arquivoTela, fullPage: true, clip: caixa });
  } else if (tela.seletor) {
    await pagina.locator(tela.seletor).first().screenshot({ path: arquivoTela });
  } else {
    // painel: só o que a janela do PDF mostra (celular 390×849, computador 1440×858), com o rodapé fixo no pé
    await pagina.screenshot({ path: arquivoTela, fullPage: !tela.grupo && tela.paginaInteira !== false });
  }
  await contexto.close();

  // Mesma escala dos dois lados. Site: o PDF desenha o computador em 1440 px (moldura de 71 a 1529 na imagem de 1600) e o
  // celular em 390 px (moldura de 453 a 1147). Painel (E e F): a janela do PDF mostra só o conteúdo; o celular E vai de x 530 a
  // 1095 (565 px para 390 px, ×1,449) e o computador F de x 99 a 1501 (1402 px para 1440 px, ×0,974).
  const pdf = imagemDe(tela.id);
  const celular = tela.largura < 600;
  const comp = await navegador.newPage({ viewport: { width: 1600, height: 1000 } });
  const tela64 = readFileSync(arquivoTela).toString("base64");
  const painelE = tela.grupo === "E" || tela.grupo === "C";
  const painelF = tela.grupo === "F" || tela.grupo === "D";
  const caixaPdf = tela.grupo === "C" ? { x: 530, y: 270, w: 565, h: 1200 } : painelE ? { x: 530, y: 262, w: 565, h: 1230 } : painelF ? { x: 99, y: 252, w: 1402, h: 840 } : null;
  const lado = caixaPdf
    ? `<div style="overflow:hidden;width:${caixaPdf.w}px;height:${caixaPdf.h}px"><img id="a" src="${dataUrl(pdf)}" style="display:block;max-width:none;margin-left:-${caixaPdf.x}px;margin-top:-${caixaPdf.y}px"></div>`
    : `<div style="overflow:hidden;${celular ? "width:694px" : "width:1458px"}"><img id="a" src="${dataUrl(pdf)}" style="display:block;margin-left:${celular ? -453 : -71}px;margin-top:-118px"></div>`;
  const largRender = painelE ? 565 : painelF ? 1402 : celular ? 694 : tela.largura;
  await comp.setContent(`<body style="margin:0;background:#222;display:flex;flex-direction:${celular || painelE ? "row" : "column"};gap:12px;padding:12px;font:14px sans-serif;color:#fff;align-items:flex-start">
    <div><div>PDF · ${tela.id}</div>${lado}</div>
    <div><div>Renderizado · ${tela.id} (${tela.largura}px)</div><img id="b" src="data:image/png;base64,${tela64}" style="display:block;width:${largRender}px"></div></body>`);
  await comp.locator("img#b").evaluate((i) => i.decode());
  await comp.locator("img#a").evaluate((i) => i.decode());
  await comp.addStyleTag({ content: "#a{max-width:none}" });
  const [larg, alt] = await comp.evaluate(() => [document.body.scrollWidth, document.body.scrollHeight]);
  await comp.setViewportSize({ width: larg, height: alt });
  await comp.screenshot({ path: join(SAIDA, `${tela.id}.png`) });
  await comp.close();
  resultado.push(tela.id);
  console.log("ok", tela.id);
}
await navegador.close();
console.log(`${resultado.length} comparações em ${SAIDA}`);
