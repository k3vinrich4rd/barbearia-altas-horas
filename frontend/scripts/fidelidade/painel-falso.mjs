// Dados fictícios do painel (dono e barbeiro da equipe) para a conferência de fidelidade.
import { DONO, SERVICOS } from "./api-falsa.mjs";

const JORNADA = [2, 3, 4, 5, 6].flatMap((diaSemana) => [
  { diaSemana, horaInicio: "07:00", horaFim: "12:00" },
  { diaSemana, horaInicio: "13:00", horaFim: "20:00" },
]);
const BIANCA = { id: "b0000000-0000-4000-8000-000000000003", nomeExibicao: "Bianca Teste" };
const servicoDe = (n) => ({ id: SERVICOS[n].id, nome: SERVICOS[n].nome, duracaoMin: 60 });

export const barbeiroAdmin = (extra) => ({
  whatsapp: null, usuarioId: null, ativo: true, version: 1, acesso: "SEM_CONTA", conviteExpiraEm: null, jornada: JORNADA, ...extra,
});

export const EQUIPE = [
  barbeiroAdmin({ ...DONO, usuarioId: "u2", acesso: "ATIVO", dono: true }),
  barbeiroAdmin({ id: "b0000000-0000-4000-8000-000000000002", nomeExibicao: "Rafael Teste", usuarioId: "u4", acesso: "ATIVO" }),
  barbeiroAdmin({ ...BIANCA, acesso: "CONVITE_PENDENTE", conviteExpiraEm: "2026-12-17T07:00:00-03:00" }),
];

export const agendamento = (extra) => ({
  id: "a0000000-0000-4000-8000-000000000001",
  status: "CONFIRMADO",
  origem: "CLIENTE",
  servico: servicoDe(1),
  servicos: [servicoDe(1)],
  barbeiro: { id: DONO.id, nomeExibicao: DONO.nomeExibicao },
  inicio: "2026-12-15T10:00:00-03:00",
  fim: "2026-12-15T11:00:00-03:00",
  duracaoMin: 60,
  precoCentavos: 5500,
  precoFormatado: "R$ 55,00",
  expiraEm: null,
  motivoCancelamento: null,
  observacao: null,
  version: 3,
  pagamento: { metodo: "PIX", status: "PAGA", pagoEm: "2026-12-14T21:14:00-03:00" },
  cobrancaStatus: "PAGA",
  cliente: { nome: "Lúcia Teste", whatsapp: "11988880001", comConta: true, atendimentos: 4 },
  ...extra,
});

const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const minutosDe = (iso) => Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));

export function coluna(agendamentos, { nome = DONO.nomeExibicao, id = DONO.id } = {}) {
  // horário de hora cheia, de 08:00 a 15:00 (o recorte do desenho)
  const horarios = Array.from({ length: 8 }, (_, i) => {
    const m = 8 * 60 + i * 60;
    const r = agendamentos.find((a) => m >= minutosDe(a.inicio) && m < minutosDe(a.fim));
    if (r) return { inicio: hhmm(m), situacao: "OCUPADO", agendamentoId: r.id };
    if (m >= 720 && m < 780) return { inicio: hhmm(m), situacao: "ALMOCO", agendamentoId: null };
    return { inicio: hhmm(m), situacao: "LIVRE", agendamentoId: null };
  });
  return { barbeiroId: id, nomeExibicao: nome, horarios, agendamentos };
}

export function resumoDoMes(mes) {
  const [a, m] = mes.split("-").map(Number);
  const total = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return {
    mes,
    dias: Array.from({ length: total }, (_, i) => {
      const sem = new Date(Date.UTC(a, m - 1, i + 1)).getUTCDay();
      return { data: `${mes}-${String(i + 1).padStart(2, "0")}`, reservas: 0, folga: false, expediente: sem !== 0 && sem !== 1 };
    }),
  };
}

const pagina = (itens) => ({ itens, pagina: 0, tamanho: 10, total: itens.length });
const PAULO = {
  id: "c0000000-0000-4000-8000-000000000001", reservaId: "r-paulo", status: "DEVOLUCAO_PENDENTE", metodo: "PIX", valorCentavos: 5500,
  criadoEm: "2026-12-12T09:00:00-03:00", devolvidaEm: null,
  reserva: { id: "r-paulo", inicio: "2026-12-15T10:00:00-03:00", servico: "Degradê", statusReserva: "CANCELADO", motivoCancelamento: "Barbeiro doente", canceladaEm: "2026-12-14T10:05:00-03:00" },
  contato: { nome: "Paulo Teste", whatsapp: "11988880001" },
};
const ANA = {
  ...PAULO, id: "c-ana", status: "DEVOLVIDA", valorCentavos: 3000, devolvidaEm: "2026-12-02T10:00:00-03:00",
  reserva: { id: "r-ana", inicio: "2026-11-30T10:00:00-03:00", servico: "Barba completa", statusReserva: "CANCELADO", motivoCancelamento: null, canceladaEm: "2026-12-01T10:00:00-03:00" },
  contato: { nome: "Ana Teste", whatsapp: null },
};

/** Rotas do painel; `dia` é o dia da agenda (AAAA-MM-DD). */
export function rotasDoPainel({ dia = "2026-12-15", agendamentos = [agendamento()], colunas } = {}) {
  return {
    "GET /admin/pagamentos": (url) => (new URL(url).searchParams.get("status") === "DEVOLVIDA" ? pagina([ANA]) : pagina([PAULO])),
    "GET /admin/pagamentos/eventos": () => pagina([]),
    "GET /admin/barbeiros": () => EQUIPE,
    "POST /admin/barbeiros/:id/convite": () => ({ status: 201, contentType: "application/json", body: JSON.stringify({ codigo: "9fK2q3tD7mYb2uVn0pLwXc8sKfHrJ1aZgE5iO9vTyNd", expiraEm: "2026-12-17T07:00:00-03:00" }) }),
    "GET /admin/minha-jornada": () => ({ barbeiroId: BIANCA.id, nomeExibicao: BIANCA.nomeExibicao, intervalos: JORNADA }),
    "GET /admin/agenda/mes": (url) => resumoDoMes(new URL(url).searchParams.get("mes") ?? "2026-12"),
    "GET /admin/agenda/dia": () => ({ data: dia, granularidadeMin: 60, colunas: colunas ?? [coluna(agendamentos)] }),
    "GET /admin/servicos": () => SERVICOS.map((s) => ({ ...s, descricao: null, ativo: true, version: 1 })),
    "GET /admin/notificacoes": () => ({ naoLidas: 0, itens: [] }),
  };
}

// ---- Agenda do dia com a equipe (E01, E03, F01, F02) e agenda da Bianca (E12, F07): os mesmos clientes do PDF ----
const RAFAEL = { id: "b0000000-0000-4000-8000-000000000002", nomeExibicao: "Rafael Teste" };
const de = (hora, horas = 1) => ({
  inicio: `2026-12-15T${hora}:00-03:00`,
  fim: `2026-12-15T${String(Number(hora.slice(0, 2)) + horas).padStart(2, "0")}:00-03:00`,
  duracaoMin: 60 * horas,
});
const nomeDo = (i) => SERVICOS[i].nome;
const ag = (n, hora, horas, nome, servicos, barbeiro, extra = {}) =>
  agendamento({
    id: `a0000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`,
    ...de(hora, horas),
    servico: servicoDe(servicos[0]),
    servicos: servicos.map(servicoDe),
    precoCentavos: servicos.reduce((t, i) => t + SERVICOS[i].precoCentavos, 0),
    precoFormatado: `R$ ${(servicos.reduce((t, i) => t + SERVICOS[i].precoCentavos, 0) / 100).toFixed(2).replace(".", ",")}`,
    barbeiro: { id: barbeiro.id, nomeExibicao: barbeiro.nomeExibicao },
    cliente: { nome: nome, whatsapp: "11988880001", comConta: true, atendimentos: 4 },
    ...extra,
  });
const marcado = { origem: "MANUAL", pagamento: null, cobrancaStatus: null };
export const AGENDA_EQUIPE = {
  eduardo: [
    ag(1, "08", 1, "Marcos Teste", [1], DONO),
    ag(2, "09", 1, "Paulo Teste", [3], DONO),
    ag(3, "10", 2, "Lúcia Teste", [0, 3], DONO),
    ag(4, "14", 1, "João Teste", [2], DONO),
    ag(5, "15", 2, "Seu Antônio", [0, 4], DONO, marcado),
  ],
  rafael: [
    ag(6, "08", 1, "Cliente do Rafael", [0], RAFAEL, marcado),
    ag(7, "10", 1, "Ana Teste", [2], RAFAEL),
    ag(8, "14", 1, "Rui Teste", [1], RAFAEL),
  ],
  bianca: [ag(9, "10", 1, "Cliente da Bianca", [0], BIANCA, marcado), ag(10, "15", 1, "Carla Teste", [4], BIANCA)],
};
export const colunasDaEquipe = () => [
  coluna(AGENDA_EQUIPE.eduardo),
  coluna(AGENDA_EQUIPE.rafael, { nome: RAFAEL.nomeExibicao, id: RAFAEL.id }),
  coluna(AGENDA_EQUIPE.bianca, { nome: BIANCA.nomeExibicao, id: BIANCA.id }),
];

/** Dia 19/12 da Bianca (E12, F07): 10:00 Lúcia (site, pago), 14:00 cliente dela (marcado). */
const noSabado = (a, hora, horas = 1) => ({ ...a, ...{ inicio: `2026-12-19T${hora}:00-03:00`, fim: `2026-12-19T${String(Number(hora.slice(0, 2)) + horas).padStart(2, "0")}:00-03:00` } });
export const AGENDA_DA_BIANCA = [
  noSabado(ag(21, "10", 1, "Lúcia Teste", [1], BIANCA), "10"),
  noSabado(ag(22, "14", 1, "Cliente antigo da Bianca", [0], BIANCA, marcado), "14"),
];
