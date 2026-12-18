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

/** Nome na grade e na lista do dia (E01, F01): "Corte Degradê / Fade" vira "Degradê"; o clássico, "Corte"; "Barba Completa", "Barba". */
export function nomeNaGrade(nome: string): string {
  const base = nomeCurto(nome);
  const semCorte = base.replace(/^Corte\s+/i, "");
  if (/^(cl[aá]ssico|social)$/i.test(semCorte)) return "Corte";
  return semCorte.split(" ")[0] ?? semCorte;
}

/** "Corte + barba": o primeiro serviço como está, os seguintes em minúsculas (a grade e a lista do dia). */
export const nomeDosServicosNaGrade = (a: AgendamentoAdmin) =>
  servicosDaReserva(a)
    .map((s, i) => (i === 0 ? nomeNaGrade(s.nome) : nomeNaGrade(s.nome).toLowerCase()))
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

/** "TERÇA, 15/12 · 10:00 ÀS 12:00" (E03, o celular com o dia da semana por extenso). */
export function faixaLongaDaReserva(a: AgendamentoAdmin): string {
  const dia = diaNoFuso(new Date(a.inicio));
  const [ano, mes, d] = dia.split("-").map(Number);
  const semana = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][new Date(Date.UTC(ano, mes - 1, d)).getUTCDay()];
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

/** Pagamento do painel no computador (F02): "Pago com Pix" e, abaixo, "ontem, às 21:14"; sem pagamento feito, o estado em palavra. */
export function pagamentoNoPainel(a: AgendamentoAdmin, agora: Date = new Date()): { titulo: string; quando: string } | null {
  const p = a.pagamento;
  if (!p) return null;
  const metodo = (p.metodo && METODO[p.metodo]) ?? p.metodo ?? "";
  if (p.status === "PAGA" && p.pagoEm) {
    const dia = diaNoFuso(new Date(p.pagoEm));
    const hoje = diaNoFuso(agora);
    const hora = formatarHora(p.pagoEm);
    const quando =
      dia === hoje ? `hoje, às ${hora}` : dia === somarDias(hoje, -1) ? `ontem, às ${hora}` : `em ${dia.slice(8, 10)}/${dia.slice(5, 7)}, às ${hora}`;
    return { titulo: `Pago com ${metodo}`, quando };
  }
  const estado = p.status === "PENDENTE" ? "aguardando pagamento" : p.status.toLowerCase().replace(/_/g, " ");
  return { titulo: `${metodo} · ${estado}`, quando: "" };
}

/** "Pix · pago às 21:14 de ontem"; vazio sem `pagamento`. */
export function pagamentoEmTexto(a: AgendamentoAdmin, agora: Date = new Date()): string | null {
  const p = a.pagamento;
  if (!p) return null;
  const metodo = (p.metodo && METODO[p.metodo]) ?? p.metodo ?? "";
  if (p.status === "PAGA" && p.pagoEm) return `${metodo} · ${pagoQuando(p.pagoEm, agora)}`;
  const estado = p.status === "PENDENTE" ? "aguardando pagamento" : p.status.toLowerCase().replace(/_/g, " ");
  return `${metodo} · ${estado}`;
}

const DIAS_CAPITAL = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const somarMinutos = (hhmm: string, min: number) => {
  const total = Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5)) + min;
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

/** "Qua, 16 · 15:00" (o cartão do horário, E04 e E13). */
export function diaEHora(dia: string, hora: string): string {
  const [ano, mes, d] = dia.split("-").map(Number);
  const semana = DIAS_CAPITAL[new Date(Date.UTC(ano, mes - 1, d)).getUTCDay()];
  return `${semana}, ${d} · ${hora}`;
}

/** A faixa somada e as horas do rodapé (E04, F04, E13): "Qua, 16 · 15:00 às 17:00" e "2 h". */
export function faixaEHoras(dia: string, hora: string, duracaoMin: number): { faixa: string; horas: string } {
  return {
    faixa: `${diaEHora(dia, hora)} às ${somarMinutos(hora, duracaoMin)}`,
    horas: duracaoMin % 60 === 0 ? `${duracaoMin / 60} h` : `${duracaoMin} min`,
  };
}

/** "Qua, 16 · 15:00 às 17:00 · 2 h": o rodapé em uma linha só. */
export function rodapeDoHorario(dia: string, hora: string, duracaoMin: number): string {
  const { faixa, horas } = faixaEHoras(dia, hora, duracaoMin);
  return `${faixa} · ${horas}`;
}

/** "1 hora" (ou "+1 hora" quando soma ao principal); fora da hora cheia, "90 min". */
export function duracaoDoCartao(min: number, soma: boolean): string {
  return `${soma ? "+" : ""}${duracaoEmTexto(min)}`;
}

/** Link `wa.me` do número só com dígitos (com ou sem o 55 na frente). */
export const linkDoWhatsapp = (numero: string) => {
  const n = numero.replace(/\D/g, "");
  return `https://wa.me/${n.length >= 12 && n.startsWith("55") ? n : `55${n}`}`;
};

/** "14/12" de um instante ISO, no fuso da barbearia. */
export const diaEMes = (iso: string) => {
  const dia = diaNoFuso(new Date(iso));
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
};

const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
const mesDoDiaIso = (dia: string) => MESES[Number(dia.slice(5, 7)) - 1];

/** "04 a 10 de janeiro", "28 de dezembro a 03 de janeiro" ou "04 de janeiro" (E08, F05); `ultimo` é o último dia, inclusive. */
export function intervaloPorExtenso(primeiro: string, ultimo: string): string {
  if (primeiro === ultimo) return `${primeiro.slice(8, 10)} de ${mesDoDiaIso(primeiro)}`;
  if (primeiro.slice(0, 7) === ultimo.slice(0, 7))
    return `${primeiro.slice(8, 10)} a ${ultimo.slice(8, 10)} de ${mesDoDiaIso(ultimo)}`;
  return `${primeiro.slice(8, 10)} de ${mesDoDiaIso(primeiro)} a ${ultimo.slice(8, 10)} de ${mesDoDiaIso(ultimo)}`;
}

/** Quantos dias do intervalo (inclusive) têm expediente: o dia da semana ISO (1 = segunda) está na jornada. */
export function diasDeAtendimento(primeiro: string, ultimo: string, diasComExpediente: Set<number>): number {
  let n = 0;
  for (let dia = primeiro; dia <= ultimo; dia = somarDias(dia, 1)) {
    const [a, m, d] = dia.split("-").map(Number);
    const iso = ((new Date(Date.UTC(a, m - 1, d)).getUTCDay() + 6) % 7) + 1;
    if (diasComExpediente.has(iso)) n++;
  }
  return n;
}

/** "4º atendimento" quando a conta existe e a API traz o número. */
export const atendimentoEmTexto = (a: AgendamentoAdmin) =>
  a.cliente.comConta && a.cliente.atendimentos ? `${a.cliente.atendimentos}º atendimento` : null;

/** "Qua, 16/12 · 15:00 às 17:00" (F04: o campo do dia e hora no computador); sem a duração, só "Qua, 16/12 · 15:00". */
export function diaEHoraComMes(dia: string, hora: string, duracaoMin?: number): string {
  const [ano, mes, d] = dia.split("-").map(Number);
  const semana = DIAS_CAPITAL[new Date(Date.UTC(ano, mes - 1, d)).getUTCDay()];
  const base = `${semana}, ${String(d).padStart(2, "0")}/${String(mes).padStart(2, "0")} · ${hora}`;
  return duracaoMin ? `${base} às ${somarMinutos(hora, duracaoMin)}` : base;
}

/** "Corte clássico" / "Acabamento": o nome no resumo dos serviços (F04), sem a parte depois da barra. */
export function nomeNoResumo(nome: string): string {
  const [primeiro] = nome.split("/");
  const limpo = primeiro.trim().replace(/\s*\([^)]*\)/, "");
  const baixo = limpo.charAt(0).toUpperCase() + limpo.slice(1).toLowerCase();
  return /^Corte$/i.test(baixo) ? "Corte" : baixo;
}
