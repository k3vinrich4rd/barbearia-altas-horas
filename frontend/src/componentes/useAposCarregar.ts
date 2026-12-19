"use client";
import { useEffect, useState } from "react";

/**
 * `true` só depois do evento `load` mais uma pausa curta, ou seja, depois do primeiro quadro. Serve para pedidos que a tela
 * não precisa para aparecer (fotos e listas abaixo da dobra): fora da fila de recursos do LCP (Lighthouse, Fatia 25F).
 */
export function useAposCarregar(pausaMs = 250): boolean {
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    let espera: number | undefined;
    const abrir = () => {
      espera = window.setTimeout(() => setPronto(true), pausaMs);
    };
    if (document.readyState === "complete") abrir();
    else window.addEventListener("load", abrir, { once: true });
    return () => {
      window.clearTimeout(espera);
      window.removeEventListener("load", abrir);
    };
  }, [pausaMs]);
  return pronto;
}
