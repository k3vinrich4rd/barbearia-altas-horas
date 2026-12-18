"use client";
// Grade do dia do painel (Fatia 14C, seção 8 da spec, A50 e A52). AGUARDA DESENHO (seção 11): só componentes e tokens que
// já existem. Uma tabela com o horário no cabeçalho da linha e o barbeiro no cabeçalho da coluna. Cada célula diz o estado
// em TEXTO (Livre, o cliente, Almoço, Folga), nunca só pela cor. Com "Todos" no celular, um barbeiro por vez (seletor);
// a partir de 1024 px, lado a lado (CSS).
import Link from "next/link";
import { useState } from "react";
import { formatarHora } from "@/api/formato";
import { Selecao } from "@/componentes/CamposDoPainel";
import { EtiquetaDeStatus } from "@/componentes/EtiquetaDeStatus";
import { ESTADO_DO_STATUS } from "./estados";
import { estaPaga, estadoEmTexto, nomeDosServicosNaGrade, primeiroNome } from "./formatos-25d";
import { emMinutos, horaCurta, type AgendamentoAdmin, type GradeDoDia } from "./tipos";

type Coluna = GradeDoDia["colunas"][number];

/** O que a grade faz com um clique na reserva (D-25D-6): abrir o painel Reserva. */
export interface AcoesDaGrade {
  abertaId: string | null;
  aoAbrir: (reserva: AgendamentoAdmin, gatilho: HTMLElement) => void;
}

/** 2 para a segunda hora de uma reserva de 2 horas, 3 para a terceira (D-25D-5). */
function ordemDaHora(inicioDoHorario: string, reserva: AgendamentoAdmin): number {
  return Math.floor((emMinutos(inicioDoHorario) - emMinutos(formatarHora(reserva.inicio))) / 60) + 1;
}

function celula(coluna: Coluna, inicio: string, data: string, visivel: boolean, acoes?: AcoesDaGrade) {
  const v = { "data-visivel": visivel || undefined };
  const horario = coluna.horarios.find((h) => h.inicio === inicio);
  if (!horario) return <td key={coluna.barbeiroId} {...v} data-estado="fora" />;
  if (horario.situacao === "OCUPADO") {
    const reserva = coluna.agendamentos.find((a) => a.id === horario.agendamentoId);
    const ordem = reserva ? ordemDaHora(inicio, reserva) : 1;
    if (reserva && ordem > 1)
      return (
        <td key={coluna.barbeiroId} {...v} data-estado="continuacao">
          <span className="grade-cartao">
            <strong>Ocupado · {reserva.cliente.nome}</strong>
            <span>{ordem}ª hora</span>
          </span>
        </td>
      );
    return (
      <td key={coluna.barbeiroId} {...v} data-estado={reserva ? ESTADO_DO_STATUS[reserva.status] : "ocupado"}>
        {reserva ? <Reserva reserva={reserva} acoes={acoes} /> : "Ocupado"}
      </td>
    );
  }
  if (horario.situacao === "ALMOCO")
    return (
      <td key={coluna.barbeiroId} {...v} className="agenda-almoco" data-estado="almoco">
        Almoço
      </td>
    );
  if (horario.situacao === "FOLGA")
    return (
      <td key={coluna.barbeiroId} {...v} data-estado="folga">
        Folga
      </td>
    );
  const destino = `/painel/reserva-manual?${new URLSearchParams({ barbeiroId: coluna.barbeiroId, data, hora: inicio })}`;
  return (
    <td key={coluna.barbeiroId} {...v} data-estado="livre">
      <Link href={destino} aria-label={`Livre, marcar aqui: ${coluna.nomeExibicao}, ${horaCurta(inicio)}`}>
        livre
      </Link>
    </td>
  );
}

/** Fatia 15: o cliente pode pedir mais tempo até 10 vezes; o painel mostra quantas (sem fixar quanto tempo cada uma dá). */
const maisTempo = (usadas: number) => `Mais tempo pedido ${usadas} ${usadas === 1 ? "vez" : "vezes"}`;

function Reserva({ reserva, acoes }: { reserva: AgendamentoAdmin; acoes?: AcoesDaGrade }) {
  const longa = (reserva.duracaoMin ?? 60) > 60;
  const detalhe = [nomeDosServicosNaGrade(reserva), longa ? `até ${formatarHora(reserva.fim)}` : null, estadoEmTexto(reserva)]
    .filter(Boolean)
    .join(" · ");
  const conteudo = (
    <>
      <strong>{reserva.cliente.nome}</strong>
      <span>{detalhe}</span>
      {reserva.status !== "CONFIRMADO" && <EtiquetaDeStatus status={reserva.status} />}
      {reserva.prorrogacao?.usada && <span className="selo-origem">{maisTempo(reserva.prorrogacao.usadas ?? 1)}</span>}
    </>
  );
  if (!acoes) return <span className="grade-cartao">{conteudo}</span>;
  return (
    <button
      type="button"
      className="grade-cartao"
      aria-expanded={acoes.abertaId === reserva.id}
      aria-controls={acoes.abertaId === reserva.id ? "reserva-aberta" : undefined}
      data-aberta={acoes.abertaId === reserva.id || undefined}
      data-pago={estaPaga(reserva) || undefined}
      onClick={(e) => acoes.aoAbrir(reserva, e.currentTarget)}
    >
      {conteudo}
    </button>
  );
}

export function GradeDoDiaPainel({ grade, admin, acoes }: { grade: GradeDoDia; admin: boolean; acoes?: AcoesDaGrade }) {
  const [visivel, setVisivel] = useState(grade.colunas[0]?.barbeiroId ?? "");
  // Sem a linha do almoço quando ninguém trabalha (o desenho, F01, vai de 11:00 a 13:00); o horário continua indisponível.
  const inicios = [...new Set(grade.colunas.flatMap((c) => c.horarios.map((h) => h.inicio)))]
    .sort()
    .filter((i) => grade.colunas.some((c) => c.horarios.some((h) => h.inicio === i && h.situacao !== "ALMOCO")));
  const variasColunas = grade.colunas.length > 1;

  if (inicios.length === 0) return <p>Sem expediente neste dia.</p>;
  return (
    <>
      {admin && variasColunas && (
        <div className="grade-um-por-vez">
          <Selecao
            id="grade-barbeiro"
            rotulo="Ver a coluna de"
            value={visivel}
            onChange={(e) => setVisivel(e.target.value)}
          >
            {grade.colunas.map((c) => (
              <option key={c.barbeiroId} value={c.barbeiroId}>
                {c.nomeExibicao}
              </option>
            ))}
          </Selecao>
        </div>
      )}
      <div className="tabela-rolavel">
        <table className="grade-do-dia" data-varias-colunas={variasColunas || undefined}>
          <caption className="so-leitor">Horários do dia por barbeiro</caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="so-leitor">Horário</span>
              </th>
              {grade.colunas.map((c) => (
                <th key={c.barbeiroId} scope="col" data-visivel={c.barbeiroId === visivel || undefined}>
                  {primeiroNome(c.nomeExibicao)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {inicios.map((inicio) => (
              <tr key={inicio}>
                <th scope="row">{inicio}</th>
                {grade.colunas.map((c) => celula(c, inicio, grade.data, c.barbeiroId === visivel, acoes))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Com uma reserva aberta (F02), a agenda do dia vira a tabela do profissional dela: hora, cliente, serviço e situação. */
export function TabelaDoProfissional({ coluna, data, acoes }: { coluna: Coluna; data: string; acoes: AcoesDaGrade }) {
  const linhas = coluna.horarios.flatMap((h) => {
    if (h.situacao === "LIVRE") return [{ hora: h.inicio, reserva: null as AgendamentoAdmin | null }];
    if (h.situacao !== "OCUPADO") return [];
    const reserva = coluna.agendamentos.find((a) => a.id === h.agendamentoId);
    // só a primeira hora da reserva ganha linha (a 2ª hora fica dentro de "Corte + barba (2 h)")
    return reserva && ordemDaHora(h.inicio, reserva) === 1 ? [{ hora: h.inicio, reserva }] : [];
  });
  return (
    <div className="tabela-rolavel">
      <table className="grade-do-dia tabela-profissional">
        <caption className="so-leitor">Horários de {coluna.nomeExibicao}</caption>
        <thead>
          <tr>
            <th scope="col">Hora</th>
            <th scope="col">Cliente</th>
            <th scope="col">Serviço</th>
            <th scope="col">Situação</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map(({ hora, reserva }) =>
            reserva ? (
              <tr key={hora} data-aberta={acoes.abertaId === reserva.id || undefined}>
                <th scope="row">{hora}</th>
                <td>
                  <button
                    type="button"
                    className="agenda-abrir"
                    aria-expanded={acoes.abertaId === reserva.id}
                    aria-controls={acoes.abertaId === reserva.id ? "reserva-aberta" : undefined}
                    onClick={(e) => acoes.aoAbrir(reserva, e.currentTarget)}
                  >
                    {reserva.cliente.nome}
                  </button>
                </td>
                <td>
                  {nomeDosServicosNaGrade(reserva)}
                  {(reserva.duracaoMin ?? 60) > 60 ? ` (${(reserva.duracaoMin ?? 60) / 60} h)` : ""}
                </td>
                <td>
                  <span className="selo-origem" data-etiqueta={estaPaga(reserva) ? "PAGO" : "MARCADO"}>
                    {estaPaga(reserva) ? "PAGO" : reserva.status === "CONFIRMADO" ? "MARCADO" : estadoEmTexto(reserva)}
                  </span>
                </td>
              </tr>
            ) : (
              <tr key={hora} data-estado="livre">
                <th scope="row">{hora}</th>
                <td colSpan={3}>
                  <Link
                    href={`/painel/reserva-manual?${new URLSearchParams({ barbeiroId: coluna.barbeiroId, data, hora })}`}
                    aria-label={`Livre, marcar aqui: ${coluna.nomeExibicao}, ${horaCurta(hora)}`}
                  >
                    livre
                  </Link>
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}
