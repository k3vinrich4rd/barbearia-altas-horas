"use client";
// Rodapé do site (Fatia 25B, D237; telas A08 e B08): o copyright e os links Privacidade, Meus agendamentos e Entrar.
// "Consultar reserva" fica aqui (diferença listada: o PDF não a tem). Saíram o selo BETA, o crédito e o "voltar ao topo".
// Nas telas de tarefa (Fatia 16, F2, A15), uma linha só.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { comAcordando } from "@/api/acordando";
import { api, chamar } from "@/api/cliente";
import { useSessao } from "./Sessao";
import { ehPaginaDeTarefa } from "./tipoDePagina";

export const ENDERECO_NO_MAPA =
  "https://www.google.com/maps/search/?api=1&query=" +
  encodeURIComponent("R. São Judas Tadeu, 313, Jardim Bonança, Osasco - SP");

/** O rodapé e "Onde estamos" usam o formatador único do WhatsApp (api/formato-painel.ts). */
export { formatarWhatsapp } from "@/api/formato-painel";

/** Número e primeiro nome públicos do barbeiro (GET /barbeiros). Sem número, os dois vêm indefinidos. */
export function useContatoPublico(ativo: boolean) {
  const [contato, setContato] = useState<{ numero?: string; primeiroNome?: string }>({});
  useEffect(() => {
    if (!ativo) return;
    const controle = new AbortController();
    // Com a API acordando, tenta de novo: antes a falha da primeira visita deixava a página sem o botão do WhatsApp.
    comAcordando(() => chamar(api().GET("/barbeiros")), { sinal: controle.signal }).then(
      (lista) => {
        if (controle.signal.aborted) return;
        const b = lista.find((x) => Boolean(x.whatsapp));
        setContato({
          numero: b?.whatsapp ?? undefined,
          primeiroNome: b?.nomeExibicao.split(" ")[0],
        });
      },
      () => undefined,
    );
    return () => controle.abort();
  }, [ativo]);
  return contato;
}

export function useWhatsappPublico(ativo: boolean) {
  return useContatoPublico(ativo).numero;
}

export function Rodape() {
  const caminho = usePathname();
  const sessao = useSessao();
  // Fatia 16, F2 (A15): nas telas de tarefa o rodapé tem uma linha só; o WhatsApp fica no próprio agendamento.
  if (ehPaginaDeTarefa(caminho)) {
    return (
      <footer className="rodape rodape-enxuto">
        <ul className="rodape-lista rodape-links">
          <li>
            <Link href="/#onde-estamos" className="link-solto">
              Onde estamos
            </Link>
          </li>
          <li>
            <Link href="/privacidade" className="link-solto">
              Política de privacidade
            </Link>
          </li>
        </ul>
      </footer>
    );
  }
  return (
    <footer className="rodape">
      <p className="rodape-copyright">© Barbearia Altas Horas · Rua São Judas Tadeu, 313 · Osasco · desde 1997</p>
      <ul className="rodape-lista rodape-links">
        <li>
          <Link href="/reserva" className="link-solto">
            Consultar reserva
          </Link>
        </li>
        <li>
          <Link href="/privacidade" className="link-solto">
            Privacidade
          </Link>
        </li>
        <li>
          <Link href="/meus-agendamentos" className="link-solto">
            Meus agendamentos
          </Link>
        </li>
        {!sessao.autenticado && (
          <li>
            <Link href="/entrar" className="link-solto">
              Entrar
            </Link>
          </li>
        )}
      </ul>
    </footer>
  );
}
