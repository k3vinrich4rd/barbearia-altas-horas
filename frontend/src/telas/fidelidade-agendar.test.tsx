// Fatia 25, passada de fidelidade do agendamento e do site (critérios A265 em diante): telas C01 a C11, D01 a D08, A05 a A08 e B02 a B08.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { BarraDoApp } from "@/componentes/BarraDoApp";
import { ehRotaDoFluxo } from "@/componentes/FimDoPainel";
import { ImagemApos } from "@/componentes/ImagemApos";
import { SeuAgendamento } from "@/componentes/SeuAgendamento";

const RAIZ = resolve(__dirname, "../..");
const lerCss = (arquivo: string) => readFileSync(resolve(RAIZ, "src/estilos", arquivo), "utf8").replace(/\r\n/g, "\n");
const lerFonte = (arquivo: string) => readFileSync(resolve(RAIZ, arquivo), "utf8").replace(/\r\n/g, "\n");

describe("Fatia 25, fidelidade do agendamento (celular, C01 a C11)", () => {
  test("A265: a barra do app é só decoração (aria-hidden, textos nos atributos) e não repete o título para o leitor de tela", () => {
    const { container } = render(<BarraDoApp titulo="Pagar com Pix" contexto="Ter 15 · 10:00" />);
    const barra = container.querySelector(".barra-app");
    expect(barra).toHaveAttribute("aria-hidden", "true");
    expect(barra).toHaveAttribute("data-titulo", "Pagar com Pix");
    expect(barra).toHaveAttribute("data-contexto", "Ter 15 · 10:00");
    expect(screen.queryByText("Pagar com Pix")).toBeNull();
    for (const tela of ["Agendar", "Pagamento", "Confirmacao", "MeusAgendamentos"]) {
      expect(lerFonte(`src/telas/${tela}.tsx`)).toContain("<BarraDoApp");
    }
  });

  test("A266: só as rotas do fluxo (/agendar, /reserva, /meus-agendamentos) recebem o estilo de app; home e painel não", () => {
    for (const rota of ["/agendar", "/agendar/dados", "/agendar/pagamento/abc", "/reserva/abc", "/meus-agendamentos"]) {
      expect(ehRotaDoFluxo(rota)).toBe(true);
    }
    for (const rota of ["/", "/painel", "/painel/agenda", "/entrar", "/politica-de-privacidade"]) {
      expect(ehRotaDoFluxo(rota)).toBe(false);
    }
    const css = lerCss("fidelidade-agendar.css");
    expect(css).toMatch(/@media \(max-width: 59\.99rem\) \{[\s\S]*main\[data-fluxo\]/);
    expect(css).toMatch(/body:has\(main\[data-fluxo\]\) \.barra-agendar \{\s*display: none;/);
  });

  test("A267: o cartão 'Seu agendamento' diz à barra de baixo o que mostrar (linha, total, ação ou Pix) e o padrão é só a ação", () => {
    const { container, rerender } = render(<SeuAgendamento servicos="Corte" total="R$ 45" />);
    expect(container.querySelector("aside")).toHaveAttribute("data-barra", "acao");
    for (const barra of ["linha", "total", "pix"] as const) {
      rerender(<SeuAgendamento servicos="Corte" total="R$ 45" barra={barra} />);
      expect(container.querySelector("aside")).toHaveAttribute("data-barra", barra);
    }
    expect(lerFonte("src/telas/Agendar.tsx")).toContain('data-barra="linha"');
    expect(lerFonte("src/telas/ReservaDados.tsx")).toContain('barra="total"');
    expect(lerFonte("src/telas/Pagamento.tsx")).toContain('"pix"');
  });

  test("A268: o recebedor do Pix continua uma frase só para o leitor de tela (Recebedor … · Valor …), com o separador escondido só no celular", () => {
    const fonte = lerFonte("src/telas/Pagamento.tsx");
    expect(fonte).toMatch(/className="pix-linha">\s*Recebedor/);
    expect(fonte).toMatch(/className="pix-separador"> · </);
    expect(lerCss("fidelidade-agendar.css")).toMatch(/\.pix-separador \{\s*display: none;/);
  });

  test("A269: a medida de cada peça da tela de app é um token nomeado (nada de número solto no CSS novo)", () => {
    const css = lerCss("fidelidade-agendar.css");
    expect(css).toMatch(/--medida-barra-app: 4rem;/);
    expect(css).toMatch(/--medida-botao-app: 3\.25rem;/);
    const fora = css.replace(/:root \{[\s\S]*?\n\}/, "");
    expect(fora).not.toMatch(/(?<![\w-])\d+(\.\d+)?px/);
  });

  test("A270: o celular mostra o conteúdo na ordem do PDF: serviço, dia e horários vêm antes do 'Outro dia' e dos avisos", () => {
    const css = lerCss("fidelidade-agendar.css");
    expect(css).toMatch(/\.agendar-corpo \{[^}]*flex-direction: column/);
    expect(css).toMatch(/order: \d/);
  });
});

describe("Fatia 25, fidelidade do agendamento (computador, D01 a D08)", () => {
  test("A271: a 960 px ou mais o cartão lateral é reto e sem fundo, o contador do Pix usa a fonte do corpo e o sobretítulo só fica para o leitor de tela", () => {
    const css = lerCss("fidelidade-agendar.css");
    const bloco = css.match(/@media \(min-width: 60rem\) \{\s*main\[data-fluxo\] \.agendar-principal > \.sobretitulo[\s\S]*?\n\}/)?.[0] ?? "";
    expect(bloco).toMatch(/\.seu-agendamento \{[^}]*border-radius: 0/);
    expect(bloco).toMatch(/\.cronometro \.tipo-contador \{[^}]*font-family: var\(--font-sans\)/);
    expect(bloco).toMatch(/\.sobretitulo,[\s\S]*clip-path: inset\(50%\)/);
  });
});

describe("Fatia 25, fidelidade do site (A05 a A08 e B02 a B08)", () => {
  test("A272: as fotos do salão são retas, com moldura fina, e a legenda é translúcida sobre a foto", () => {
    const css = lerCss("fidelidade-site.css");
    expect(css).toMatch(/\.grade-salao img \{[^}]*border: var\(--traco-1\) solid var\(--borda-forte\);[^}]*border-radius: 0;/);
    expect(css).toMatch(/\.grade-salao figcaption \{[^}]*background: color-mix\(in srgb, var\(--fundo\) 72%, transparent\)/);
    expect(lerFonte("src/app/layout.tsx")).toContain("fidelidade-site.css");
  });
});

describe("Fatia 25, LCP da home", () => {
  test("A273: foto do herói e logo ficam no HTML mas só são pedidos depois do load; sessão, serviços e número só saem depois do primeiro quadro", async () => {
    render(<ImagemApos src="/assets/logo-altas-horas.png" alt="Logo de teste" width={48} height={48} pausaMs={10} />);
    const imagem = screen.getByAltText("Logo de teste");
    expect(imagem).toHaveClass("imagem-adiada");
    await waitFor(() => expect(imagem).not.toHaveClass("imagem-adiada"));
    const css = lerCss("fidelidade-site.css");
    expect(css).toMatch(/html img\.imagem-adiada \{\s*display: none;/);
    expect(css).toMatch(/\.foto-heroi:has\(> img\.imagem-adiada\) \{\s*aspect-ratio: 3 \/ 2;/);
    expect(lerFonte("src/componentes/SecoesDoDesignFinal.tsx")).toContain("<ImagemApos");
    expect(lerFonte("src/componentes/Menu.tsx")).toContain("<ImagemApos");
    expect(lerFonte("src/componentes/ListaDeServicos.tsx")).toContain("useConsulta(buscarServicos, [], depoisDoLoad)");
    expect(lerFonte("src/componentes/ContatoDoEduardo.tsx")).toContain("doPai === null && depoisDoLoad");
    expect(lerFonte("src/app/layout.tsx")).toContain("<SessaoProvider adiarNaHome>");
  });
});
