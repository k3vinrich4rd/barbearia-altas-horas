"use client";
// Pendências de pagamento (A48, V8): devoluções a fazer e avisos do gateway em revisão. Só ADMIN.
import { useState } from "react";
import { api, chamar } from "@/api/cliente";
import { formatarCentavos, formatarDataEHora } from "@/api/formato";

import { useConsulta, useEnvio } from "@/api/hooks";
import { Aviso, AvisoDeErro } from "@/componentes/Aviso";
import { Botao } from "@/componentes/Botao";
import { Dialogo } from "@/componentes/Dialogo";
import { EstadoDaConsulta } from "@/componentes/EstadoDaConsulta";
import { Paginacao } from "@/componentes/Paginacao";
import { usePendencias } from "@/componentes/PendenciasDoPainel";
import { diaEMes, linkDoWhatsapp, primeiroNome, reais } from "./formatos-25d";
import { STATUS_DA_COBRANCA, type CobrancaAdmin } from "./tipos";

const TAMANHO = 10;

function motivoDaPendencia(c: CobrancaAdmin): string {
  if (c.status === "PAGA_APOS_EXPIRACAO") return "Pago depois do prazo e o horário já tinha outro dono";
  return c.reserva?.motivoCancelamento
    ? `Cancelado pela barbearia: ${c.reserva.motivoCancelamento}`
    : "Cancelado pela barbearia";
}

const METODO: Record<string, string> = { PIX: "Pix", CARTAO_CREDITO: "Cartão" };

/** "Corte Moderno · R$ 60 · Pix · cancelado em 14/12" (E05, F04). */
function resumoDaCobranca(c: CobrancaAdmin): string {
  const partes = [
    c.reserva?.servico ?? "Serviço",
    reais(c.valorCentavos),
    c.metodo ? (METODO[c.metodo] ?? c.metodo) : null,
  ];
  if (c.status === "PAGA_APOS_EXPIRACAO") partes.push("pago depois do prazo");
  else if (c.reserva?.canceladaEm) partes.push(`cancelado em ${diaEMes(c.reserva.canceladaEm)}`);
  return partes.filter(Boolean).join(" · ");
}

export function PainelPendencias() {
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
      <h1>Pendências de pagamento</h1>
      <p>Devoluções que você precisa fazer e avisos do gateway que pedem revisão.</p>
      <p>Faça a devolução pelo app do banco e registre aqui. Fica no histórico.</p>
      <div aria-live="polite">{mensagem && <Aviso tipo="sucesso">{mensagem}</Aviso>}</div>
      {envio.erro && !devolvendo && <AvisoDeErro erro={envio.erro} focar={false} />}

      <section aria-labelledby="t-devolver" className="pendencias-secao">
        <h2 id="t-devolver">Devoluções a fazer</h2>
        <EstadoDaConsulta consulta={cobrancas}>
          {(p) =>
            p.itens.length === 0 ? (
              <p>Nada pendente.</p>
            ) : (
              <>
                <ul className="lista pendencia-cartoes" aria-label="Cobranças a devolver">
                  {p.itens.map((c) => (
                    <li key={c.id} className="item pendencia-cartao">
                      <p className="pendencia-nome">
                        <strong>{c.contato?.nome ?? "Cliente"}</strong>
                        <span className="etiqueta">A DEVOLVER</span>
                      </p>
                      <p>{resumoDaCobranca(c)}</p>
                      <p>
                        {STATUS_DA_COBRANCA[c.status] ?? c.status} · {motivoDaPendencia(c)}
                      </p>
                      {c.reserva?.inicio && <p>Reserva: {formatarDataEHora(c.reserva.inicio)}</p>}
                      <div className="acoes">
                        <Botao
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
                <Paginacao pagina={p.pagina} tamanho={p.tamanho} total={p.total} aoMudar={setPagina} />
              </>
            )
          }
        </EstadoDaConsulta>
      </section>

      <section aria-labelledby="t-feitas" className="pendencias-secao">
        <h2 id="t-feitas">Devoluções feitas</h2>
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

      <section aria-labelledby="t-eventos" className="pendencias-secao">
        <h2 id="t-eventos">Avisos do gateway em revisão</h2>
        <EstadoDaConsulta consulta={eventos}>
          {(p) =>
            p.itens.length === 0 ? (
              <p>Nada pendente.</p>
            ) : (
              <>
                <p>
                  O sistema tentou processar estes avisos várias vezes e não conseguiu. Confira no painel do gateway
                  antes de mexer na reserva.
                </p>
                <div className="tabela-rolavel" tabIndex={0} role="region" aria-label="Avisos do gateway em revisão">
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
                <Paginacao pagina={p.pagina} tamanho={p.tamanho} total={p.total} aoMudar={setPaginaEventos} />
              </>
            )
          }
        </EstadoDaConsulta>
      </section>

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
