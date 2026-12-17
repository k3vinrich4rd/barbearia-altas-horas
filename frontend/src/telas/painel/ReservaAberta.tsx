"use client";
// Reserva aberta (Fatia 25D, D-25D-6; telas E03 e F02): o painel com os dados da reserva e as três ações de sempre. Quem muda o
// status é a agenda (a mesma função da lista); aqui só se mostra e se chama. Esc ou "Fechar" fecha e devolve o foco ao item.
import { useEffect, useRef } from "react";
import { formatarWhatsapp } from "@/api/formato-painel";
import { Icone } from "@/componentes/Icone";
import { Botao } from "@/componentes/Botao";
import {
  atendimentoEmTexto,
  duracaoEmTexto,
  faixaDaReserva,
  nomeDosServicos,
  pagamentoEmTexto,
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
  return (
    <aside
      id="reserva-aberta"
      className="reserva-aberta"
      aria-label="Reserva"
      data-estado={ESTADO_DO_STATUS[reserva.status]}
    >
      <div className="reserva-aberta-topo">
        <h3 ref={titulo} tabIndex={-1}>
          {reserva.cliente.nome}
        </h3>
        <Botao onClick={aoFechar}>Fechar</Botao>
      </div>
      <p className="reserva-aberta-faixa">{faixaDaReserva(reserva)}</p>
      <dl className="reserva-aberta-dados">
        <div>
          <dt className="so-leitor">Serviços</dt>
          <dd>
            <strong>{nomeDosServicos(reserva)}</strong>
            <span>
              {[duracao, reserva.barbeiro ? `com ${primeiroNome(reserva.barbeiro.nomeExibicao)}` : null, reais(reserva.precoCentavos)]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </dd>
        </div>
        {pagamento && (
          <div>
            <dt>Pagamento</dt>
            <dd>{pagamento}</dd>
          </div>
        )}
        {reserva.cliente.comConta && (
          <div>
            <dt>Cliente</dt>
            <dd>{["com conta", atendimento].filter(Boolean).join(" · ")}</dd>
          </div>
        )}
        {reserva.cliente.whatsapp && (
          <div>
            <dt>WhatsApp</dt>
            <dd>{formatarWhatsapp(reserva.cliente.whatsapp)}</dd>
          </div>
        )}
        {reserva.observacao && (
          <div>
            <dt>Observação</dt>
            <dd>{reserva.observacao}</dd>
          </div>
        )}
      </dl>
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
        <p className="campo-ajuda">
          Pede um motivo e libera o horário. A devolução do Pix aparece em Pendências de pagamento.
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
