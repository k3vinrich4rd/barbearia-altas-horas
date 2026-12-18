// Fatia 25D-2 (D-25D-9 a D-25D-14): o painel do design final, parte 2: fechar horário somado, pendências, férias, equipe, convite,
// criar acesso e Minha agenda do barbeiro (E04 a E05, E08 a E13, F04 a F07). Hoje nos testes é terça 15/12/2026, como nos prints do PDF.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BARBEIRO, CINCO_SERVICOS, servico } from "@/testes/dados";
import { BFF, erro, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, roteador, zerarNavegacao } from "@/testes/navegacao";
import {
  agendamentoAdmin,
  barbeiroAdmin,
  cobrancaAdmin,
  colunaDoDia,
  gradeDoDia,
  resumoDoMes,
  SESSAO_BARBEIRO,
} from "@/testes/painel";
import { ADMIN, ANONIMO, fixarRelogio, renderizar } from "@/testes/render";
import { Convite } from "./Convite";
import { MinhaAgendaRota, PainelAgenda } from "./painel/PainelAgenda";
import { PainelEquipe } from "./painel/PainelEquipe";
import { PainelFolgas } from "./painel/PainelFolgas";
import { PainelPendencias } from "./painel/PainelPendencias";
import { PainelReservaManual } from "./painel/PainelReservaManual";
import { diasDeAtendimento, intervaloPorExtenso, rodapeDoHorario } from "./painel/formatos-25d";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const raiz = resolve(__dirname, "../..");
const DIA = "2026-12-15";
const MODERNO_SEM_SOMA = servico(3, { somaComOutro: false });
const CATALOGO = CINCO_SERVICOS.map((s) =>
  s.id === MODERNO_SEM_SOMA.id ? MODERNO_SEM_SOMA : { ...s, somaComOutro: true },
);

beforeEach(() => {
  zerarNavegacao();
  fixarRelogio("2026-12-15T10:00:00-03:00");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("25D-2: fechar horário com serviços somados (E04, E13, F04, F07)", () => {
  function reservaManual(
    corpos: Record<string, unknown>[] = [],
    resposta: () => Response = () => HttpResponse.json(agendamentoAdmin({ origem: "MANUAL" }), { status: 201 }),
  ) {
    servidor.use(
      http.get(`${BFF}/servicos`, () => HttpResponse.json(CATALOGO)),
      http.get(`${BFF}/barbeiros`, () => HttpResponse.json([BARBEIRO])),
      http.get(`${BFF}/admin/minha-jornada`, () =>
        HttpResponse.json({ barbeiroId: BARBEIRO.id, nomeExibicao: BARBEIRO.nomeExibicao, intervalos: [] }),
      ),
      http.post(`${BFF}/admin/agendamentos`, async ({ request }) => {
        corpos.push((await request.json()) as Record<string, unknown>);
        return resposta();
      }),
    );
  }

  const marcar = (user: ReturnType<typeof renderizar>["user"], nome: RegExp) =>
    user.click(screen.getByRole("checkbox", { name: nome }));

  test("A87: marca de 1 a 3 serviços (só os que somam), vê o rodapé com a faixa somada e o POST leva servicoIds e whatsappCliente", async () => {
    const corpos: Record<string, unknown>[] = [];
    reservaManual(corpos);
    const { user } = renderizar(<PainelReservaManual />, ADMIN);
    expect(await screen.findByRole("heading", { level: 1, name: "Fechar horário" })).toBeInTheDocument();
    expect(
      screen.getByText("Para quem combinou pelo WhatsApp. A reserva já nasce confirmada e sem cobrança."),
    ).toBeInTheDocument();
    await screen.findByRole("group", { name: "Serviços" });
    // sem nada marcado, todos os serviços aparecem como cartões com a duração
    expect(screen.getByRole("checkbox", { name: /Visagismo/ })).toBeInTheDocument();
    await marcar(user, /Corte Clássico/);
    expect(screen.queryByRole("checkbox", { name: /Visagismo/ })).toBeNull();
    await user.type(screen.getByLabelText("Dia"), "2026-12-16");
    await user.type(screen.getByLabelText("Horário"), "15:00");
    expect(screen.getByText("Qua, 16 · 15:00")).toBeInTheDocument(); // o cartão do dia e hora
    expect(screen.getByRole("button", { name: "Trocar" })).toBeInTheDocument();
    expect(screen.getByText("Qua, 16 · 15:00 às 16:00")).toBeInTheDocument();
    expect(screen.getByText("1 h")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "+ Adicionar outro serviço" }));
    // o que não soma não aparece; os que somam mostram "+1 hora"
    expect(screen.queryByRole("checkbox", { name: /Visagismo/ })).toBeNull();
    expect(screen.getByRole("checkbox", { name: /Barba Completa.*\+1 hora/ })).toBeInTheDocument();
    await marcar(user, /Barba Completa/);
    expect(screen.getByText("Qua, 16 · 15:00 às 17:00")).toBeInTheDocument();
    expect(screen.getByText("2 h")).toBeInTheDocument();
    await marcar(user, /Acabamento/);
    expect(screen.getByText("Qua, 16 · 15:00 às 18:00")).toBeInTheDocument();
    expect(screen.getByText("3 h")).toBeInTheDocument();
    // com 3 serviços, os outros ficam desligados
    expect(screen.getByRole("checkbox", { name: /Degradê/ })).toBeDisabled();
    await marcar(user, /Acabamento/);
    expect(screen.getByText("2 h")).toBeInTheDocument();

    await user.type(screen.getByLabelText("WhatsApp (opcional)"), "11988880001");
    await user.click(screen.getByRole("button", { name: "Fechar horário" }));
    await waitFor(() =>
      expect(corpos[0]).toEqual({
        servicoIds: [CATALOGO[0].id, CATALOGO[3].id],
        barbeiroId: BARBEIRO.id,
        inicio: "2026-12-16T15:00:00-03:00",
        whatsappCliente: "11988880001",
      }),
    );
    await waitFor(() => expect(roteador.push).toHaveBeenCalledWith("/painel?data=2026-12-16"));
  });

  test("A87: com um serviço só o corpo segue com servicoId; serviço que não soma desliga o botão de adicionar e diz o motivo; WhatsApp curto é barrado", async () => {
    const corpos: Record<string, unknown>[] = [];
    reservaManual(corpos);
    const { user } = renderizar(<PainelReservaManual />, ADMIN);
    await screen.findByRole("group", { name: "Serviços" });
    expect(screen.queryByRole("button", { name: "+ Adicionar outro serviço" })).toBeNull();
    await marcar(user, /Visagismo/);
    const adicionar = screen.getByRole("button", { name: "+ Adicionar outro serviço" });
    expect(adicionar).toBeDisabled();
    expect(adicionar).toHaveAccessibleDescription("Este serviço não soma com outro.");
    await user.type(screen.getByLabelText("Dia"), "2026-12-16");
    await user.type(screen.getByLabelText("Horário"), "09:00");
    await user.type(screen.getByLabelText("WhatsApp (opcional)"), "1198");
    await user.click(screen.getByRole("button", { name: "Fechar horário" }));
    expect(await screen.findByText("Digite o DDD e o número (de 10 a 13 números).")).toBeInTheDocument();
    expect(corpos).toHaveLength(0);
    await user.clear(screen.getByLabelText("WhatsApp (opcional)"));
    await user.click(screen.getByRole("button", { name: "Fechar horário" }));
    await waitFor(() =>
      expect(corpos[0]).toEqual({
        servicoId: MODERNO_SEM_SOMA.id,
        barbeiroId: BARBEIRO.id,
        inicio: "2026-12-16T09:00:00-03:00",
      }),
    );
  });

  test("A88: o BARBEIRO vê Agendar cliente com o próprio nome no alto, o aviso das horas e o botão Agendar; 422 SERVICO_NAO_SOMA tem mensagem clara", async () => {
    reservaManual([], () => erro(422, "SERVICO_NAO_SOMA"));
    const { user } = renderizar(<PainelReservaManual />, SESSAO_BARBEIRO);
    expect(await screen.findByRole("heading", { level: 1, name: "Agendar cliente" })).toBeInTheDocument();
    expect(screen.getByText("Carlos")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Fechar horário" })).toBeNull();
    expect(screen.getByText("Até 3 serviços, 1 hora cada. Só aparecem os seus horários livres.")).toBeInTheDocument();
    await screen.findByRole("group", { name: "Serviços" });
    expect(screen.queryByLabelText("Barbeiro")).toBeNull(); // só a própria agenda: não há o que escolher
    await marcar(user, /Corte Clássico/);
    await user.click(screen.getByRole("button", { name: "+ Adicionar outro serviço" }));
    await marcar(user, /Barba Completa/);
    await user.type(screen.getByLabelText("Dia"), "2026-12-16");
    await user.type(screen.getByLabelText("Horário"), "15:00");
    await user.click(screen.getByRole("button", { name: "Agendar" }));
    expect(
      await screen.findByText("Esse serviço não soma com outro. Tire-o da lista ou escolha só ele."),
    ).toBeInTheDocument();
  });

  test("A87: desmarcar o principal faz do próximo serviço o principal, sem repetir nenhum (achado da revisão do Copilot)", async () => {
    const corpos: Record<string, unknown>[] = [];
    reservaManual(corpos);
    const { user } = renderizar(<PainelReservaManual />, ADMIN);
    await screen.findByRole("group", { name: "Serviços" });
    await marcar(user, /Corte Clássico/);
    await user.click(screen.getByRole("button", { name: "+ Adicionar outro serviço" }));
    await marcar(user, /Barba Completa/);
    await marcar(user, /Corte Clássico/); // sai o principal
    await user.type(screen.getByLabelText("Dia"), "2026-12-16");
    await user.type(screen.getByLabelText("Horário"), "15:00");
    expect(screen.getByText("Qua, 16 · 15:00 às 16:00")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Fechar horário" }));
    await waitFor(() => expect(corpos[0]).toMatchObject({ servicoId: CATALOGO[3].id }));
    expect(corpos[0]).not.toHaveProperty("servicoIds");
  });

  test("A87: o rodapé e o intervalo de datas saem das contas certas", () => {
    expect(rodapeDoHorario("2026-12-16", "15:00", 120)).toBe("Qua, 16 · 15:00 às 17:00 · 2 h");
    expect(rodapeDoHorario("2026-12-20", "09:30", 90)).toBe("Dom, 20 · 09:30 às 11:00 · 90 min");
    expect(intervaloPorExtenso("2027-01-04", "2027-01-10")).toBe("04 a 10 de janeiro");
    expect(intervaloPorExtenso("2026-12-28", "2027-01-03")).toBe("28 de dezembro a 03 de janeiro");
    expect(intervaloPorExtenso("2027-01-04", "2027-01-04")).toBe("04 de janeiro");
    expect(diasDeAtendimento("2027-01-04", "2027-01-10", new Set([2, 3, 4, 5, 6]))).toBe(5);
  });
});

describe("25D-2: pendências e devoluções (E05, F04)", () => {
  const PAULO = cobrancaAdmin({
    id: "c-paulo",
    valorCentavos: 5500,
    contato: { nome: "Paulo Teste", whatsapp: "11988880001" },
    reserva: {
      id: "r-paulo",
      inicio: "2026-12-15T10:00:00-03:00",
      servico: "Corte Clássico",
      statusReserva: "CANCELADO",
      motivoCancelamento: "Barbeiro doente",
      canceladaEm: "2026-12-14T10:05:00-03:00",
    },
  });
  const FEITA = cobrancaAdmin({
    id: "c-feita",
    status: "DEVOLVIDA",
    valorCentavos: 4500,
    devolvidaEm: "2026-12-02T10:00:00-03:00",
    contato: { nome: "Ana Teste", whatsapp: null },
    reserva: {
      id: "r-ana",
      inicio: "2026-11-30T10:00:00-03:00",
      servico: "Corte Degradê",
      statusReserva: "CANCELADO",
      motivoCancelamento: null,
      canceladaEm: "2026-12-01T10:00:00-03:00",
    },
  });

  test("A89: cada devolução é um cartão com a etiqueta, o resumo, Registrar devolução (com confirmação) e Falar com; as feitas vêm com a data", async () => {
    const consultas: URLSearchParams[] = [];
    const devolvidas: string[] = [];
    servidor.use(
      http.get(`${BFF}/admin/pagamentos`, ({ request }) => {
        const busca = new URL(request.url).searchParams;
        consultas.push(busca);
        const itens = busca.get("status") === "DEVOLVIDA" ? [FEITA] : [PAULO];
        return HttpResponse.json({ itens, pagina: 0, tamanho: 10, total: itens.length });
      }),
      http.get(`${BFF}/admin/pagamentos/eventos`, () =>
        HttpResponse.json({ itens: [], pagina: 0, tamanho: 10, total: 0 }),
      ),
      http.post(`${BFF}/admin/pagamentos/:id/devolucao`, ({ params }) => {
        devolvidas.push(String(params.id));
        return HttpResponse.json({ ...PAULO, status: "DEVOLVIDA" });
      }),
    );
    const { user } = renderizar(<PainelPendencias />, ADMIN);
    const lista = await screen.findByRole("list", { name: "Cobranças a devolver" });
    const cartao = within(lista).getByRole("listitem");
    expect(cartao).toHaveTextContent("Paulo Teste");
    expect(cartao).toHaveTextContent("A DEVOLVER");
    expect(cartao).toHaveTextContent("Corte Clássico · R$ 55 · Pix · cancelado pela barbearia em 14/12");
    expect(within(cartao).getByRole("link", { name: "Falar com Paulo" })).toHaveAttribute(
      "href",
      "https://wa.me/5511988880001",
    );
    expect(
      screen.getByText("Faça a devolução pelo app do banco e registre aqui. Fica no histórico."),
    ).toBeInTheDocument();

    const feitas = await screen.findByRole("list", { name: "Devoluções feitas" });
    expect(within(feitas).getByText("DEVOLVIDO")).toBeInTheDocument();
    expect(feitas).toHaveTextContent("devolvido em 02/12");
    const buscaDasFeitas = consultas.find((c) => c.get("status") === "DEVOLVIDA")!;
    expect(buscaDasFeitas.get("tamanho")).toBe("5");

    // o registro continua pedindo confirmação
    await user.click(within(cartao).getByRole("button", { name: /Registrar devolução de R\$ 55,00 para Paulo Teste/ }));
    expect(devolvidas).toHaveLength(0);
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Registrar devolução" }));
    await waitFor(() => expect(devolvidas).toEqual(["c-paulo"]));
  });
});

describe("25D-2: férias e folgas (E08, F05)", () => {
  const EDUARDO = barbeiroAdmin({ id: "b-eduardo", nomeExibicao: "Eduardo Candido", dono: true });

  test("A90: o cartão mostra o intervalo, os dias de atendimento, FECHADO e o aviso do site; o botão abre Nova folga ou férias", async () => {
    servidor.use(
      http.get(`${BFF}/admin/barbeiros`, () => HttpResponse.json([EDUARDO])),
      http.get(`${BFF}/admin/barbeiros/:id/folgas`, () =>
        HttpResponse.json([
          {
            id: "f1",
            tipo: "FERIAS",
            inicio: "2027-01-04T00:00:00-03:00",
            fim: "2027-01-11T00:00:00-03:00",
            motivo: null,
          },
        ]),
      ),
    );
    const { user } = renderizar(<PainelFolgas />, ADMIN);
    const cartao = (await screen.findByText(/04 a 10 de janeiro/)).closest("li")!;
    expect(cartao).toHaveTextContent("Férias");
    expect(cartao).toHaveTextContent("04 a 10 de janeiro · 5 dias de atendimento");
    // o calendário do mês: os dias 4 a 10 fechados, domingo e segunda sem atendimento
    const calendario = screen.getByRole("list", { name: "Dias de Janeiro de 2027" });
    expect(calendario.querySelectorAll("li[data-estado='fechado']")).toHaveLength(7);
    expect(within(calendario).getByText("1")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Janeiro de 2027" })).toBeInTheDocument();
    expect(within(cartao).getByText("FECHADO")).toBeInTheDocument();
    expect(within(cartao).getByText("Nesses dias, o site não mostra horários do Eduardo.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "+ Marcar folga ou férias" }));
    expect(screen.getByRole("heading", { name: "Nova folga ou férias" })).toBeInTheDocument();
    expect(screen.getByLabelText("De")).toBeInTheDocument();
    expect(screen.getByLabelText("Até")).toBeInTheDocument();
    expect(screen.getByLabelText("Motivo (só você vê)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Marcar folga" })).toBeInTheDocument();
  });
});

describe("25D-2: equipe e convite (E09, E10, F06)", () => {
  const CODIGO = "q3tD7mYb2uVn0pLwXc8sKfHrJ1aZgE5iO9vTyNdB4Mk";
  const EDUARDO = barbeiroAdmin({ id: "b-edu", nomeExibicao: "Eduardo Candido", dono: true, acesso: "ATIVO" });
  const RAFAEL = barbeiroAdmin({
    id: "b-raf",
    nomeExibicao: "Rafael Teste",
    acesso: "ATIVO",
    usuarioId: "u-raf",
    version: 4,
  });
  const BIANCA = barbeiroAdmin({
    id: "b-bia",
    nomeExibicao: "Bianca Teste",
    acesso: "CONVITE_PENDENTE",
    conviteExpiraEm: "2026-12-17T09:00:00-03:00",
  });
  const CAIO = barbeiroAdmin({ id: "b-caio", nomeExibicao: "Caio Teste", acesso: "SEM_CONTA" });

  function equipe(...lista: unknown[]) {
    servidor.use(http.get(`${BFF}/admin/barbeiros`, () => HttpResponse.json(lista)));
  }

  test("A91: o Eduardo no alto como DONO, os profissionais com o estado do acesso e as ações, e o texto de como a equipe atende", async () => {
    equipe(EDUARDO, RAFAEL, BIANCA);
    const cancelados: string[] = [];
    const puts: Record<string, unknown>[] = [];
    servidor.use(
      http.delete(`${BFF}/admin/barbeiros/:id/convite`, ({ params }) => {
        cancelados.push(String(params.id));
        return new HttpResponse(null, { status: 204 });
      }),
      http.put(`${BFF}/admin/barbeiros/:id`, async ({ request }) => {
        puts.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ ...RAFAEL, ativo: false });
      }),
    );
    const { user } = renderizar(<PainelEquipe />, ADMIN);
    const lista = await screen.findByRole("list", { name: "Equipe" });
    const [dono, rafael, bianca] = within(lista).getAllByRole("listitem");
    expect(dono).toHaveTextContent("Eduardo Candido");
    expect(dono).toHaveTextContent("DONO");
    expect(dono).toHaveTextContent("Fundador · agenda principal · desde 1997");
    expect(rafael).toHaveTextContent("Acesso ativo · vê só a própria agenda");
    expect(bianca).toHaveTextContent("Convite enviado · vence em 47 h");
    expect(
      screen.getByText("Quando a sua agenda estiver completa, a equipe atende. Você acompanha todos os horários."),
    ).toBeInTheDocument();
    expect(within(dono).queryByRole("button")).toBeNull();

    await user.click(within(bianca).getByRole("button", { name: "Cancelar convite de Bianca Teste" }));
    await waitFor(() => expect(cancelados).toEqual(["b-bia"]));

    // desligar pede confirmação e manda ativo false com a versão que está na tela
    await user.click(within(rafael).getByRole("button", { name: "Desligar Rafael Teste" }));
    const dialogo = screen.getByRole("dialog", { name: "Desligar Rafael Teste" });
    expect(puts).toHaveLength(0);
    await user.click(within(dialogo).getByRole("button", { name: "Desligar barbeiro" }));
    await waitFor(() =>
      expect(puts[0]).toMatchObject({ nomeExibicao: "Rafael Teste", ativo: false, version: 4, usuarioId: "u-raf" }),
    );
  });

  test("A92: Gerar convite abre o painel Convite para <nome> com QR, link em caixa tracejada, o aviso do prazo, Enviar pelo WhatsApp e Copiar link; fechou, o link some", async () => {
    equipe(EDUARDO, CAIO);
    servidor.use(
      http.post(`${BFF}/admin/barbeiros/:id/convite`, () =>
        HttpResponse.json({ codigo: CODIGO, expiraEm: "2026-12-17T10:00:00-03:00" }, { status: 201 }),
      ),
    );
    const { user } = renderizar(<PainelEquipe />, ADMIN);
    await user.click(await screen.findByRole("button", { name: "Gerar convite para Caio Teste" }));
    const dialogo = await screen.findByRole("dialog", { name: "Convite para Caio Teste" });
    expect(await within(dialogo).findByRole("img", { name: /QR Code do convite de Caio Teste/ })).toBeInTheDocument();
    const link = within(dialogo).getByLabelText("Link do convite");
    expect(link).toHaveValue(`http://localhost:3000/convite#${CODIGO}`);
    expect(link.closest(".convite-link")).not.toBeNull();
    expect(within(dialogo).getByText(/O link vale uma vez, por 48 horas\. Ele aparece só agora/)).toBeInTheDocument();
    expect(within(dialogo).getByRole("link", { name: "Enviar pelo WhatsApp" }).getAttribute("href")).toContain(
      "https://wa.me/?text=",
    );
    expect(within(dialogo).getByRole("button", { name: "Copiar link" })).toBeInTheDocument();

    await user.click(within(dialogo).getByRole("button", { name: "Fechar" }));
    expect(document.body.innerHTML).not.toContain(CODIGO);
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0);
  });
});

describe("25D-2: Convidar profissional (E09, F06)", () => {
  test("A92: o botão pede o nome, cadastra o profissional e já abre o convite com QR e link", async () => {
    let lista: unknown[] = [
      barbeiroAdmin({ id: "b-edu", nomeExibicao: "Eduardo Candido", dono: true, acesso: "ATIVO" }),
    ];
    const cadastros: Record<string, unknown>[] = [];
    servidor.use(
      http.get(`${BFF}/admin/barbeiros`, () => HttpResponse.json(lista)),
      http.post(`${BFF}/admin/barbeiros`, async ({ request }) => {
        cadastros.push((await request.json()) as Record<string, unknown>);
        const novo = barbeiroAdmin({ id: "b-nova", nomeExibicao: "Nina Teste", acesso: "SEM_CONTA" });
        lista = [...lista, novo];
        return HttpResponse.json(novo, { status: 201 });
      }),
      http.post(`${BFF}/admin/barbeiros/:id/convite`, () =>
        HttpResponse.json(
          { codigo: "q3tD7mYb2uVn0pLwXc8sKfHrJ1aZgE5iO9vTyNdB4Mk", expiraEm: "2026-12-17T10:00:00-03:00" },
          { status: 201 },
        ),
      ),
    );
    const { user } = renderizar(<PainelEquipe />, ADMIN);
    await user.click(await screen.findByRole("button", { name: "Convidar profissional" }));
    await user.type(screen.getByLabelText("Nome do profissional"), "Nina Teste");
    await user.click(screen.getByRole("button", { name: "Gerar convite" }));
    await waitFor(() => expect(cadastros).toEqual([{ nomeExibicao: "Nina Teste" }]));
    expect(await screen.findByRole("dialog", { name: "Convite para Nina Teste" })).toBeInTheDocument();
  });
});

describe("25D-2: criar acesso (E11)", () => {
  const CODIGO = "q3tD7mYb2uVn0pLwXc8sKfHrJ1aZgE5iO9vTyNdB4Mk";

  test("A93: /convite diz Criar meu acesso, quem convidou, pede nome, WhatsApp, e-mail e senha e diz que só a pessoa conhece a senha; o envio leva nome e WhatsApp (contrato 1.15.0)", async () => {
    window.history.replaceState(null, "", `/convite#${CODIGO}`);
    window.sessionStorage.clear();
    const corpos: Record<string, unknown>[] = [];
    servidor.use(
      http.post(`${BFF}/convite`, async ({ request }) => {
        corpos.push((await request.json()) as Record<string, unknown>);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderizar(<Convite />, ANONIMO);
    expect(await screen.findByRole("heading", { name: "Criar meu acesso" })).toBeInTheDocument();
    expect(screen.getByText(/O Eduardo convidou você para a equipe da/)).toHaveTextContent(
      "O Eduardo convidou você para a equipe da Barbearia Altas Horas.",
    );
    expect(screen.getByText(/Só você conhece a sua senha\. Depois, entre pelo login normal\./)).toBeInTheDocument();
    expect(screen.queryByLabelText("Repita a senha")).toBeNull();
    await user.type(screen.getByLabelText("Nome que o cliente vai ver"), "Bianca Teste");
    await user.type(screen.getByLabelText("WhatsApp de atendimento (opcional)"), "11900000001");
    await user.type(screen.getByLabelText("E-mail de acesso"), "novo@exemplo.test");
    await user.type(screen.getByLabelText("Crie sua senha"), "senha-bem-longa-2026");
    await user.click(screen.getByRole("button", { name: "Criar meu acesso" }));
    await waitFor(() =>
      expect(corpos).toEqual([
        {
          codigo: CODIGO,
          email: "novo@exemplo.test",
          senha: "senha-bem-longa-2026",
          nomeExibicao: "Bianca Teste",
          whatsapp: "11900000001",
        },
      ]),
    );
    window.history.replaceState(null, "", "/");
  });
});

describe("25D-2: Minha agenda do barbeiro (E12, F07)", () => {
  const SERVICOS_LUCIA = [
    { id: "s1", nome: "Corte Clássico / Social", duracaoMin: 60, precoCentavos: 4500 },
    { id: "s4", nome: "Barba Completa / Desenhada", duracaoMin: 60, precoCentavos: 3000 },
  ];
  const LUCIA = agendamentoAdmin({
    id: "r1000",
    inicio: `${DIA}T10:00:00-03:00`,
    fim: `${DIA}T12:00:00-03:00`,
    duracaoMin: 120,
    precoCentavos: 7500,
    servicos: SERVICOS_LUCIA,
    pagamento: { metodo: "PIX", status: "PAGA", pagoEm: "2026-12-14T21:14:00-03:00" },
    cliente: { nome: "Lúcia Teste", whatsapp: "11988880001", comConta: true, atendimentos: 4 },
  });
  const ANTONIO = agendamentoAdmin({
    id: "r1400",
    origem: "MANUAL",
    inicio: `${DIA}T14:00:00-03:00`,
    fim: `${DIA}T15:00:00-03:00`,
    duracaoMin: 60,
    precoCentavos: 4500,
    servicos: [SERVICOS_LUCIA[0]],
    pagamento: null,
    cobrancaStatus: null,
    cliente: { nome: "Seu Antônio", whatsapp: null, comConta: false, atendimentos: null },
  });

  function minhaAgenda() {
    servidor.use(
      http.get(`${BFF}/admin/minha-jornada`, () =>
        HttpResponse.json({
          barbeiroId: BARBEIRO.id,
          nomeExibicao: BARBEIRO.nomeExibicao,
          intervalos: [2, 3, 4, 5, 6].map((diaSemana) => ({ diaSemana, horaInicio: "09:00", horaFim: "19:00" })),
        }),
      ),
      http.get(`${BFF}/admin/agenda/mes`, () => HttpResponse.json(resumoDoMes("2026-12"))),
      http.get(`${BFF}/admin/agenda/dia`, () => HttpResponse.json(gradeDoDia(DIA, [colunaDoDia([LUCIA, ANTONIO])]))),
    );
  }

  test("A94: o BARBEIRO vê os dias da semana em botões, a lista com hora, cliente, serviço, preço, origem, PAGO ou MARCADO, os LIVRE e o botão Agendar para um cliente", async () => {
    definirBusca(`data=${DIA}`);
    minhaAgenda();
    const { user } = renderizar(<PainelAgenda />, SESSAO_BARBEIRO);
    const semana = await screen.findByRole("group", { name: "Dias de atendimento" });
    const dias = within(semana).getAllByRole("button");
    expect(dias).toHaveLength(4);
    expect(dias.map((d) => d.textContent)).toEqual(["ter15dez", "qua16dez", "qui17dez", "sex18dez"]);
    expect(screen.getByText("Minha agenda", { selector: "h1" })).toBeInTheDocument();
    expect(within(semana).getByRole("button", { name: "Terça-feira, 15 de dezembro" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(semana).getByRole("button", { name: "Quarta-feira, 16 de dezembro" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    const lista = (await screen.findByRole("heading", { name: "Minha agenda do dia" })).closest("section")!;
    const itens = within(lista).getAllByRole("listitem");
    const lucia = itens.find((i) => i.textContent?.includes("Lúcia Teste"))!;
    expect(lucia).toHaveTextContent("10:00");
    expect(lucia).toHaveTextContent("Corte Clássico + Barba Completa (2 h) · R$ 75 · marcado pelo site");
    expect(within(lucia).getByText("PAGO")).toBeInTheDocument();
    const antonio = itens.find((i) => i.textContent?.includes("Seu Antônio"))!;
    expect(antonio).toHaveTextContent("Corte Clássico · R$ 45 · marcado por você");
    expect(within(antonio).getByText("MARCADO")).toBeInTheDocument();
    expect(within(lista).getAllByText("LIVRE").length).toBeGreaterThan(3);
    expect(screen.getByRole("link", { name: "Agendar para um cliente" })).toHaveAttribute(
      "href",
      `/painel/reserva-manual?data=${DIA}`,
    );
    expect(
      screen.getByText(
        "Você gerencia os seus clientes e horários. Preços e ajustes da casa ficam aos cuidados do Eduardo.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("devolução pendente")).toBeNull();

    await user.click(within(semana).getByRole("button", { name: "Quarta-feira, 16 de dezembro" }));
    expect(roteador.replace).toHaveBeenCalledWith("/painel?data=2026-12-16", { scroll: false });
  });

  test("A94: o ADMIN que abre /painel/agenda vai para /painel; o BARBEIRO fica na Minha agenda", async () => {
    definirBusca(`data=${DIA}`);
    minhaAgenda();
    const admin = renderizar(<MinhaAgendaRota />, ADMIN);
    await waitFor(() => expect(roteador.replace).toHaveBeenCalledWith("/painel"));
    admin.unmount();
    roteador.replace.mockReset();
    renderizar(<MinhaAgendaRota />, SESSAO_BARBEIRO);
    expect(await screen.findByRole("group", { name: "Dias de atendimento" })).toBeInTheDocument();
    expect(roteador.replace).not.toHaveBeenCalled();
  });
});

describe("25D-2: visual", () => {
  function arquivos(dir: string): string[] {
    return readdirSync(dir).flatMap((n) => {
      const c = join(dir, n);
      return statSync(c).isDirectory() ? arquivos(c) : [c];
    });
  }

  test("A97: o CSS novo só usa tokens (nada de cor, px ou rem soltos fora de --medida-*), sem cor de destaque, e o TSX novo não usa style=", () => {
    const caminho = resolve(raiz, "src/estilos/design-final-painel-2.css");
    expect(existsSync(caminho)).toBe(true);
    const css = readFileSync(caminho, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
    expect(css).not.toMatch(/(^|[^\w.-])\d*\.?\d+px\b/m);
    for (const linha of css.split("\n")) {
      if (/^\s*--medida-/.test(linha) || /^\s*@media/.test(linha)) continue;
      expect(linha, linha).not.toMatch(/(^|[^\w.-])\d*\.?\d+(rem|em)\b/);
    }
    expect(css).not.toMatch(/\bcolor:\s*(red|blue|green|orange|yellow|purple|pink|teal|navy)\b/);
    const tsx = [
      ...arquivos(resolve(raiz, "src/telas/painel")),
      resolve(raiz, "src/telas/Convite.tsx"),
      resolve(raiz, "src/app/painel/equipe/page.tsx"),
      resolve(raiz, "src/app/painel/agenda/page.tsx"),
    ].filter((a) => a.endsWith(".tsx") && !a.endsWith(".test.tsx"));
    for (const arquivo of tsx) expect(readFileSync(arquivo, "utf8"), arquivo).not.toMatch(/<[A-Za-z][^>]*\sstyle\s*=/);
  });

  test("A97: as telas novas usam as classes do CSS novo (nada de estilo à mão) e o layout carrega o arquivo", () => {
    const layout = readFileSync(resolve(raiz, "src/app/layout.tsx"), "utf8");
    expect(layout).toContain("design-final-painel-2.css");
    const css = readFileSync(resolve(raiz, "src/estilos/design-final-painel-2.css"), "utf8");
    for (const classe of [
      "servico-cartao",
      "reserva-rodape-fixo",
      "folga-calendario",
      "pendencia-cartao",
      "equipe-cartao",
      "convite-link",
      "agenda-semana",
    ])
      expect(css).toContain(`.${classe}`);
  });
});
