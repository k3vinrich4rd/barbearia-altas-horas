"use client";
// Meus agendamentos (A38 e, no design final, A54; telas C11 e D08): "Próximo" (o mais próximo em destaque), "Histórico" e o atalho
// "Agendar de novo". Lista paginada, status em texto, link "Pagar" na pendente. Nada de cancelar ou remarcar (R18).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, chamar } from "@/api/cliente";
import { BarraDoApp } from "@/componentes/BarraDoApp";
import { baixarIcs } from "@/api/compartilhar";
import { formatarHora } from "@/api/formato";
import { useConsulta } from "@/api/hooks";
import type { components } from "@/api/schema";
import { AvisoDeEspera, useRevelado } from "@/componentes/EsperaDoAgendar";
import { Botao, LinkBotao } from "@/componentes/Botao";
import { EstadoDaConsulta } from "@/componentes/EstadoDaConsulta";
import { Paginacao } from "@/componentes/Paginacao";
import { AvisoDeErro } from "@/componentes/Aviso";
import { EtiquetaDeStatus } from "@/componentes/EtiquetaDeStatus";
import { diaEHoraCurtos, servicosDaReserva, totalSemCentavos } from "@/componentes/SeuAgendamento";
import { useSessao } from "@/componentes/Sessao";
import { useComputador } from "@/componentes/useComputador";

type Reserva = components["schemas"]["Agendamento"];

const TAMANHO = 10;
const TAMANHO_MAXIMO = 50; // máximo do contrato (`tamanho`)
const PAGINAS_NO_MAXIMO = 20;
const ATUALIZA_O_AGORA_MS = 15_000;
const PROXIMOS = ["AGUARDANDO_PAGAMENTO", "CONFIRMADO"];
const PAGAS = ["CONFIRMADO", "CONCLUIDO", "NAO_COMPARECEU"];

/** `/agendar` com o serviço (ou os serviços, na ordem) e o barbeiro da reserva já marcados. */
function linkDeAgendarDeNovo(a: Reserva): string {
  const ids = (a.servicos?.length ? a.servicos.map((s) => s.id) : [a.servico?.id ?? ""]).filter(Boolean);
  if (ids.length === 0) return "/agendar";
  const params = new URLSearchParams({ servicoId: ids[0], barbeiroId: a.barbeiro?.id ?? "" });
  if (!a.barbeiro) params.delete("barbeiroId");
  if (ids.length > 1) params.set("servicoIds", ids.join(","));
  return `/agendar?${params}`;
}

/** Todas as reservas da conta, página por página (a API ordena por início decrescente e só entrega até 50 por vez). */
async function buscarTodas(): Promise<Reserva[]> {
  const todas: Reserva[] = [];
  for (let p = 0; p < PAGINAS_NO_MAXIMO; p++) {
    const r = await chamar(
      api().GET("/me/agendamentos", { params: { query: { pagina: p, tamanho: TAMANHO_MAXIMO } } }),
    );
    todas.push(...r.itens);
    // a última página vem incompleta (ou vazia): acabou
    if (r.itens.length < TAMANHO_MAXIMO || todas.length >= r.total) break;
  }
  return todas;
}

export function MeusAgendamentos() {
  const roteador = useRouter();
  const sessao = useSessao();
  const computador = useComputador();
  const [pagina, setPagina] = useState(0);
  /** O "agora": o "Pagar" some quando o prazo da reserva passa, mesmo com a tela aberta (o relógio anda a cada 15 s). */
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), ATUALIZA_O_AGORA_MS);
    return () => clearInterval(t);
  }, []);
  const consulta = useConsulta(
    () => chamar(api().GET("/me/agendamentos", { params: { query: { pagina, tamanho: TAMANHO } } })),
    [pagina],
  );
  // O "Próximo" e os atalhos valem para a conta inteira, não para a página de 10 que está na tela: com mais de uma página, a
  // lista completa vem numa segunda leitura e é ela que se ordena.
  // (a marca fica ligada: trocar de página zera `consulta.dados` por um instante e não pode refazer a leitura completa)
  const [lembrou, setLembrou] = useState(false);
  const totalDaConta = consulta.dados?.total ?? 0;
  const maisDeUmaPagina = lembrou || totalDaConta > TAMANHO;
  useEffect(() => {
    if (totalDaConta > TAMANHO) setLembrou(true);
  }, [totalDaConta]);
  const todas = useConsulta(buscarTodas, [], maisDeUmaPagina);
  // CLS (A56): a lista e o cartão "Atalhos" ficam invisíveis no lugar até a primeira leitura chegar.
  const revelado = useRevelado(
    !consulta.carregando && (!maisDeUmaPagina || todas.dados !== undefined || todas.erro !== undefined),
  );

  useEffect(() => {
    if (consulta.erro?.status === 401) roteador.push("/entrar?voltar=%2Fmeus-agendamentos");
  }, [consulta.erro, roteador]);

  const itens = consulta.dados?.itens ?? [];
  const conjunto = maisDeUmaPagina && todas.dados ? todas.dados : itens;
  const proximos = conjunto
    .filter((a) => PROXIMOS.includes(a.status))
    .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime());
  const historico = itens
    .filter((a) => !PROXIMOS.includes(a.status))
    .sort((a, b) => new Date(b.inicio).getTime() - new Date(a.inicio).getTime());
  const proximo = proximos.find((a) => a.status === "CONFIRMADO");
  const ultimo =
    conjunto
      .filter((a) => !PROXIMOS.includes(a.status))
      .sort((a, b) => new Date(b.inicio).getTime() - new Date(a.inicio).getTime())[0] ?? proximos[0];
  const vazio = consulta.dados !== undefined && itens.length === 0;

  const quando = (a: Reserva) => `${diaEHoraCurtos(a.inicio)}${computador ? ` às ${formatarHora(a.fim)}` : ""}`;
  const detalhe = (a: Reserva) => {
    const { nomes } = servicosDaReserva(a);
    const metodo =
      a.pagamento?.metodo === "CARTAO_CREDITO" ? "cartão" : a.pagamento?.metodo === "PIX" ? "Pix" : undefined;
    return [
      nomes,
      totalSemCentavos(a),
      metodo && PAGAS.includes(a.status) ? `pago com ${metodo}` : undefined,
      computador && a.barbeiro ? `com ${a.barbeiro.nomeExibicao}` : undefined,
    ]
      .filter(Boolean)
      .join(" · ");
  };
  const adicionarAAgenda = (a: Reserva) => baixarIcs({ ...a, servico: { nome: servicosDaReserva(a).nomes } });

  const cartao = (a: Reserva, destaque: boolean) => (
    <li
      key={a.id}
      className="item item-reserva"
      data-destaque={destaque || undefined}
      data-estado={
        a.status === "CONFIRMADO" ? "confirmado" : a.status === "AGUARDANDO_PAGAMENTO" ? "aguardando" : undefined
      }
    >
      <div className="reserva-cabecalho">
        <h3>{quando(a)}</h3>
        <EtiquetaDeStatus status={a.status} texto={a.status === "CONCLUIDO" ? "Atendido" : undefined} />
      </div>
      <p className="reserva-servico">{detalhe(a)}</p>
      {a.status === "CANCELADO" && a.motivoCancelamento && <p>Motivo: {a.motivoCancelamento}</p>}
      <div className="acoes">
        {a.status === "AGUARDANDO_PAGAMENTO" && a.expiraEm && new Date(a.expiraEm).getTime() > agora && (
          <Link href={`/agendar/pagamento/${a.id}`} className="botao botao-principal">
            Pagar
          </Link>
        )}
        {a.status === "CONFIRMADO" && (
          <>
            <Botao onClick={() => adicionarAAgenda(a)}>
              Adicionar à agenda<span className="so-leitor">: {quando(a)}</span>
            </Botao>
            <Link href={`/agendar/confirmacao/${a.id}`} className="botao botao-secundario">
              Ver reserva<span className="so-leitor">: {quando(a)}</span>
            </Link>
          </>
        )}
        {!PROXIMOS.includes(a.status) && a.servico?.id && (
          <Link href={linkDeAgendarDeNovo(a)} className="botao botao-secundario">
            Agendar de novo<span className="so-leitor">: {servicosDaReserva(a).nomes}</span>
          </Link>
        )}
      </div>
    </li>
  );

  return (
    <div className="agendar-grade">
      <div className="agendar-principal" data-pronto={revelado}>
        <AvisoDeEspera revelado={revelado} />
        <BarraDoApp titulo="Meus agendamentos" contexto={sessao.usuario?.nome?.split(" ")[0]} />
        {sessao.usuario?.nome && <p className="sobretitulo">Olá, {sessao.usuario.nome.split(" ")[0]}</p>}
        <h1>Meus agendamentos</h1>
        <p>Próximos horários e histórico.</p>
        {consulta.erro && consulta.erro.status === 401 ? (
          <AvisoDeErro erro={consulta.erro} />
        ) : (
          <EstadoDaConsulta consulta={consulta}>
            {(p) =>
              p.itens.length === 0 ? (
                <p>
                  Você ainda não tem agendamentos. <Link href="/agendar">Agendar horário</Link>
                </p>
              ) : (
                <>
                  {proximos.length > 0 && (
                    <section aria-labelledby="t-proximo">
                      <h2 id="t-proximo" className="rotulo-secao">
                        Próximo
                      </h2>
                      <ul className="lista">{proximos.map((a, i) => cartao(a, i === 0))}</ul>
                    </section>
                  )}
                  {historico.length > 0 && (
                    <section aria-labelledby="t-historico">
                      <h2 id="t-historico" className="rotulo-secao">
                        Histórico
                      </h2>
                      <ul className="lista">{historico.map((a) => cartao(a, false))}</ul>
                    </section>
                  )}
                  {p.total > p.tamanho && <Paginacao pagina={p.pagina} tamanho={p.tamanho} total={p.total} aoMudar={setPagina} />}
                </>
              )
            }
          </EstadoDaConsulta>
        )}
      </div>

      {/* A54: o mesmo elemento é o cartão "Atalhos" (a partir de 60rem) e o rodapé fixo com "Agendar de novo" (abaixo disso). */}
      <aside
        aria-labelledby="t-atalhos"
        className="resumo-fixo seu-agendamento atalhos"
        data-pronto={revelado}
        hidden={Boolean(consulta.erro)}
      >
        <h2 id="t-atalhos" className="seu-agendamento-titulo">
          Atalhos
        </h2>
        <LinkBotao href={vazio || !ultimo ? "/agendar" : linkDeAgendarDeNovo(ultimo)} variante="principal">
          {vazio || !ultimo ? "Agendar horário" : "Agendar de novo"}
        </LinkBotao>
        {proximo && (
          <button
            type="button"
            className="botao botao-secundario atalho-so-computador"
            onClick={() => adicionarAAgenda(proximo)}
          >
            Adicionar à agenda
          </button>
        )}
        <p className="nota seu-agendamento-nota">Para mudar um horário pago, fale com o Eduardo pelo WhatsApp.</p>
      </aside>
    </div>
  );
}
