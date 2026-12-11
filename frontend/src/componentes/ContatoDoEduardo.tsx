"use client";
// Fatia 25B (D235): o WhatsApp público do Eduardo aparece em três lugares da home (herói, "Onde estamos" e a chamada
// final). Uma consulta só a GET /barbeiros (Fatia 6D) serve os três; sem número vindo da API, nenhum botão aparece.
import { createContext, useContext, type ReactNode } from "react";
import { TEXTOS } from "@/conteudo/textos";
import { linkDoWhatsapp } from "./ContatoWhatsapp";
import { Icone } from "./Icone";
import { useContatoPublico } from "./Rodape";

type Contato = { numero?: string; primeiroNome?: string };
const Contexto = createContext<Contato>({});

export function ContatoDoEduardo({ children }: { children: ReactNode }) {
  const contato = useContatoPublico(true);
  return <Contexto.Provider value={contato}>{children}</Contexto.Provider>;
}

export const useContatoDaHome = () => useContext(Contexto);

/** "Combinar pelo WhatsApp" / "Chamar no WhatsApp": botão de contorno que só existe com o número da API. */
export function BotaoWhatsapp({ texto = "Combinar pelo WhatsApp" }: { texto?: string }) {
  const { numero, primeiroNome } = useContatoDaHome();
  const link = numero && primeiroNome ? linkDoWhatsapp(numero, TEXTOS.whatsappDiretoMensagem(primeiroNome)) : undefined;
  if (!link) return null;
  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      className="botao botao-secundario"
      aria-label={`${texto} (abre o WhatsApp)`}
    >
      <Icone nome="conversa" />
      <span>{texto}</span>
    </a>
  );
}
