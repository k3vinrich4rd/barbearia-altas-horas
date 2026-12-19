"use client";
// Estado da sessão para o menu e as telas: vem de /api/sessao (o BFF lê o cookie; o token não chega aqui).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { lerSessao, sair, type EstadoDaSessao } from "@/api/bff";
import { usePathname } from "next/navigation";
import { useAposCarregar } from "./useAposCarregar";

interface ContextoDaSessao extends EstadoDaSessao {
  carregando: boolean;
  atualizar: () => Promise<void>;
  encerrar: () => Promise<void>;
}

const Contexto = createContext<ContextoDaSessao>({
  autenticado: false,
  carregando: true,
  atualizar: async () => {},
  encerrar: async () => {},
});

export function SessaoProvider({
  children,
  inicial,
  adiarNaHome = false,
}: {
  children: ReactNode;
  inicial?: EstadoDaSessao;
  /** O layout liga: na home a pergunta ao BFF espera o primeiro quadro (LCP). Sem isto (telas e testes) ela sai na hora. */
  adiarNaHome?: boolean;
}) {
  const [estado, setEstado] = useState<EstadoDaSessao>(inicial ?? { autenticado: false });
  const [carregando, setCarregando] = useState(!inicial);
  // Se a tela desmontar no meio de /api/sessao (Vitest com cobertura, navegação), o setState não pode rodar
  // depois: o React acessa `window` e o ambiente já foi embora ("window is not defined" no teardown).
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);
  const aindaMontado = () => montado.current && typeof window !== "undefined";

  const atualizar = useCallback(async () => {
    try {
      const proximo = await lerSessao();
      if (!aindaMontado()) return;
      setEstado(proximo);
    } catch {
      if (!aindaMontado()) return;
      setEstado({ autenticado: false });
    } finally {
      if (aindaMontado()) setCarregando(false);
    }
  }, []);

  const encerrar = useCallback(async () => {
    try {
      await sair();
    } finally {
      if (aindaMontado()) setEstado({ autenticado: false });
    }
  }, []);

  // Na home (a página do LCP) a pergunta ao BFF sai depois do primeiro quadro: o menu já nasce como visitante e a home não
  // depende da sessão para aparecer. Em qualquer outra rota ela sai na hora, como sempre.
  const caminho = usePathname();
  const naHome = adiarNaHome && caminho === "/";
  const depoisDoLoad = useAposCarregar();
  useEffect(() => {
    if (!inicial && (!naHome || depoisDoLoad)) void atualizar();
  }, [inicial, atualizar, naHome, depoisDoLoad]);

  // Volta pelo bfcache (Fatia 16, A29): a página reaparece com o estado de antes (talvez de antes do logout).
  // Pergunta de novo ao BFF, sem cache; até a resposta, o que já estava na tela fica, e um erro vira "sem sessão".
  useEffect(() => {
    if (typeof window === "undefined") return;
    function aoMostrar(e: PageTransitionEvent) {
      if (e.persisted) void atualizar();
    }
    window.addEventListener("pageshow", aoMostrar);
    return () => window.removeEventListener("pageshow", aoMostrar);
  }, [atualizar]);

  const valor = useMemo(
    () => ({ ...estado, carregando, atualizar, encerrar }),
    [estado, carregando, atualizar, encerrar],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export const useSessao = () => useContext(Contexto);
