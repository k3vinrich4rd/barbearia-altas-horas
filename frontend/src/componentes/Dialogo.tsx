"use client";
// Diálogo modal acessível (E17): role="dialog", foco preso, Esc fecha e o foco volta ao botão de origem.
// `lateral` (PDF, telas F04, F06 e F07): no computador (a partir de 60rem) o diálogo vira o painel ao lado da lista da tela, como
// no desenho: não cobre a página (sem fundo escuro), não prende o foco (`aria-modal="false"`) e vai para o fim da `.painel-colunas`
// da tela (a coluna do lado, em duas colunas pelo CSS). No celular continua sendo o diálogo de sempre.
import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useComputador } from "./useComputador";

const FOCAVEIS =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Dialogo({
  titulo,
  aoFechar,
  lateral = false,
  children,
}: {
  titulo: string;
  aoFechar: () => void;
  lateral?: boolean;
  children: ReactNode;
}) {
  const computador = useComputador();
  // o painel ao lado só existe onde a tela tem a coluna dele (`.painel-colunas`); sem ela o diálogo segue modal
  const destino =
    lateral && computador && typeof document !== "undefined" ? document.querySelector(".painel-colunas") : null;
  const aoLado = destino !== null;
  const ref = useRef<HTMLDivElement>(null);
  const tituloId = useId();
  const origem = useRef<Element | null>(null);

  useEffect(() => {
    origem.current = document.activeElement;
    const primeiro = ref.current?.querySelector<HTMLElement>(FOCAVEIS);
    (primeiro ?? ref.current)?.focus();
    return () => {
      (origem.current as HTMLElement | null)?.focus?.();
    };
  }, []);

  // Esc fecha mesmo que o foco tenha caído no corpo da página (botão que ficou desabilitado durante o envio)
  const fechar = useRef(aoFechar);
  useEffect(() => {
    fechar.current = aoFechar;
  });
  useEffect(() => {
    const aoApertar = (e: KeyboardEvent) => {
      if (e.key === "Escape") fechar.current();
    };
    document.addEventListener("keydown", aoApertar);
    return () => document.removeEventListener("keydown", aoApertar);
  }, []);

  function aoTeclar(e: React.KeyboardEvent) {
    if (e.key !== "Tab" || aoLado) return;
    const itens = Array.from(ref.current?.querySelectorAll<HTMLElement>(FOCAVEIS) ?? []);
    if (itens.length === 0) {
      e.preventDefault();
      return;
    }
    const primeiro = itens[0];
    const ultimo = itens[itens.length - 1];
    const ativo = document.activeElement;
    if (e.shiftKey && (ativo === primeiro || !ref.current?.contains(ativo))) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && (ativo === ultimo || !ref.current?.contains(ativo))) {
      e.preventDefault();
      primeiro.focus();
    }
  }

  const corpo = (
    <div className={aoLado ? "dialogo-fundo painel-lateral" : "dialogo-fundo"} data-lateral={aoLado || undefined}>
      <div
        ref={ref}
        role="dialog"
        aria-modal={aoLado ? "false" : "true"}
        aria-labelledby={tituloId}
        tabIndex={-1}
        className="dialogo"
        onKeyDown={aoTeclar}
      >
        <h2 id={tituloId}>{titulo}</h2>
        {children}
      </div>
    </div>
  );
  return destino ? createPortal(corpo, destino) : corpo;
}
