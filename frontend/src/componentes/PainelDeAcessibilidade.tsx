"use client";
// Painel de acessibilidade do desenho (README, "Acessibilidade e interação"): texto maior/menor, tema claro,
// alto contraste e sem animação, com aria-pressed. Fatia 19 (D223, decisão 8): as escolhas ficam em localStorage (com
// try/catch: modo privado ou armazenamento bloqueado não derruba nada) e valem em todas as páginas; sem escolha salva, vale o
// padrão da marca (tema escuro, letra 100%).
// No celular os botões ficam recolhidos atrás de "Acessibilidade" (Disclosure da APG), no mesmo lugar em todas as
// telas (WCAG 3.2.6), para não ocupar a primeira tela. No desktop ficam sempre visíveis, como no PDF.
import { useEffect, useState } from "react";

const PASSOS = [100, 110, 125, 150];

export const CHAVE_DAS_PREFERENCIAS = "altas-horas:preferencias";

interface Preferencias {
  passo: number;
  claro: boolean;
  contraste: boolean;
  semAnimacao: boolean;
}

function lerPreferencias(): Partial<Preferencias> {
  try {
    const bruto = window.localStorage.getItem(CHAVE_DAS_PREFERENCIAS);
    const lido: unknown = bruto ? JSON.parse(bruto) : undefined;
    return lido && typeof lido === "object" ? (lido as Partial<Preferencias>) : {};
  } catch {
    return {};
  }
}

function gravarPreferencias(p: Preferencias) {
  try {
    window.localStorage.setItem(CHAVE_DAS_PREFERENCIAS, JSON.stringify(p));
  } catch {
    // armazenamento indisponível: a escolha vale só nesta página, como antes
  }
}

function aplicar(atributo: string, valor: string | undefined) {
  const html = document.documentElement;
  if (valor === undefined) delete html.dataset[atributo];
  else html.dataset[atributo] = valor;
}

export function PainelDeAcessibilidade() {
  const [passo, setPasso] = useState(0);
  const [claro, setClaro] = useState(false);
  const [contraste, setContraste] = useState(false);
  const [semAnimacao, setSemAnimacao] = useState(false);
  const [aberto, setAberto] = useState(false);

  // Ao abrir qualquer página, aplica o que a pessoa escolheu antes
  useEffect(() => {
    const p = lerPreferencias();
    const novoPasso = Number.isInteger(p.passo) && p.passo! >= 0 && p.passo! < PASSOS.length ? p.passo! : 0;
    setPasso(novoPasso);
    setClaro(p.claro === true);
    setContraste(p.contraste === true);
    setSemAnimacao(p.semAnimacao === true);
    document.body.style.zoom = String(PASSOS[novoPasso] / 100);
    if (p.claro === true) aplicar("theme", "claro");
    if (p.contraste === true) aplicar("contraste", "alto");
    if (p.semAnimacao === true) aplicar("movimento", "reduzido");
  }, []);

  const lembrar = (mudanca: Partial<Preferencias>) =>
    gravarPreferencias({ passo, claro, contraste, semAnimacao, ...mudanca });

  function mudarTexto(delta: number) {
    const novo = Math.min(PASSOS.length - 1, Math.max(0, passo + delta));
    setPasso(novo);
    // zoom escala tudo junto (os tamanhos vêm dos tokens, em px)
    document.body.style.zoom = String(PASSOS[novo] / 100);
    lembrar({ passo: novo });
  }

  return (
    <div role="region" aria-label="Recursos de acessibilidade" className="painel-a11y">
      <span className="painel-a11y-titulo">Acessibilidade</span>
      <button
        type="button"
        className="botao-mini painel-a11y-alternar"
        aria-expanded={aberto}
        aria-controls="painel-a11y-opcoes"
        onClick={() => setAberto(!aberto)}
      >
        Acessibilidade <span aria-hidden="true">{aberto ? "−" : "+"}</span>
      </button>
      <div id="painel-a11y-opcoes" className="painel-a11y-opcoes" data-aberto={aberto}>
        <button type="button" className="botao-mini" onClick={() => mudarTexto(-1)} disabled={passo === 0}>
          <span aria-hidden="true">A−</span>
          <span className="so-leitor">Diminuir o tamanho do texto</span>
        </button>
        <button
          type="button"
          className="botao-mini"
          onClick={() => mudarTexto(1)}
          disabled={passo === PASSOS.length - 1}
        >
          <span aria-hidden="true">A+</span>
          <span className="so-leitor">Aumentar o tamanho do texto</span>
        </button>
        <button
          type="button"
          className="botao-mini"
          aria-pressed={claro}
          onClick={() => {
            setClaro(!claro);
            aplicar("theme", claro ? "escuro" : "claro");
            lembrar({ claro: !claro });
          }}
        >
          Tema claro
        </button>
        <button
          type="button"
          className="botao-mini"
          aria-pressed={contraste}
          onClick={() => {
            setContraste(!contraste);
            aplicar("contraste", contraste ? undefined : "alto");
            lembrar({ contraste: !contraste });
          }}
        >
          Alto contraste
        </button>
        <button
          type="button"
          className="botao-mini"
          aria-pressed={semAnimacao}
          onClick={() => {
            setSemAnimacao(!semAnimacao);
            aplicar("movimento", semAnimacao ? undefined : "reduzido");
            lembrar({ semAnimacao: !semAnimacao });
          }}
        >
          Sem animação
        </button>
      </div>
    </div>
  );
}
