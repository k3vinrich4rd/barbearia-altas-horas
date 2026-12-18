"use client";
import { useSyncExternalStore } from "react";

/** O limite do cartão lateral: o mesmo 60rem do CSS (rem na media query vale a fonte inicial do navegador). */
const MEDIA_COMPUTADOR = "(min-width: 60rem)";

/** `true` a partir de 60rem. No servidor e sem `matchMedia` vale o celular (o CSS reserva a mesma altura nos dois). */
export function useComputador(): boolean {
  return useSyncExternalStore(
    (avisar) => {
      if (typeof window === "undefined" || !window.matchMedia) return () => undefined;
      const m = window.matchMedia(MEDIA_COMPUTADOR);
      m.addEventListener("change", avisar);
      return () => m.removeEventListener("change", avisar);
    },
    () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(MEDIA_COMPUTADOR).matches,
    () => false,
  );
}
