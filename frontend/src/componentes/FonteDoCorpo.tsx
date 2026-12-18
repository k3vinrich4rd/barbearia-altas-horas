"use client";
// Inter (fonte do corpo no PDF) entra só DEPOIS do evento `load`: o arquivo da fonte (48 KB) não disputa a banda com a Playfair
// do título no 4G lento (o LCP da home é o título e o orçamento do Lighthouse é de 2,7 s). Antes disso o corpo usa a fonte de
// reserva ajustada do próprio next/font ("Inter Fallback"), então a troca não mexe no layout (CLS < 0,01).
import { useEffect } from "react";

export function FonteDoCorpo({ classe }: { classe: string }) {
  useEffect(() => {
    const classes = classe.split(" ").filter(Boolean);
    const ligar = () => document.documentElement.classList.add(...classes);
    if (document.readyState === "complete") ligar();
    else window.addEventListener("load", ligar, { once: true });
    return () => window.removeEventListener("load", ligar);
  }, [classe]);
  return null;
}
