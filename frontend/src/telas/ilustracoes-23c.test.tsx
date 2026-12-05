// Fatia 23C (D232): vazios ilustrados da agenda, selo da confirmação e estilos de corte e barba em desenho.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import Home from "@/app/page";
import { ESTILOS, EstilosDeCorte } from "@/componentes/EstilosDeCorte";
import { AgendaAberta, CadeiraVazia, CalendarioMarcado, RelogioDeParede, SeloGarantido } from "@/componentes/Vazios";
import { GALERIA } from "@/conteudo/historia";
import { BARBEIRO, CINCO_SERVICOS, POLITICA_PAGAMENTO, SEIS_SERVICOS, reserva } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, zerarNavegacao } from "@/testes/navegacao";
import { ANONIMO, CLIENTE, fixarRelogio, renderizar } from "@/testes/render";
import { Agendar } from "./Agendar";
import { Confirmacao } from "./Confirmacao";
import { MeusAgendamentos } from "./MeusAgendamentos";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();
beforeEach(() => {
  zerarNavegacao();
  fixarRelogio("2026-12-01T08:00:00-03:00");
});
afterEach(() => vi.useRealTimers());

const raiz = resolve(__dirname, "../..");
const css = readFileSync(resolve(raiz, "src/estilos/globais.css"), "utf8");
const fonte = (arquivo: string) => readFileSync(resolve(raiz, "src", arquivo), "utf8");
const CLASSES_23C =
  /\.(tinta-agenda|ornamento \.traco-borda|ornamento\.vazio|ornamento\.selo-horario|estilos-da-casa|estilos-lista|estilo-item|ornamento\.estilo-desenho)[^{]*\{[^}]*\}/g;

const hora = (data: string, hhmm: string) => `${data}T${hhmm}:00-03:00`;
/** Dia sem horário livre: aberto (cheio) ou com o expediente fechado. */
function servirDiaSemHorario(fechado: boolean) {
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json(CINCO_SERVICOS)),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json([BARBEIRO])),
    http.get(`${BFF}/disponibilidade`, ({ request }) => {
      const data = new URL(request.url).searchParams.get("data")!;
      return HttpResponse.json({
        data,
        fuso: "America/Sao_Paulo",
        servicoId: CINCO_SERVICOS[1].id,
        duracaoMin: 30,
        barbeiros: [
          {
            barbeiroId: BARBEIRO.id,
            nomeExibicao: BARBEIRO.nomeExibicao,
            horarios: [],
            expediente: fechado
              ? { aberto: false, motivoFechado: "FECHADO", inicio: null, fim: null, almoco: null }
              : {
                  aberto: true,
                  motivoFechado: null,
                  inicio: hora(data, "09:00"),
                  fim: hora(data, "20:00"),
                  almoco: { inicio: hora(data, "12:00"), fim: hora(data, "13:00") },
                },
          },
        ],
      });
    }),
  );
}

const desenhoDe = (el: Element) => el.querySelector("svg.ornamento");
const antes = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("Fatia 23C: vazios, selo e estilos (D232)", () => {
  test("A19: dia cheio ganha o relógio e dia fechado a cadeira vazia, antes do texto; texto e botão não mudam", async () => {
    servirDiaSemHorario(false);
    definirBusca(`servicoId=${CINCO_SERVICOS[1].id}&data=2026-12-02`);
    const cheio = renderizar(<Agendar />);
    const textoCheio = await screen.findByText("Esse dia já está cheio. Veja o próximo dia com horário.");
    expect(textoCheio).toHaveAttribute("role", "status");
    const blocoCheio = textoCheio.closest(".vazio-agenda")!;
    expect(desenhoDe(blocoCheio)).toHaveAttribute("data-desenho", "relogio-de-parede");
    expect(antes(desenhoDe(blocoCheio)!, textoCheio)).toBe(true);
    expect(screen.getByRole("button", { name: "Ver o próximo dia com horário" })).toBeInTheDocument();
    cheio.unmount();

    servirDiaSemHorario(true);
    definirBusca(`servicoId=${CINCO_SERVICOS[1].id}&data=2026-12-06`);
    renderizar(<Agendar />);
    const textoFechado = await screen.findByText("Fechado nesse dia. Veja o próximo dia com horário.");
    const blocoFechado = textoFechado.closest(".vazio-agenda")!;
    expect(desenhoDe(blocoFechado)).toHaveAttribute("data-desenho", "cadeira-vazia");
    expect(antes(desenhoDe(blocoFechado)!, textoFechado)).toBe(true);
    expect(screen.queryByText(/Esse dia já está cheio/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ver o próximo dia com horário" }));
    await waitFor(() => expect(screen.getByLabelText("Outro dia")).toBeInTheDocument());
  });

  test("A20: sem agendamentos, a agenda aberta vem antes do texto, que continua o mesmo", async () => {
    servidor.use(
      http.get(`${BFF}/me/agendamentos`, () => HttpResponse.json({ pagina: 0, tamanho: 10, total: 0, itens: [] })),
    );
    renderizar(<MeusAgendamentos />, CLIENTE);
    const texto = await screen.findByText(/Você ainda não tem agendamentos/);
    const bloco = texto.closest(".vazio-agenda")!;
    expect(desenhoDe(bloco)).toHaveAttribute("data-desenho", "agenda-aberta");
    expect(antes(desenhoDe(bloco)!, texto)).toBe(true);
    expect(within(bloco as HTMLElement).getByRole("link", { name: "Agendar horário" })).toHaveAttribute(
      "href",
      "/agendar",
    );
  });

  test("A21: o selo de horário garantido fica acima do título da confirmação, decorativo", async () => {
    servidor.use(
      http.get(`${BFF}/politica-pagamento`, () => HttpResponse.json(POLITICA_PAGAMENTO)),
      http.get(`${BFF}/agendamentos/${reserva().id}`, () =>
        HttpResponse.json(reserva({ status: "CONFIRMADO", origem: "CLIENTE", expiraEm: null })),
      ),
    );
    const { container } = renderizar(<Confirmacao reservaId={reserva().id} />, CLIENTE);
    const titulo = await screen.findByRole("heading", { level: 1 });
    const selo = container.querySelector('svg[data-desenho="selo-garantido"]')!;
    expect(selo).not.toBeNull();
    expect(selo).toHaveAttribute("aria-hidden", "true");
    expect(selo).toHaveAttribute("focusable", "false");
    expect(antes(selo, titulo)).toBe(true);
    // o calendário marcado enfeita o resumo e o texto do resumo segue igual
    await screen.findByText(/Valor pago: R\$ 55,00/);
    expect(container.querySelector('#resumo-confirmacao ~ svg[data-desenho="calendario-marcado"]')).not.toBeNull();
  });

  test("A22: os seis estilos de corte e barba são desenhos de cabeça sem rosto, com o nome escrito, nos serviços da home", async () => {
    servidor.use(
      http.get(`${BFF}/servicos`, () => HttpResponse.json(SEIS_SERVICOS)),
      http.get(`${BFF}/barbeiros`, () => HttpResponse.json([BARBEIRO])),
    );
    const { container } = renderizar(<Home />, ANONIMO);
    await screen.findByText("Descoloração / Platinado (química)");
    const grupo = within(container.querySelector("#servicos") as HTMLElement).getByRole("group", {
      name: "Estilos da casa",
    });
    const figuras = Array.from(grupo.querySelectorAll("figure"));
    expect(figuras.map((f) => f.querySelector("figcaption")!.textContent)).toEqual([
      "Social",
      "Degradê",
      "Navalhado",
      "Moderno",
      "Barba completa",
      "Platinado",
    ]);
    expect(ESTILOS.map((e) => e.nome)).toHaveLength(6);
    for (const f of figuras) {
      const svg = f.querySelector("svg")!;
      expect(svg).toHaveAttribute("aria-hidden", "true");
      // sem rosto: nenhum círculo, elipse, texto ou imagem (olhos, boca, nariz) dentro do desenho
      expect(svg.querySelector("circle, ellipse, text, image, title, desc")).toBeNull();
      expect(svg.hasAttribute("role")).toBe(false);
    }
  });

  test("A23: cada desenho pesa até 3 KB, sem imagem raster, sem estilo inline nem animação", () => {
    const todos = {
      relogio: <RelogioDeParede />,
      cadeira: <CadeiraVazia />,
      agenda: <AgendaAberta />,
      calendario: <CalendarioMarcado />,
      selo: <SeloGarantido />,
      ...Object.fromEntries(ESTILOS.map((e) => [`estilo-${e.id}`, null])),
    };
    for (const [nome, el] of Object.entries(todos)) {
      if (!el) continue;
      const svg = renderToStaticMarkup(el);
      expect(Buffer.byteLength(svg), nome).toBeLessThanOrEqual(3 * 1024);
      expect(svg, nome).not.toMatch(/<image|<img|href=|style=|<animate/);
    }
    const bloco = renderToStaticMarkup(<EstilosDeCorte />);
    const heads = bloco.match(/<svg[\s\S]*?<\/svg>/g)!;
    expect(heads).toHaveLength(6);
    for (const h of heads) expect(Buffer.byteLength(h)).toBeLessThanOrEqual(3 * 1024);
    // nada de arquivo raster novo: a pasta de imagens aprovadas segue com as 25 de antes
    const IMAGEM = /\.(jpe?g|png|webp|avif|gif|heic|svg)$/i;
    const listar = (pasta: string): string[] =>
      readdirSync(pasta).flatMap((nome) => {
        const caminho = join(pasta, nome);
        return statSync(caminho).isDirectory() ? listar(caminho) : IMAGEM.test(nome) ? [caminho] : [];
      });
    expect(listar(resolve(raiz, "../docs/assets"))).toHaveLength(25);
  });

  test("A24: sem foto de cliente: as telas da agenda não têm <img>, a galeria publicada só tem fotos sem pessoas e a home só as já aprovadas", async () => {
    // galeria publicada: vazia, ou só com foto marcada como sem pessoas
    for (const foto of GALERIA) expect(foto.semPessoas, foto.src).toBe(true);

    servirDiaSemHorario(false);
    definirBusca(`servicoId=${CINCO_SERVICOS[1].id}&data=2026-12-02`);
    const agenda = renderizar(<Agendar />);
    await screen.findByText(/Esse dia já está cheio/);
    expect(agenda.container.querySelectorAll("img")).toHaveLength(0);
    agenda.unmount();

    servidor.use(
      http.get(`${BFF}/me/agendamentos`, () => HttpResponse.json({ pagina: 0, tamanho: 10, total: 0, itens: [] })),
    );
    const meus = renderizar(<MeusAgendamentos />, CLIENTE);
    await screen.findByText(/Você ainda não tem agendamentos/);
    expect(meus.container.querySelectorAll("img")).toHaveLength(0);
    meus.unmount();

    servidor.use(
      http.get(`${BFF}/servicos`, () => HttpResponse.json(SEIS_SERVICOS)),
      http.get(`${BFF}/barbeiros`, () => HttpResponse.json([BARBEIRO])),
    );
    const home = renderizar(<Home />, ANONIMO);
    await screen.findByText("Descoloração / Platinado (química)");
    const fotos = [...home.container.querySelectorAll("img")].map((img) =>
      decodeURIComponent(img.getAttribute("src")!)
        .replace(/^.*\/assets\//, "")
        .replace(/&.*$/, ""),
    );
    for (const foto of fotos)
      expect(foto).toMatch(
        /^(fachada-frente\.webp|eduardo-candido[-a-z]*\.(png|jpg)|trajetoria\/(eduardo-[a-z0-9-]+|salao-reformado)\.jpg)$/,
      );
    // a lista aprovada da Fatia 16 (A20) continua a fonte: nenhum arquivo fora dela em docs/assets
    const aprovadas = readFileSync(resolve(raiz, "src/fotos-no-repositorio.test.ts"), "utf8");
    const pasta = resolve(raiz, "../docs/assets");
    const IMAGEM = /\.(jpe?g|png|webp|avif|gif|heic|svg)$/i;
    const listar = (p: string): string[] =>
      readdirSync(p).flatMap((nome) => {
        const caminho = join(p, nome);
        return statSync(caminho).isDirectory() ? listar(caminho) : IMAGEM.test(nome) ? [caminho] : [];
      });
    for (const arquivo of listar(pasta).map((a) => relative(pasta, a).split("\\").join("/")))
      expect(aprovadas, arquivo).toContain(`"${arquivo}"`);
  });

  test("A25: a cor dos desenhos da 23C vem só de tokens, o alto contraste do sistema usa currentColor, e nada tem efeito que sobreviva ao unmount", () => {
    const regras = css.match(CLASSES_23C) ?? [];
    expect(regras.length).toBeGreaterThanOrEqual(7);
    for (const r of regras) {
      expect(r).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(|animation|transition/i);
      for (const m of r.matchAll(/(?:^|[\s;{])(color|fill|stroke):\s*([^;]+);/g))
        expect(m[2].trim(), r).toMatch(/^(var\(--(desenho-agenda|borda-forte)\)|currentColor|CanvasText)$/);
    }
    const inicio = css.indexOf("@media (forced-colors: active) {");
    const bloco = css.slice(inicio, css.indexOf("\n}\n", inicio));
    expect(bloco).toMatch(/\.ornamento \.traco-borda[^{]*\{\s*stroke: currentColor;/);
    expect(bloco).toMatch(/:root svg\.ornamento \.tinta-agenda[^{]*\{\s*color: CanvasText;/);
    // só desenho no código: nenhum efeito, timer ou observador nos componentes novos
    for (const arquivo of ["componentes/Vazios.tsx", "componentes/EstilosDeCorte.tsx"])
      expect(fonte(arquivo), arquivo).not.toMatch(
        /useEffect|useLayoutEffect|setTimeout|setInterval|requestIdleCallback|IntersectionObserver|addEventListener|requestAnimationFrame/,
      );
  });
});
