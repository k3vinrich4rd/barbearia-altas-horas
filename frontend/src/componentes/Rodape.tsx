"use client";
// Rodapé do site (Fatia 16, F6): enxuto em todas as telas. Endereço, horário e contato moram em "Onde estamos"
// (OndeEstamos.tsx), na home. O rodapé tem consultar reserva, privacidade, o crédito e voltar ao topo; fora da home,
// também o link "Onde estamos". Nas telas de tarefa (F2, A15), uma linha só.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api, chamar } from "@/api/cliente";
import { formatarWhatsapp as formatarWhatsappSalvo } from "@/api/formato-painel";
import { ehPaginaDeTarefa } from "./tipoDePagina";

export const ENDERECO_NO_MAPA =
  "https://www.google.com/maps/search/?api=1&query=" +
  encodeURIComponent("R. São Judas Tadeu, 313, Jardim Bonança, Osasco - SP");

/**
 * Contato público: "11906941689" vira "(11) 90694-1689"; o DDI 55 é tirado da exibição, outro DDI aparece como +NN
 * (o mesmo formatador de Meus dados e do painel).
 */
export function formatarWhatsapp(numero: string): string {
  let d = numero.replace(/\D/g, "");
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  return formatarWhatsappSalvo(d);
}

/** Número e primeiro nome públicos do barbeiro (GET /barbeiros). Sem número, os dois vêm indefinidos. */
export function useContatoPublico(ativo: boolean) {
  const [contato, setContato] = useState<{ numero?: string; primeiroNome?: string }>({});
  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    chamar(api().GET("/barbeiros")).then(
      (lista) => {
        if (!vivo) return;
        const b = lista.find((x) => Boolean(x.whatsapp));
        setContato({
          numero: b?.whatsapp ?? undefined,
          primeiroNome: b?.nomeExibicao.split(" ")[0],
        });
      },
      () => undefined,
    );
    return () => {
      vivo = false;
    };
  }, [ativo]);
  return contato;
}

export function useWhatsappPublico(ativo: boolean) {
  return useContatoPublico(ativo).numero;
}

export function Rodape() {
  const caminho = usePathname();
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
  const naHome = caminho === "/";
  return (
    <footer className="rodape">
      <ul className="rodape-lista rodape-links">
        {!naHome && (
          <li>
            <Link href="/#onde-estamos" className="link-solto">
              Onde estamos
            </Link>
          </li>
        )}
        <li>
          <Link href="/reserva" className="link-solto">
            Consultar reserva
          </Link>
        </li>
        <li>
          <Link href="/privacidade" className="link-solto">
            Política de privacidade
          </Link>
        </li>
        <li>
          <a href="#conteudo" className="link-solto">
            Voltar ao topo
          </a>
        </li>
      </ul>
      <p className="rodape-credito">
        <span aria-hidden="true">★ 19 ✂ 97 ★ </span>
        <span className="etiqueta">Beta</span> Agenda online feita por Kevin Richard, filho do Eduardo.
      </p>
    </footer>
  );
}
