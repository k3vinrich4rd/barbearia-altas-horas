"use client";
// Pendências de pagamento (A48, V8): devoluções a fazer e avisos do gateway em revisão. Só ADMIN.
import { Fragment, useState, type ReactNode } from "react";
import { api, chamar } from "@/api/cliente";
import { formatarCentavos, formatarDataEHora } from "@/api/formato";

import { useConsulta, useEnvio } from "@/api/hooks";
import { Aviso, AvisoDeErro } from "@/componentes/Aviso";
import { Botao } from "@/componentes/Botao";
import { Dialogo } from "@/componentes/Dialogo";
import { useComputador } from "@/componentes/useComputador";
import { PainelReservaManual } from "./PainelReservaManual";
import { EstadoDaConsulta } from "@/componentes/EstadoDaConsulta";
import { Paginacao } from "@/componentes/Paginacao";
import { usePendencias } from "@/componentes/PendenciasDoPainel";
import { diaEMes, linkDoWhatsapp, primeiroNome, reais } from "./formatos-25d";
import type { CobrancaAdmin } from "./tipos";

const TAMANHO = 10;

const METODO: Record<string, string> = { PIX: "Pix", CARTAO_CREDITO: "Cartão" };

/** "Corte Moderno · R$ 60 · Pix · cancelado em 14/12" (E05, F04). */
function resumoDaCobranca(c: CobrancaAdmin): ReactNode {
  const partes: ReactNode[] = [
    c.reserva?.servico ?? "Serviço",
    reais(c.valorCentavos),
    c.metodo ? (METODO[c.metodo] ?? c.metodo) : null,
  ];
  if (c.status === "PAGA_APOS_EXPIRACAO") partes.push("pago depois do prazo");
  else if (c.reserva?.canceladaEm)
    partes.push(
      <>
        cancelado<span className="so-computador"> pela barbearia</span> em {diaEMes(c.reserva.canceladaEm)}
      </>,
    );
  return partes
    .filter(Boolean)
    .flatMap((parte, i) => (i === 0 ? [parte] : [" · ", parte]))
    .map((parte, i) => <Fragment key={i}>{parte}</Fragment>);
}

export function PainelPendencias() {
  const computador = useComputador();
  const { recarregar: recarregarSelo } = usePendencias();
  const [pagina, setPagina] = useState(0);
  const [paginaEventos, setPaginaEventos] = useState(0);
  const [devolvendo, setDevolvendo] = useState<CobrancaAdmin | null>(null);
  const [mensagem, setMensagem] = useState("");
  const envio = useEnvio();
  const cobrancas = useConsulta(
    () => chamar(api().GET("/admin/pagamentos", { params: { query: { pagina, tamanho: TAMANHO } } })),
    [pagina],
  );
  // as 5 devoluções mais recentes que já foram feitas (D-25D-9)
  const feitas = useConsulta(
    () => chamar(api().GET("/admin/pagamentos", { params: { query: { status: "DEVOLVIDA", pagina: 0, tamanho: 5 } } })),
    [],
  );
  const eventos = useConsulta(
    () =>
      chamar(
        api().GET("/admin/pagamentos/eventos", { params: { query: { pagina: paginaEventos, tamanho: TAMANHO } } }),
      ),
    [paginaEventos],
  );

  async function registrar() {
    if (!devolvendo) return;
    const alvo = devolvendo;
    const feito = await envio.executar(() =>
      chamar(api().POST("/admin/pagamentos/{id}/devolucao", { params: { path: { id: alvo.id } } })),
    );
    // a repetição (422) fica no diálogo como "já registrada", com o botão de atualizar a fila
    if (feito) {
      setMensagem("Devolução registrada.");
      setDevolvendo(null);
      cobrancas.recarregar();
      feitas.recarregar();
      void recarregarSelo(); // o selo do menu e o número da agenda acompanham
    }
  }

  async function revisar(id: string) {
    const feito = await envio.executar(() =>
      chamar(api().POST("/admin/pagamentos/eventos/{id}/revisao", { params: { path: { id } } })),
    );
    if (feito) {
      setMensagem("Aviso marcado como revisado.");
      eventos.recarregar();
    }
  }

  const jaRegistrada = envio.erro?.status === 422 && devolvendo !== null;
  return (
    <>
      <div className="painel-colunas">
        <div className="painel-colunas-lista">
          <div className="tela-cabecalho">
            <h1>
              Pendências<span className="so-computador"> de pagamento</span>
            </h1>
            <p className="tela-contexto so-celular">Pagamento</p>
          </div>
          <p className="tela-apoio so-celular">
            Quando a barbearia cancela um horário pago, a devolução aparece aqui, com o contato de quem pagou.
          </p>
          <p className="tela-apoio so-computador">Devoluções a fazer quando a barbearia cancela um horário pago</p>
          <div aria-live="polite">{mensagem && <Aviso tipo="sucesso">{mensagem}</Aviso>}</div>
          {envio.erro && !devolvendo && <AvisoDeErro erro={envio.erro} focar={false} />}

          <section aria-labelledby="t-devolver" className="pendencias-secao">
            <h2 id="t-devolver" className="so-leitor">
              Devoluções a fazer
            </h2>
            <EstadoDaConsulta consulta={cobrancas}>
              {(p) =>
                p.itens.length === 0 ? (
                  <p>Nada pendente.</p>
                ) : (
                  <>
                    <ul className="lista pendencia-cartoes" aria-label="Cobranças a devolver">
                      {p.itens.map((c) => (
                        <li key={c.id} className="item pendencia-cartao" data-aberta="sim">
                          <p className="pendencia-nome">
                            <strong>{c.contato?.nome ?? "Cliente"}</strong>
                            <span className="etiqueta so-celular">A DEVOLVER</span>
                          </p>
                          <p className="pendencia-resumo">{resumoDaCobranca(c)}</p>
                          <div className="acoes pendencia-acoes">
                            <Botao
                              variante="principal"
                              aria-label={`Registrar devolução de ${formatarCentavos(c.valorCentavos)} para ${c.contato?.nome ?? "o cliente"}`}
                              onClick={() => {
                                envio.limparErro();
                                setMensagem("");
                                setDevolvendo(c);
                              }}
                            >
                              Registrar devolução
                            </Botao>
                            {c.contato?.whatsapp && (
                              <a
                                className="botao botao-secundario"
                                href={linkDoWhatsapp(c.contato.whatsapp)}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Falar com {primeiroNome(c.contato.nome ?? "o cliente")}
                              </a>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                    {p.total > p.tamanho && (
                      <Paginacao pagina={p.pagina} tamanho={p.tamanho} total={p.total} aoMudar={setPagina} />
                    )}
                  </>
                )
              }
            </EstadoDaConsulta>
          </section>

          <section aria-labelledby="t-feitas" className="pendencias-secao">
            <h2 id="t-feitas" className="so-leitor">
              Devoluções feitas
            </h2>
            <EstadoDaConsulta consulta={feitas}>
              {(p) =>
                p.itens.length === 0 ? (
                  <p>Nenhuma devolução registrada ainda.</p>
                ) : (
                  <ul className="lista pendencia-cartoes" aria-label="Devoluções feitas">
                    {p.itens.map((c) => (
                      <li key={c.id} className="item pendencia-cartao">
                        <p className="pendencia-nome">
                          <strong>{c.contato?.nome ?? "Cliente"}</strong>
                          <span className="etiqueta">DEVOLVIDO</span>
                        </p>
                        <p>
                          {c.reserva?.servico ?? "Serviço"} · {reais(c.valorCentavos)}
                          {c.devolvidaEm ? ` · devolvido em ${diaEMes(c.devolvidaEm)}` : ""}
                        </p>
                      </li>
                    ))}
                  </ul>
                )
              }
            </EstadoDaConsulta>
          </section>

          <p className="tela-apoio">Faça a devolução pelo app do banco e registre aqui. Fica no histórico.</p>

          {(eventos.erro || (eventos.dados?.itens.length ?? 0) > 0) && (
          <section aria-labelledby="t-eventos" className="pendencias-secao">
            <h2 id="t-eventos">Avisos do gateway em revisão</h2>
            <EstadoDaConsulta consulta={eventos}>
              {(p) =>
                p.itens.length === 0 ? null : (
                  <>
                    <p>
                      O sistema tentou processar estes avisos várias vezes e não conseguiu. Confira no painel do gateway
                      antes de mexer na reserva.
                    </p>
                    <div
                      className="tabela-rolavel"
                      tabIndex={0}
                      role="region"
                      aria-label="Avisos do gateway em revisão"
                    >
                      <table>
                        <caption>Avisos em revisão manual</caption>
                        <thead>
                          <tr>
                            <th scope="col">Tipo</th>
                            <th scope="col">Recebido</th>
                            <th scope="col">Tentativas</th>
                            <th scope="col">Último erro</th>
                            <th scope="col">Ação</th>
                          </tr>
                        </thead>
                        <tbody>
                          {p.itens.map((ev) => (
                            <tr key={ev.id}>
                              <td>{ev.tipo}</td>
                              <td>{formatarDataEHora(ev.recebidoEm)}</td>
                              <td>{ev.tentativas}</td>
                              <td>{ev.ultimoErro ?? "—"}</td>
                              <td>
                                <Botao
                                  disabled={envio.enviando}
                                  onClick={() => revisar(ev.id)}
                                  aria-label={`Marcar como revisado: ${ev.tipo}`}
                                >
                                  Marcar como revisado
                                </Botao>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {p.total > p.tamanho && (
                      <Paginacao pagina={p.pagina} tamanho={p.tamanho} total={p.total} aoMudar={setPaginaEventos} />
                    )}
                  </>
                )
              }
            </EstadoDaConsulta>
          </section>
          )}
        </div>
        {/* PDF, F04: no computador o fechar horário do WhatsApp é o painel ao lado das pendências. */}
        {computador && (
          <aside className="painel-lateral" aria-labelledby="reserva-lateral-titulo">
            <PainelReservaManual lateral />
          </aside>
        )}
      </div>

      {devolvendo && (
        <Dialogo titulo="Registrar devolução" aoFechar={() => setDevolvendo(null)}>
          <p>
            Confirme só depois de devolver {formatarCentavos(devolvendo.valorCentavos)} para{" "}
            {devolvendo.contato?.nome ?? "o cliente"}. O sistema apenas registra: o Pix de volta é feito fora do app.
          </p>
          {jaRegistrada ? (
            <Aviso tipo="aviso">Esta devolução já foi registrada.</Aviso>
          ) : (
            envio.erro && <AvisoDeErro erro={envio.erro} focar={false} />
          )}
          <div className="acoes">
            {jaRegistrada ? (
              <Botao
                variante="principal"
                onClick={() => {
                  setDevolvendo(null);
                  envio.limparErro();
                  cobrancas.recarregar();
                }}
              >
                Atualizar a lista
              </Botao>
            ) : (
              <Botao variante="principal" disabled={envio.enviando} onClick={registrar}>
                Registrar devolução
              </Botao>
            )}
            <Botao disabled={envio.enviando} onClick={() => setDevolvendo(null)}>
              Voltar
            </Botao>
          </div>
        </Dialogo>
      )}
    </>
  );
}
