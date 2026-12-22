// Dados de exemplo (fictícios) do painel, no formato do contrato 1.7.0. Nada de e-mail nem CPF: a API não manda.
import type { EstadoDaSessao } from "@/api/bff";
import { BARBEIRO } from "./dados";

export const SESSAO_BARBEIRO: EstadoDaSessao = {
  autenticado: true,
  usuario: { id: "u3", nome: "Carlos Eduardo" },
  papeis: ["BARBEIRO"],
};

export const SERVICO_ID = "6f1c2a8e-0000-4000-8000-000000000002";

/** Um agendamento do painel (`AgendamentoAdmin`). `extra` sobrescreve qualquer campo. */
export const agendamentoAdmin = (extra: Record<string, unknown> = {}) => ({
  id: "a0000000-0000-4000-8000-000000000001",
  status: "CONFIRMADO",
  origem: "GUEST",
  servico: { id: SERVICO_ID, nome: "Corte Degradê / Fade / Navalhado", duracaoMin: 60 },
  barbeiro: BARBEIRO,
  inicio: "2026-11-24T10:00:00-03:00",
  fim: "2026-11-24T11:00:00-03:00",
  precoCentavos: 5500,
  expiraEm: null,
  motivoCancelamento: null,
  observacao: null,
  version: 3,
  cliente: { nome: "Rafael Souza", whatsapp: "11988880001" },
  cobrancaStatus: "PAGA",
  ...extra,
});

/** Terça a sábado, 07:00 às 12:00 e 13:00 às 22:00 (a lacuna é o almoço). */
export const JORNADA_PADRAO = [2, 3, 4, 5, 6].flatMap((diaSemana) => [
  { diaSemana, horaInicio: "07:00", horaFim: "12:00" },
  { diaSemana, horaInicio: "13:00", horaFim: "22:00" },
]);

export const barbeiroAdmin = (extra: Record<string, unknown> = {}) => ({
  ...BARBEIRO,
  whatsapp: null,
  usuarioId: null,
  ativo: true,
  version: 1,
  acesso: "SEM_CONTA",
  conviteExpiraEm: null,
  jornada: JORNADA_PADRAO,
  ...extra,
});

export const servicoAdmin = (extra: Record<string, unknown> = {}) => ({
  id: SERVICO_ID,
  nome: "Corte Degradê / Fade / Navalhado",
  duracaoMin: 60,
  precoCentavos: 5500,
  precoFormatado: "R$ 55,00",
  descricao: null,
  ativo: true,
  version: 2,
  categorias: ["CABELO"], // a API sempre devolve (contrato 1.19.0)
  ...extra,
});

export const cobrancaAdmin = (extra: Record<string, unknown> = {}) => ({
  id: "c0000000-0000-4000-8000-000000000001",
  reservaId: "a0000000-0000-4000-8000-000000000001",
  status: "DEVOLUCAO_PENDENTE",
  metodo: "PIX",
  valorCentavos: 6000,
  criadoEm: "2026-11-17T09:00:00-03:00",
  devolvidaEm: null,
  reserva: {
    id: "a0000000-0000-4000-8000-000000000001",
    inicio: "2026-11-19T13:00:00-03:00",
    servico: "Corte Moderno / Visagismo (Tesoura)",
    statusReserva: "CANCELADO",
    motivoCancelamento: "barbeiro em curso",
  },
  contato: { nome: "Lucas P.", whatsapp: "11987654321" },
  ...extra,
});

export const configuracaoAdmin = (extra: Record<string, unknown> = {}) => ({
  fuso: "America/Sao_Paulo",
  intervaloEntreAtendimentosMin: 0,
  granularidadeMin: 60,
  expiracaoPagamentoMin: 3,
  horizonteDias: 365,
  version: 2,
  ...extra,
});

// ---- agenda nova do painel (Fatia 14C) ----------------------------------------------------------------------------

type Agendamento = ReturnType<typeof agendamentoAdmin>;

const hhmm = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
const minutosDe = (iso: string) => {
  const [h, m] = iso.slice(11, 16).split(":").map(Number);
  return h * 60 + m;
};

/**
 * Uma coluna da `GradeDoDia` com a jornada padrão (07:00–12:00 e 13:00–22:00, de 30 em 30 min): OCUPADO nos horários
 * das reservas (até o fim), ALMOCO no vão, FOLGA nos `folgas` ("HH:mm") e LIVRE no resto. Dia sem expediente: `vazio`.
 */
export function colunaDoDia(
  agendamentos: Agendamento[],
  extra: { barbeiroId?: string; nomeExibicao?: string; folgas?: string[]; vazio?: boolean } = {},
) {
  const horarios = extra.vazio
    ? []
    : Array.from({ length: 26 }, (_, i) => {
        const minutos = 7 * 60 + i * 30;
        const inicio = hhmm(minutos);
        const reserva = agendamentos.find((a) => minutos >= minutosDe(a.inicio) && minutos < minutosDe(a.fim));
        if (reserva) return { inicio, situacao: "OCUPADO" as const, agendamentoId: reserva.id };
        if (extra.folgas?.includes(inicio)) return { inicio, situacao: "FOLGA" as const, agendamentoId: null };
        if (minutos >= 12 * 60 && minutos < 13 * 60)
          return { inicio, situacao: "ALMOCO" as const, agendamentoId: null };
        return { inicio, situacao: "LIVRE" as const, agendamentoId: null };
      });
  return {
    barbeiroId: extra.barbeiroId ?? BARBEIRO.id,
    nomeExibicao: extra.nomeExibicao ?? BARBEIRO.nomeExibicao,
    horarios,
    agendamentos,
  };
}

export const gradeDoDia = (data: string, colunas: ReturnType<typeof colunaDoDia>[]) => ({
  data,
  granularidadeMin: 30,
  colunas,
});

/** `ResumoDoMes` de "AAAA-MM": domingo e segunda fechados; `extra` muda dias pelo "AAAA-MM-DD". */
export function resumoDoMes(
  mes: string,
  extra: Record<string, Partial<{ reservas: number; folga: boolean; expediente: boolean }>> = {},
) {
  const [a, m] = mes.split("-").map(Number);
  const total = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return {
    mes,
    dias: Array.from({ length: total }, (_, i) => {
      const data = `${mes}-${String(i + 1).padStart(2, "0")}`;
      const semana = new Date(Date.UTC(a, m - 1, i + 1)).getUTCDay(); // 0 = domingo
      return { data, reservas: 0, folga: false, expediente: semana !== 0 && semana !== 1, ...extra[data] };
    }),
  };
}
