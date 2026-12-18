"use client";
// Reserva aberta (Fatia 25D, D-25D-6; telas E03 e F02): o painel com os dados da reserva e as três ações de sempre. Quem muda o
// status é a agenda (a mesma função da lista); aqui só se mostra e se chama. Esc ou "Fechar" fecha e devolve o foco ao item.
import { useEffect, useRef } from "react";
import { formatarHora } from "@/api/formato";
import { Icone } from "@/componentes/Icone";
import { Botao } from "@/componentes/Botao";
import {
  atendimentoEmTexto,
  duracaoEmTexto,
  faixaDaReserva,
  faixaLongaDaReserva,
  nomeDosServicos,
  pagamentoEmTexto,
  pagamentoNoPainel,
  primeiroNome,
  reais,
} from "./formatos-25d";
import { ESTADO_DO_STATUS } from "./estados";
import type { AgendamentoAdmin } from "./tipos";

interface Props {
  reserva: AgendamentoAdmin;
  admin: boolean;
  ocupado: boolean;
  aoFechar: () => void;
  aoConcluir: () => void;
  aoFaltar: () => void;
  aoCancelar: () => void;
}

export function ReservaAberta({ reserva, admin, ocupado, aoFechar, aoConcluir, aoFaltar, aoCancelar }: Props) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), [reserva.id]);
  // Esc fecha de qualquer ponto da tela (o foco pode ter saído do painel quando o botão clicado sumiu), menos com um diálogo aberto.
  useEffect(() => {
    const aoApertar = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("[role='dialog'], dialog[open]")) aoFechar();
    };
    document.addEventListener("keydown", aoApertar);
    return () => document.removeEventListener("keydown", aoApertar);
  }, [aoFechar]);

  const podeFechar = reserva.status === "CONFIRMADO";
  const podeCancelar = admin && (reserva.status === "CONFIRMADO" || reserva.status === "AGUARDANDO_PAGAMENTO");
  const pagamento = pagamentoEmTexto(reserva);
  const atendimento = atendimentoEmTexto(reserva);
  const duracao = reserva.duracaoMin ? duracaoEmTexto(reserva.duracaoMin) : null;
  const whatsapp = reserva.cliente.whatsapp?.replace(/\D/g, "");
  const nome = primeiroNome(reserva.cliente.nome);
  const noPainel = pagamentoNoPainel(reserva);
  const paga = reserva.pagamento?.status === "PAGA";
  return (
    <aside
      id="reserva-aberta"
      className="reserva-aberta"
      aria-label="Reserva"
      data-estado={ESTADO_DO_STATUS[reserva.status]}
    >
      <p className="reserva-aberta-cabecalho" aria-hidden="true">
        <strong>Reserva</strong>
        <span>{formatarHora(reserva.inicio)}</span>
      </p>
      <Botao className="botao botao-secundario rv-fechar" aria-label="Fechar" onClick={aoFechar}>
        <span aria-hidden="true" className="so-computador">
          ×
        </span>
        <span aria-hidden="true" className="so-celular">
          ‹
        </span>
      </Botao>
      <p className="reserva-aberta-faixa">
        <span className="so-computador">{faixaDaReserva(reserva)}</span>
        <span className="so-celular">{faixaLongaDaReserva(reserva)}</span>
      </p>
      <div className="rv-cliente">
        <div className="reserva-aberta-topo">
          <h3 ref={titulo} tabIndex={-1}>
            {reserva.cliente.nome}
          </h3>
        </div>
        {reserva.cliente.comConta && (
          <p className="rv-cli">
            <span>Cliente com conta</span>
            {atendimento && <span className="rv-micro">{atendimento}</span>}
          </p>
        )}
      </div>
      <div className="rv-servicos">
        <strong>{nomeDosServicos(reserva)}</strong>
        <span className="rv-meta">
          {[duracao, reserva.barbeiro ? `com ${primeiroNome(reserva.barbeiro.nomeExibicao)}` : null]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <span className="rv-preco">{reais(reserva.precoCentavos)}</span>
      </div>
      {pagamento && (
        <div className="rv-pagamento">
          <div className="so-celular">
            <p>Pagamento</p>
            <p className="rv-micro">{pagamento}</p>
          </div>
          <div className="so-computador">
            <p>{noPainel?.titulo}</p>
            {noPainel?.quando && <p className="rv-micro">{noPainel.quando}</p>}
          </div>
          {paga && <span className="selo-origem">PAGO</span>}
        </div>
      )}
      {reserva.observacao && (
        <div className="rv-obs">
          <p>Observação</p>
          <p className="rv-micro">{reserva.observacao}</p>
        </div>
      )}
      {(podeFechar || podeCancelar) && (
        <div className="acoes reserva-aberta-acoes">
          {podeFechar && (
            <>
              <Botao variante="principal" disabled={ocupado} onClick={aoConcluir}>
                Atendimento feito
              </Botao>
              <Botao disabled={ocupado} onClick={aoFaltar}>
                Não compareceu
              </Botao>
            </>
          )}
          {podeCancelar && (
            <Botao disabled={ocupado} onClick={aoCancelar}>
              Cancelar pela barbearia
            </Botao>
          )}
        </div>
      )}
      {podeCancelar && (
        <p className="campo-ajuda rv-nota">
          Pede um motivo e libera o horário. A devolução do Pix aparece em Pendências<span className="so-celular"> de pagamento</span>.
        </p>
      )}
      {whatsapp && (
        <a
          className="botao botao-secundario reserva-aberta-falar"
          href={`https://wa.me/${whatsapp.length >= 12 && whatsapp.startsWith("55") ? whatsapp : `55${whatsapp}`}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icone nome="conversa" /> Falar com {nome}
        </a>
      )}
    </aside>
  );
}
