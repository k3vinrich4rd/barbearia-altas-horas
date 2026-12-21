"use client";
// Reserva manual (A62, 6D): trava no painel um horário combinado por WhatsApp. Nasce confirmada e sem cobrança.
// Sem e-mail nem CPF do cliente (LGPD, R30). O WhatsApp é opcional (1.15.0, `whatsappCliente`) e some junto com o nome.
// Fatia 25D-2 (D-25D-10; telas E04, E13, F04 e F07): até 3 serviços em cartões com caixa de marcar (só os que somam, 1 hora
// cada), o cartão do dia e hora com "Trocar" e o rodapé com a faixa somada e as horas.
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { api, chamar } from "@/api/cliente";
import type { ErroApi } from "@/api/erro";
import { diaNoFuso } from "@/api/formato";
import { instanteNoFuso, mascararWhatsapp, soNumeros, whatsappComFormatoValido } from "@/api/formato-painel";
import { useConsulta, useEnvio, type Consulta } from "@/api/hooks";
import { mensagemDoErro } from "@/api/mensagens";
import { motivoDoGrupo } from "@/api/regras-de-servico";
import { AvisoDeErro } from "@/componentes/Aviso";
import { Botao } from "@/componentes/Botao";
import { CabecalhoDaTela } from "@/componentes/CabecalhoDaTela";
import { Campo } from "@/componentes/Campo";
import { AreaDeTexto, Selecao } from "@/componentes/CamposDoPainel";
import { EstadoDaConsulta } from "@/componentes/EstadoDaConsulta";
import { useSessao } from "@/componentes/Sessao";
import { buscarServicos } from "@/componentes/ListaDeServicos";
import { SeletorDeDiaEHora } from "./SeletorDeDiaEHora";
import { diaEHora, diaEHoraComMes, nomeNoResumo, duracaoDoCartao, faixaEHoras, primeiroNome } from "./formatos-25d";

/** Até 4 serviços numa reserva, de 1 hora cada (D-25D-10, D245); no máximo um corte. */
const MAXIMO_DE_SERVICOS = 4;

type Campos = "servicoId" | "barbeiroId" | "data" | "hora" | "nomeCliente" | "observacao" | "whatsappCliente";

/** Em qual campo cada erro da API aparece; o texto é do catálogo, com ajustes para a reserva manual. */
function erroDoCampo(erro: ErroApi): { campo: Campos; texto: string } | null {
  switch (erro.code) {
    case "HORARIO_INDISPONIVEL":
      return { campo: "hora", texto: "Este horário já está ocupado para esse barbeiro. Escolha outro." };
    case "FORA_DO_EXPEDIENTE":
      // a API diz a jornada do dia e, se for o caso, o passo da grade; o texto fixo é só o plano B
      return {
        campo: "hora",
        texto:
          erro.detalhe && /jornada|grade/i.test(erro.detalhe)
            ? erro.detalhe
            : "O barbeiro não atende neste horário (fora da jornada, no almoço ou de folga).",
      };
    case "ANTECEDENCIA_INSUFICIENTE":
      return { campo: "hora", texto: "Este horário já passou. Escolha um horário a partir de agora." };
    case "SERVICO_INATIVO":
    case "SERVICO_NAO_SOMA":
    case "SERVICOS_INCOMPATIVEIS":
      return { campo: "servicoId", texto: mensagemDoErro(erro) };
    default:
      return null;
  }
}

/** `lateral`: o formulário como painel ao lado da lista (PDF, F04 e F07): o título vira um h2 do painel e o apoio é o do desenho. */
export function PainelReservaManual({ lateral = false }: { lateral?: boolean } = {}) {
  const roteador = useRouter();
  const sessao = useSessao();
  const admin = !!sessao.papeis?.includes("ADMIN");
  // os serviços marcados, na ordem em que foram marcados: o primeiro é o principal
  const [marcados, setMarcados] = useState<string[]>([]);
  const [barbeiroId, setBarbeiroId] = useState("");
  const [data, setData] = useState("");
  const [hora, setHora] = useState("");
  const [nomeCliente, setNomeCliente] = useState("");
  const [observacao, setObservacao] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [somando, setSomando] = useState(false);
  const [trocando, setTrocando] = useState(true);
  const [faltando, setFaltando] = useState<Partial<Record<Campos, string>>>({});
  const envio = useEnvio();

  // "Marcar aqui" da grade do dia (Fatia 14C): chega com barbeiro, dia e hora no endereço e já marca os três.
  useEffect(() => {
    const busca = new URLSearchParams(window.location.search);
    const dia = busca.get("data");
    const horario = busca.get("hora");
    if (busca.get("barbeiroId")) setBarbeiroId(busca.get("barbeiroId") ?? "");
    if (dia && /^\d{4}-\d{2}-\d{2}$/.test(dia)) setData(dia);
    if (horario && /^\d{2}:\d{2}$/.test(horario)) setHora(horario);
    // dia e hora que já vieram do endereço aparecem no cartão; os campos só abrem em "Trocar"
    if (dia && horario) setTrocando(false);
  }, []);

  const servicos = useConsulta(buscarServicos, []);
  // ADMIN escolhe entre os barbeiros; o BARBEIRO só enxerga o próprio (id e nome vêm de /admin/minha-jornada)
  const todos = useConsulta(() => chamar(api().GET("/barbeiros")), [], admin);
  const minha = useConsulta(() => chamar(api().GET("/admin/minha-jornada")), [], !admin);
  const barbeiros = admin
    ? (todos.dados ?? []).map((b) => ({ id: b.id, nome: b.nomeExibicao }))
    : minha.dados
      ? [{ id: minha.dados.barbeiroId, nome: minha.dados.nomeExibicao }]
      : [];
  // PDF (E04, F04): o profissional já vem escolhido; o primeiro da lista é o padrão
  const barbeiroEscolhido = barbeiroId || barbeiros[0]?.id || "";
  const nomeDoBarbeiro = barbeiros.find((b) => b.id === barbeiroEscolhido)?.nome;
  const hoje = diaNoFuso(new Date());
  const catalogo = servicos.dados ?? [];
  const escolhidos = marcados.flatMap((id) => catalogo.filter((s) => s.id === id));
  const principal = escolhidos[0];
  const principalSoma = !principal || principal.somaComOutro !== false;
  const duracaoTotal = escolhidos.reduce((soma, s) => soma + s.duracaoMin, 0);
  const horario = data && hora && escolhidos.length > 0 ? faixaEHoras(data, hora, duracaoTotal) : null;

  // sem nada marcado, todos aparecem; com o principal marcado, só os marcados, e os que somam em "+ Adicionar outro serviço"
  const visiveis = !principal
    ? catalogo
    : catalogo.filter((s) => marcados.includes(s.id) || (somando && principalSoma && s.somaComOutro !== false));

  function alternar(id: string, ligado: boolean) {
    setMarcados((atual) => (ligado ? [...atual.filter((x) => x !== id), id] : atual.filter((x) => x !== id)));
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const erros: Partial<Record<Campos, string>> = {};
    if (!principal) erros.servicoId = "Escolha o serviço.";
    if (!barbeiroEscolhido) erros.barbeiroId = "Escolha o barbeiro.";
    if (!data) erros.data = "Informe o dia.";
    else if (data < hoje) erros.data = "Este dia já passou.";
    if (!hora) erros.hora = "Informe o horário.";
    const numerosDoWhatsapp = soNumeros(whatsapp);
    if (numerosDoWhatsapp && !whatsappComFormatoValido(numerosDoWhatsapp))
      erros.whatsappCliente = "Digite o DDD e o número (de 10 a 13 números).";
    setFaltando(erros);
    if (Object.keys(erros).length > 0) {
      if (erros.data || erros.hora) setTrocando(true);
      return;
    }
    const criada = await envio.executar(() =>
      chamar(
        api().POST("/admin/agendamentos", {
          body: {
            // um serviço só segue pedindo `servicoId` (como na 25E); dois ou três pedem `servicoIds`
            ...(escolhidos.length === 1
              ? { servicoId: escolhidos[0].id }
              : { servicoIds: escolhidos.map((s) => s.id) }),
            barbeiroId: barbeiroEscolhido,
            inicio: instanteNoFuso(data, hora),
            ...(nomeCliente.trim() ? { nomeCliente: nomeCliente.trim() } : {}),
            ...(numerosDoWhatsapp ? { whatsappCliente: numerosDoWhatsapp } : {}),
            ...(observacao.trim() ? { observacao: observacao.trim() } : {}),
          },
        }),
      ),
    );
    // a agenda do dia da reserva abre e se recarrega sozinha
    if (criada) roteador.push(`/painel?data=${data}`);
  }

  const erroApi = envio.erro;
  const doCampo = erroApi ? erroDoCampo(erroApi) : null;
  const campoDoErro = doCampo?.campo;
  useEffect(() => {
    if (campoDoErro === "data" || campoDoErro === "hora") setTrocando(true); // o erro do servidor não pode ficar escondido
  }, [campoDoErro]);
  const texto = (campo: Campos) =>
    faltando[campo] ??
    (doCampo?.campo === campo ? doCampo.texto : undefined) ??
    (erroApi?.code === "VALIDACAO_INVALIDA"
      ? erroApi.doCampo(campo === "nomeCliente" || campo === "observacao" || campo === "whatsappCliente" ? campo : "")
      : undefined);
  const erroDoServico = texto("servicoId");
  const titulo = admin ? "Fechar horário" : "Agendar cliente";

  return (
    <>
      {lateral ? (
        <>
          <h2 id="reserva-lateral-titulo">{admin ? "Fechar horário combinado no WhatsApp" : "Agendar um cliente"}</h2>
          {admin && <p className="tela-apoio">A reserva já nasce confirmada e sem cobrança.</p>}
        </>
      ) : (
        <>
          <CabecalhoDaTela titulo={titulo} contexto={nomeDoBarbeiro ? primeiroNome(nomeDoBarbeiro) : undefined} />
          <p className="tela-apoio">
            {admin
              ? "Para quem combinou pelo WhatsApp. A reserva já nasce confirmada e sem cobrança."
              : "Para os seus clientes, como o Eduardo faz: dá para somar serviços."}
          </p>
        </>
      )}
      <EstadoDaConsulta consulta={(admin ? todos : minha) as Consulta<unknown>}>
        {() => (
          <form onSubmit={enviar} noValidate aria-label={titulo} className="reserva-formulario">
            {erroApi && !doCampo && erroApi.code !== "VALIDACAO_INVALIDA" && (
              <AvisoDeErro
                erro={erroApi}
                final="A agenda não respondeu desta vez. Confira a agenda antes de tentar de novo: a reserva pode ter sido criada."
              />
            )}
            <Campo
              id="m-nome"
              rotulo={admin ? "Nome (opcional)" : "Nome do cliente"}
              maxLength={80}
              autoComplete="off"
              placeholder="Seu Antônio"
              value={nomeCliente}
              onChange={(e) => setNomeCliente(e.target.value)}
              erro={texto("nomeCliente")}
            />
            <fieldset
              className="reserva-servicos"
              data-recolhido={principal && !somando ? "" : undefined}
              aria-describedby={erroDoServico ? "m-servicos-erro" : undefined}
            >
              <legend className="reserva-rotulo">Serviços</legend>
              {principal && (
                <p className="reserva-servicos-resumo so-computador" data-resumo>
                  <span className="reserva-rotulo-micro">Serviços</span>
                  {escolhidos.map((s) => nomeNoResumo(s.nome)).join(" + ")} · {duracaoTotal / 60}{" "}
                  {duracaoTotal === 60 ? "hora" : "horas"}
                </p>
              )}
              {visiveis.map((s) => {
                const ligado = marcados.includes(s.id);
                const motivoGrupo = ligado || !principal ? null : motivoDoGrupo(s, escolhidos);
                const bloqueado =
                  !ligado &&
                  !!principal &&
                  (marcados.length >= MAXIMO_DE_SERVICOS ||
                    !principalSoma ||
                    s.somaComOutro === false ||
                    Boolean(motivoDoGrupo(s, escolhidos)));
                return (
                  <label key={s.id} className="servico-cartao" data-marcado={ligado ? "sim" : "nao"}>
                    <span className="servico-cartao-texto">
                      <span className="servico-cartao-nome">{s.nome}</span>
                      <span className="servico-cartao-duracao">
                        {duracaoDoCartao(s.duracaoMin, !!principal && s.id !== principal.id)}
                      </span>
                      {motivoGrupo && (
                        <span id={`m-motivo-grupo-${s.id}`} className="nota">
                          {motivoGrupo}
                        </span>
                      )}
                    </span>
                    <input
                      type="checkbox"
                      checked={ligado}
                      disabled={bloqueado}
                      aria-describedby={motivoGrupo ? `m-motivo-grupo-${s.id}` : undefined}
                      onChange={(e) => alternar(s.id, e.target.checked)}
                    />
                  </label>
                );
              })}
              {erroDoServico && (
                <p id="m-servicos-erro" className="campo-erro" role="alert">
                  <span className="aviso-prefixo">Erro: </span>
                  {erroDoServico}
                </p>
              )}
              {principal && (
                <>
                  <Botao
                    aria-expanded={somando}
                    disabled={!principalSoma || marcados.length >= MAXIMO_DE_SERVICOS}
                    aria-describedby={!principalSoma ? "m-soma-motivo" : undefined}
                    onClick={() => setSomando((v) => !v)}
                  >
                    + Adicionar outro serviço
                  </Botao>
                  {!principalSoma && (
                    <p id="m-soma-motivo" className="campo-ajuda">
                      Este serviço não soma com outro.
                    </p>
                  )}
                </>
              )}
            </fieldset>

            <div className="reserva-horario">
              <p className="reserva-horario-cartao">
                <span className="reserva-rotulo-micro so-computador">Dia e hora</span>
                <span className="so-celular">{data && hora ? diaEHora(data, hora) : "Escolha o dia e a hora"}</span>
                <span className="so-computador">
                  {data && hora ? diaEHoraComMes(data, hora, duracaoTotal || undefined) : "Escolha o dia e a hora"}
                </span>
              </p>
              <Botao aria-expanded={trocando} aria-controls="m-horario-campos" onClick={() => setTrocando((v) => !v)}>
                {data && hora ? "Trocar" : "Escolher"}
              </Botao>
            </div>
            <div id="m-horario-campos" className="reserva-horario-campos" hidden={!trocando}>
              <SeletorDeDiaEHora data={data} hora={hora} hoje={hoje} aoEscolherDia={setData} aoEscolherHora={setHora} />
              <details className="reserva-outro-dia" open={!!texto("data") || !!texto("hora")}>
                <summary>Outro dia ou horário</summary>
                <Campo
                  id="m-dia"
                  rotulo="Dia"
                  type="date"
                  min={hoje}
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                  erro={texto("data")}
                />
                <Campo
                  id="m-hora"
                  rotulo="Horário"
                  type="time"
                  value={hora}
                  onChange={(e) => setHora(e.target.value)}
                  erro={texto("hora")}
                  ajuda="Hora de início, no horário da barbearia. O horário não pode ter passado."
                />
              </details>
            </div>

            {admin && barbeiros.length > 0 && (
              <Selecao
                id="m-barbeiro"
                rotulo="Profissional"
                value={barbeiroEscolhido}
                onChange={(e) => setBarbeiroId(e.target.value)}
                erro={texto("barbeiroId")}
              >
                {barbeiros.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nome}
                  </option>
                ))}
              </Selecao>
            )}

            <AreaDeTexto
              id="m-obs"
              rotulo="Observação (opcional)"
              placeholder="Prefere tesoura"
              maxLength={200}
              contador
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              erro={texto("observacao")}
              ajuda="Não digite telefone nem documento. A observação some da agenda 90 dias depois do atendimento."
            />
            <details className="reserva-whatsapp" open={!!whatsapp || !!texto("whatsappCliente")}>
              <summary>WhatsApp do cliente (opcional)</summary>
              <Campo
                id="m-whatsapp"
                rotulo="WhatsApp (opcional)"
                inputMode="tel"
                autoComplete="off"
                value={whatsapp}
                onChange={(e) => setWhatsapp(mascararWhatsapp(e.target.value))}
                erro={texto("whatsappCliente")}
                ajuda="Só para você falar com o cliente. Sai da agenda junto com o nome."
              />
            </details>
            {!admin && <p className="tela-apoio">Até 4 serviços, 1 hora cada. Só aparecem os seus horários livres.</p>}

            <div className="reserva-rodape-fixo">
              <p className="reserva-rodape so-celular" role="status">
                {horario ? (
                  <>
                    <span className="reserva-rodape-faixa">{horario.faixa}</span>
                    <strong className="reserva-rodape-horas">{horario.horas}</strong>
                  </>
                ) : (
                  <span className="reserva-rodape-faixa">Escolha o serviço, o dia e a hora.</span>
                )}
              </p>
              <Botao type="submit" variante="principal" disabled={envio.enviando || envio.esperando}>
                {envio.esperando ? `Aguarde ${envio.restante} s` : admin ? "Fechar horário" : "Agendar"}
              </Botao>
            </div>
          </form>
        )}
      </EstadoDaConsulta>
    </>
  );
}
