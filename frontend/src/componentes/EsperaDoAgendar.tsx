"use client";

import { useEffect, useState } from "react";
import { TEXTO_DA_ESPERA } from "@/conteudo/historia";

/**
 * CLS (A56): a tela de dados e a do Pix ficam invisíveis (visibility: hidden, que não conta como deslocamento) até os
 * dados chegarem, junto com o rodapé; o aviso de espera fica por cima, sem ocupar lugar. Se algo demorar, abre em 3 s.
 */
export function useRevelado(chegou: boolean): boolean {
  const [revelado, setRevelado] = useState(false);
  useEffect(() => {
    if (revelado) return;
    if (chegou) {
      setRevelado(true);
      return;
    }
    const prazo = setTimeout(() => setRevelado(true), 3000);
    return () => clearTimeout(prazo);
  }, [chegou, revelado]);
  return revelado;
}

/** O que aparece enquanto a tela não existe (fallback do Suspense e esperas da sessão); mantém o rodapé escondido. */
export function EsperaDoAgendar() {
  return (
    <div className="agendar-fallback" data-pronto="false">
      <p role="status">{TEXTO_DA_ESPERA}</p>
    </div>
  );
}

export function AvisoDeEspera({ revelado }: { revelado: boolean }) {
  return revelado ? null : (
    <p role="status" className="espera-elegante agendar-espera">
      {TEXTO_DA_ESPERA}
    </p>
  );
}
