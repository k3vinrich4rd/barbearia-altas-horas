// Telas do agendamento (C no celular, D no computador) conferidas com o PDF. Dados fictícios da API falsa.
import { DONO, SERVICOS, SESSAO, disponibilidade, ligar } from "./api-falsa.mjs";

const IDS = SERVICOS.map((s) => s.id);
const RAFAEL = { barbeiroId: "b0000000-0000-4000-8000-000000000002", nomeExibicao: "Rafael Teste", dono: false };
const BIANCA = { barbeiroId: "b0000000-0000-4000-8000-000000000003", nomeExibicao: "Bianca Teste", dono: false };
const servicoDe = (n) => ({ id: SERVICOS[n].id, nome: SERVICOS[n].nome, duracaoMin: 60 });
const R = "r0000000-0000-4000-8000-000000000001";

const reserva = (extra = {}) => ({
  id: R,
  status: "AGUARDANDO_PAGAMENTO",
  origem: "GUEST",
  servico: servicoDe(0),
  servicos: [servicoDe(0)],
  barbeiro: { id: DONO.id, nomeExibicao: DONO.nomeExibicao },
  inicio: "2026-12-15T10:00:00-03:00",
  fim: "2026-12-15T11:00:00-03:00",
  duracaoMin: 60,
  precoCentavos: 4500,
  precoFormatado: "R$ 45,00",
  expiraEm: "2026-12-15T08:03:00-03:00",
  prorrogacao: { segundos: 120, maximo: 10, usadas: 0, restantes: 10, abreEm: "2026-12-15T08:02:00-03:00", fechaEm: "2026-12-15T08:03:00-03:00" },
  motivoCancelamento: null,
  version: 0,
  ...extra,
});
const reservaDupla = (extra = {}) =>
  reserva({ servico: servicoDe(0), servicos: [servicoDe(0), servicoDe(3)], fim: "2026-12-15T12:00:00-03:00", duracaoMin: 120, precoCentavos: 7500, precoFormatado: "R$ 75,00", ...extra });

const cobranca = (valor, expiraEm = "2026-12-15T08:03:00-03:00") => ({
  id: "c0000000-0000-4000-8000-000000000001",
  reservaId: R,
  status: "PENDENTE",
  metodo: "PIX",
  valorCentavos: valor,
  pix: { copiaECola: "00020126580014br.gov.bcb.pix0136a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d5204000053039865802BR5920Barbearia Altas Horas6006Osasco", qrCodeBase64: null, expiraEm },
  cartao: null,
});

const ligarCom = (sessao, rotas, init) => async (p) => {
  if (init) await p.addInitScript(init);
  await ligar(p, { sessao, rotas });
};

const equipe = (url) => {
  const base = disponibilidade(url);
  const data = base.data;
  return {
    ...base,
    equipeLiberada: true,
    proximoHorarioDoDono: "2026-12-22T08:00:00-03:00", // o cartão do Eduardo (dia cheio) traz o próximo horário dele (C04)
    barbeiros: [
      { ...base.barbeiros[0], horarios: [] },
      { ...RAFAEL, horarios: ["09", "11", "15"].map((h) => `${data}T${h}:00:00-03:00`) },
      { ...BIANCA, horarios: ["10", "14", "16"].map((h) => `${data}T${h}:00:00-03:00`) },
    ],
  };
};
const sabado = { ...{}, "GET /disponibilidade": (url) => (new URL(url).searchParams.get("data") === "2026-12-19" ? equipe(url) : disponibilidade(url, { horas: ["08", "10", "14", "15", "16", "18"] })) };

const clicarTexto = (re) => async (p) => {
  await p.getByRole("button", { name: re }).first().click();
  await p.waitForTimeout(400);
};
const horario = (hora) => async (p) => {
  await p.locator("label.chip-horario", { hasText: hora }).first().click();
  await p.waitForTimeout(300);
};
const dados = async (p) => {
  await p.getByLabel(/^Nome/).fill("Lúcia Teste");
  await p.getByLabel(/^E-mail/).fill("lucia@exemplo.com");
  await p.getByLabel(/^WhatsApp/).pressSequentially("11900000000");
  await p.getByLabel(/^CPF/).pressSequentially("11144477735");
  await p.locator("#aceite").evaluate((e) => { if (!e.checked) e.click(); });
  await p.evaluate(() => document.activeElement?.blur());
};

const C = (id, url, api, extra = {}) => ({ id, largura: 390, altura: 849, grupo: "C", url, api, ...extra });
const D = (id, url, api, extra = {}) => ({ id, largura: 1440, altura: 858, grupo: "D", url, api, ...extra });

const V = ligarCom("visitante", { "GET /disponibilidade": (u) => disponibilidade(u) });
const GUEST = (r) => ({ [`GET /agendamentos/guest/:id`]: () => r, "GET /visitante": () => ({ reservaId: R, codigo: "K7Q-29M" }) });
const NA_ABA = (valor, expira) => `sessionStorage.setItem("altas-horas:cobranca:${R}", ${JSON.stringify(JSON.stringify(cobranca(valor, expira)))})`;

const dia = "data=2026-12-15";
const um = `servicoId=${IDS[0]}`;
const dois = `servicoIds=${IDS[0]},${IDS[3]}&servicoId=${IDS[0]}`;
const pagar = (r, valor, expira = "2026-12-15T08:02:50-03:00") => ligarCom("visitante", GUEST({ ...r, expiraEm: r.status === "EXPIRADO" ? r.expiraEm : expira, prorrogacao: r.prorrogacao && { ...r.prorrogacao, abreEm: new Date(new Date(expira).getTime() - 60000).toISOString(), fechaEm: expira } }), NA_ABA(valor, expira));
const meus = (sessao = "cliente") => ({
  "GET /me/agendamentos": () => ({
    pagina: 0, tamanho: 10, total: 3,
    itens: [
      reserva({ id: "a1", status: "CONFIRMADO", origem: "CLIENTE", expiraEm: null }),
      reserva({ id: "a2", status: "CONCLUIDO", origem: "CLIENTE", servico: servicoDe(1), servicos: [servicoDe(1)], inicio: "2026-11-15T09:00:00-03:00", fim: "2026-11-15T10:00:00-03:00", precoCentavos: 5500, precoFormatado: "R$ 55,00", expiraEm: null }),
      reserva({ id: "a3", status: "CONCLUIDO", origem: "CLIENTE", servico: servicoDe(3), servicos: [servicoDe(3)], inicio: "2026-10-18T14:00:00-03:00", fim: "2026-10-18T15:00:00-03:00", precoCentavos: 3000, precoFormatado: "R$ 30,00", expiraEm: null }),
    ],
  }),
});

export const AGENDAR = [
  C("C01", "/", V, { paginaInteira: false }),
  C("C02", `/agendar?${um}&${dia}`, V, { preparar: horario("10:00") }),
  C("C03", `/agendar?${um}&${dia}`, V, { rolar: process.env.ROLAR_C03, preparar: async (p) => { await clicarTexto(/Adicionar outro serviço/)(p); await p.getByRole("checkbox", { name: /Barba/ }).check(); } }),
  C("C04", `/agendar?${um}&data=2026-12-19`, ligarCom("visitante", sabado), { rolar: ".equipe-do-dia" }),
  C("C05", `/agendar/dados?${um}&barbeiroId=${DONO.id}&inicio=2026-12-15T10:00:00-03:00`, V, { preparar: dados }),
  C("C06", `/agendar/pagamento/${R}`, pagar(reserva(), 4500)),
  C("C07", `/agendar/pagamento/${R}`, pagar(reserva(), 4500, "2026-12-15T08:00:30-03:00")),
  C("C08", `/agendar/pagamento/${R}`, pagar(reserva({ status: "EXPIRADO" }), 4500)),
  C("C09", `/agendar/confirmacao/${R}`, ligarCom("visitante", GUEST(reserva({ status: "CONFIRMADO", expiraEm: null })))),
  C("C10", `/agendar?via=whatsapp&servicoId=${IDS[3]}&data=2026-12-16`, V, { preparar: horario("09:00") }),
  C("C11", "/meus-agendamentos", ligarCom("cliente", meus())),
  D("D01", `/agendar?${dois}&${dia}`, V, { preparar: horario("10:00") }),
  D("D02", `/agendar?${um}&data=2026-12-19`, ligarCom("visitante", sabado)),
  D("D03", `/agendar/dados?${dois}&barbeiroId=${DONO.id}&inicio=2026-12-15T10:00:00-03:00`, V, { preparar: dados }),
  D("D04", `/agendar/pagamento/${R}`, pagar(reservaDupla(), 7500)),
  D("D05", `/agendar/pagamento/${R}`, pagar(reservaDupla(), 7500, "2026-12-15T08:00:30-03:00")),
  D("D06", `/agendar/confirmacao/${R}`, ligarCom("visitante", GUEST(reservaDupla({ status: "CONFIRMADO", expiraEm: null })))),
  D("D07", `/agendar?via=whatsapp&servicoId=${IDS[3]}&data=2026-12-16`, V, { preparar: horario("09:00") }),
  D("D08", "/meus-agendamentos", ligarCom("cliente", { "GET /me/agendamentos": meus()["GET /me/agendamentos"] })),
];
