"use client";
// Total de pendências de pagamento (Fatia 25D, D-25D-2): o selo do menu e o número "devolução pendente" da agenda leem o mesmo
// valor, de uma leitura só (`GET /admin/pagamentos` sem `status` já devolve só as pendências). Só o ADMIN lê; o selo é um extra:
// falha da API deixa o total nulo e nada aparece, sem erro na tela.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, chamar } from "@/api/cliente";
import { useSessao } from "./Sessao";

interface Valor {
  /** `null` até a leitura chegar, em caso de erro e para quem não é ADMIN. */
  total: number | null;
  recarregar: () => Promise<void>;
}

const Contexto = createContext<Valor>({ total: null, recarregar: async () => {} });

export function usePendencias(): Valor {
  return useContext(Contexto);
}

export function PendenciasProvider({ children }: { children: ReactNode }) {
  const admin = !!useSessao().papeis?.includes("ADMIN");
  const [total, setTotal] = useState<number | null>(null);
  const vivo = useRef(true);

  const recarregar = useCallback(async () => {
    if (!admin) return;
    try {
      const pagina = await chamar(api().GET("/admin/pagamentos", { params: { query: { pagina: 0, tamanho: 1 } } }));
      if (vivo.current) setTotal(pagina.total);
    } catch {
      if (vivo.current) setTotal(null);
    }
  }, [admin]);

  useEffect(() => {
    vivo.current = true;
    void recarregar();
    return () => {
      vivo.current = false;
    };
  }, [recarregar]);

  const valor = useMemo(() => ({ total, recarregar }), [total, recarregar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
