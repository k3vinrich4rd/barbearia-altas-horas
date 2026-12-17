// Textos do painel do design final (Fatia 25D): estado da reserva em palavra, serviços somados, faixa de hora e pagamento.
// Tudo calculado do que a API já manda (AgendamentoAdmin, contrato 1.15.0); campo ausente (API anterior) só some a linha.
import { diaNoFuso, formatarCentavos, formatarHora, somarDias } from "@/api/formato";
import type { AgendamentoAdmin } from "./tipos";

/** "Corte Clássico / Social" vira "Corte Clássico"; "Acabamento (Pezinho) / Sobrancelha", "Acabamento" (mesma regra da 25E). */
export const nomeCurto = (nome: string) =>
  nome
    .split(" / ")[0]
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim();

export const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;

/** Os serviços da reserva, na ordem: `servicos` (1.15.0) ou, na API anterior, o `servico` antigo. */
export function servicosDaReserva(a: AgendamentoAdmin): { nome: string; duracaoMin?: number }[] {
  if (a.servicos?.length) return a.servicos;
  return a.servico?.nome ? [{ nome: a.servico.nome, duracaoMin: a.servico.duracaoMin }] : [];
}

/** "Corte Clássico + Barba Completa". */
export const nomeDosServicos = (a: AgendamentoAdmin) =>
  servicosDaReserva(a)
    .map((s) => nomeCurto(s.nome))
    .join(" + ");

/** Reserva paga pelo site (a manual nunca tem cobrança). */
export const estaPaga = (a: AgendamentoAdmin) =>
  a.origem !== "MANUAL" && (a.pagamento?.status === "PAGA" || a.cobrancaStatus === "PAGA");

/** O estado em palavra (nunca só cor): "pago", "marcado pelo Eduardo", "aguardando pagamento", "concluído"... */
export function estadoEmTexto(a: AgendamentoAdmin): string {
  if (a.status === "CANCELADO") return "cancelado";
  if (a.status === "EXPIRADO") return "expirado";
  if (a.status === "AGUARDANDO_PAGAMENTO") return "aguardando pagamento";
  if (a.status === "NAO_COMPARECEU") return "faltou";
  if (a.status === "CONCLUIDO") return "concluído";
  if (a.origem === "MANUAL") return a.barbeiro ? `marcado pelo ${primeiroNome(a.barbeiro.nomeExibicao)}` : "marcado";
  return estaPaga(a) ? "pago" : "marcado";
}

/** A etiqueta da lista do dia (E01): PAGO, MARCADO, ou o status do painel. */
export function etiquetaDaLista(a: AgendamentoAdmin): "PAGO" | "MARCADO" | null {
  if (a.status !== "CONFIRMADO" && a.status !== "CONCLUIDO") return null;
  return estaPaga(a) ? "PAGO" : "MARCADO";
}

/** "2 horas" / "1 hora" / "90 min" para minutos. */
export function duracaoEmTexto(min: number): string {
  if (min % 60 === 0) return `${min / 60} ${min === 60 ? "hora" : "horas"}`;
  return `${min} min`;
}

/** "R$ 75" (sem centavos quando zerados) para centavos. */
export const reais = (centavos: number) => formatarCentavos(centavos).replace(/,00$/, "");

const DIAS_CURTOS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** "TER, 15/12 · 10:00 ÀS 12:00" (E03, F02). */
export function faixaDaReserva(a: AgendamentoAdmin): string {
  const dia = diaNoFuso(new Date(a.inicio));
  const [ano, mes, d] = dia.split("-").map(Number);
  const semana = DIAS_CURTOS[new Date(Date.UTC(ano, mes - 1, d)).getUTCDay()];
  return `${semana}, ${String(d).padStart(2, "0")}/${String(mes).padStart(2, "0")} · ${formatarHora(a.inicio)} às ${formatarHora(a.fim)}`.toUpperCase();
}

/** "pago às 21:14 de ontem", "pago hoje às 09:00" ou "pago às 21:14 de 14/12". */
function pagoQuando(iso: string, agora: Date): string {
  const dia = diaNoFuso(new Date(iso));
  const hoje = diaNoFuso(agora);
  const hora = formatarHora(iso);
  if (dia === hoje) return `pago hoje às ${hora}`;
  if (dia === somarDias(hoje, -1)) return `pago às ${hora} de ontem`;
  return `pago às ${hora} de ${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
}

const METODO: Record<string, string> = { PIX: "Pix", CARTAO_CREDITO: "Cartão" };

/** "Pix · pago às 21:14 de ontem"; vazio sem `pagamento`. */
export function pagamentoEmTexto(a: AgendamentoAdmin, agora: Date = new Date()): string | null {
  const p = a.pagamento;
  if (!p) return null;
  const metodo = (p.metodo && METODO[p.metodo]) ?? p.metodo ?? "";
  if (p.status === "PAGA" && p.pagoEm) return `${metodo} · ${pagoQuando(p.pagoEm, agora)}`;
  const estado = p.status === "PENDENTE" ? "aguardando pagamento" : p.status.toLowerCase().replace(/_/g, " ");
  return `${metodo} · ${estado}`;
}

/** "4º atendimento" quando a conta existe e a API traz o número. */
export const atendimentoEmTexto = (a: AgendamentoAdmin) =>
  a.cliente.comConta && a.cliente.atendimentos ? `${a.cliente.atendimentos}º atendimento` : null;
