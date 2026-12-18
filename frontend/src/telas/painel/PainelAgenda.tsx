"use client";
// Agenda do painel (Fatia 14C, seção 8 da spec; antes A45 a A47 da Fatia 7): barra com Hoje, data e barbeiro; calendário do
// mês com a contagem por dia; grade do dia (LIVRE, OCUPADO, ALMOCO, FOLGA) e, abaixo, os agendamentos com as ações de
// fechar e cancelar (as mesmas da 7B). O estado fica na URL (/painel?data=2026-12-01&barbeiro=<id>) para o Voltar e para
// compartilhar entre abas. Cada item sai com data-estado E com o status em texto (README, "Padrões da agenda").
// AGUARDA DESENHO (seção 11 da spec): só componentes e tokens que já existem.
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { api, chamar } from "@/api/cliente";
import { ErroApi } from "@/api/erro";
import { diaNoFuso, formatarHora, somarDias } from "@/api/formato";
import { diaIsoDaSemana, formatarDiaPorExtenso } from "@/api/formato-painel";
import { useConsulta, useEnvio } from "@/api/hooks";
import { mensagemDoErro } from "@/api/mensagens";
import { Aviso, AvisoDeErro } from "@/componentes/Aviso";
import { Botao } from "@/componentes/Botao";
import { CabecalhoDaTela } from "@/componentes/CabecalhoDaTela";
import { Campo } from "@/componentes/Campo";
import { AreaDeTexto } from "@/componentes/CamposDoPainel";
import { Dialogo } from "@/componentes/Dialogo";
import { useComputador } from "@/componentes/useComputador";
import { PainelReservaManual } from "./PainelReservaManual";
import { EstadoDaConsulta } from "@/componentes/EstadoDaConsulta";
import { EtiquetaDeStatus } from "@/componentes/EtiquetaDeStatus";
import { usePendencias } from "@/componentes/PendenciasDoPainel";
import { useSessao } from "@/componentes/Sessao";
import { TEXTOS } from "@/conteudo/textos";
import { CalendarioDoMes, mesDoDia } from "./CalendarioDoMes";
import { ESTADO_DO_STATUS } from "./estados";
import { etiquetaDaLista, nomeDosServicosNaGrade, primeiroNome, reais, estaPaga } from "./formatos-25d";
import { GradeDoDiaPainel, TabelaDoProfissional } from "./GradeDoDiaPainel";
import { ReservaAberta } from "./ReservaAberta";
import { emMinutos, horaCurta, type AgendamentoAdmin, type GradeDoDia } from "./tipos";

export { ESTADO_DO_STATUS };

const MOTIVO_MAXIMO = 300;

/** Texto próprio das falhas de fechar e cancelar (A46, A47); o resto vem do catálogo pelo `code`. */
function textoDaFalha(erro: ErroApi): string {
  if (erro.code === "TRANSICAO_INVALIDA") return "Só dá para fechar o atendimento depois do horário de início.";
  if (erro.code === "CONFLITO_DE_VERSAO")
    return "Alguém mexeu neste agendamento antes de você. Atualizamos a agenda: confira e tente de novo.";
  if (erro.code === "ACESSO_NEGADO") return "Só o administrador cancela agendamentos.";
  return mensagemDoErro(erro);
}

const DIA_VALIDO = /^\d{4}-\d{2}-\d{2}$/;
const SEMANA = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];

/** Os sete dias (segunda a domingo) da semana do dia dado (E12, F07). */
export function diasDaSemana(dia: string): string[] {
  const [a, m, d] = dia.split("-").map(Number);
  const desdeSegunda = (new Date(Date.UTC(a, m - 1, d)).getUTCDay() + 6) % 7;
  const segunda = somarDias(dia, -desdeSegunda);
  return SEMANA.map((_, i) => somarDias(segunda, i));
}

const SEMANA_CURTA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MES_CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Os 4 próximos dias de atendimento a partir de hoje (E12); o dia aberto entra se estiver fora deles. */
export function proximosDiasDeAtendimento(hoje: string, expediente: Set<number>, aberto: string): string[] {
  const dias: string[] = [];
  let dia = hoje;
  for (let i = 0; i < 60 && dias.length < 4; i++, dia = somarDias(dia, 1)) {
    if (expediente.size === 0 || expediente.has(diaIsoDaSemana(dia))) dias.push(dia);
  }
  if (!dias.includes(aberto)) dias.push(aberto);
  return dias.sort();
}

/** "Terça, 15 de dezembro" (E01, F01): sem o "-feira" na tela; o leitor de tela ainda ouve o nome completo. */
function tituloDoDia(dia: string): ReactNode {
  const [semana, resto] = formatarDiaPorExtenso(dia).split(", ");
  const curta = semana.replace("-feira", "");
  return (
    <>
      {curta}
      {curta !== semana && <span className="so-leitor">-feira</span>}, {resto}
    </>
  );
}

/** "Sábado, 19" (E12). */
const rotuloDoDia = (dia: string) => formatarDiaPorExtenso(dia).split(" de ")[0];

/** `/painel/agenda` (D-25D-14): o BARBEIRO vê a Minha agenda; o ADMIN vai para `/painel`. */
export function MinhaAgendaRota() {
  const roteador = useRouter();
  const admin = !!useSessao().papeis?.includes("ADMIN");
  useEffect(() => {
    if (admin) roteador.replace("/painel");
  }, [admin, roteador]);
  if (admin) return <p role="status">{TEXTOS.carregando}</p>;
  return <PainelAgenda />;
}

/** A grade com as reservas que mudaram aqui (fechar ou cancelar): cancelada deixa o horário livre, sem ler de novo. */
function comSubstituidos(grade: GradeDoDia, substituidos: Record<string, AgendamentoAdmin>): GradeDoDia {
  return {
    ...grade,
    colunas: grade.colunas.map((c) => ({
      ...c,
      agendamentos: c.agendamentos.map((a) => substituidos[a.id] ?? a),
      horarios: c.horarios.map((h) =>
        h.agendamentoId && substituidos[h.agendamentoId]?.status === "CANCELADO"
          ? { inicio: h.inicio, situacao: "LIVRE" as const, agendamentoId: null }
          : h,
      ),
    })),
  };
}

/** Os números do dia (D-25D-3), do que está na grade: o que não ocupa o horário (cancelada, expirada, aguardando) não conta. */
export function numerosDoDia(grade: GradeDoDia) {
  const reservas = grade.colunas.flatMap((c) => c.agendamentos);
  const contam = reservas.filter(
    (a) => a.status === "CONFIRMADO" || a.status === "CONCLUIDO" || a.status === "NAO_COMPARECEU",
  );
  return {
    atendimentos: contam.length,
    pagosCentavos: contam.filter(estaPaga).reduce((soma, a) => soma + a.precoCentavos, 0),
    livres: grade.colunas.reduce((n, c) => n + c.horarios.filter((h) => h.situacao === "LIVRE").length, 0),
  };
}

/**
 * O dia vem do endereço (`?data=`) ou é hoje no fuso da barbearia; o barbeiro do filtro, de `?barbeiro=`. Entre
 * `/painel?data=X` e `/painel` o Next mantém a mesma tela montada: o efeito abaixo traz o dia do endereço de volta.
 */
export function PainelAgenda() {
  const computador = useComputador();
  const roteador = useRouter();
  const busca = useSearchParams();
  const doEndereco = busca.get("data");
  const diaDoEndereco = doEndereco && DIA_VALIDO.test(doEndereco) ? doEndereco : null;
  const barbeiroDoEndereco = busca.get("barbeiro") ?? "";
  const sessao = useSessao();
  const admin = !!sessao.papeis?.includes("ADMIN");
  const hoje = diaNoFuso(new Date());
  const [data, setData] = useState(diaDoEndereco ?? hoje);
  const [foco, setFoco] = useState(diaDoEndereco ?? hoje);
  const [barbeiroId, setBarbeiroId] = useState(admin ? barbeiroDoEndereco : "");
  const [mensagem, setMensagem] = useState("");
  const [substituidos, setSubstituidos] = useState<Record<string, AgendamentoAdmin>>({});
  const [cancelando, setCancelando] = useState<AgendamentoAdmin | null>(null);
  const [confirmandoFalta, setConfirmandoFalta] = useState<AgendamentoAdmin | null>(null);
  const [motivo, setMotivo] = useState("");
  const [abertaId, setAbertaId] = useState<string | null>(null);
  const gatilho = useRef<HTMLElement | null>(null);
  const { total: pendencias, recarregar: recarregarPendencias } = usePendencias();
  const envio = useEnvio();
  const tituloId = useId();

  useEffect(() => {
    const dia = diaDoEndereco ?? diaNoFuso(new Date());
    setData(dia);
    setFoco(dia);
  }, [diaDoEndereco]);

  const filtro = admin && barbeiroId ? { barbeiroId } : {};
  const mes = mesDoDia(foco);
  const resumo = useConsulta(
    () => chamar(api().GET("/admin/agenda/mes", { params: { query: { mes, ...filtro } } })),
    [mes, barbeiroId, admin],
  );
  const grade = useConsulta(
    () => chamar(api().GET("/admin/agenda/dia", { params: { query: { data, ...filtro } } })),
    [data, barbeiroId, admin],
  );
  const barbeiros = useConsulta(() => chamar(api().GET("/admin/barbeiros")), [], admin);
  // o BARBEIRO: o nome no cabeçalho, os dias em que atende e o id para marcar um horário livre (E12)
  const jornada = useConsulta(() => chamar(api().GET("/admin/minha-jornada")), [], !admin);

  useEffect(() => setSubstituidos({}), [grade.dados]);

  /** Guarda o estado na URL (Voltar e compartilhar entre abas, E18). */
  function irPara(dia: string, barbeiro = barbeiroId) {
    setData(dia);
    setFoco(dia);
    setMensagem("");
    const consulta = new URLSearchParams({ data: dia, ...(admin && barbeiro ? { barbeiro } : {}) });
    roteador.replace(`/painel?${consulta}`, { scroll: false });
  }

  async function mudar(item: AgendamentoAdmin, status: "CONCLUIDO" | "NAO_COMPARECEU" | "CANCELADO", texto?: string) {
    return envio.executar(async () => {
      try {
        const novo = await chamar(
          api().PATCH("/admin/agendamentos/{id}/status", {
            params: { path: { id: item.id } },
            body: { status, version: item.version ?? 0, ...(texto ? { motivo: texto } : {}) },
          }),
        );
        setSubstituidos((s) => ({ ...s, [novo.id]: novo }));
        void recarregarPendencias(); // cancelar gera devolução: o selo e o número se atualizam
        resumo.recarregar(); // a contagem do mês muda (cancelar tira do dia); a grade muda aqui mesmo
        setMensagem(
          status === "CONCLUIDO"
            ? "Atendimento concluído."
            : status === "NAO_COMPARECEU"
              ? "Falta registrada. O valor pago fica retido."
              : "Agendamento cancelado. Se havia pagamento, a devolução aparece em Pendências.",
        );
        return novo;
      } catch (e) {
        if (e instanceof ErroApi && e.code === "CONFLITO_DE_VERSAO") grade.recarregar();
        throw e;
      }
    });
  }

  async function confirmarFalta() {
    if (!confirmandoFalta) return;
    const feito = await mudar(confirmandoFalta, "NAO_COMPARECEU");
    if (feito) setConfirmandoFalta(null);
  }

  async function confirmarCancelamento() {
    if (!cancelando || !motivo.trim()) return;
    const feito = await mudar(cancelando, "CANCELADO", motivo.trim());
    if (feito) {
      setCancelando(null);
      setMotivo("");
    }
  }

  function abrir(reserva: AgendamentoAdmin, elemento: HTMLElement) {
    gatilho.current = elemento;
    setAbertaId(reserva.id);
  }

  function fecharReserva() {
    setAbertaId(null);
    gatilho.current?.focus();
  }

  /** Uma linha da lista do dia (E01, E12, F07): hora, cliente (abre a reserva), serviço e a etiqueta. As ações ficam na reserva aberta. */
  function linhaDaReserva(item: AgendamentoAdmin) {
    const atual = substituidos[item.id] ?? item;
    const nomeId = `${tituloId}-${atual.id}`;
    const etiqueta = etiquetaDaLista(atual);
    const horas = (atual.duracaoMin ?? 60) / 60;
    return (
      <li key={atual.id} className="item agenda-item" data-estado={ESTADO_DO_STATUS[atual.status]}>
        <p className="agenda-linha">
          <span className="hora">{formatarHora(atual.inicio)}</span>
          <span className="agenda-linha-texto">
            <button
              type="button"
              className="agenda-abrir"
              aria-expanded={abertaId === atual.id}
              aria-controls={abertaId === atual.id ? "reserva-aberta" : undefined}
              onClick={(e) => abrir(atual, e.currentTarget)}
            >
              {atual.cliente.nome}
            </button>
            <span id={nomeId} className="agenda-titulo">
              <strong>{nomeDosServicosNaGrade(atual)}</strong>
              {horas > 1 ? ` (${horas} h)` : ""}
              {admin
                ? `${atual.barbeiro ? ` · ${primeiroNome(atual.barbeiro.nomeExibicao)}` : ""}${atual.origem === "MANUAL" ? " · marcado no painel" : ""}`
                : ` · ${reais(atual.precoCentavos)} · ${atual.origem === "MANUAL" ? "marcado por você" : "marcado pelo site"}`}
            </span>
            {atual.observacao && <span className="agenda-extra">Observação: {atual.observacao}</span>}
            {atual.motivoCancelamento && <span className="agenda-extra">Motivo: {atual.motivoCancelamento}</span>}
          </span>
          {etiqueta && (
            <span className="selo-origem" data-etiqueta={etiqueta}>
              {etiqueta}
            </span>
          )}
          {atual.status !== "CONFIRMADO" && <EtiquetaDeStatus status={atual.status} />}
        </p>
      </li>
    );
  }

  /** As linhas do dia por hora: reservas, a 2ª hora das longas ("Ocupado · cliente") e os horários livres do profissional da vez. */
  function linhasDoDia(dia: GradeDoDia) {
    const linhas: { hora: string; coluna: number; no: ReactNode }[] = [];
    dia.colunas.forEach((c, ci) => {
      c.horarios.forEach((h) => {
        if (h.situacao === "OCUPADO") {
          const r = c.agendamentos.find((x) => x.id === h.agendamentoId);
          if (!r) return;
          const desde = emMinutos(h.inicio) - emMinutos(formatarHora(r.inicio));
          if (desde > 0 && desde % 60 !== 0) return; // a grade é de hora cheia; passos menores não ganham linha própria
          const ordem = Math.floor(desde / 60) + 1;
          if (ordem === 1) linhas.push({ hora: h.inicio, coluna: ci, no: linhaDaReserva(r) });
          else
            linhas.push({
              hora: h.inicio,
              coluna: ci,
              no: (
                <li key={`c-${r.id}-${h.inicio}`} className="item agenda-item" data-estado="continuacao">
                  <p className="agenda-linha">
                    <span className="hora">{h.inicio}</span>
                    <span className="agenda-linha-texto">
                      <strong>Ocupado · {r.cliente.nome}</strong>
                      <span className="agenda-titulo">
                        {ordem}ª hora{admin && r.barbeiro ? ` · ${primeiroNome(r.barbeiro.nomeExibicao)}` : ""}
                      </span>
                    </span>
                  </p>
                </li>
              ),
            });
        } else if (h.situacao === "LIVRE" && ci === 0 && h.inicio.endsWith(":00")) {
          const destino = `/painel/reserva-manual?${new URLSearchParams({ barbeiroId: c.barbeiroId, data: dia.data, hora: h.inicio })}`;
          linhas.push({
            hora: h.inicio,
            coluna: ci,
            no: (
              <li key={`l-${c.barbeiroId}-${h.inicio}`} className="item agenda-item agenda-livre" data-estado="livre">
                <p className="agenda-linha">
                  <span className="hora">{h.inicio}</span>
                  {admin ? (
                    <span className="agenda-linha-texto">
                      <Link href={destino} aria-label={`Livre, marcar aqui: ${c.nomeExibicao}, ${horaCurta(h.inicio)}`}>
                        Livre
                      </Link>
                      <span className="agenda-titulo">{primeiroNome(c.nomeExibicao)}</span>
                    </span>
                  ) : (
                    <Link className="selo-origem" href={destino}>
                      LIVRE<span className="so-leitor">, agendar um cliente às {h.inicio}</span>
                    </Link>
                  )}
                </p>
              </li>
            ),
          });
        }
      });
    });
    return linhas.sort((a, b) => a.hora.localeCompare(b.hora) || a.coluna - b.coluna).map((l) => l.no);
  }

  const atualDaGrade = grade.dados ? comSubstituidos(grade.dados, substituidos) : undefined;
  const numeros = atualDaGrade ? numerosDoDia(atualDaGrade) : undefined;
  const filtrado = barbeiros.dados?.find((b) => b.id === barbeiroId);
  const reservaAberta = atualDaGrade?.colunas.flatMap((c) => c.agendamentos).find((a) => a.id === abertaId);
  // F02: com a reserva aberta no computador, o título traz só o profissional dela e some o botão do canto
  const abertaNoComputador =
    admin && computador ? atualDaGrade?.colunas.find((c) => c.agendamentos.some((a) => a.id === abertaId)) : undefined;
  const pills = admin && (
    <div role="group" aria-label="Profissional" className="agenda-filtros">
      {[{ id: "", nome: "Todos" }, ...(barbeiros.dados ?? []).map((b) => ({ id: b.id, nome: b.nomeExibicao }))].map((f) => (
        <button
          key={f.id || "todos"}
          type="button"
          className="botao botao-secundario agenda-filtro"
          aria-pressed={barbeiroId === f.id}
          aria-label={f.nome}
          onClick={() => {
            setBarbeiroId(f.id);
            irPara(data, f.id);
          }}
        >
          {f.id ? primeiroNome(f.nome) : f.nome}
        </button>
      ))}
    </div>
  );
  // Fora do desenho (E01, F01): ir a outro dia e ver o mês ficam sob demanda, recolhidos.
  const outroDia = (
    <details className="agenda-outro-dia">
      <summary>Outro dia</summary>
      <div className="agenda-controles">
        <Botao onClick={() => irPara(hoje)} disabled={data === hoje}>
          Hoje
        </Botao>
        <Campo
          id="agenda-data"
          rotulo="Data"
          type="date"
          value={data}
          onChange={(e) => DIA_VALIDO.test(e.target.value) && irPara(e.target.value)}
        />
      </div>
      <details className="agenda-mes" open>
        <summary>Ver o mês</summary>
        <CalendarioDoMes
          resumo={resumo.dados}
          foco={foco}
          selecionado={data}
          hoje={hoje}
          aoFocar={setFoco}
          aoEscolher={(dia) => irPara(dia)}
        />
      </details>
    </details>
  );
  return (
    <>
      {admin ? (
        <>
          <h1 className="so-leitor">Agenda</h1>
          <header className="agenda-cabecalho">
            <div>
              <h2 id={`${tituloId}-dia`} className="agenda-dia">
                {tituloDoDia(data)}
              </h2>
              <p className="agenda-subtitulo">
                {abertaNoComputador
                  ? primeiroNome(abertaNoComputador.nomeExibicao)
                  : `${filtrado ? filtrado.nomeExibicao : "Todos os profissionais"} · clique num horário para ver a reserva`}
              </p>
            </div>
            <div className="agenda-acao-principal" hidden={!!abertaNoComputador}>
              <Link href="/painel/reserva-manual" className="botao botao-principal">
                <span aria-hidden="true">+</span> Fechar horário do WhatsApp
              </Link>
            </div>
          </header>
        </>
      ) : (
        <>
          <CabecalhoDaTela
            titulo="Minha agenda"
            contexto={jornada.dados ? primeiroNome(jornada.dados.nomeExibicao) : undefined}
          />
          <div role="group" aria-label="Dias de atendimento" className="agenda-semana">
            {proximosDiasDeAtendimento(
              hoje,
              new Set((jornada.dados?.intervalos ?? []).map((i) => i.diaSemana)),
              data,
            ).map((dia) => (
              <button
                key={dia}
                type="button"
                className="botao botao-secundario agenda-dia-botao"
                aria-pressed={dia === data}
                aria-label={formatarDiaPorExtenso(dia)}
                onClick={() => irPara(dia)}
              >
                <span aria-hidden="true">{SEMANA_CURTA[diaIsoDaSemana(dia) % 7]}</span>
                <strong aria-hidden="true">{Number(dia.slice(8, 10))}</strong>
                <span aria-hidden="true">{MES_CURTO[Number(dia.slice(5, 7)) - 1]}</span>
              </button>
            ))}
          </div>
          <h2 id={`${tituloId}-dia`} className="reserva-rotulo">
            {rotuloDoDia(data)}
          </h2>
        </>
      )}
      {admin && !abertaNoComputador && (
        <ul className="agenda-numeros" aria-label="Números do dia" aria-busy={!numeros}>
          <li>
            <strong>{numeros ? numeros.atendimentos : "–"}</strong>
            <span>
              atendimentos<span className="so-computador"> hoje</span>
            </span>
          </li>
          <li>
            <strong>{numeros ? reais(numeros.pagosCentavos) : "–"}</strong>
            <span>pagos</span>
          </li>
          <li>
            <strong>{numeros ? numeros.livres : "–"}</strong>
            <span>
              <span className="so-computador">horários </span>livres
            </span>
          </li>
          {admin && (
            <li className="agenda-numero-devolucao">
              <strong>{pendencias ?? "–"}</strong>
              <span>devolução pendente</span>
            </li>
          )}
        </ul>
      )}
      {pills}

      <div aria-live="polite">{mensagem && <Aviso tipo="sucesso">{mensagem}</Aviso>}</div>
      {envio.erro && !cancelando && !confirmandoFalta && (
        <Aviso tipo="erro" focar>
          {textoDaFalha(envio.erro)}
        </Aviso>
      )}

      <div className="agenda-reserva">
        <EstadoDaConsulta consulta={grade}>
          {(dia) => {
            const atual = comSubstituidos(dia, substituidos);
            const colunaAberta = atual.colunas.find((c) => c.agendamentos.some((a) => a.id === abertaId));
            const itens = atual.colunas
              .flatMap((c) => c.agendamentos)
              .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.id.localeCompare(b.id));
            return (
              <div
                className="agenda-corpo"
                data-reserva-aberta={reservaAberta ? "" : undefined}
                data-minha={admin ? undefined : ""}
              >
                <div className="agenda-colunas">
                  <section aria-labelledby={`${tituloId}-dia`} className="agenda-grade">
                    {admin && computador && colunaAberta ? (
                      <TabelaDoProfissional coluna={colunaAberta} data={data} acoes={{ abertaId, aoAbrir: abrir }} />
                    ) : (
                      <GradeDoDiaPainel grade={atual} admin={admin} acoes={{ abertaId, aoAbrir: abrir }} />
                    )}
                  </section>
                  <section aria-label="Agendamentos do dia" className={admin ? "agenda-lista-celular" : undefined}>
                    <h3 className="so-leitor">{admin ? "Agendamentos do dia" : "Minha agenda do dia"}</h3>
                    {itens.length === 0 && <p>{TEXTOS.painelSemClientes}</p>}
                    <ul className="lista agenda-lista">{linhasDoDia(atual)}</ul>
                  </section>
                </div>
                {/* PDF, F07: no computador o formulário é o painel ao lado da agenda; no celular continua a tela própria (E13). */}
                {!admin && computador && (
                  <aside className="painel-lateral" aria-labelledby="reserva-lateral-titulo">
                    <PainelReservaManual lateral />
                  </aside>
                )}
                {reservaAberta && (
                  <ReservaAberta
                    reserva={reservaAberta}
                    admin={admin}
                    ocupado={envio.enviando}
                    aoFechar={fecharReserva}
                    aoConcluir={() => mudar(reservaAberta, "CONCLUIDO")}
                    aoFaltar={() => {
                      envio.limparErro();
                      setConfirmandoFalta(reservaAberta);
                    }}
                    aoCancelar={() => {
                      envio.limparErro();
                      setMotivo("");
                      setCancelando(reservaAberta);
                    }}
                  />
                )}
              </div>
            );
          }}
        </EstadoDaConsulta>
      </div>

      {!admin && (
        <>
          <p className="equipe-nota">
            Você gerencia os seus clientes e horários. Preços e ajustes da casa ficam aos cuidados do Eduardo.
          </p>
          {!computador && (
            <div className="reserva-rodape-fixo">
              <Link href={`/painel/reserva-manual?data=${data}`} className="botao botao-principal">
                Agendar para um cliente
              </Link>
            </div>
          )}
        </>
      )}

      {outroDia}

      {confirmandoFalta && (
        <Dialogo titulo="Registrar que o cliente não compareceu" aoFechar={() => setConfirmandoFalta(null)}>
          <p>O valor pago fica retido: não há devolução quando o cliente falta.</p>
          {envio.erro && <AvisoDeErro erro={envio.erro} focar={false} />}
          <div className="acoes">
            <Botao variante="principal" disabled={envio.enviando} onClick={confirmarFalta}>
              Confirmar falta
            </Botao>
            <Botao disabled={envio.enviando} onClick={() => setConfirmandoFalta(null)}>
              Voltar
            </Botao>
          </div>
        </Dialogo>
      )}

      {cancelando && (
        <Dialogo titulo="Cancelar pela barbearia" aoFechar={() => setCancelando(null)}>
          <p>
            {cancelando.cobrancaStatus === "PAGA"
              ? "Este agendamento já foi pago: o valor vai para devolução pendente e você registra a devolução em Pendências."
              : "O horário volta a ficar livre. O cliente não é avisado pelo sistema."}
          </p>
          <AreaDeTexto
            id="motivo-cancelamento"
            rotulo="Motivo do cancelamento"
            maxLength={MOTIVO_MAXIMO}
            contador
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            erro={envio.erro?.code === "MOTIVO_OBRIGATORIO" ? mensagemDoErro(envio.erro) : undefined}
          />
          {envio.erro && envio.erro.code !== "MOTIVO_OBRIGATORIO" && (
            <Aviso tipo="erro">{textoDaFalha(envio.erro)}</Aviso>
          )}
          <div className="acoes">
            <Botao variante="principal" disabled={envio.enviando || !motivo.trim()} onClick={confirmarCancelamento}>
              Confirmar cancelamento
            </Botao>
            <Botao disabled={envio.enviando} onClick={() => setCancelando(null)}>
              Voltar
            </Botao>
          </div>
        </Dialogo>
      )}
    </>
  );
}
