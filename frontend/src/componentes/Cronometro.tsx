"use client";
// Contador do pagamento (README, "Contador do pagamento"). O tempo vem SEMPRE do `expiraEm` da API, nunca de um número fixo.
// É só um aviso: quem decide é o status vindo da API. role="timer" não fala a cada segundo; uma região
// aria-live à parte avisa a cada minuto cheio (de 3 até 1 minuto) e quando o prazo ganha tempo (Fatia 14A). O último minuto
// e o fim quem anuncia são a caixa "O tempo está acabando" (daqui) e o aviso de tempo esgotado (da tela), uma vez cada (A57).
// "Mais 2 minutos" (Fatia 15, ADR 0015; Fatia 25C-2, D-25C-5): o botão só aparece dentro da janela que a API mandou
// (`prorrogacao`) e enquanto restam pedidos (`restantes > 0`); o rótulo vem de `prorrogacao.segundos`. "Restam N pedidos."
// só a partir do 1º pedido. Depois do último pedido, "Você já pediu mais tempo 10 vezes" (o máximo vem da API).
// A tela decide pelo relógio do aparelho, mas quem decide de verdade é a API (um 422 faz o botão sumir, E9).
import { useEffect, useRef, useState } from "react";
import { formatarContagem } from "@/api/formato";
import type { components } from "@/api/schema";
import { Botao } from "./Botao";
import { Icone } from "./Icone";
import { TEXTOS } from "@/conteudo/textos";

export type Prorrogacao = NonNullable<components["schemas"]["Agendamento"]["prorrogacao"]>;

/** "1 minuto", "2 minutos" ou, se não for número redondo de minutos, "90 segundos". */
export function descreverTempo(segundos: number): string {
  if (segundos % 60 !== 0) return `${segundos} segundos`;
  const minutos = segundos / 60;
  return `${minutos} ${minutos === 1 ? "minuto" : "minutos"}`;
}

function anuncio(restante: number): string {
  if (restante <= 0) return TEXTOS.prazoZerado;
  if (restante <= 30) return "Faltam 30 segundos para pagar.";
  const minutos = Math.ceil(restante / 60);
  return `Faltam ${minutos} ${minutos === 1 ? "minuto" : "minutos"} para pagar.`;
}

/** Ainda dá para pedir mais tempo: `restantes > 0` (1.12.0). Sem `restantes` (API antiga), vale o `usada` de antes. */
export const temPedidos = (p: Prorrogacao) => (p.restantes === undefined ? !p.usada : p.restantes > 0);

const segundosAte = (alvo: number) => Math.max(0, Math.ceil((alvo - Date.now()) / 1000));

export function Cronometro({
  expiraEm,
  aoZerar,
  prorrogacao,
  acrescentando = false,
  aoAcrescentar,
  esgotada = false,
}: {
  expiraEm: string;
  aoZerar: () => void;
  /** A janela do "Acrescentar 2 minutos" que a API mandou (nula quando não se aplica). */
  prorrogacao?: Prorrogacao | null;
  acrescentando?: boolean;
  aoAcrescentar?: () => void;
  /** A API respondeu 422 PRORROGACAO_ESGOTADA: o botão some e a caixa diz que os pedidos acabaram. */
  esgotada?: boolean;
}) {
  const alvo = new Date(expiraEm).getTime();
  const [total] = useState(() => Math.max(1, Math.ceil((alvo - Date.now()) / 1000)));
  const [restante, setRestante] = useState(() => segundosAte(alvo));
  const [agora, setAgora] = useState(() => Date.now());
  const [falado, setFalado] = useState(() => anuncio(restante));
  const alvoAnterior = useRef(alvo);

  useEffect(() => {
    const t = setInterval(() => {
      setRestante(segundosAte(alvo));
      setAgora(Date.now());
    }, 1000);
    return () => clearInterval(t);
  }, [alvo]);

  // O prazo ganhou tempo (o 0:30 virou 1:30): o contador muda na hora e a região falada avisa o tempo novo.
  useEffect(() => {
    if (alvoAnterior.current === alvo) return;
    alvoAnterior.current = alvo;
    const novo = segundosAte(alvo);
    setRestante(novo);
    setAgora(Date.now());
    setFalado(anuncio(novo));
  }, [alvo]);

  // Só os marcos entram na região falada: a cada minuto cheio enquanto falta 1 minuto ou mais, e uma vez aos 30 s. Do último minuto em diante
  // fala a caixa "O tempo está acabando"; no fim, o aviso de tempo esgotado.
  useEffect(() => {
    if ((restante >= 60 && restante % 60 === 0) || restante === 30) setFalado(anuncio(restante));
  }, [restante]);

  useEffect(() => {
    if (restante === 0) aoZerar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restante === 0]);

  const ultimoMinuto = restante > 0 && restante < 60;
  const janelaAberta =
    !!prorrogacao &&
    temPedidos(prorrogacao) &&
    restante > 0 &&
    // +1 s: a API manda o abreEm em segundos inteiros (sem milissegundos), mas decide com o instante exato. Sem a folga, um toque
    // no primeiro segundo da janela podia chegar antes da abertura real e voltar 422 PRORROGACAO_FORA_DA_JANELA (o botão sumia).
    agora >= new Date(prorrogacao.abreEm).getTime() + 1000 &&
    agora < new Date(prorrogacao.fechaEm).getTime();
  const maximo = prorrogacao?.maximo ?? 10;
  const sem = esgotada || (!!prorrogacao && !temPedidos(prorrogacao) && (prorrogacao.usadas ?? 0) >= 1);
  // "Você já pediu mais tempo N vezes" só quando os pedidos chegaram mesmo ao máximo.
  const noMaximo = esgotada || (!!prorrogacao && (prorrogacao.usadas ?? 0) >= maximo);
  const porcento = Math.min(100, Math.round((restante / total) * 100));
  // sem animação: a barra anda em degraus de 10 segundos
  const degrau = Math.min(100, Math.ceil(porcento / 10) * 10);
  const dica = <p className="nota">Sempre que faltar 1 minuto, você pode pedir mais tempo, até {maximo} vezes.</p>;
  const rotulo = prorrogacao ? `Mais ${descreverTempo(prorrogacao.segundos)}` : "Mais tempo";
  return (
    <div className="cronometro">
      <p className="rotulo-secao cronometro-rotulo">Seu horário fica guardado por</p>
      <p className="cronometro-linha">
        <span
          role="timer"
          aria-label="Tempo para pagar"
          className="tipo-contador"
          data-ultimo={ultimoMinuto || undefined}
        >
          {formatarContagem(restante)}
        </span>
      </p>
      <div className="cronometro-barra" aria-hidden="true" data-ultimo={ultimoMinuto || undefined}>
        <div className="cronometro-barra-cheia" data-largura={degrau} />
      </div>
      {/* Altura reservada (CLS): a caixa do último minuto toma o lugar da linha de dica sem empurrar o resto da tela. */}
      <div className="cronometro-reserva">
        {ultimoMinuto ? (
          <div className="caixa-ultimo-minuto">
            <div role="status">
              <h3>O tempo está acabando</h3>
              <p>Ainda não recebemos o seu Pix. Precisa de mais tempo?</p>
            </div>
            {janelaAberta && !sem && prorrogacao && aoAcrescentar && (
              <Botao onClick={aoAcrescentar} disabled={acrescentando}>
                <Icone nome="relogio" /> {acrescentando ? "Acrescentando…" : rotulo}
              </Botao>
            )}
            {janelaAberta && (prorrogacao?.usadas ?? 0) >= 1 && prorrogacao?.restantes !== undefined && (
              <p className="nota cronometro-pedidos">{TEXTOS.pedidosRestantes(prorrogacao.restantes)}</p>
            )}
            {noMaximo ? <p className="nota">Você já pediu mais tempo {maximo} vezes.</p> : sem ? null : dica}
          </div>
        ) : (
          dica
        )}
      </div>
      <p aria-live="polite" className="so-leitor">
        {falado}
      </p>
    </div>
  );
}
