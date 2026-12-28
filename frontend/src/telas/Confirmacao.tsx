"use client";
// Confirmação da reserva (A31 e, no design final, A52; telas C09 e D06): "Pagou, o horário é seu.", o dia, a hora e os serviços
// (todos, quando são vários), o código da reserva, "Adicionar à minha agenda" e "Falar com o Eduardo", o aviso da política (R18)
// e, para o visitante, o código e o link de acompanhamento (E7). "Voltar ao início" fica no cartão "Seu agendamento".
import Link from "next/link";
import { useEffect, useState } from "react";
import { codigoDoVisitante } from "@/api/bff";
import { api, chamar } from "@/api/cliente";
import { formatarHora } from "@/api/formato";
import { useConsulta } from "@/api/hooks";
import { baixarIcs, linkDoWhatsapp } from "@/api/compartilhar";
import { Botao, LinkBotao } from "@/componentes/Botao";
import { Aviso, AvisoDeErro } from "@/componentes/Aviso";
import { CopiarTexto } from "@/componentes/CopiarTexto";
import { EstadoDaConsulta } from "@/componentes/EstadoDaConsulta";
import { AvisoDeEspera, useRevelado } from "@/componentes/EsperaDoAgendar";
import { EtiquetaDeStatus } from "@/componentes/EtiquetaDeStatus";
import { Icone } from "@/componentes/Icone";
import { BarraDoApp } from "@/componentes/BarraDoApp";
import { IndicadorDePassos } from "@/componentes/IndicadorDePassos";
import { RetirarRegiaoDoVisitante } from "@/componentes/RetirarRegiaoDoVisitante";
import { SeuAgendamento, diaLongo, servicosDaReserva, totalSemCentavos } from "@/componentes/SeuAgendamento";
import { useSessao } from "@/componentes/Sessao";
import { linkDoWhatsapp as linkDoWhatsappDoBarbeiro } from "@/componentes/ContatoWhatsapp";
import { useComputador } from "@/componentes/useComputador";

/** Quem já pagou: só estes mostram "Pagou, o horário é seu." */
const PAGAS = ["CONFIRMADO", "CONCLUIDO", "NAO_COMPARECEU"];

export function Confirmacao({ reservaId }: { reservaId: string }) {
  const sessao = useSessao();
  const computador = useComputador();
  const reserva = useConsulta(
    () =>
      sessao.autenticado
        ? chamar(api().GET("/agendamentos/{id}", { params: { path: { id: reservaId } } }))
        : chamar(api().GET("/agendamentos/guest/{id}", { params: { path: { id: reservaId } } })),
    [sessao.autenticado, reservaId],
    !sessao.carregando,
  );
  const barbeiros = useConsulta(() => chamar(api().GET("/barbeiros")), []);
  const politica = useConsulta(() => chamar(api().GET("/politica-pagamento")), []);
  const [codigo, setCodigo] = useState<string | undefined>();
  const [codigoLido, setCodigoLido] = useState(false);
  // CLS (A56): a tela fica invisível no lugar até a reserva, os barbeiros, a política (o texto da nota no fim) e (para o
  // visitante) o código chegarem; quando um deles demora, abre em 3 s (useRevelado).
  const revelado = useRevelado(
    !sessao.carregando &&
      !reserva.carregando &&
      // logado: a consulta da reserva só liga depois da sessão e, no quadro entre as duas, ainda não está "carregando";
      // sem este teste a tela abria vazia e o rodapé pulava quando a reserva chegava.
      Boolean(reserva.dados || reserva.erro) &&
      !barbeiros.carregando &&
      !politica.carregando &&
      (sessao.autenticado || codigoLido),
  );

  useEffect(() => {
    if (sessao.carregando || sessao.autenticado) return;
    let vivo = true;
    codigoDoVisitante(reservaId).then(
      (c) => {
        if (!vivo) return;
        setCodigo(c.codigo);
        setCodigoLido(true);
      },
      () => {
        if (!vivo) return;
        setCodigo(undefined);
        setCodigoLido(true);
      },
    );
    return () => {
      vivo = false;
    };
  }, [sessao.carregando, sessao.autenticado, reservaId]);

  if (reserva.erro && !reserva.erro.acordando) {
    return (
      <>
        <h1>Confirmação</h1>
        {reserva.erro.status === 404 ? (
          <Aviso tipo="erro">Não encontramos esta reserva.</Aviso>
        ) : (
          <AvisoDeErro erro={reserva.erro} />
        )}
        <Link href="/agendar">Agendar horário</Link>
      </>
    );
  }

  const r = reserva.dados;
  const pago = r ? PAGAS.includes(r.status) : false;
  const { nomes, duracaoMin } = r ? servicosDaReserva(r) : { nomes: "", duracaoMin: undefined };
  const doBarbeiro = r ? barbeiros.dados?.find((b) => b.id === r.barbeiro?.id) : undefined;
  const contato = doBarbeiro?.whatsapp ? doBarbeiro : barbeiros.dados?.find((b) => Boolean(b.whatsapp));
  const linkDoEduardo = contato?.whatsapp ? linkDoWhatsappDoBarbeiro(contato.whatsapp) : undefined;
  const primeiroNome = doBarbeiro?.nomeExibicao.split(" ")[0];
  const linkAviso = doBarbeiro?.whatsapp ? linkDoWhatsappDoBarbeiro(doBarbeiro.whatsapp) : undefined;
  const metodo =
    r?.pagamento?.metodo === "CARTAO_CREDITO" ? "Cartão" : r?.pagamento?.metodo === "PIX" ? "Pix" : undefined;

  return (
    <div className="agendar-grade">
      <div className="agendar-principal" data-pronto={revelado}>
        <AvisoDeEspera revelado={revelado} />
        <BarraDoApp titulo="Altas Horas" contexto={pago ? "Confirmado" : undefined} />
        <IndicadorDePassos passoAtual={3} />
        <EstadoDaConsulta consulta={reserva}>
          {(res) => {
            // C09: "Terça, 15/12, às 10:00 · Corte clássico"; D06 (a partir de 60rem): "das 10:00 às 11:00".
            const quando = computador
              ? `${diaLongo(res.inicio)}, das ${formatarHora(res.inicio)} às ${formatarHora(res.fim)}`
              : `${diaLongo(res.inicio)}, às ${formatarHora(res.inicio)}`;
            return (
              <>
                <div className="confirmacao-topo">
                  <span className="confirmacao-visto" aria-hidden="true">
                    <Icone nome={pago ? "visto" : "relogio"} tamanho="grande" />
                  </span>
                  {pago ? (
                    <h1 className="titulo-confirmacao">
                      Pagou, o horário é <em>seu.</em>
                    </h1>
                  ) : (
                    <h1 className="titulo-confirmacao">Sua reserva</h1>
                  )}
                  <p className="confirmacao-linha">
                    {quando} · {nomes}
                    {computador && res.barbeiro ? ` com ${res.barbeiro.nomeExibicao}` : ""}
                  </p>
                  {!pago && (
                    <p>
                      Situação: <EtiquetaDeStatus status={res.status} />
                    </p>
                  )}
                </div>

                {sessao.autenticado ? (
                  <div className="codigo-reserva">
                    <p className="rotulo-secao">Reserva</p>
                    <p className="codigo-reserva-texto">{res.id.slice(0, 8).toUpperCase()}</p>
                  </div>
                ) : (
                  <div className="codigo-reserva">
                    {codigo ? (
                      <CopiarTexto id="codigo" rotulo="Código" texto={codigo} />
                    ) : (
                      <>
                        <p className="rotulo-secao">Código da reserva</p>
                        {codigoLido && (
                          <p className="codigo-reserva-nota">
                            O código só aparece neste navegador, logo depois da reserva.
                          </p>
                        )}
                      </>
                    )}
                  </div>
                )}
                {/* Só com a reserva paga: antes disso não há o que guardar (a reserva ainda pode expirar). */}
                {pago && <p className="confirmacao-guarde">Guarde o código. O link da reserva foi para o seu e-mail.</p>}

                <div className="acoes confirmacao-acoes">
                  {/* Só com a reserva paga: sem pagamento o horário ainda pode expirar. O contato fica nos dois casos. */}
                  {pago && (
                    <Botao onClick={() => baixarIcs({ ...res, servico: { nome: nomes } })}>Adicionar à minha agenda</Botao>
                  )}
                  {linkDoEduardo && (
                    <a
                      className="botao botao-secundario"
                      href={linkDoEduardo}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Falar com o Eduardo (abre o WhatsApp)"
                    >
                      Falar com o Eduardo
                    </a>
                  )}
                </div>

                {!sessao.autenticado && codigo && (
                  <section aria-labelledby="codigo-reserva" className="confirmacao-secao">
                    <h2 id="codigo-reserva">Acompanhar a reserva</h2>
                    <Aviso tipo="aviso">Guarde este código: ele é a única forma de ver esta reserva.</Aviso>
                    <CopiarTexto
                      id="link-acompanhamento"
                      rotulo="Link para acompanhar"
                      texto={`${window.location.origin}/reserva#id=${res.id}&codigo=${codigo}`}
                    />
                    <p className="nota">
                      O link fica guardado no histórico deste navegador. Quem tiver o link vê a reserva.
                    </p>
                  </section>
                )}

                <section aria-labelledby="t-depois" className="confirmacao-secao">
                  <h2 id="t-depois">E agora?</h2>
                  <ul>
                    <li>Chegue alguns minutos antes. O horário é só seu.</li>
                    <li>Não há cancelamento nem remarcação pelo site, como você aceitou antes de pagar.</li>
                    <li>
                      {linkAviso && primeiroNome
                        ? `Vai se atrasar? Avise o ${primeiroNome} pelo WhatsApp.`
                        : "Vai se atrasar? Avise a barbearia."}
                    </li>
                  </ul>
                  <div className="aviso-atraso-acao">
                    {linkAviso && (
                      <a
                        className="botao botao-secundario"
                        href={linkAviso}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Avisar pelo WhatsApp (abre o WhatsApp)"
                      >
                        Avisar pelo WhatsApp
                      </a>
                    )}
                  </div>
                  <p>
                    <a
                      href={linkDoWhatsapp(
                        { ...res, servico: { nome: nomes } },
                        `${diaLongo(res.inicio)}, às ${formatarHora(res.inicio)}`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Mandar no WhatsApp
                    </a>
                  </p>
                  {politica.dados && <p className="nota">{politica.dados.texto}</p>}
                </section>

                {sessao.autenticado ? (
                  <p>
                    <Link href="/meus-agendamentos">Ver meus agendamentos</Link>
                  </p>
                ) : (
                  <p className="acoes">
                    <LinkBotao href="/cadastro">Criar conta para ver meus agendamentos</LinkBotao>
                  </p>
                )}
                {!sessao.autenticado && res.regiaoAutorizada && (
                  <section aria-labelledby="regiao-reserva" className="confirmacao-secao">
                    <h2 id="regiao-reserva">Sua região</h2>
                    <RetirarRegiaoDoVisitante reservaId={res.id} />
                  </section>
                )}
              </>
            );
          }}
        </EstadoDaConsulta>
      </div>

      <SeuAgendamento
        pronto={revelado}
        servicos={nomes}
        duracaoMin={duracaoMin}
        com={r?.barbeiro?.nomeExibicao}
        inicio={r?.inicio}
        total={r ? totalSemCentavos(r) : undefined}
        pagamento={metodo && pago ? `${metodo} · pago` : undefined}
        acao={
          <LinkBotao href="/" variante="principal">
            Voltar ao início
          </LinkBotao>
        }
      />
    </div>
  );
}
