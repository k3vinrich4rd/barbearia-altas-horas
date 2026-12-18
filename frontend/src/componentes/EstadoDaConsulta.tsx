"use client";
// Estados padrão de uma consulta: carregando, "servidor acordando" (RNF5) e erro com "tentar de novo".
import type { ReactNode } from "react";
import type { Consulta } from "@/api/hooks";
import { Aviso, AvisoDeErro } from "./Aviso";
import { Botao } from "./Botao";

import { TEXTO_ACORDANDO, TEXTO_SEM_RESPOSTA } from "@/api/mensagens";
import { TEXTOS } from "@/conteudo/textos";

// Ficam no catálogo de mensagens (Fatia 14B); reexportados para quem já importava daqui.
export { TEXTO_ACORDANDO, TEXTO_SEM_RESPOSTA };

/** M4 (Fatia 14D): blocos no lugar do texto, para a tela não pular quando os dados chegam (CLS). */
export function Esqueleto() {
  return (
    <div className="esqueleto" role="status" aria-busy="true">
      <span className="so-leitor">{TEXTOS.carregando}</span>
      <span className="esqueleto-bloco" aria-hidden="true" />
      <span className="esqueleto-bloco" aria-hidden="true" />
      <span className="esqueleto-bloco" aria-hidden="true" />
    </div>
  );
}

/** Fallback do Suspense de /cadastro e /entrar (Fatia 20, A12): reserva a altura do formulário. */
export function EsqueletoDeFormulario() {
  return (
    <div className="esqueleto esqueleto-formulario" role="status" aria-busy="true">
      <span className="so-leitor">{TEXTOS.carregando}</span>
      <span className="esqueleto-bloco esqueleto-titulo" aria-hidden="true" />
      <span className="esqueleto-bloco esqueleto-campo" aria-hidden="true" />
      <span className="esqueleto-bloco esqueleto-campo" aria-hidden="true" />
      <span className="esqueleto-bloco esqueleto-campo" aria-hidden="true" />
      <span className="esqueleto-bloco esqueleto-botao" aria-hidden="true" />
    </div>
  );
}

/** Esqueleto da lista de serviços do /agendar: na mesma grade da lista real, com seis blocos. */
export function EsqueletoDeOpcoes() {
  return (
    <div className="esqueleto esqueleto-opcoes lista opcoes" role="status" aria-busy="true">
      <span className="so-leitor">{TEXTOS.carregando}</span>
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className="esqueleto-bloco" aria-hidden="true" />
      ))}
    </div>
  );
}

/** Esqueleto da lista de "O que fazemos" (Fatia 20, A11). */
export function EsqueletoDaListaDeServicos() {
  return (
    <div className="esqueleto esqueleto-lista-servicos" role="status" aria-busy="true">
      <span className="so-leitor">{TEXTOS.carregando}</span>
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className="esqueleto-bloco esqueleto-linha-servico" aria-hidden="true" />
      ))}
    </div>
  );
}

export function EstadoDaConsulta<T>({
  consulta,
  children,
  esconderErro = false,
  esqueleto,
}: {
  consulta: Consulta<T>;
  children: (dados: T) => ReactNode;
  /** Para blocos opcionais (alcance na home): falha some em silêncio. */
  esconderErro?: boolean;
  /** Esqueleto próprio, quando o padrão não reserva o mesmo espaço dos dados. */
  esqueleto?: ReactNode;
}) {
  if (consulta.acordando) return <Aviso tipo="aviso">{TEXTO_ACORDANDO}</Aviso>;
  if (consulta.erro) {
    if (esconderErro) return null;
    return (
      <div>
        <AvisoDeErro erro={consulta.erro} final={TEXTO_SEM_RESPOSTA} focar={false} />
        <Botao onClick={consulta.recarregar}>Tentar de novo</Botao>
      </div>
    );
  }
  if (consulta.carregando || consulta.dados === undefined) return esconderErro ? null : (esqueleto ?? <Esqueleto />);
  return <>{children(consulta.dados)}</>;
}
