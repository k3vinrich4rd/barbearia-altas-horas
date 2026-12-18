"use client";
// Cartão "Seu agendamento" dos passos de dados e de pagamento (Fatia 25C-2, A43/D-25C-8): UM só elemento no DOM, lateral e
// sticky a partir de 60rem, rodapé fixo abaixo disso (o CSS da 25C-1: `.resumo-fixo.seu-agendamento`). Aqui só o conteúdo.
import type { ReactNode } from "react";
import { formatarDataCurta, formatarDataLonga, formatarDiaDaSemana, formatarHora, formatarPreco } from "@/api/formato";
import { precoSemCentavos } from "./ListaDeServicos";

/** "1 hora", "2 horas" ou "45 min". */
export const duracaoEmTexto = (min: number) =>
  min % 60 === 0 ? `${min / 60} ${min === 60 ? "hora" : "horas"}` : `${min} min`;

const capitalizar = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const anoDe = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", year: "numeric" }).format(new Date(iso));

/** "Ter, 15/12" e "Ter, 15/12 · 10:00" (fuso da barbearia); de outro ano que não o de hoje, com o ano ("Qua, 10/03/2027"). */
export const diaCurto = (iso: string) =>
  `${capitalizar(formatarDiaDaSemana(iso).slice(0, 3))}, ${anoDe(iso) === anoDe(new Date().toISOString()) ? formatarDataCurta(iso) : formatarDataLonga(iso)}`;
/** "Terça, 15/12" (confirmação, C09 e D06); de outro ano que não o de hoje, com o ano. */
export const diaLongo = (iso: string) =>
  `${capitalizar(formatarDiaDaSemana(iso))}, ${anoDe(iso) === anoDe(new Date().toISOString()) ? formatarDataCurta(iso) : formatarDataLonga(iso)}`;
export const diaEHoraCurtos = (iso: string) => `${diaCurto(iso)} · ${formatarHora(iso)}`;

interface ServicoResumo {
  nome?: string;
  duracaoMin?: number;
}

/** Os serviços da reserva juntados com " + " e a duração somada (1.15.0: `servicos[]` e `duracaoMin`); cai no `servico` antigo. */
export function servicosDaReserva(r: {
  servicos?: ServicoResumo[];
  servico?: ServicoResumo;
  duracaoMin?: number;
}): { nomes: string; duracaoMin?: number } {
  const lista = r.servicos?.length ? r.servicos : r.servico ? [r.servico] : [];
  const soma = lista.reduce((n, s) => n + (s.duracaoMin ?? 0), 0);
  return {
    nomes: lista.map((s) => s.nome).filter(Boolean).join(" + "),
    duracaoMin: r.duracaoMin ?? (soma > 0 ? soma : undefined),
  };
}

export const totalSemCentavos = (r: { precoCentavos: number; precoFormatado?: string }) =>
  precoSemCentavos(formatarPreco(r));

export function SeuAgendamento({
  servicos,
  duracaoMin,
  com,
  inicio,
  total,
  pagamento,
  acao,
  nota,
  pronto = true,
  barra = "acao",
}: {
  servicos?: string;
  duracaoMin?: number;
  com?: string;
  inicio?: string;
  total?: string;
  /** "Pix · pago" (D06): só a confirmação e Meus agendamentos mostram a linha. */
  pagamento?: string;
  /** O botão do passo (ex.: "Gerar Pix", "Copiar código Pix"). */
  acao?: ReactNode;
  nota?: ReactNode;
  /** false enquanto a tela espera os dados: o cartão fica invisível no lugar (CLS). */
  pronto?: boolean;
  /** O que a barra fixa do celular mostra: "linha" (dia, hora e serviço), "total" (só o total) ou "acao" (só o botão) ou "pix" (só o botão, com a frase do Pix embaixo). */
  barra?: "linha" | "total" | "acao" | "pix";
}) {
  const linha = inicio ? `${diaEHoraCurtos(inicio)}${servicos ? ` · ${servicos}` : ""}` : "";
  return (
    <aside aria-labelledby="t-seu-agendamento" className="resumo-fixo seu-agendamento" data-pronto={pronto} data-barra={barra}>
      <h2 id="t-seu-agendamento" className="seu-agendamento-titulo">
        Seu agendamento
      </h2>
      <p className="seu-agendamento-linha" data-vazio={!linha}>
        <span className="seu-agendamento-texto">{linha}</span>
        {total && <span className="seu-agendamento-preco">{total}</span>}
      </p>
      <dl className="seu-agendamento-dados">
        <dt>{servicos?.includes(" + ") ? "Serviços" : "Serviço"}</dt>
        <dd>{servicos || "-"}</dd>
        <dt>Duração</dt>
        <dd>{duracaoMin ? duracaoEmTexto(duracaoMin) : "-"}</dd>
        <dt>Com</dt>
        <dd>{com ?? "-"}</dd>
        <dt>Dia</dt>
        <dd>{inicio ? diaEHoraCurtos(inicio) : "-"}</dd>
        {pagamento && (
          <>
            <dt>Pagamento</dt>
            <dd>{pagamento}</dd>
          </>
        )}
        <dt>Total</dt>
        <dd className="seu-agendamento-total">{total ?? "-"}</dd>
      </dl>
      {acao}
      {nota && <p className="nota seu-agendamento-nota">{nota}</p>}
    </aside>
  );
}
