"use client";
// Passo 2 do agendamento (Fatia 25C-2, D-25C-1; telas C05 e D03): dados e pagamento num passo só. Nome, e-mail, WhatsApp, CPF,
// aceite da política e Pix ou cartão ficam juntos; um clique em "Gerar Pix" (ou "Pagar com cartão") faz a reserva e a cobrança.
// Sem CEP (D-25C-2). O CPF só vive no estado desta tela: vai à API e o campo esvazia, com sucesso ou erro (Fatia 26).
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, chamar } from "@/api/cliente";
import { guardarCobranca } from "@/api/cobranca-da-aba";
import { ErroApi } from "@/api/erro";
import {
  diaNoFuso,
  formatarDataCurta,
  formatarDataLonga,
  formatarDiaDaSemana,
  formatarHora,
  formatarPreco,
} from "@/api/formato";
import { useConsulta, useEnvio } from "@/api/hooks";
import { servicosDaUrl } from "@/api/lista-de-servicos";
import { MENSAGENS, mensagemDoErro } from "@/api/mensagens";
import { enderecoSeguro, irParaForaDoSite } from "@/api/navegar";
import type { components } from "@/api/schema";
import { cpfValido, emailPlausivel, whatsappPlausivel } from "@/api/validacao";
import { Aviso, AvisoDeErro } from "@/componentes/Aviso";
import { Botao, LinkBotao } from "@/componentes/Botao";
import { Campo } from "@/componentes/Campo";
import { CampoCpf } from "@/componentes/CampoCpf";
import { BarraDoApp } from "@/componentes/BarraDoApp";
import { IndicadorDePassos } from "@/componentes/IndicadorDePassos";
import { linkDoWhatsapp } from "@/componentes/ContatoWhatsapp";
import { buscarServicos } from "@/componentes/ListaDeServicos";
import { AvisoDeEspera, EsperaDoAgendar, useRevelado } from "@/componentes/EsperaDoAgendar";
import { SeuAgendamento, totalSemCentavos } from "@/componentes/SeuAgendamento";
import { useSessao } from "@/componentes/Sessao";
import { TEXTOS } from "@/conteudo/textos";

type Metodo = components["schemas"]["MetodoPagamento"];
const CAMPOS = ["nome", "email", "whatsapp", "cpf"] as const;

/** D222: a partir de quantos dias à frente a pessoa confirma a data antes de reservar. */
const DIAS_SEM_CONFIRMAR = 30;

/** "daqui a 6 meses" (de 60 dias em diante) ou "daqui a 45 dias". */
const daquiA = (dias: number) => (dias >= 60 ? `daqui a ${Math.floor(dias / 30)} meses` : `daqui a ${dias} dias`);

/** Erro que NÃO é definitivo: repetir com a MESMA chave de idempotência. */
const repetivel = (e: ErroApi) => e.acordando || e.status === 429 || e.status === 502 || e.status === 503;

export function ReservaDados() {
  const roteador = useRouter();
  const busca = useSearchParams();
  const caminho = usePathname();
  const sessao = useSessao();
  const servicoId = busca.get("servicoId") ?? "";
  const barbeiroId = busca.get("barbeiroId") ?? "";
  const inicio = busca.get("inicio") ?? "";

  const [pediuWhatsapp, setPediuWhatsapp] = useState(false);
  const [confirmouData, setConfirmouData] = useState(false);
  const [valores, setValores] = useState({ nome: "", email: "", whatsapp: "" });
  const [cpf, setCpf] = useState("");
  const [aceite, setAceite] = useState(false);
  const [metodo, setMetodo] = useState<Metodo>("PIX");
  const [expirou, setExpirou] = useState(false);
  const [erroCartao, setErroCartao] = useState(false);
  /** A reserva já foi criada e só a cobrança falhou: o aviso muda (nada de "confira em Meus agendamentos"). */
  const [reservaFeita, setReservaFeita] = useState(false);
  const envio = useEnvio();
  /** A mesma reserva é reaproveitada se a cobrança falhar (D-25C-1): nada é criado duas vezes. */
  const reservaRef = useRef<string | null>(null);
  const chaveRef = useRef<string | null>(null);

  const politica = useConsulta(() => chamar(api().GET("/politica-pagamento")), []);
  const servicos = useConsulta(buscarServicos, [], Boolean(servicoId));
  const barbeiros = useConsulta(() => chamar(api().GET("/barbeiros")), [], Boolean(barbeiroId));
  // com conta, o WhatsApp vem do perfil (o nome e o e-mail vêm da sessão); falhar aqui não impede de reservar
  const perfil = useConsulta(() => chamar(api().GET("/me")), [], sessao.autenticado);

  const camposComErro: Record<string, string> = {};
  if (envio.erro?.code === "VALIDACAO_INVALIDA") for (const e of envio.erro.erros) camposComErro[e.field] = e.message;
  if (envio.erro?.code === "CPF_INVALIDO") camposComErro.cpf = MENSAGENS.CPF_INVALIDO;

  useEffect(() => {
    if (Object.keys(camposComErro).length === 0) return;
    const primeiro = CAMPOS.find((c) => camposComErro[c]);
    if (primeiro) document.getElementById(primeiro)?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [envio.erro]);

  const revelado = useRevelado(
    !sessao.carregando &&
      !politica.carregando &&
      !servicos.carregando &&
      !barbeiros.carregando &&
      !(sessao.autenticado && perfil.carregando),
  );
  if (sessao.carregando) return <EsperaDoAgendar />;
  if (!servicoId || !barbeiroId || !inicio) {
    return (
      <>
        <IndicadorDePassos passoAtual={1} />
        <h1>Confirmar horário</h1>
        <p>Escolha o serviço e o horário primeiro.</p>
        <LinkBotao href="/agendar">Escolher horário</LinkBotao>
      </>
    );
  }

  // 25E: com dois ou três serviços a URL traz `servicoIds`; nome, duração e preço são a soma
  // Lista da URL torta (o primeiro não é o servicoId, ou há id fora do catálogo): nada é descartado em silêncio, o pagamento
  // fica bloqueado e a pessoa volta para escolher de novo.
  const idsDaUrl = servicosDaUrl(busca.toString());
  const idsDaReserva = idsDaUrl.length > 1 ? idsDaUrl : [servicoId];
  const escolhidos = idsDaReserva.flatMap((id) => servicos.dados?.find((s) => s.id === id) ?? []);
  const listaTorta =
    (idsDaUrl.length > 1 && idsDaUrl[0] !== servicoId) ||
    (Boolean(servicos.dados) && escolhidos.length !== idsDaReserva.length);
  const servico = escolhidos.length
    ? {
        nome: escolhidos.map((s) => s.nome).join(" + "),
        duracaoMin: escolhidos.reduce((n, s) => n + s.duracaoMin, 0),
        precoCentavos: escolhidos.reduce((n, s) => n + s.precoCentavos, 0),
        precoFormatado: escolhidos.length === 1 ? escolhidos[0].precoFormatado : undefined,
      }
    : undefined;
  const barbeiro = barbeiros.dados?.find((b) => b.id === barbeiroId);
  const voltarParaEscolha = (extra: Record<string, string> = {}) =>
    `/agendar?${new URLSearchParams({
      servicoId,
      ...(idsDaReserva.length > 1 ? { servicoIds: idsDaReserva.join(",") } : {}),
      barbeiroId,
      data: inicio.slice(0, 10),
      ...extra,
    }).toString()}`;
  const primeiroNome = barbeiro?.nomeExibicao.split(" ")[0];
  // D222: horário a mais de 30 dias: aviso e caixinha obrigatória antes de pagar (só aqui, não no modo WhatsApp)
  const diasAteLa = Math.round(
    (Date.parse(diaNoFuso(new Date(inicio))) - Date.parse(diaNoFuso(new Date()))) / 86_400_000,
  );
  const dataDistante = diasAteLa > DIAS_SEM_CONFIRMAR;
  const entrou = sessao.autenticado;
  const nome = entrou ? (sessao.usuario?.nome ?? "") : valores.nome;
  const email = entrou ? (sessao.usuario?.email ?? "") : valores.email;
  const whatsapp = entrou ? (perfil.dados?.whatsapp ?? "") : valores.whatsapp;
  const mensagemWhatsapp =
    barbeiro && servico && primeiroNome
      ? TEXTOS.pedidoWhatsappMensagem({
          primeiroNome,
          nomeCliente: entrou ? "" : valores.nome,
          servico: servico.nome,
          preco: formatarPreco(servico),
          duracaoMin: servico.duracaoMin,
          dia: formatarDiaDaSemana(inicio),
          data: formatarDataCurta(inicio),
          hora: formatarHora(inicio),
        })
      : undefined;
  const hrefWhatsapp =
    barbeiro?.whatsapp && mensagemWhatsapp ? linkDoWhatsapp(barbeiro.whatsapp, mensagemWhatsapp) : undefined;

  const blocoWhatsapp = hrefWhatsapp && primeiroNome && (
    <div className="reserva-whatsapp">
      <p className="reserva-whatsapp-ou">ou</p>
      <h3 className="reserva-whatsapp-rotulo">{TEXTOS.pedidoWhatsappRotulo}</h3>
      <p>{TEXTOS.pedidoWhatsappAviso(primeiroNome)}</p>
      <a
        href={hrefWhatsapp}
        target="_blank"
        rel="noopener noreferrer"
        className="botao botao-secundario"
        aria-label={`${TEXTOS.pedidoWhatsappBotao} (abre o WhatsApp)`}
        onClick={() => setPediuWhatsapp(true)}
      >
        {TEXTOS.pedidoWhatsappBotao}
      </a>
      {pediuWhatsapp && (
        <p role="status">
          {TEXTOS.pedidoWhatsappNota(primeiroNome)}{" "}
          <Link href={voltarParaEscolha({ inicio })}>{TEXTOS.pedidoWhatsappOutroHorario}</Link>
        </p>
      )}
    </div>
  );

  /** Outro método é outro pedido: a chave de idempotência da tentativa anterior não vale. */
  function trocarMetodo(novo: Metodo) {
    chaveRef.current = null;
    setMetodo(novo);
  }

  /** Mudou nome, e-mail ou WhatsApp: é outra reserva (a anterior, sem cobrança, só vence sozinha) e outra chave. */
  function mudarValor(campo: "nome" | "email" | "whatsapp", valor: string) {
    if (reservaRef.current || chaveRef.current) {
      reservaRef.current = null;
      chaveRef.current = null;
      setReservaFeita(false);
    }
    setValores((v) => ({ ...v, [campo]: valor }));
  }

  async function reservar(): Promise<string> {
    const corpoCliente =
      idsDaReserva.length > 1
        ? { servicoIds: idsDaReserva, barbeiroId, inicio }
        : { servicoId: idsDaReserva[0], barbeiroId, inicio };
    const chamarApi = () =>
      sessao.autenticado
        ? chamar(api().POST("/agendamentos", { body: corpoCliente }))
        : chamar(
            api().POST("/agendamentos/guest", {
              body: { ...corpoCliente, nome: valores.nome, email: valores.email, whatsapp: valores.whatsapp },
            }),
          );
    let reserva;
    try {
      reserva = await chamarApi();
    } catch (e) {
      // 409 CONFLITO_CONCORRENTE: repete a MESMA requisição uma única vez (E13).
      if (e instanceof ErroApi && e.code === "CONFLITO_CONCORRENTE") reserva = await chamarApi();
      else throw e;
    }
    return reserva.id;
  }

  async function aoEnviar(e: React.FormEvent) {
    e.preventDefault();
    if (motivoDoBotao || !politica.dados) return;
    const cpfEnviado = cpf;
    const versaoPolitica = politica.dados.versao;
    setErroCartao(false);
    await envio.executar(async () => {
      try {
        const reservaId = (reservaRef.current ??= await reservar());
        setReservaFeita(true);
        chaveRef.current ??= crypto.randomUUID();
        const cobranca = await chamar(
          api().POST("/pagamentos/cobrancas", {
            params: { header: { "X-Idempotency-Key": chaveRef.current } },
            body: { reservaId, metodo, cpf: cpfEnviado, aceitePolitica: true, versaoPolitica },
          }),
        );
        chaveRef.current = null;
        setCpf("");
        // guardada antes de olhar a URL: a cobrança existe, e a tela do pagamento a retoma (sem prender em COBRANCA_EM_ANDAMENTO)
        guardarCobranca(reservaId, cobranca);
        if (metodo === "CARTAO_CREDITO") {
          // A51: o cartão é pago na página do provedor, na mesma aba. A volta é por /agendar/pagamento/[id].
          const url = cobranca.cartao?.urlCheckout;
          if (!enderecoSeguro(url)) {
            setErroCartao(true);
            return;
          }
          irParaForaDoSite(url);
          return;
        }
        roteador.push(`/agendar/pagamento/${reservaId}`);
      } catch (erro) {
        setCpf(""); // o CPF não fica na tela depois do envio, nem quando dá erro (Fatia 26)
        if (erro instanceof ErroApi) {
          if (erro.code === "HORARIO_INDISPONIVEL") {
            roteador.replace(voltarParaEscolha({ ocupado: inicio }));
            return;
          }
          if (erro.code === "COBRANCA_EM_ANDAMENTO" && reservaRef.current) {
            roteador.push(`/agendar/pagamento/${reservaRef.current}`); // já há cobrança: a tela do pagamento acompanha
            return;
          }
          if (erro.code === "RESERVA_EXPIRADA") {
            reservaRef.current = null;
            chaveRef.current = null;
            setReservaFeita(false);
            setExpirou(true);
            return;
          }
          if (!repetivel(erro)) chaveRef.current = null;
        }
        throw erro;
      }
    });
  }

  const erro = envio.erro;
  const bloqueado = envio.enviando || envio.esperando;
  const dadosOk =
    entrou || (valores.nome.trim().length >= 2 && emailPlausivel(valores.email) && whatsappPlausivel(valores.whatsapp));
  const motivoDoBotao = listaTorta
    ? TEXTOS.servicoIndisponivel
    : !dadosOk
      ? "Preencha nome, e-mail e WhatsApp para continuar."
      : !cpfValido(cpf)
        ? "Confira o CPF: são 11 números."
        : !aceite
          ? "Marque que leu e aceita a política de agendamento."
          : dataDistante && !confirmouData
            ? TEXTOS.reservarFaltaConfirmar
            : !politica.dados
              ? "Carregando a política…"
              : undefined;
  const rotuloDoBotao = envio.enviando ? "Gerando…" : metodo === "PIX" ? "Gerar Pix" : "Pagar com cartão";
  const prazo = TEXTOS.prazoDoPixPadraoMin;

  return (
    <div className="agendar-grade">
      <div className="agendar-principal" data-pronto={revelado}>
        <AvisoDeEspera revelado={revelado} />
        <BarraDoApp titulo="Agendar" contexto={entrou ? undefined : "Sem cadastro"} />
        <IndicadorDePassos passoAtual={2} />
        <h1 className="titulo-em-rotulo">Seus dados</h1>
        <p className="nota">
          Usados só para o seu agendamento. <Link href={voltarParaEscolha({ inicio })}>Alterar horário</Link>
        </p>

        {!entrou && (
          <p className="nota">
            Já tem conta?{" "}
            <Link href={`/entrar?voltar=${encodeURIComponent(`${caminho}?${busca.toString()}`)}`}>Entrar</Link>
          </p>
        )}

        {listaTorta && (
          <Aviso tipo="erro" focar>
            {TEXTOS.servicoIndisponivel} <Link href="/agendar">Escolher horário</Link>
          </Aviso>
        )}
        {expirou && (
          <Aviso tipo="aviso" focar>
            {TEXTOS.tempoAcabou} <Link href={voltarParaEscolha()}>Escolher horário de novo</Link>
          </Aviso>
        )}
        {erro && !erro.acordando && !expirou && <ErroDaReserva erro={erro} voltar={voltarParaEscolha()} />}
        {erro?.acordando && reservaFeita && (
          <Aviso tipo="aviso" focar>
            A agenda está acordando. Toque em {metodo === "PIX" ? "Gerar Pix" : "Pagar com cartão"} de novo em instantes
            e digite o CPF outra vez: a reserva é a mesma e o pagamento não será cobrado duas vezes.
          </Aviso>
        )}
        {erro?.acordando && !reservaFeita && (
          <Aviso tipo="erro" focar>
            {entrou ? (
              <>
                {TEXTOS.redeCaiuNaReserva.split("Meus agendamentos")[0]}
                <Link href="/meus-agendamentos">Meus agendamentos</Link>
                {TEXTOS.redeCaiuNaReserva.split("Meus agendamentos")[1]}
              </>
            ) : (
              // o visitante não tem Meus agendamentos: confere pelo código que recebeu
              `${TEXTOS.redeCaiuNaReserva.split(" Confira")[0]} Confira antes de tentar de novo.`
            )}
          </Aviso>
        )}
        {erroCartao && (
          <Aviso tipo="erro">O provedor não devolveu a página do cartão. Tente de novo ou escolha Pix.</Aviso>
        )}
        {erro && Object.keys(camposComErro).length > 0 && (
          <Aviso tipo="erro">{mensagemDoErro({ code: "VALIDACAO_INVALIDA", status: 400 })}</Aviso>
        )}
        {envio.esperando && <Aviso tipo="aviso">Tente de novo em {envio.restante} s.</Aviso>}

        <form id="form-dados" onSubmit={aoEnviar} noValidate aria-label="Dados e pagamento" className="dados-form">
          <div className="dados-campos">
            <Campo
              id="nome"
              rotulo="Nome"
              autoComplete="name"
              value={nome}
              readOnly={entrou}
              onChange={(e) => mudarValor("nome", e.target.value)}
              erro={camposComErro.nome}
            />
            <Campo
              id="email"
              rotulo="E-mail"
              type="email"
              autoComplete="email"
              value={email}
              readOnly={entrou}
              onChange={(e) => mudarValor("email", e.target.value)}
              erro={camposComErro.email}
            />
            <Campo
              id="whatsapp"
              rotulo="WhatsApp"
              type="tel"
              autoComplete="tel"
              value={whatsapp}
              readOnly={entrou}
              onChange={(e) => mudarValor("whatsapp", e.target.value)}
              erro={camposComErro.whatsapp}
            />
            <CampoCpf
              id="cpf"
              rotulo={`CPF (o banco pede para o ${metodo === "PIX" ? "Pix" : "pagamento"})`}
              ajuda="Pedimos o CPF só para gerar a cobrança. Não guardamos o número."
              valor={cpf}
              aoMudar={setCpf}
              erro={camposComErro.cpf}
            />
          </div>

          {dataDistante && (
            <div className="aviso-data-distante">
              <Aviso tipo="aviso">
                {TEXTOS.confiraAData}{" "}
                <strong>
                  {formatarDiaDaSemana(inicio)}, {formatarDataLonga(inicio)}
                </strong>{" "}
                ({daquiA(diasAteLa)}). {TEXTOS.dataDistanteSemCancelamento}
              </Aviso>
              <div className="caixa">
                <input
                  id="confirmo-a-data"
                  type="checkbox"
                  checked={confirmouData}
                  onChange={(e) => setConfirmouData(e.target.checked)}
                />
                <label htmlFor="confirmo-a-data">{TEXTOS.confirmoAData}</label>
              </div>
            </div>
          )}

          <div className="caixa">
            <input id="aceite" type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
            <label htmlFor="aceite">
              Li e aceito a{" "}
              <Link href="/privacidade" target="_blank" rel="noopener noreferrer">
                política de agendamento
              </Link>
            </label>
          </div>
          {politica.dados && <p className="nota dados-politica">{politica.dados.texto}</p>}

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
          <p className="nota dados-prazo">
            {metodo === "PIX" ? (
              <>
                Ao gerar o Pix, o horário fica guardado por <strong>{prazo} minutos</strong>.
              </>
            ) : (
              <>
                Você paga o cartão na página do provedor e volta aqui. O horário fica guardado por{" "}
                <strong>{prazo} minutos</strong>, o mesmo prazo do Pix.
              </>
            )}
          </p>
          <p id="gerar-ajuda" className="nota dados-ajuda" aria-live="polite">
            {motivoDoBotao}
          </p>
        </form>

        {blocoWhatsapp}
      </div>

      <SeuAgendamento
        pronto={revelado}
        barra="total"
        servicos={servico?.nome}
        duracaoMin={servico?.duracaoMin}
        com={barbeiro?.nomeExibicao}
        inicio={inicio}
        total={servico ? totalSemCentavos(servico) : undefined}
        acao={
          <Botao
            type="submit"
            form="form-dados"
            variante="principal"
            disabled={bloqueado || Boolean(motivoDoBotao)}
            aria-describedby={motivoDoBotao ? "gerar-ajuda" : undefined}
          >
            {rotuloDoBotao}
          </Botao>
        }
        nota={dataDistante ? undefined : TEXTOS.pagamentoAntecipado}
      />
    </div>
  );
}

function ErroDaReserva({ erro, voltar }: { erro: ErroApi; voltar: string }) {
  if (erro.code === "VALIDACAO_INVALIDA" || erro.code === "CPF_INVALIDO") return null;
  if (erro.status === 401 || erro.code === "NAO_AUTENTICADO")
    return (
      <Aviso tipo="erro" focar>
        {mensagemDoErro({ code: "NAO_AUTENTICADO", status: 401 })} <Link href="/entrar">Entrar</Link>
      </Aviso>
    );
  if (erro.status === 403)
    return (
      <Aviso tipo="erro" focar>
        Contas da equipe não fazem reservas como cliente. Use uma conta de cliente ou reserve sem conta.
      </Aviso>
    );
  const volta = ["FORA_DO_EXPEDIENTE", "ANTECEDENCIA_INSUFICIENTE", "FORA_DO_HORIZONTE", "SERVICO_INATIVO"].includes(
    erro.code,
  );
  return (
    <>
      <AvisoDeErro erro={erro} />
      {volta && <Link href={voltar}>Escolher outro horário</Link>}
    </>
  );
}
