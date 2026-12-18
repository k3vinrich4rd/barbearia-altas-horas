"use client";
// Sair da conta (Menu do site e menu do painel): o barbeiro que sai leva o aparelho junto das notificações (a inscrição é da
// conta); falha aqui nunca trava o logout.
import { useRouter } from "next/navigation";
import { api, chamar } from "@/api/cliente";
import { desativarNoAparelho, tirarAparelhoNoLogout } from "@/api/push";
import { useSessao } from "./Sessao";

export function useSair() {
  const sessao = useSessao();
  const router = useRouter();
  return async function aoSair() {
    if (sessao.papeis?.some((p) => p === "ADMIN" || p === "BARBEIRO")) {
      await tirarAparelhoNoLogout(desativarNoAparelho, (endpoint) =>
        chamar(api().DELETE("/admin/notificacoes/inscricao", { body: { endpoint } })).then(() => undefined),
      );
    }
    await sessao.encerrar();
    router.push("/");
    router.refresh();
  };
}
