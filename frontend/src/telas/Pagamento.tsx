"use client";
// Pagamento (Fatia 25C-2; telas C06 a C08 e D04 a D05): a cobrança já nasce em /agendar/dados (D-25C-1); aqui fica a tela do
// Pix com o contador de 3 minutos, o último minuto com "Mais 2 minutos", o tempo esgotado e a volta do cartão (A51).
// Quem chega sem a cobrança (outra aba, link do e-mail) vê o status real da reserva e, se ainda aguarda, pede o CPF de novo.
// O acompanhamento consulta o status a cada 3 s até um estado final ou até expiraEm + 30 s; quem decide é a API.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, chamar } from "@/api/cliente";
import { esquecerCobranca, guardarCobranca, lerCobranca } from "@/api/cobranca-da-aba";
import { ErroApi } from "@/api/erro";
import { formatarCentavos, formatarDataCurta, formatarDiaDaSemana, formatarHora } from "@/api/formato";
import { useConsulta, useEnvio } from "@/api/hooks";
import { MENSAGENS } from "@/api/mensagens";
import { enderecoSeguro, irParaForaDoSite } from "@/api/navegar";
import type { components } from "@/api/schema";
import { cpfValido } from "@/api/validacao";
import { Aviso, AvisoDeErro } from "@/componentes/Aviso";
import { Botao, LinkBotao } from "@/componentes/Botao";
import { CampoCpf } from "@/componentes/CampoCpf";
import { Cronometro, descreverTempo } from "@/componentes/Cronometro";
import { EstadoDaConsulta } from "@/componentes/EstadoDaConsulta";
import { Icone } from "@/componentes/Icone";
import { BarraDoApp } from "@/componentes/BarraDoApp";
import { IndicadorDePassos } from "@/componentes/IndicadorDePassos";
import { linkDoWhatsapp } from "@/componentes/ContatoWhatsapp";
import { QrPix } from "@/componentes/QrPix";
import { useContatoPublico } from "@/componentes/Rodape";
import { AvisoDeEspera, useRevelado } from "@/componentes/EsperaDoAgendar";
import { SeuAgendamento, servicosDaReserva, totalSemCentavos } from "@/componentes/SeuAgendamento";
import { useSessao } from "@/componentes/Sessao";
import { useComputador } from "@/componentes/useComputador";
import { TEXTOS } from "@/conteudo/textos";

type Reserva = components["schemas"]["Agendamento"];
type Cobranca = components["schemas"]["Cobranca"];
type Metodo = components["schemas"]["MetodoPagamento"];

const INTERVALO_STATUS_MS = 3000;
const FOLGA_APOS_PRAZO_MS = 30_000;
const FINAIS = ["CONFIRMADO", "EXPIRADO", "CANCELADO"];
/** Erro que NÃO é definitivo: repetir com a MESMA chave de idempotência. */
const repetivel = (e: ErroApi) => e.acordando || e.status === 429 || e.status === 502 || e.status === 503;

/** "Ter 15 · 10:00" (o título da tela do Pix, C06). */
const tituloDoHorario = (inicio: string) => {
  const dia = formatarDiaDaSemana(inicio).slice(0, 3);
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)} ${Number(formatarDataCurta(inicio).slice(0, 2))} · ${formatarHora(inicio)}`;
};

export function Pagamento({ reservaId }: { reservaId: string }) {
  const roteador = useRouter();
  const sessao = useSessao();
  const politica = useConsulta(() => chamar(api().GET("/politica-pagamento")), []);
  const contato = useContatoPublico(true);

  const buscarReserva = useCallback(
    (): Promise<Reserva> =>
      sessao.autenticado
        ? chamar(api().GET("/agendamentos/{id}", { params: { path: { id: reservaId } } }))
        : chamar(api().GET("/agendamentos/guest/{id}", { params: { path: { id: reservaId } } })),
    [sessao.autenticado, reservaId],
  );
  const inicial = useConsulta(buscarReserva, [sessao.autenticado, reservaId], !sessao.carregando);
  const [atual, setAtual] = useState<Reserva | undefined>();
  const reserva = atual ?? inicial.dados;

  const [aceite, setAceite] = useState(false);
  const [cpf, setCpf] = useState("");
  const [erroCpf, setErroCpf] = useState<string | undefined>();
  const [metodo, setMetodo] = useState<Metodo>("PIX");
  const [cobranca, setCobranca] = useState<Cobranca | undefined>();
  const [lida, setLida] = useState(false);
  const [acompanhando, setAcompanhando] = useState(false);
  const [simuladoDisponivel, setSimuladoDisponivel] = useState(true);
  const [copiado, setCopiado] = useState<"sim" | "manual" | undefined>();
  const [erroCartao, setErroCartao] = useState(false);
  const envio = useEnvio();
  const chaveRef = useRef<string | null>(null);
  const aceiteRef = useRef<HTMLInputElement>(null);
  const codigoRef = useRef<HTMLInputElement>(null);
  const esgotadoRef = useRef<HTMLElement>(null);
  // "Mais 2 minutos" (Fatia 14A; Fatia 15, ADR 0015): um envio por vez, a mensagem que recebe o foco e o que a API
  // respondeu de errado. `esgotada`: o 422 PRORROGACAO_ESGOTADA (outro toque usou o último pedido) tira o botão.
  const prorrogacaoEnvio = useEnvio();
  const [prorrogado, setProrrogado] = useState<number | undefined>();
  const [foraDaJanela, setForaDaJanela] = useState(false);
  const [expiradoPelaApi, setExpiradoPelaApi] = useState(false);
  const [esgotada, setEsgotada] = useState(false);
  const prorrogadoRef = useRef<HTMLParagraphElement>(null);

  const status = reserva?.status;
  const expirada = status === "EXPIRADO" || status === "CANCELADO" || expiradoPelaApi;

  // A cobrança que /agendar/dados guardou nesta aba (só na tela do cliente: nada disso roda no servidor).
  useEffect(() => {
    setCobranca(lerCobranca(reservaId));
    setLida(true);
  }, [reservaId]);

  const atualizarStatus = useCallback(async () => {
    try {
      const r = await buscarReserva();
      setAtual(r);
      return r;
    } catch {
      return undefined;
    }
  }, [buscarReserva]);

  // Chegou em CONFIRMADO: segue para a confirmação.
  useEffect(() => {
    if (status === "EXPIRADO" || status === "CANCELADO") esquecerCobranca(reservaId); // o Pix guardado não vale mais
    if (status === "CONFIRMADO") {
      esquecerCobranca(reservaId);
      roteador.push(`/agendar/confirmacao/${reservaId}`);
    }
  }, [status, reservaId, roteador]);

  // Acompanhamento: GET a cada 3 s até um estado final ou até expiraEm + 30 s.
  const expiraEm = reserva?.expiraEm ?? undefined;
  const temReserva = Boolean(reserva);
  useEffect(() => {
    if (!temReserva || (status && FINAIS.includes(status))) return;
    const limite = expiraEm ? new Date(expiraEm).getTime() + FOLGA_APOS_PRAZO_MS : Infinity;
    let parar = false;
    let t: ReturnType<typeof setTimeout>;
    const ciclo = async () => {
      if (parar || Date.now() > limite) return;
      const r = await atualizarStatus();
      if (parar || (r && FINAIS.includes(r.status))) return;
      t = setTimeout(ciclo, INTERVALO_STATUS_MS);
    };
    t = setTimeout(ciclo, INTERVALO_STATUS_MS);
    return () => {
      parar = true;
      clearTimeout(t);
    };
  }, [temReserva, status, expiraEm, atualizarStatus]);

  /** Outro método é outro pedido: a chave de idempotência da tentativa anterior não vale. */
  function trocarMetodo(novo: Metodo) {
    chaveRef.current = null;
    setMetodo(novo);
  }

  // Quem chegou sem a cobrança e pede o pagamento de novo (o CPF vai de novo, só para gerar a cobrança).
  async function pagar(e: React.FormEvent) {
    e.preventDefault();
    if (!aceite || !politica.dados) {
      aceiteRef.current?.focus();
      return;
    }
    if (!cpfValido(cpf)) {
      setErroCpf(MENSAGENS.CPF_INVALIDO);
      document.getElementById("cpf")?.focus();
      return;
    }
    setErroCpf(undefined);
    setErroCartao(false);
    chaveRef.current ??= crypto.randomUUID();
    const chave = chaveRef.current;
    const versaoPolitica = politica.dados.versao;
    const cpfEnviado = cpf;
    const criada = await envio.executar(async () => {
      try {
        return await chamar(
          api().POST("/pagamentos/cobrancas", {
            params: { header: { "X-Idempotency-Key": chave } },
            body: { reservaId, metodo, cpf: cpfEnviado, aceitePolitica: true, versaoPolitica },
          }),
        );
      } catch (erro) {
        if (erro instanceof ErroApi && !repetivel(erro)) chaveRef.current = null;
        throw erro;
      }
    });
    setCpf(""); // o CPF não fica na tela depois do envio, com sucesso ou erro (Fatia 26)
    if (criada) {
      chaveRef.current = null;
      guardarCobranca(reservaId, criada);
      if (metodo === "CARTAO_CREDITO") {
        const url = criada.cartao?.urlCheckout;
        if (enderecoSeguro(url)) irParaForaDoSite(url);
        else setErroCartao(true);
        return;
      }
      setCobranca(criada);
    }
  }

  // Erros específicos que mudam a tela.
  useEffect(() => {
    const c = envio.erro?.code;
    if (c === "COBRANCA_EM_ANDAMENTO") setAcompanhando(true);
    if (c === "CPF_INVALIDO") setErroCpf(MENSAGENS.CPF_INVALIDO);
    if (c === "ACEITE_POLITICA_OBRIGATORIO") aceiteRef.current?.focus();
  }, [envio.erro]);

  /**
   * "Mais 2 minutos" (E21): cada toque manda uma `X-Idempotency-Key` nova. Se a rede cair no meio, o front repete
   * uma vez sozinho com a MESMA chave: se o primeiro chegou, a API devolve 200 com o mesmo corpo, sem somar de novo.
   * Depois do sucesso o contador soma o tempo ao que está correndo e o Pix na tela continua o mesmo.
   */
  async function acrescentar() {
    const chave = crypto.randomUUID();
    const pedir = () => {
      const params = { header: { "X-Idempotency-Key": chave } };
      return chamar(
        sessao.autenticado
          ? api().POST("/agendamentos/{id}/prorrogacao", { params: { ...params, path: { id: reservaId } } })
          : api().POST("/agendamentos/guest/{id}/prorrogacao", { params: { ...params, path: { id: reservaId } } }),
      );
    };
    const feita = await prorrogacaoEnvio.executar(async () => {
      try {
        return await pedir();
      } catch (erro) {
        if (erro instanceof ErroApi && repetivel(erro)) return await pedir();
        throw erro;
      }
    });
    if (feita) {
      setAtual(feita);
      setProrrogado(feita.prorrogacao?.segundos ?? 120);
    }
  }

  // O foco vai para a mensagem de sucesso (quem usa leitor de tela ouve o tempo novo, que o contador também anuncia).
  useEffect(() => {
    if (prorrogado !== undefined) prorrogadoRef.current?.focus();
  }, [prorrogado]);

  // Quem decide é a API: 422 RESERVA_EXPIRADA encerra a tela; 422 PRORROGACAO_FORA_DA_JANELA (relógio do aparelho adiantado)
  // esconde o botão por um instante e a janela da API volta a valer.
  useEffect(() => {
    const c = prorrogacaoEnvio.erro?.code;
    if (c === "RESERVA_EXPIRADA") {
      setExpiradoPelaApi(true);
      void atualizarStatus();
    }
    if (c === "PRORROGACAO_ESGOTADA") setEsgotada(true);
    if (c === "PRORROGACAO_FORA_DA_JANELA") {
      setForaDaJanela(true);
      const t = setTimeout(() => setForaDaJanela(false), 10_000);
      return () => clearTimeout(t);
    }
  }, [prorrogacaoEnvio.erro, atualizarStatus]);

  // Tempo esgotado: o foco vai para o aviso (o resto da tela fica inerte e esmaecido).
  useEffect(() => {
    if (expirada) esgotadoRef.current?.focus();
  }, [expirada]);

  async function simular() {
    if (!cobranca) return;
    try {
      await chamar(
        api().POST("/pagamentos/simulacao/{cobrancaId}/confirmar", { params: { path: { cobrancaId: cobranca.id } } }),
      );
      await atualizarStatus();
    } catch (e) {
      if (e instanceof ErroApi && e.status === 404) setSimuladoDisponivel(false);
    }
  }

  /** "Copiar código Pix": se a área de transferência falhar, o código fica selecionado para copiar à mão. */
  async function copiar() {
    const codigo = cobranca?.pix?.copiaECola;
    if (!codigo) return;
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado("sim");
    } catch {
      codigoRef.current?.focus();
      codigoRef.current?.select();
      setCopiado("manual");
    }
  }

  const computador = useComputador(); // D04: onde fica o "Copiar código Pix" (mais abaixo)
  const revelado = useRevelado(!sessao.carregando && !inicial.carregando && lida && !politica.carregando);
  const mostrarSimular = process.env.NEXT_PUBLIC_PAGAMENTO_SIMULADO === "true" && simuladoDisponivel;

  if ((inicial.erro || inicial.acordando) && !reserva) return <EstadoDaConsulta consulta={inicial}>{() => null}</EstadoDaConsulta>;

  const { nomes, duracaoMin } = reserva ? servicosDaReserva(reserva) : { nomes: "", duracaoMin: undefined };
  const servicoId = reserva?.servicos?.[0]?.id ?? reserva?.servico?.id;
  const voltarAoHorario = servicoId ? `/agendar?servicoId=${servicoId}` : "/agendar";
  const linkDoEduardo = contato.numero ? linkDoWhatsapp(contato.numero) : undefined;
  const ehCartao = cobranca?.metodo === "CARTAO_CREDITO";
  const urlCartao = enderecoSeguro(cobranca?.cartao?.urlCheckout) ? cobranca?.cartao?.urlCheckout : undefined;
  const titulo = !lida
    ? "Pagamento"
    : cobranca
      ? `${ehCartao ? "Pagar com cartão" : "Pagar com Pix"}${reserva ? ` · ${tituloDoHorario(reserva.inicio)}` : ""}`
      : "Pague para garantir seu horário";
  const valor = cobranca ? formatarCentavos(cobranca.valorCentavos) : undefined;

  // D04: no computador o botão "Copiar código Pix" fica na coluna do QR, junto do código; no celular ele é a barra fixa (cartão lateral).
  // Só um dos dois existe por vez (um único botão na árvore).
  const copiarNaColuna = computador && !ehCartao && Boolean(cobranca?.pix?.copiaECola) && !expirada;
  const acaoDoCartao =
    cobranca && !expirada ? (
      ehCartao ? (
        urlCartao && (
          <a className="botao botao-principal" href={urlCartao}>
            Pagar com cartão
          </a>
        )
      ) : (
        cobranca.pix?.copiaECola && (
          <Botao variante="principal" onClick={() => void copiar()}>
            Copiar código Pix
          </Botao>
        )
      )
    ) : undefined;

  return (
    <div className="agendar-grade">
      <div className="agendar-principal" data-pronto={revelado}>
        <AvisoDeEspera revelado={revelado} />
        <BarraDoApp
          titulo={cobranca ? (ehCartao ? "Pagar com cartão" : "Pagar com Pix") : "Pagamento"}
          contexto={cobranca && reserva ? tituloDoHorario(reserva.inicio) : undefined}
        />
        <IndicadorDePassos passoAtual={2} />
        <h1>{titulo}</h1>

        <div className="pix-tela" data-esmaecido={expirada || undefined} inert={expirada || undefined}>
          {reserva?.expiraEm && !expirada && lida && cobranca && (
            <div className="pix-tempo">
              <Cronometro
                expiraEm={reserva.expiraEm}
                aoZerar={() => void atualizarStatus()}
                prorrogacao={foraDaJanela ? null : reserva.prorrogacao}
                acrescentando={prorrogacaoEnvio.enviando}
                aoAcrescentar={() => void acrescentar()}
                esgotada={esgotada}
              />
              {prorrogado !== undefined && (
                <p role="status" tabIndex={-1} ref={prorrogadoRef} className="nota">
                  Pronto, mais {descreverTempo(prorrogado)} no contador.
                </p>
              )}
              {prorrogacaoEnvio.erro &&
                prorrogacaoEnvio.erro.code !== "PRORROGACAO_FORA_DA_JANELA" &&
                prorrogacaoEnvio.erro.code !== "RESERVA_EXPIRADA" &&
                // o 11º pedido já aparece na caixa do último minuto ("Você já pediu mais tempo 10 vezes")
                prorrogacaoEnvio.erro.code !== "PRORROGACAO_ESGOTADA" && (
                  <AvisoDeErro erro={prorrogacaoEnvio.erro} focar={false} />
                )}
            </div>
          )}
          {expirada && cobranca && (
            <div className="pix-tempo">
              <p className="rotulo-secao">Tempo esgotado</p>
              <p className="tipo-contador">00:00</p>
            </div>
          )}

          {cobranca?.pix?.copiaECola && (
            <>
              <div className="pix-qr">
                <QrPix copiaECola={cobranca.pix.copiaECola} qrCodeBase64={cobranca.pix.qrCodeBase64} />
              </div>
              <div className="pix-detalhes">
                <p className="pix-recebedor">
                  <span className="pix-linha">
                    Recebedor <strong>Barbearia Altas Horas</strong>
                  </span>
                  <span className="pix-separador"> · </span>
                  <span className="pix-linha">
                    Valor <strong>{valor}</strong>
                  </span>
                </p>
                <div className="campo">
                  <label htmlFor="pix">Pix copia e cola</label>
                  <input
                    ref={codigoRef}
                    id="pix"
                    readOnly
                    value={cobranca.pix.copiaECola}
                    className="copiar-texto"
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <span role="status" className="copiar-aviso">
                    {copiado === "sim"
                      ? "Copiado"
                      : copiado === "manual"
                        ? "Não deu para copiar sozinho. O código está selecionado: copie à mão."
                        : ""}
                  </span>
                </div>
                {copiarNaColuna && (
                  <Botao variante="principal" onClick={() => void copiar()}>
                    Copiar código Pix
                  </Botao>
                )}
                <p className="nota">
                  Abra o app do banco, escolha Pix copia e cola e cole o código. Confirmamos sozinhos assim que o Pix
                  cair.
                </p>
                {mostrarSimular && !expirada && (
                  <Botao onClick={simular}>
                    <Icone nome="visto" /> Simular pagamento
                  </Botao>
                )}
              </div>
            </>
          )}

          {ehCartao && (
            <div className="pix-detalhes">
              <p>
                Você paga o cartão na página do provedor, na mesma aba, e volta aqui. O horário fica guardado pelo mesmo
                prazo do Pix.
              </p>
              <p className="nota">{TEXTOS.esperandoPagamento}</p>
              {!urlCartao && <Aviso tipo="erro">O endereço do pagamento com cartão não chegou. Peça de novo abaixo.</Aviso>}
            </div>
          )}

          {lida && !cobranca && !expirada && reserva && (
            <>
              <p className="destaque">
                O horário já está separado para você. Ele só fica confirmado depois que o pagamento for aprovado.
              </p>
              {status === "AGUARDANDO_PAGAMENTO" && (
                <form onSubmit={pagar} noValidate aria-label="Pagar" className="dados-form">
                  <div className="caixa">
                    <input
                      ref={aceiteRef}
                      id="aceite"
                      type="checkbox"
                      checked={aceite}
                      onChange={(e) => setAceite(e.target.checked)}
                    />
                    <label htmlFor="aceite">Li e aceito a política de agendamento</label>
                  </div>
                  {politica.dados && <p className="nota dados-politica">{politica.dados.texto}</p>}
                  <CampoCpf
                    id="cpf"
                    rotulo={`CPF (o banco pede para o ${metodo === "PIX" ? "Pix" : "pagamento"})`}
                    ajuda="Pedimos o CPF só para gerar a cobrança. Não guardamos o número."
                    valor={cpf}
                    aoMudar={setCpf}
                    erro={erroCpf}
                  />
                  <fieldset className="metodos">
                    <legend className="rotulo-secao">Forma de pagamento</legend>
                    <div className="metodos-opcoes">
                      <label className="botao botao-secundario chip-horario">
                        <input
                          type="radio"
                          name="metodo"
                          value="PIX"
                          className="radio-do-chip"
                          checked={metodo === "PIX"}
                          onChange={() => trocarMetodo("PIX")}
                        />
                        Pix
                      </label>
                      <label className="botao botao-secundario chip-horario">
                        <input
                          type="radio"
                          name="metodo"
                          value="CARTAO_CREDITO"
                          className="radio-do-chip"
                          checked={metodo === "CARTAO_CREDITO"}
                          onChange={() => trocarMetodo("CARTAO_CREDITO")}
                        />
                        Cartão
                      </label>
                    </div>
                  </fieldset>
                  {erroCartao && (
                    <Aviso tipo="erro">O provedor não devolveu a página do cartão. Tente de novo ou escolha Pix.</Aviso>
                  )}
                  {envio.erro &&
                    !envio.erro.acordando &&
                    envio.erro.code !== "COBRANCA_EM_ANDAMENTO" &&
                    envio.erro.code !== "CPF_INVALIDO" && (
                      <>
                        <AvisoDeErro erro={envio.erro} />
                        {envio.erro.code === "RESERVA_EXPIRADA" && (
                          <Link href={voltarAoHorario}>Escolher horário de novo</Link>
                        )}
                      </>
                    )}
                  {envio.erro?.acordando && (
                    <Aviso tipo="aviso">
                      A agenda está acordando. Toque em {metodo === "PIX" ? "Gerar Pix" : "Pagar com cartão"} de novo em
                      instantes e digite o CPF outra vez: o pagamento não será cobrado duas vezes.
                    </Aviso>
                  )}
                  {envio.esperando && <Aviso tipo="aviso">Tente de novo em {envio.restante} s.</Aviso>}
                  <Botao type="submit" variante="principal" disabled={!aceite || envio.enviando || envio.esperando}>
                    {envio.enviando ? "Gerando…" : metodo === "PIX" ? "Gerar Pix" : "Pagar com cartão"}
                  </Botao>
                </form>
              )}
              {acompanhando && (
                <Aviso tipo="aviso">Já existe um pagamento em andamento para esta reserva. Estamos acompanhando.</Aviso>
              )}
            </>
          )}
        </div>

        {expirada && (
          <section ref={esgotadoRef} tabIndex={-1} aria-labelledby="t-esgotado" className="pix-esgotado">
            <Icone nome="relogio" tamanho="grande" />
            <h2 id="t-esgotado">O tempo para pagar acabou</h2>
            <p>Este Pix não vale mais e o horário foi liberado. Se ainda estiver livre, é só escolher de novo.</p>
            <div className="acoes">
              <LinkBotao href={voltarAoHorario} variante="principal">
                Escolher horário de novo
              </LinkBotao>
              {linkDoEduardo && (
                <a
                  href={linkDoEduardo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="botao botao-secundario"
                  aria-label="Falar com o Eduardo (abre o WhatsApp)"
                >
                  Falar com o Eduardo
                </a>
              )}
            </div>
          </section>
        )}
      </div>

      <SeuAgendamento
        pronto={revelado}
        barra={cobranca?.pix?.copiaECola ? "pix" : "acao"}
        servicos={nomes}
        duracaoMin={duracaoMin}
        com={reserva?.barbeiro?.nomeExibicao}
        inicio={reserva?.inicio}
        total={reserva ? totalSemCentavos(reserva) : undefined}
        acao={copiarNaColuna ? undefined : acaoDoCartao}
        nota={cobranca ? "Confirmamos sozinhos assim que o pagamento cair." : undefined}
      />
    </div>
  );
}
