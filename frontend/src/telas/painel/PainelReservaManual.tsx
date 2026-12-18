"use client";
// Reserva manual (A62, 6D): trava no painel um horário combinado por WhatsApp. Nasce confirmada e sem cobrança.
// Sem e-mail nem CPF do cliente (LGPD, R30). O WhatsApp é opcional (1.15.0, `whatsappCliente`) e some junto com o nome.
// Fatia 25D-2 (D-25D-10): até 3 serviços (só os que somam, 1 hora cada) e o rodapé com a faixa de hora somada.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { api, chamar } from "@/api/cliente";
import type { ErroApi } from "@/api/erro";
import { diaNoFuso } from "@/api/formato";
import { instanteNoFuso, mascararWhatsapp, soNumeros, whatsappComFormatoValido } from "@/api/formato-painel";
import { useConsulta, useEnvio, type Consulta } from "@/api/hooks";
import { mensagemDoErro } from "@/api/mensagens";
import { Aviso, AvisoDeErro } from "@/componentes/Aviso";
import { Botao } from "@/componentes/Botao";
import { Campo } from "@/componentes/Campo";
import { AreaDeTexto, Selecao } from "@/componentes/CamposDoPainel";
import { EstadoDaConsulta } from "@/componentes/EstadoDaConsulta";
import { useSessao } from "@/componentes/Sessao";
import { buscarServicos } from "@/componentes/ListaDeServicos";
import { rodapeDoHorario } from "./formatos-25d";

/** Até 3 serviços numa reserva, de 1 hora cada (D-25D-10). */
const MAXIMO_DE_SERVICOS = 3;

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
      return { campo: "servicoId", texto: mensagemDoErro(erro) };
    default:
      return null;
  }
}

export function PainelReservaManual() {
  const roteador = useRouter();
  const sessao = useSessao();
  const admin = !!sessao.papeis?.includes("ADMIN");
  const [servicoId, setServicoId] = useState("");
  const [barbeiroId, setBarbeiroId] = useState("");
  const [data, setData] = useState("");
  const [hora, setHora] = useState("");
  const [nomeCliente, setNomeCliente] = useState("");
  const [observacao, setObservacao] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [adicionais, setAdicionais] = useState<string[]>([]);
  const [somando, setSomando] = useState(false);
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
  const barbeiroEscolhido = barbeiroId || (!admin && barbeiros.length === 1 ? barbeiros[0].id : "");
  const hoje = diaNoFuso(new Date());
  const catalogo = servicos.dados ?? [];
  const principal = catalogo.find((s) => s.id === servicoId);
  const principalSoma = principal?.somaComOutro !== false;
  // só quem soma entra como adicional; os adicionais valem enquanto o principal soma
  const marcados = principalSoma ? adicionais.filter((id) => id !== servicoId) : [];
  const escolhidos = principal ? [principal, ...marcados.flatMap((id) => catalogo.filter((s) => s.id === id))] : [];
  const duracaoTotal = escolhidos.reduce((soma, s) => soma + s.duracaoMin, 0);
  const rodape = data && hora && escolhidos.length > 0 ? rodapeDoHorario(data, hora, duracaoTotal) : "";

  function alternar(id: string, ligado: boolean) {
    setAdicionais((atual) => (ligado ? [...atual.filter((x) => x !== id), id] : atual.filter((x) => x !== id)));
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const erros: Partial<Record<Campos, string>> = {};
    if (!servicoId) erros.servicoId = "Escolha o serviço.";
    if (!barbeiroEscolhido) erros.barbeiroId = "Escolha o barbeiro.";
    if (!data) erros.data = "Informe o dia.";
    else if (data < hoje) erros.data = "Este dia já passou.";
    if (!hora) erros.hora = "Informe o horário.";
    const numerosDoWhatsapp = soNumeros(whatsapp);
    if (numerosDoWhatsapp && !whatsappComFormatoValido(numerosDoWhatsapp))
      erros.whatsappCliente = "Digite o DDD e o número (de 10 a 13 números).";
    setFaltando(erros);
    if (Object.keys(erros).length > 0) return;
    const criada = await envio.executar(() =>
      chamar(
        api().POST("/admin/agendamentos", {
          body: {
            // um serviço só segue pedindo `servicoId` (como na 25E); dois ou três pedem `servicoIds`
            ...(marcados.length === 0 ? { servicoId } : { servicoIds: [servicoId, ...marcados] }),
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
  const texto = (campo: Campos) =>
    faltando[campo] ??
    (doCampo?.campo === campo ? doCampo.texto : undefined) ??
    (erroApi?.code === "VALIDACAO_INVALIDA"
      ? erroApi.doCampo(campo === "nomeCliente" || campo === "observacao" || campo === "whatsappCliente" ? campo : "")
      : undefined);

  return (
    <>
      <h1>{admin ? "Fechar horário do WhatsApp" : "Agendar cliente"}</h1>
      <p>
        O cliente pediu o horário pelo WhatsApp e você confirmou na conversa? Feche o horário aqui. Confira na agenda se
        ele ainda está livre. A reserva nasce confirmada, sem pagamento pelo app, e o horário sai na hora da lista de
        horários livres.
      </p>
      <EstadoDaConsulta consulta={(admin ? todos : minha) as Consulta<unknown>}>
        {() => (
          <form onSubmit={enviar} noValidate aria-label={admin ? "Fechar horário do WhatsApp" : "Agendar cliente"}>
            {erroApi && !doCampo && erroApi.code !== "VALIDACAO_INVALIDA" && (
              <AvisoDeErro
                erro={erroApi}
                final="A agenda não respondeu desta vez. Confira a agenda antes de tentar de novo: a reserva pode ter sido criada."
              />
            )}
            <Selecao
              id="m-servico"
              rotulo="Serviço"
              value={servicoId}
              onChange={(e) => setServicoId(e.target.value)}
              erro={texto("servicoId")}
            >
              <option value="">Escolha o serviço</option>
              {servicos.dados?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome} · {s.duracaoMin} min
                </option>
              ))}
            </Selecao>
            <div className="reserva-soma">
              <Botao
                aria-expanded={somando}
                aria-controls="m-adicionais"
                disabled={!servicoId || !principalSoma}
                aria-describedby={servicoId && !principalSoma ? "m-soma-motivo" : undefined}
                onClick={() => setSomando((v) => !v)}
              >
                + Adicionar outro serviço
              </Botao>
              {servicoId && !principalSoma && (
                <p id="m-soma-motivo" className="campo-ajuda">
                  Este serviço não soma com outro.
                </p>
              )}
              {somando && principalSoma && (
                <fieldset id="m-adicionais" className="reserva-adicionais">
                  <legend>Outros serviços</legend>
                  {catalogo
                    .filter((s) => s.id !== servicoId && s.somaComOutro !== false)
                    .map((s) => {
                      const ligado = marcados.includes(s.id);
                      const cheio = !ligado && escolhidos.length >= MAXIMO_DE_SERVICOS;
                      return (
                        <div className="chave" key={s.id}>
                          <input
                            id={`m-soma-${s.id}`}
                            type="checkbox"
                            role="switch"
                            checked={ligado}
                            disabled={cheio}
                            onChange={(e) => alternar(s.id, e.target.checked)}
                          />
                          <label htmlFor={`m-soma-${s.id}`}>{s.nome}</label>
                        </div>
                      );
                    })}
                  <p className="campo-ajuda">Dá para somar até 3 serviços.</p>
                </fieldset>
              )}
            </div>
            <Selecao
              id="m-barbeiro"
              rotulo="Barbeiro"
              value={barbeiroEscolhido}
              onChange={(e) => setBarbeiroId(e.target.value)}
              erro={texto("barbeiroId")}
              ajuda={admin ? undefined : "Você reserva só na sua própria agenda."}
            >
              {admin && <option value="">Escolha o barbeiro</option>}
              {barbeiros.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nome}
                </option>
              ))}
            </Selecao>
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
              ajuda="Hora de início, no horário da barbearia, em horas cheias ou meias (ex.: 18:00, 18:30). O horário não pode ter passado."
            />
            {rodape && (
              <p className="reserva-rodape" role="status">
                {rodape}
              </p>
            )}
            <Campo
              id="m-nome"
              rotulo="Nome do cliente (opcional)"
              maxLength={80}
              autoComplete="off"
              value={nomeCliente}
              onChange={(e) => setNomeCliente(e.target.value)}
              erro={texto("nomeCliente")}
            />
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
            <AreaDeTexto
              id="m-obs"
              rotulo="Observação (opcional)"
              maxLength={200}
              contador
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              erro={texto("observacao")}
              ajuda="Não digite telefone nem documento. A observação some da agenda 90 dias depois do atendimento."
            />
            <Aviso tipo="info">
              {admin
                ? "Sem cobrança pelo app: combine o pagamento direto com o cliente."
                : "Até 3 serviços, 1 hora cada. Sem cobrança pelo site."}
            </Aviso>
            <div className="acoes">
              <Botao type="submit" variante="principal" disabled={envio.enviando || envio.esperando}>
                {envio.esperando ? `Aguarde ${envio.restante} s` : admin ? "Fechar horário" : "Agendar cliente"}
              </Botao>
              <Link href="/painel">Voltar à agenda</Link>
            </div>
          </form>
        )}
      </EstadoDaConsulta>
    </>
  );
}
