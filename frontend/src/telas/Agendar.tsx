"use client";
// Passo 1 da reserva em poucos toques (Fatia 12C, spec 4.2): serviço, (barbeiro só se houver mais de um), fila de "Próximo dia
// livre" com o primeiro dia livre já escolhido, horários de hora cheia e o cartão "Seu agendamento" (Fatia 25C-1: cartão lateral
// a partir de 60rem, rodapé fixo abaixo disso, sempre o mesmo elemento). Dias e horários são grupos de rádio (setas mudam a
// escolha). Horários no fuso da barbearia, agrupados por barbeiro. A rota e a lógica seguem as mesmas: /agendar →
// /agendar/dados → pagamento → confirmação.
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { api, chamar } from "@/api/cliente";
import {
  diaNoFuso,
  formatarDataCurta,
  formatarDataLonga,
  formatarDiaDaSemana,
  formatarHora,
  formatarPreco,
  FUSO_PADRAO,
  somarDias,
} from "@/api/formato";
import { useConsulta } from "@/api/hooks";
import { mensagemDoErro } from "@/api/mensagens";
import { listaDeIds, MAXIMO_DE_SERVICOS } from "@/api/lista-de-servicos";
import { ordenarComoOCardapio } from "@/api/ordem-do-cardapio";
import { ABAS_DE_SERVICO, estaNaAba, motivoDoGrupo, type AbaDeServico } from "@/api/regras-de-servico";
import { Aviso, AvisoDeErro } from "@/componentes/Aviso";
import { Botao } from "@/componentes/Botao";
import { AbrirWhatsapp, linkDoWhatsapp } from "@/componentes/ContatoWhatsapp";
import { Campo } from "@/componentes/Campo";
import { EsqueletoDeOpcoes, EstadoDaConsulta } from "@/componentes/EstadoDaConsulta";
import { AvisoDeEspera } from "@/componentes/EsperaDoAgendar";
import { Icone } from "@/componentes/Icone";
import { BarraDoApp } from "@/componentes/BarraDoApp";
import { IndicadorDePassos } from "@/componentes/IndicadorDePassos";
import { buscarServicos, precoSemCentavos, type Servico } from "@/componentes/ListaDeServicos";
import { SeuAgendamento } from "@/componentes/SeuAgendamento";
import { useSessao } from "@/componentes/Sessao";
import { useComputador } from "@/componentes/useComputador";
import { TEXTO_DA_ESPERA } from "@/conteudo/historia";
import { TEXTOS } from "@/conteudo/textos";

/** Quantos dias cada leitura olha (a fila mostra só os que têm horário livre); "Ver mais dias" lê mais uma janela. */
const DIAS_DA_JANELA = 14;
const JANELAS_NO_MAXIMO = 6;
/** D-25C-4: "Próximo dia livre" com 4 dias abaixo de 60rem e 8 a partir de 60rem. */
const FILA_NO_CELULAR = 4;
const FILA_NO_COMPUTADOR = 8;
/** D01: no computador a lista mostra 3 serviços e "+ Ver todos os serviços" abre os demais. */
const SERVICOS_NO_COMPUTADOR = 3;
/** Quantos dias "Ver o próximo dia com horário" olha por vez. É o limite da BUSCA, não regra da agenda (D197): sem horário nesse trecho, a pessoa procura mais. */
const DIAS_DA_BUSCA = 30;
/**
 * Fatia 25E (D-25E-5): `servicos` é a lista da tela, "a,b" na ordem escolhida. Um serviço só pede `servicoId` (como antes);
 * dois a quatro pedem `servicoIds` separados por vírgula.
 */
const buscarDisponibilidade = (servicos: string, data: string, barbeiroId: string) => {
  const ids = servicos.split(",").filter(Boolean);
  return chamar(
    api().GET("/disponibilidade", {
      params: {
        query: {
          ...(ids.length > 1 ? { servicoIds: ids } : { servicoId: ids[0] }),
          data,
          ...(barbeiroId ? { barbeiroId } : {}),
        },
      },
      querySerializer: { array: { style: "form", explode: false } },
    }),
  );
};

type Disponibilidade = Awaited<ReturnType<typeof buscarDisponibilidade>>;

const totalDeHorarios = (d: Disponibilidade) => d.barbeiros.reduce((n, b) => n + b.horarios.length, 0);

/**
 * C8 (Fatia 15, E16 a E19): o dia está "Fechado" quando TODOS os barbeiros da resposta têm `expediente.aberto: false` (com o
 * barbeiro escolhido, a resposta só traz ele). Sem `expediente` (API antiga, campo aditivo) nunca fecha: a tela fica como antes.
 * Folga de parte do dia não fecha o dia (E18): ele continua aberto, só com menos horários, e pode ficar "sem horário".
 */
const diaFechado = (d: Disponibilidade) =>
  d.barbeiros.length > 0 && d.barbeiros.every((b) => b.expediente !== undefined && !b.expediente.aberto);

/**
 * Fatia 19 (decisão 11): o que a tela diz de um dia fechado. Dia fora da jornada (domingo e segunda) diz o motivo da semana;
 * folga ou férias continua sem motivo para o público (FF-12).
 */
function textoDoDiaFechado(dia: string, motivo?: string | null): string {
  const [a, m, d] = dia.split("-").map(Number);
  const semana = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return motivo === "FORA_DO_EXPEDIENTE" && (semana === 0 || semana === 1)
    ? TEXTOS.fechadoDomingoESegunda
    : TEXTOS.diaFechado;
}

/** Como o dia aparece na leitura da janela: quantos horários livres e se está fechado. */
interface ResumoDoDia {
  livres: number;
  fechado: boolean;
  /** `FORA_DO_EXPEDIENTE` (a jornada não inclui o dia) ou `FECHADO` (folga ou férias): só o primeiro tem texto próprio. */
  motivo?: string | null;
}

/** "12h", "13h30": a hora da faixa "Fechado · 12h às 13h", do campo `almoco` (nada fixo no código). */
function horaCurta(iso: string, fuso: string) {
  const [h, m] = formatarHora(iso, fuso).split(":");
  return `${Number(h)}h${m === "00" ? "" : m}`;
}

/**
 * Livres de cada dia da janela (null = o dia não pôde ser lido). Uma consulta por dia, ao escolher o serviço; "Ver mais dias" só
 * lê os dias novos. Cada leitura fica guardada por serviço, barbeiro e dia (inclusive a que ainda está em andamento): se o
 * limite encurta a janela no meio da leitura, nada é pedido de novo. `completo` é falso enquanto falta ler algum dia da janela
 * pedida; `falhou` é verdadeiro quando a janela foi toda lida e nenhum dia respondeu (erro de rede, não "sem horário").
 */
function useSemana(servicoId: string, barbeiroId: string, dias: string[], aoLerLimite: (limite: string) => void) {
  const [lido, setLido] = useState<Record<string, ResumoDoDia | null>>({});
  const [tentativa, setTentativa] = useState(0);
  const pedidos = useRef(new Map<string, Promise<ResumoDoDia | null>>());
  const base = `${servicoId}|${barbeiroId}`;
  const total = dias.length;
  useEffect(() => {
    if (!servicoId) return;
    const faltam = dias.filter((d) => !(`${base}|${d}` in lido));
    if (faltam.length === 0) return;
    let vivo = true;
    const leituras = faltam.map((d) => {
      const chave = `${base}|${d}`;
      let pedido = pedidos.current.get(chave);
      if (!pedido) {
        pedido = buscarDisponibilidade(servicoId, d, barbeiroId).then(
          (r): ResumoDoDia => {
            if (r.ultimaDataAgendavel) aoLerLimite(r.ultimaDataAgendavel);
            return {
              livres: totalDeHorarios(r),
              fechado: diaFechado(r),
              motivo: r.barbeiros[0]?.expediente?.motivoFechado,
            };
          },
          () => null,
        );
        pedidos.current.set(chave, pedido);
      }
      return pedido;
    });
    Promise.all(leituras).then((contagens) => {
      if (!vivo) return;
      setLido((atual) => ({
        ...atual,
        ...Object.fromEntries(faltam.map((d, i) => [`${base}|${d}`, contagens[i]])),
      }));
    });
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, total, tentativa]);
  const porDia: Record<string, ResumoDoDia | null> = {};
  for (const d of dias) if (`${base}|${d}` in lido) porDia[d] = lido[`${base}|${d}`];
  const completo = Boolean(servicoId) && dias.length > 0 && dias.every((d) => d in porDia);
  const falhou = completo && dias.every((d) => porDia[d] === null);
  /** Esquece só o que falhou e lê de novo. */
  function tentarDeNovo() {
    for (const [chave, resumo] of Object.entries(lido)) {
      if (resumo === null && chave.startsWith(`${base}|`)) pedidos.current.delete(chave);
    }
    setLido((atual) => Object.fromEntries(Object.entries(atual).filter(([, r]) => r !== null)));
    setTentativa((n) => n + 1);
  }
  return { porDia: Object.keys(porDia).length > 0 ? porDia : undefined, completo, falhou, tentarDeNovo };
}

const mdc = (a: number, b: number): number => (b === 0 ? a : mdc(b, a % b));

/**
 * Entre o primeiro e o último horário livre, o que falta na grade (almoço, ocupado) vira chip indisponível.
 * O passo da grade é o maior intervalo que cai em todos os livres (o MDC das distâncias): com o mínimo, um dia com só 07:00,
 * 09:00, 18:00 e 20:00 livres teria passo de 2 h e os chips das 18:00 e 20:00 ficariam fora da grade (A295).
 */
export function comIndisponiveis(horarios: string[]): { inicio: string; livre: boolean }[] {
  const tempos = horarios.map((h) => new Date(h).getTime());
  const passos = tempos.slice(1).map((t, i) => t - tempos[i]);
  const passo = passos.length > 0 ? passos.reduce((a, b) => mdc(a, b)) : 0;
  const livres = new Set(horarios);
  if (passo <= 0) return horarios.map((inicio) => ({ inicio, livre: true }));
  const saida: { inicio: string; livre: boolean }[] = [];
  for (let t = tempos[0], n = 0; t <= tempos[tempos.length - 1] && n < 96; t += passo, n++) {
    const livre = horarios.find((h) => new Date(h).getTime() === t);
    saida.push(
      livre && livres.has(livre) ? { inicio: livre, livre: true } : { inicio: new Date(t).toISOString(), livre: false },
    );
  }
  return saida;
}

/** M1 (Fatia 14D): Manhã antes das 12:00, Tarde de 12:00 a 17:59, Noite a partir das 18:00. */
const PERIODOS = ["Manhã", "Tarde", "Noite"] as const;
const periodoDe = (hhmm: string) => (hhmm < "12:00" ? "Manhã" : hhmm < "18:00" ? "Tarde" : "Noite");

/** "2027-12-01" vira "01/12/2027". */
const dataBr = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}`;

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
/** A fila de dias: "ter", "15" e "dez" (semana e mês em minúsculas, como no PDF). */
const partesDoDia = (dia: string) => ({
  semana: formatarDiaDaSemana(`${dia}T12:00:00Z`, "UTC").slice(0, 3),
  numero: String(Number(dia.slice(8, 10))),
  mes: MESES[Number(dia.slice(5, 7)) - 1],
});

const capitalizar = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** D-25E-1: "Corte Clássico / Social" vira "Corte Clássico"; "Acabamento (Pezinho) / Sobrancelha", "Acabamento". */
const nomeCurto = (nome: string) =>
  nome
    .split(" / ")[0]
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim();

/** "R$ 75" (sem centavos zerados) para uma soma em centavos. */
const precoDaSoma = (centavos: number) => precoSemCentavos(formatarPreco({ precoCentavos: centavos }));

/** "no sábado" e "no domingo"; os outros dias levam "na". */
const naSemana = (semana: string) => `${semana === "sábado" || semana === "domingo" ? "no" : "na"} ${semana}`;

/**
 * A duração em texto, uma função só para a tela inteira: "45 min", "1 hora", "2 horas" e, quando sobra minuto, "1 h 05".
 * Com `curta`, as horas inteiras viram "1 h", "2 h" (o cartão "Quanto tempo ocupa").
 */
export function duracaoEmTexto(min: number, curta = false): string {
  if (min < 60) return `${min} min`;
  const horas = Math.floor(min / 60);
  const resto = min % 60;
  if (resto > 0) return `${horas} h ${String(resto).padStart(2, "0")}`;
  return curta ? `${horas} h` : `${horas} ${horas === 1 ? "hora" : "horas"}`;
}

/** Fatia 20, A18: nome no pedido pelo WhatsApp. Depois do trim, 2 a 60, só letras, espaços, hífen e apóstrofo. */
export function erroDoNomeNoPedido(nome: string): string | undefined {
  const t = nome.trim();
  if (!t) return "Informe seu nome.";
  if (t.length < 2 || t.length > 60) return "O nome deve ter de 2 a 60 caracteres.";
  if (![...t].every((c) => /\p{L}/u.test(c) || c === " " || c === "-" || c === "'" || c === "’")) {
    return "Use só letras, espaços, hífen e apóstrofo.";
  }
  return undefined;
}

export function Agendar() {
  const roteador = useRouter();
  const busca = useSearchParams();
  /** D-25E-3: os serviços da reserva, o principal primeiro. A URL traz `servicoIds` (dois a quatro) ou só `servicoId`. */
  const [idsEscolhidos, setIdsEscolhidos] = useState<string[]>(() => {
    const lista = listaDeIds(busca.get("servicoIds") ?? "");
    const um = busca.get("servicoId");
    return lista.length > 0 ? lista : um ? [um] : [];
  });
  const servicoId = idsEscolhidos[0] ?? "";
  /** A lista inteira como chave ("a,b"): é o que as leituras da disponibilidade pedem e guardam (D-25E-5). */
  const pedido = idsEscolhidos.join(",");
  /** D-25E-1: painel "Adicionar serviço" aberto e os focos que ele devolve. */
  const [somando, setSomando] = useState(false);
  const botaoSomar = useRef<HTMLButtonElement>(null);
  const focarNoSomar = useRef(false);
  const [barbeiroId, setBarbeiroId] = useState(busca.get("barbeiroId") ?? "");
  const [data, setData] = useState(busca.get("data") ?? "");
  const [escolhido, setEscolhido] = useState<{ chave: string; barbeiroId: string; inicio: string }>();
  const [procurando, setProcurando] = useState(false);
  /** Fatia 17: `/agendar?via=whatsapp` só consulta os horários livres; o pedido sai pelo WhatsApp, sem reserva nem pagamento. */
  const modoWhatsapp = busca.get("via") === "whatsapp";
  const [nomeNoPedido, setNomeNoPedido] = useState("");
  const [erroNome, setErroNome] = useState<string | undefined>();
  const campoNome = useRef<HTMLInputElement>(null);
  const sessao = useSessao();
  const computador = useComputador();
  /** "Trocar" reabre a lista de serviços (no celular); "+ Ver todos os serviços" abre os demais (no computador). */
  const [trocando, setTrocando] = useState(false);
  const [todosOsServicos, setTodosOsServicos] = useState(false);
  /** D245: a aba de categoria da lista de serviços (Todos · Cabelo · Barba · Rosto · Tratamentos). */
  const [aba, setAba] = useState<AbaDeServico>("TODOS");
  /** Quantas janelas de 14 dias a fila já leu ("Ver mais dias" lê mais uma). */
  const [janelas, setJanelas] = useState(1);
  const listaDeServicos = useRef<HTMLDivElement>(null);
  const botaoTrocar = useRef<HTMLButtonElement>(null);
  const focarNoCartao = useRef(false);
  /** Até que dia a busca já olhou, quando não achou horário ("Procurar mais 30 dias" continua dali). */
  const [buscadoAte, setBuscadoAte] = useState<string | undefined>();
  const diaEscolhidoPelaPessoa = useRef(Boolean(busca.get("data")));
  const ocupado = busca.get("ocupado") ?? undefined;
  /** M3: "Alterar" no resumo de /agendar/dados volta com o horário já marcado. */
  const inicioDaUrl = useRef(busca.get("inicio"));
  const [proximo, setProximo] = useState<{ chave: string; dia: string; barbeiroId: string; inicio: string }>();

  const [limiteLido, setLimiteLido] = useState<string>();
  /** D222: a data que a pessoa pediu passou do limite e a tela caiu no último dia permitido. */
  const [avisoLimite, setAvisoLimite] = useState<string>();

  const hoje = diaNoFuso(new Date());
  // D197: não há antecedência mínima. D222: o horizonte voltou; `ultimaDataAgendavel` vem de GET /disponibilidade.
  const limite = limiteLido;
  const antesDeHoje = data !== "" && data < hoje;
  const dataValida = data !== "" && !antesDeHoje && (!limite || data <= limite);
  const dias = Array.from({ length: DIAS_DA_JANELA * janelas }, (_, i) => somarDias(hoje, i)).filter(
    (d) => !limite || d <= limite,
  );

  const servicos = useConsulta(buscarServicos, []);
  const barbeiros = useConsulta(() => chamar(api().GET("/barbeiros")), []);
  // com um só barbeiro ativo, a escolha some e a agenda é a dele
  const unico = barbeiros.dados?.length === 1;
  const barbeiroEfetivo = unico ? "" : barbeiroId;

  const disponibilidade = useConsulta(
    () => buscarDisponibilidade(pedido, data, barbeiroEfetivo),
    [pedido, data, barbeiroEfetivo],
    Boolean(servicoId) && dataValida,
  );
  const {
    porDia: semana,
    completo: semanaCompleta,
    falhou: semanaFalhou,
    tentarDeNovo,
  } = useSemana(pedido, barbeiroEfetivo, dias, setLimiteLido);
  useEffect(() => {
    const lido = disponibilidade.dados?.ultimaDataAgendavel;
    if (lido) setLimiteLido(lido);
  }, [disponibilidade.dados]);
  // data da URL ou digitada além do limite: cai no último dia permitido e avisa
  useEffect(() => {
    if (limite && data > limite) {
      setData(limite);
      setAvisoLimite(limite);
    }
  }, [limite, data]);

  const primeiroDiaLivre = semana ? dias.find((d) => (semana[d]?.livres ?? 0) > 0) : undefined;

  // o próximo dia que tem horário já vem escolhido (a pessoa só troca se quiser)
  // (e a escolha é refeita quando o serviço ou o barbeiro mudam, enquanto a pessoa não escolheu o dia)
  useEffect(() => {
    if (diaEscolhidoPelaPessoa.current || !primeiroDiaLivre) return;
    setData(primeiroDiaLivre);
  }, [primeiroDiaLivre]);

  // M2 (Fatia 14D): o primeiro horário livre do primeiro dia livre, para marcar em um toque
  const chaveDoProximo = `${pedido}|${barbeiroEfetivo}`;
  useEffect(() => {
    if (!servicoId || !primeiroDiaLivre) return;
    const dia = primeiroDiaLivre;
    let vivo = true;
    buscarDisponibilidade(pedido, dia, barbeiroEfetivo).then(
      (r) => {
        const primeiro = r.barbeiros
          .flatMap((b) => b.horarios.map((inicio) => ({ barbeiroId: b.barbeiroId, inicio })))
          .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime())[0];
        if (vivo && primeiro) setProximo({ chave: chaveDoProximo, dia, ...primeiro });
      },
      () => undefined,
    );
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primeiroDiaLivre, chaveDoProximo]);

  function escolherDia(dia: string) {
    diaEscolhidoPelaPessoa.current = true;
    setBuscadoAte(undefined);
    setAvisoLimite(undefined);
    setData(dia);
  }

  async function procurarProximoDiaComHorario(depoisDe: string) {
    setProcurando(true);
    setBuscadoAte(undefined);
    const ultimo = somarDias(depoisDe, DIAS_DA_BUSCA);
    for (let d = somarDias(depoisDe, 1); d <= ultimo; d = somarDias(d, 1)) {
      try {
        if (totalDeHorarios(await buscarDisponibilidade(pedido, d, barbeiroEfetivo)) > 0) {
          setProcurando(false);
          escolherDia(d);
          return;
        }
      } catch {
        /* um dia que falha não impede de procurar nos outros */
      }
    }
    setProcurando(false);
    setBuscadoAte(ultimo);
  }

  const servico = servicos.dados?.find((s) => s.id === servicoId);
  // D-25E-4: a soma da tela é conta de leitura sobre o catálogo; a verdade é o que `GET /disponibilidade` devolve para a lista
  const catalogo = servicos.dados ?? [];
  const escolhidos = idsEscolhidos
    .map((id) => catalogo.find((s) => s.id === id))
    .filter((s): s is Servico => Boolean(s));
  // D-25E-3: id da URL que não existe no catálogo sai da lista; assim o que se pede à API e o que se soma na tela são o mesmo
  useEffect(() => {
    const noCatalogo = servicos.dados;
    if (!noCatalogo) return;
    const validos = idsEscolhidos.filter((id) => noCatalogo.some((s) => s.id === id));
    if (validos.length > 0 && validos.length < idsEscolhidos.length) setIdsEscolhidos(validos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [servicos.dados]);
  const adicionais = escolhidos.slice(1);
  const somaVarios = escolhidos.length > 1;
  const somaDuracao = escolhidos.reduce((n, s) => n + s.duracaoMin, 0);
  const somaCentavos = escolhidos.reduce((n, s) => n + s.precoCentavos, 0);
  const nomeDosServicos = somaVarios ? escolhidos.map((s) => nomeCurto(s.nome)).join(" + ") : servico?.nome;
  const principalSoma = servico?.somaComOutro !== false;
  /** A resposta só vale para a lista que a tela tem agora; entre uma troca e a resposta, a conta local. */
  const respostaDaLista = disponibilidade.dados?.servicoIds?.join(",") === pedido ? disponibilidade.dados : undefined;
  const duracaoDoPedido = respostaDaLista?.duracaoMin ?? somaDuracao;
  const chave = `${pedido}|${data}|${barbeiroEfetivo}`;
  const sel = escolhido?.chave === chave ? escolhido : undefined;
  const barbeiroEscolhido = barbeiros.dados?.find((b) => b.id === barbeiroId);
  const fusoDoDia = disponibilidade.dados?.fuso ?? FUSO_PADRAO;

  useEffect(() => {
    const inicio = inicioDaUrl.current;
    if (!inicio || !disponibilidade.dados) return;
    const dono = disponibilidade.dados.barbeiros.find((b) => b.horarios.includes(inicio));
    if (dono) setEscolhido({ chave, barbeiroId: dono.barbeiroId, inicio });
    inicioDaUrl.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disponibilidade.dados]);

  const proximoLivre = proximo?.chave === chaveDoProximo ? proximo : undefined;
  function marcarProximo() {
    if (!proximoLivre) return;
    escolherDia(proximoLivre.dia);
    setEscolhido({
      chave: `${pedido}|${proximoLivre.dia}|${barbeiroEfetivo}`,
      barbeiroId: proximoLivre.barbeiroId,
      inicio: proximoLivre.inicio,
    });
  }

  /** D-25E-6: `servicoId` é o primeiro (o passo de dados lê só ele); com 2 ou 3, `servicoIds` leva todos. */
  function parametrosDaReserva(escolha: { barbeiroId: string; inicio: string }) {
    return new URLSearchParams({
      servicoId,
      ...(idsEscolhidos.length > 1 ? { servicoIds: pedido } : {}),
      barbeiroId: escolha.barbeiroId,
      inicio: escolha.inicio,
    });
  }

  function continuar() {
    if (!sel) return;
    roteador.push(`/agendar/dados?${parametrosDaReserva(sel).toString()}`);
  }

  // Serviço: no celular, com um serviço escolhido a lista dá lugar ao cartão (nome, "60 min", preço) com "Trocar".
  // No computador (D01 e D07) a lista fica, com o escolhido marcado. O modo WhatsApp também (C10: cartão com "Trocar").
  const modoCartao = !computador && Boolean(servicoId) && !trocando && (!servicos.dados || Boolean(servico));
  const modoDaReserva = modoCartao ? "cartao" : "lista";
  useEffect(() => {
    if (trocando) listaDeServicos.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
  }, [trocando]);
  useEffect(() => {
    if (modoCartao && focarNoCartao.current) {
      focarNoCartao.current = false;
      botaoTrocar.current?.focus();
    }
  }, [modoCartao]);
  /** Fecha a lista sem trocar: o serviço atual volta ao cartão e o foco volta ao "Trocar". */
  function manterServico() {
    focarNoCartao.current = true;
    setTrocando(false);
  }
  /** D-25E-3: troca só o principal; os adicionais que ainda somam (e não repetem o novo) ficam. */
  function escolherServico(id: string) {
    focarNoCartao.current = trocando;
    const noCatalogo = (x: string) => servicos.dados?.find((s) => s.id === x);
    setIdsEscolhidos((atual) => {
      if (noCatalogo(id)?.somaComOutro === false) return [id];
      // um de cada grupo exclusivo por horário (D245): trocar por um corte tira o outro corte que estava junto
      const grupo = noCatalogo(id)?.grupoExclusivo;
      const mantidos = atual
        .slice(1)
        .filter(
          (x) =>
            x !== id && noCatalogo(x)?.somaComOutro !== false && !(grupo && noCatalogo(x)?.grupoExclusivo === grupo),
        );
      return [id, ...mantidos].slice(0, MAXIMO_DE_SERVICOS);
    });
    setTrocando(false);
  }
  /** D01 (computador): cartões com caixa de marcar. Até 4, só um corte; quem "não soma com outro serviço" fica sozinho; sempre sobra um. */
  function alternarNaLista(id: string) {
    const noCatalogo = (x: string) => servicos.dados?.find((s) => s.id === x);
    setIdsEscolhidos((atual) => {
      if (atual.includes(id)) return atual.length > 1 ? atual.filter((x) => x !== id) : atual;
      if (noCatalogo(id)?.somaComOutro === false) return [id];
      const base = atual.filter((x) => noCatalogo(x)?.somaComOutro !== false);
      const grupo = noCatalogo(id)?.grupoExclusivo;
      if (grupo && base.some((x) => noCatalogo(x)?.grupoExclusivo === grupo)) return atual;
      return base.length < MAXIMO_DE_SERVICOS ? [...base, id] : atual;
    });
  }
  function alternarAdicional(id: string) {
    setIdsEscolhidos((atual) =>
      atual.includes(id) ? atual.filter((x) => x !== id) : atual.length < MAXIMO_DE_SERVICOS ? [...atual, id] : atual,
    );
  }
  /** D245: já há um serviço do mesmo grupo exclusivo marcado? Então este fica desligado, com o motivo ("Só um corte por horário"). */
  const motivoDeGrupoDe = (s: Servico) =>
    motivoDoGrupo(
      s,
      idsEscolhidos.flatMap((x) => servicos.dados?.find((o) => o.id === x) ?? []),
    );
  function tirarAdicional(id: string) {
    focarNoSomar.current = true;
    setIdsEscolhidos((atual) => atual.filter((x) => x !== id));
  }
  useEffect(() => {
    if (focarNoSomar.current) {
      focarNoSomar.current = false;
      botaoSomar.current?.focus();
    }
  }, [idsEscolhidos]);
  /** "Ver horários": fecha o painel e leva o foco à lista de horários. */
  function verHorarios() {
    setSomando(false);
    document.getElementById("passo-horario")?.focus();
  }

  const comWhatsapp = (barbeiros.dados ?? []).filter((b) => Boolean(b.whatsapp));
  const contatoDoTopo = comWhatsapp.length === 1 ? comWhatsapp[0] : (barbeiroEscolhido ?? comWhatsapp[0]);
  const nomeNoTitulo = comWhatsapp.length === 1 ? comWhatsapp[0].nomeExibicao.split(" ")[0] : undefined;
  const barbeiroDoPedido = barbeiros.dados?.find((b) => b.id === sel?.barbeiroId);
  const primeiroNomeDoPedido = barbeiroDoPedido?.nomeExibicao.split(" ")[0];
  const nomeDaSessao = sessao.autenticado ? sessao.usuario?.nome?.trim() : undefined;
  const nomeValidoNoPedido = erroDoNomeNoPedido(nomeNoPedido) ? undefined : nomeNoPedido.trim();
  const nomeEfetivo = nomeDaSessao || nomeValidoNoPedido;
  // C10 e D07: a caixa "Mensagem que vai pronta" mostra o texto EXATO que o link leva (sem o nome, enquanto ele não vem).
  const textoDoPedido =
    modoWhatsapp && sel && servico && barbeiroDoPedido?.whatsapp && primeiroNomeDoPedido
      ? TEXTOS.pedidoWhatsappMensagem({
          primeiroNome: primeiroNomeDoPedido,
          nomeCliente: nomeEfetivo,
          servico: somaVarios ? escolhidos.map((s) => s.nome).join(" + ") : servico.nome,
          preco: somaVarios ? formatarPreco({ precoCentavos: somaCentavos }) : formatarPreco(servico),
          duracaoMin: somaVarios ? somaDuracao : servico.duracaoMin,
          dia: formatarDiaDaSemana(sel.inicio, fusoDoDia),
          data: formatarDataCurta(sel.inicio, fusoDoDia),
          hora: formatarHora(sel.inicio, fusoDoDia),
        })
      : undefined;
  const hrefDoPedido =
    textoDoPedido && nomeEfetivo && barbeiroDoPedido?.whatsapp
      ? linkDoWhatsapp(barbeiroDoPedido.whatsapp, textoDoPedido)
      : undefined;
  const hrefDaReserva = sel ? `/agendar/dados?${parametrosDaReserva(sel).toString()}` : undefined;

  // ---- Fila de dias (D-25C-4): só os dias com horário livre, a partir do primeiro ----
  const tamanhoDaFila = computador ? FILA_NO_COMPUTADOR : FILA_NO_CELULAR;
  const diasLivres = semana ? dias.filter((d) => (semana[d]?.livres ?? 0) > 0) : [];
  let fila = diasLivres.slice(0, tamanhoDaFila);
  if (dataValida && !fila.includes(data))
    fila = (fila.length < tamanhoDaFila ? [...fila, data] : [...fila.slice(0, tamanhoDaFila - 1), data]).sort();
  const proximaJanelaCabe =
    janelas < JANELAS_NO_MAXIMO && (!limite || somarDias(hoje, DIAS_DA_JANELA * janelas) <= limite);
  const verMaisDias =
    Boolean(servicoId) && semanaCompleta && !semanaFalhou && diasLivres.length < tamanhoDaFila && proximaJanelaCabe;
  const lendoDias = Boolean(servicoId) && !semanaCompleta;

  // ---- Cartão "Seu agendamento" (A43): um só elemento, lateral no computador e rodapé fixo no celular ----
  const diaDoCartao = sel
    ? `${capitalizar(formatarDiaDaSemana(sel.inicio, fusoDoDia).slice(0, 3))}, ${formatarDataCurta(sel.inicio, fusoDoDia)}`
    : dataValida
      ? `${capitalizar(formatarDiaDaSemana(`${data}T12:00:00Z`, "UTC").slice(0, 3))}, ${formatarDataCurta(`${data}T12:00:00Z`, "UTC")}`
      : undefined;
  const barbeiroDoCartao =
    barbeiroDoPedido?.nomeExibicao ??
    (unico ? barbeiros.dados?.[0]?.nomeExibicao : (barbeiroEscolhido?.nomeExibicao ?? "Qualquer barbeiro"));
  const precoDoCartao = servico
    ? somaVarios
      ? precoDaSoma(somaCentavos)
      : precoSemCentavos(formatarPreco(servico))
    : undefined;
  const linhaDoCartao =
    sel && servico
      ? `${diaDoCartao} · ${formatarHora(sel.inicio, fusoDoDia)} · ${nomeDosServicos}`
      : servico
        ? computador
          ? "Escolha um horário ao lado"
          : "Escolha um horário"
        : "Escolha o serviço";

  const diaDosHorarios = dataValida
    ? `${formatarDiaDaSemana(`${data}T12:00:00Z`, "UTC")}, ${Number(data.slice(8, 10))}`
    : undefined;

  const linkDoEduardo = (barbeiroEscolhido?.whatsapp ? barbeiroEscolhido : comWhatsapp[0]) as
    { nomeExibicao: string; whatsapp?: string | null } | undefined;
  const hrefDoEduardo = linkDoEduardo?.whatsapp ? linkDoWhatsapp(linkDoEduardo.whatsapp) : undefined;
  const primeiroNomeDoEduardo = linkDoEduardo?.nomeExibicao.split(" ")[0];

  const doCardapio = ordenarComoOCardapio(servicos.dados ?? []);
  // aba escolhida: só a categoria dela; os serviços já marcados ficam sempre à vista, em qualquer aba
  const lista =
    aba === "TODOS" ? doCardapio : doCardapio.filter((s) => estaNaAba(s, aba) || idsEscolhidos.includes(s.id));
  const servicosDaLista =
    computador && !modoWhatsapp && !todosOsServicos && aba === "TODOS" && lista.length > SERVICOS_NO_COMPUTADOR
      ? (() => {
          // D01: todos os marcados ficam à vista (no lugar dos últimos da lista) e a ordem continua a do catálogo
          const marcados = lista.filter((s) => idsEscolhidos.includes(s.id));
          const outros = lista.filter((s) => !idsEscolhidos.includes(s.id));
          const vagas = Math.max(SERVICOS_NO_COMPUTADOR, marcados.length);
          const visiveis = new Set([...marcados, ...outros.slice(0, vagas - marcados.length)]);
          return lista.filter((s) => visiveis.has(s));
        })()
      : lista;
  const faltaVerTodos =
    computador && !modoWhatsapp && !todosOsServicos && aba === "TODOS" && lista.length > SERVICOS_NO_COMPUTADOR;
  /** Teclado das abas (padrão WAI-ARIA): setas, Home e End movem a aba e o foco. */
  function teclaNaAba(e: React.KeyboardEvent<HTMLDivElement>) {
    const i = ABAS_DE_SERVICO.findIndex((a) => a.id === aba);
    const proximo =
      e.key === "ArrowRight"
        ? (i + 1) % ABAS_DE_SERVICO.length
        : e.key === "ArrowLeft"
          ? (i - 1 + ABAS_DE_SERVICO.length) % ABAS_DE_SERVICO.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? ABAS_DE_SERVICO.length - 1
              : -1;
    if (proximo < 0) return;
    e.preventDefault();
    setAba(ABAS_DE_SERVICO[proximo].id);
    document.getElementById(`aba-servico-${ABAS_DE_SERVICO[proximo].id}`)?.focus();
  }

  // CLS: o corpo da página (serviços, barbeiros, dias, horários e notas) só é mostrado quando o que o define já chegou: serviços,
  // barbeiros, a primeira janela de dias e os horários do dia escolhido sozinho. Antes disso ele ocupa o lugar, invisível
  // (visibility: hidden não conta como deslocamento). Uma vez mostrado, não esconde de novo; se a API demorar, aparece em 3 s.
  const aguardaDia = Boolean(servicoId) && semanaCompleta && !data && Boolean(primeiroDiaLivre);
  const chegou =
    !servicos.carregando &&
    !barbeiros.carregando &&
    (!servicoId || semanaCompleta) &&
    !aguardaDia &&
    !(Boolean(servicoId) && dataValida && disponibilidade.carregando);
  const [revelado, setRevelado] = useState(false);
  useEffect(() => {
    if (revelado) return;
    if (chegou) {
      setRevelado(true);
      return;
    }
    const prazo = setTimeout(() => setRevelado(true), 3000);
    return () => clearTimeout(prazo);
  }, [chegou, revelado]);

  // C03: com o painel "Adicionar serviço" aberto a linha do WhatsApp fica dentro dele; fora dele, abaixo dos serviços.
  const linhaDoWhatsapp = !modoWhatsapp && hrefDoEduardo && (
    <p className="linha-whatsapp">
      Não achou o corte que quer?{" "}
      <a
        href={hrefDoEduardo}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Pergunte ao ${primeiroNomeDoEduardo} no WhatsApp (abre o WhatsApp)`}
      >
        Pergunte ao {primeiroNomeDoEduardo} no WhatsApp
      </a>
    </p>
  );

  const conteudo = (
    <>
      <BarraDoApp
        titulo={modoWhatsapp ? "Horários livres" : "Agendar"}
        contexto={
          modoWhatsapp
            ? nomeNoTitulo
              ? `do ${nomeNoTitulo}`
              : undefined
            : sessao.autenticado
              ? undefined
              : "Sem cadastro"
        }
      />
      {!modoWhatsapp && <IndicadorDePassos passoAtual={1} />}
      {/* Fatia 25A (D234): sem a tesoura e sem os desenhos nos cartões de serviço, como no design final (D01) */}
      <p className="sobretitulo">Agenda · Eduardo Candido</p>
      <h1>
        {modoWhatsapp ? `Horários livres${nomeNoTitulo ? ` do ${nomeNoTitulo}` : ""}` : "Escolha o serviço e o horário"}
      </h1>
      {!modoWhatsapp && !sessao.autenticado && <p>Sem cadastro: só nome, e-mail e WhatsApp no próximo passo.</p>}
      {modoWhatsapp && (
        <>
          <p className="caixa-consulta">
            Aqui você só consulta. O horário só fica seu quando o {nomeNoTitulo ?? "barbeiro"} confirmar.
          </p>
          <p className="whatsapp-intro">
            Escolha o serviço e o horário e mande o pedido pelo WhatsApp. O pagamento é combinado direto com ele.
          </p>
          {contatoDoTopo?.whatsapp && (
            <p className="whatsapp-abrir">
              <AbrirWhatsapp numero={contatoDoTopo.whatsapp} primeiroNome={contatoDoTopo.nomeExibicao.split(" ")[0]} />
            </p>
          )}
        </>
      )}
      <div className="agendar-corpo" data-pronto={revelado}>
        {/* aviso por cima do corpo invisível: absoluto, não desloca nada (CLS); some quando o corpo aparece */}
        {!revelado && !modoWhatsapp && (
          <p role="status" className="espera-elegante agendar-espera">
            {TEXTO_DA_ESPERA}
          </p>
        )}
        {/* CLS: com serviço escolhido o lugar do botão fica reservado (min-height no CSS) até o "próximo livre" chegar */}
        {(proximoLivre || servicoId) && (
          <p className="proximo-livre">
            {proximoLivre && (
              <Botao onClick={marcarProximo}>
                Próximo livre: {formatarDiaDaSemana(proximoLivre.inicio, fusoDoDia).slice(0, 3)}{" "}
                {formatarDataCurta(proximoLivre.inicio, fusoDoDia).slice(0, 5)} às{" "}
                {formatarHora(proximoLivre.inicio, fusoDoDia)}
              </Botao>
            )}
          </p>
        )}
        {ocupado && <Aviso tipo="aviso">{mensagemDoErro({ code: "HORARIO_INDISPONIVEL", status: 409 })}</Aviso>}

        <section aria-labelledby="passo-servico">
          <h2 id="passo-servico" className="rotulo-secao">
            {modoCartao ? "Serviço" : "Serviços"}
          </h2>
          <div className="reserva-servicos" data-modo={modoDaReserva} ref={listaDeServicos}>
            <EstadoDaConsulta
              consulta={servicos}
              esqueleto={
                modoDaReserva === "cartao" ? (
                  <div className="esqueleto esqueleto-cartao" role="status" aria-busy="true">
                    <span className="so-leitor">{TEXTOS.carregando}</span>
                    <span className="esqueleto-bloco" aria-hidden="true" />
                  </div>
                ) : (
                  <EsqueletoDeOpcoes />
                )
              }
            >
              {(todos) =>
                todos.length === 0 ? (
                  <p>Sem serviços no momento.</p>
                ) : modoCartao && servico ? (
                  <div className="cartao-servico">
                    <p className="cartao-servico-nome">{servico.nome}</p>
                    <p className="cartao-servico-detalhe">
                      {servico.duracaoMin} min · {precoSemCentavos(formatarPreco(servico))}
                    </p>
                    <button type="button" className="link-botao" ref={botaoTrocar} onClick={() => setTrocando(true)}>
                      Trocar
                    </button>
                  </div>
                ) : (
                  <>
                    <div
                      role="tablist"
                      aria-label="Categorias de serviço"
                      className="abas-de-servico"
                      onKeyDown={teclaNaAba}
                    >
                      {ABAS_DE_SERVICO.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          role="tab"
                          id={`aba-servico-${a.id}`}
                          aria-selected={aba === a.id}
                          aria-controls="lista-de-servicos"
                          tabIndex={aba === a.id ? 0 : -1}
                          className="aba-de-servico"
                          onClick={() => setAba(a.id)}
                        >
                          {a.rotulo}
                        </button>
                      ))}
                    </div>
                    <div role="tabpanel" id="lista-de-servicos" aria-labelledby={`aba-servico-${aba}`}>
                      {computador && !modoWhatsapp ? (
                        <div role="group" aria-labelledby="passo-servico" className="lista opcoes opcoes-multi">
                          {servicosDaLista.map((s) => {
                            const marcado = idsEscolhidos.includes(s.id);
                            const principal = s.id === servicoId;
                            const naoSoma = s.somaComOutro === false;
                            // 3 marcados: os demais ficam travados, menos os que "não somam" (marcar um deles troca a seleção inteira)
                            const motivoGrupo = motivoDeGrupoDe(s);
                            const bloqueado =
                              !marcado &&
                              !naoSoma &&
                              (idsEscolhidos.length >= MAXIMO_DE_SERVICOS || Boolean(motivoGrupo));
                            const adicional = Boolean(servicoId) && !principal && !naoSoma;
                            const detalhe = adicional
                              ? `+${duracaoEmTexto(s.duracaoMin)}`
                              : duracaoEmTexto(s.duracaoMin);
                            return (
                              <label key={s.id} className="opcao" data-desabilitado={bloqueado}>
                                <input
                                  type="checkbox"
                                  name="servico"
                                  value={s.id}
                                  checked={marcado}
                                  disabled={bloqueado}
                                  aria-describedby={
                                    naoSoma
                                      ? `motivo-nao-soma-${s.id}`
                                      : motivoGrupo
                                        ? `motivo-grupo-${s.id}`
                                        : undefined
                                  }
                                  onChange={() => alternarNaLista(s.id)}
                                />
                                <span>
                                  <strong>{s.nome}</strong>
                                  <br />
                                  <span className="hora">{detalhe}</span> ·{" "}
                                  <span className="preco">{precoSemCentavos(formatarPreco(s))}</span>
                                  {adicional && <span className="nota"> · adicional</span>}
                                  {naoSoma && (
                                    <>
                                      <br />
                                      <span id={`motivo-nao-soma-${s.id}`} className="nota">
                                        Não soma com outro serviço
                                      </span>
                                    </>
                                  )}
                                  {motivoGrupo && (
                                    <>
                                      <br />
                                      <span id={`motivo-grupo-${s.id}`} className="nota">
                                        {motivoGrupo}
                                      </span>
                                    </>
                                  )}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <div role="radiogroup" aria-labelledby="passo-servico" className="lista opcoes">
                          {servicosDaLista.map((s) => (
                            <label key={s.id} className="opcao">
                              <input
                                type="radio"
                                name="servico"
                                value={s.id}
                                checked={servicoId === s.id}
                                onChange={() => escolherServico(s.id)}
                                // o rádio já marcado não dispara onChange: clicar nele fecha a lista (quem quis manter o serviço)
                                onClick={() => servicoId === s.id && escolherServico(s.id)}
                              />
                              <span>
                                <strong>{s.nome}</strong>
                                <br />
                                <span className="hora">{s.duracaoMin} min</span> ·{" "}
                                <span className="preco">{formatarPreco(s)}</span>
                              </span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                    {trocando && servico && (
                      <button type="button" className="link-botao" onClick={manterServico}>
                        Manter {servico.nome}
                      </button>
                    )}
                    {faltaVerTodos && (
                      <button type="button" className="botao-tracejado" onClick={() => setTodosOsServicos(true)}>
                        + Ver todos os serviços
                      </button>
                    )}
                  </>
                )
              }
            </EstadoDaConsulta>
          </div>
          {!modoWhatsapp && !computador && servico && (
            <div className="servicos-somar">
              {adicionais.length > 0 && (
                <ul className="servicos-adicionais" aria-label="Serviços adicionais">
                  {adicionais.map((s) => (
                    <li key={s.id} className="servico-adicional">
                      <span>
                        <strong>{s.nome}</strong>
                        <br />
                        <span className="hora">+{duracaoEmTexto(s.duracaoMin)}</span> ·{" "}
                        <span className="preco">{precoSemCentavos(formatarPreco(s))}</span>
                      </span>
                      <button
                        type="button"
                        className="link-botao"
                        aria-label={`Tirar ${s.nome}`}
                        onClick={() => tirarAdicional(s.id)}
                      >
                        Tirar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                className="botao-tracejado"
                ref={botaoSomar}
                aria-expanded={somando}
                aria-controls={somando ? "painel-somar" : undefined}
                aria-describedby={principalSoma ? undefined : "motivo-principal-nao-soma"}
                disabled={!principalSoma}
                onClick={() => setSomando((aberto) => !aberto)}
              >
                + Adicionar outro serviço
              </button>
              {!principalSoma && (
                <p id="motivo-principal-nao-soma" className="nota">
                  Este serviço não soma com outro.
                </p>
              )}
              {somando && principalSoma && (
                <fieldset id="painel-somar" className="painel-somar">
                  <legend data-contexto={servico.nome.split(" ")[0]}>Adicionar serviço</legend>
                  <p className="nota">
                    Some até {MAXIMO_DE_SERVICOS} serviços. Cada um ocupa 1 hora seguida na agenda do{" "}
                    {primeiroNomeDoEduardo ?? "Eduardo"}.
                  </p>
                  <div className="lista opcoes">
                    {/* C03: os escolhidos vêm primeiro, na ordem da escolha; os outros seguem na ordem do catálogo */}
                    {[...escolhidos, ...catalogo.filter((s) => !idsEscolhidos.includes(s.id))].map((s) => {
                      const principal = s.id === servicoId;
                      const marcado = idsEscolhidos.includes(s.id);
                      const naoSoma = s.somaComOutro === false && !principal;
                      const motivoGrupo = principal ? undefined : motivoDeGrupoDe(s);
                      const cheio = !marcado && idsEscolhidos.length >= MAXIMO_DE_SERVICOS;
                      const duracao = principal ? "escolhido" : `+${duracaoEmTexto(s.duracaoMin)}`;
                      const preco = precoSemCentavos(formatarPreco(s));
                      return (
                        <label
                          key={s.id}
                          className="opcao"
                          data-desabilitado={principal || naoSoma || cheio || Boolean(motivoGrupo)}
                        >
                          <input
                            type="checkbox"
                            checked={marcado}
                            disabled={principal || naoSoma || cheio || Boolean(motivoGrupo)}
                            aria-label={
                              principal
                                ? `${s.nome}, serviço principal, já escolhido`
                                : `${s.nome}, ${duracao}, ${preco}`
                            }
                            aria-describedby={
                              naoSoma ? `motivo-nao-soma-${s.id}` : motivoGrupo ? `motivo-grupo-${s.id}` : undefined
                            }
                            onChange={() => alternarAdicional(s.id)}
                          />
                          <span>
                            <strong>{s.nome}</strong>
                            <br />
                            <span className="hora">{duracao}</span> · <span className="preco">{preco}</span>
                            {naoSoma && (
                              <>
                                <br />
                                <span id={`motivo-nao-soma-${s.id}`} className="nota">
                                  Não soma com outro serviço
                                </span>
                              </>
                            )}
                            {motivoGrupo && (
                              <>
                                <br />
                                <span id={`motivo-grupo-${s.id}`} className="nota">
                                  {motivoGrupo}
                                </span>
                              </>
                            )}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <div className="quanto-tempo">
                    <h3 id="quanto-tempo">Quanto tempo ocupa</h3>
                    <ol aria-labelledby="quanto-tempo">
                      {escolhidos.map((_, i) => {
                        const ate = escolhidos.slice(0, i + 1);
                        const minutos = ate.reduce((n, s) => n + s.duracaoMin, 0);
                        const centavos = ate.reduce((n, s) => n + s.precoCentavos, 0);
                        const rotulo =
                          i === 0 ? `Só ${nomeCurto(ate[0].nome)}` : ate.map((s) => nomeCurto(s.nome)).join(" + ");
                        return (
                          <li key={rotulo} aria-current={i === escolhidos.length - 1 ? "true" : undefined}>
                            <span>{rotulo}</span>{" "}
                            <span>
                              {duracaoEmTexto(minutos, true)} · {precoDaSoma(centavos)}
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                  {linhaDoWhatsapp}
                  <div className="painel-somar-rodape">
                    <p className="painel-somar-total">
                      Total <strong>{precoDaSoma(somaCentavos)}</strong>
                    </p>
                    <Botao variante="principal" onClick={verHorarios}>
                      Ver horários
                    </Botao>
                  </div>
                </fieldset>
              )}
            </div>
          )}
          {!(somando && principalSoma) && linhaDoWhatsapp}
        </section>

        {barbeiros.dados && barbeiros.dados.length > 1 && (
          <section aria-labelledby="passo-barbeiro">
            <h2 id="passo-barbeiro" className="rotulo-secao">
              Barbeiro
            </h2>
            <div role="radiogroup" aria-labelledby="passo-barbeiro" className="lista opcoes barbeiros-cartoes">
              {[{ id: "", nomeExibicao: "Qualquer barbeiro" }, ...barbeiros.dados].map((b) => (
                <label key={b.id || "qualquer"} className="opcao">
                  <input
                    type="radio"
                    name="barbeiro"
                    value={b.id}
                    checked={barbeiroId === b.id}
                    onChange={() => setBarbeiroId(b.id)}
                  />
                  <span>
                    <strong>{b.nomeExibicao}</strong>
                  </span>
                </label>
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="passo-dia">
          <h2 id="passo-dia" className="rotulo-secao">
            Próximo dia livre
          </h2>
          {duracaoDoPedido > 60 && (
            <p className="nota">Só aparecem horários com {duracaoEmTexto(duracaoDoPedido)} livres seguidas.</p>
          )}
          <div className="fila-dias-caixa">
            <div
              role={servicoId ? "radiogroup" : undefined}
              aria-labelledby={servicoId ? "passo-dia" : undefined}
              className="fila-dias"
              data-lendo={lendoDias}
            >
              {fila.map((dia) => {
                const p = partesDoDia(dia);
                return (
                  <label key={dia} className="dia-chip" data-livre={(semana?.[dia]?.livres ?? 0) > 0 ? "sim" : "nao"}>
                    <input
                      type="radio"
                      name="dia"
                      value={dia}
                      className="radio-do-chip"
                      checked={data === dia}
                      onChange={() => escolherDia(dia)}
                    />
                    <span className="dia-chip-semana">{p.semana}</span>{" "}
                    <span className="dia-chip-numero">{p.numero}</span> <span className="dia-chip-mes">{p.mes}</span>
                  </label>
                );
              })}
              {lendoDias &&
                Array.from({ length: Math.max(0, tamanhoDaFila - fila.length) }, (_, i) => (
                  <span key={`espera-${i}`} className="dia-chip dia-chip-espera" aria-hidden="true" />
                ))}
            </div>
            {/* um só aviso de carregamento, na primeira leitura: "Ver mais dias" não o repete */}
            <p role="status" className="so-leitor">
              {lendoDias && janelas === 1 ? TEXTOS.carregando : ""}
            </p>
          </div>
          {/* CLS: a linha dos avisos e do "Ver mais dias" sempre existe, com a altura de um alvo de toque (min-height no CSS) */}
          <div className="fila-rodape">
            {!servicoId && <p className="nota">Escolha o serviço para ver os dias livres.</p>}
            {servicoId && semanaFalhou && (
              <>
                <p role="alert" className="nota">
                  Não foi possível carregar os dias.
                </p>
                <button type="button" className="link-botao" onClick={tentarDeNovo}>
                  Tentar de novo
                </button>
              </>
            )}
            {servicoId && semanaCompleta && !semanaFalhou && fila.length === 0 && (
              <p role="status" className="nota">
                Sem horário livre nos próximos dias.
              </p>
            )}
            <button type="button" className="link-botao" hidden={!verMaisDias} onClick={() => setJanelas((j) => j + 1)}>
              Ver mais dias
            </button>
          </div>
          <div className="campo">
            <label htmlFor="data">Outro dia</label>
            <input
              id="data"
              type="date"
              lang="pt-BR"
              min={hoje}
              max={limite}
              value={data}
              onChange={(e) => escolherDia(e.target.value)}
              onInput={(e) => escolherDia((e.target as HTMLInputElement).value)}
              aria-describedby={
                `${dataValida ? "data-escolhida " : ""}${antesDeHoje ? "data-erro" : ""}`.trim() || undefined
              }
              aria-invalid={antesDeHoje ? true : undefined}
            />
            {dataValida && !antesDeHoje && (
              <p id="data-escolhida" className="nota">
                Data escolhida: {formatarDataLonga(`${data}T12:00:00-03:00`)}
              </p>
            )}
            {antesDeHoje && (
              <p id="data-erro" className="campo-erro">
                Escolha um dia de hoje em diante.
              </p>
            )}
            {avisoLimite && (
              <p role="status" id="data-limite" className="nota">
                {TEXTOS.limiteDeDatas(dataBr(avisoLimite))}
              </p>
            )}
            {disponibilidade.erro && !disponibilidade.erro.acordando && (
              <AvisoDeErro erro={disponibilidade.erro} id="data-erro-api" />
            )}
          </div>
        </section>

        {servicoId && !disponibilidade.erro && (
          <section aria-labelledby="passo-horario">
            <h2 id="passo-horario" className="rotulo-secao" tabIndex={-1}>
              {diaDosHorarios ? `Horários de ${diaDosHorarios}` : "Horários"}
            </h2>
            <div className="grade-horarios">
              {dataValida && (
                <EstadoDaConsulta consulta={disponibilidade}>
                  {(d) => {
                    const dia = `${d.data}T12:00:00Z`;
                    // D-25E-7: equipe fechada traz só o dono (e a tela não mostra mais ninguém); liberada mostra a caixa do dono
                    const donoDoDia = d.barbeiros.find((b) => b.dono === true);
                    const visiveis =
                      d.equipeLiberada === false ? d.barbeiros.filter((b) => b.dono === true) : d.barbeiros;
                    const equipeAberta = d.equipeLiberada === true && donoDoDia !== undefined;
                    const grupos = visiveis
                      .map((b) => ({ ...b, horarios: b.horarios.filter((h) => h !== ocupado) }))
                      .filter((b) => b.horarios.length > 0);
                    // E18: dia aberto sem nenhum horário (cheio, ou uma folga de parte do dia tirou todos) fica "cheio", nunca
                    // "Fechado"; só o dia com o expediente fechado diz "Fechado", e sem o motivo
                    const proximoDoDono = equipeAberta ? d.proximoHorarioDoDono : null;
                    const primeiroNomeDoDono = donoDoDia?.nomeExibicao.split(" ")[0];
                    const diaDoProximo = proximoDoDono ? diaNoFuso(new Date(proximoDoDono), d.fuso) : undefined;
                    const semanaDoProximo = proximoDoDono ? formatarDiaDaSemana(proximoDoDono, d.fuso) : "";
                    const semanaDoDia = formatarDiaDaSemana(dia, d.fuso);
                    const avisoDoDono = equipeAberta && (
                      <div className="equipe-do-dia">
                        <p className="etiqueta">
                          {capitalizar(semanaDoDia)}, {Number(d.data.slice(8, 10))} · com o {primeiroNomeDoDono}
                        </p>
                        <div className="caixa-equipe">
                          <p>
                            <strong>Os horários do {primeiroNomeDoDono} neste dia já estão completos</strong>
                          </p>
                          {proximoDoDono && (
                            <p>
                              O próximo horário disponível com ele é {semanaDoProximo},{" "}
                              {formatarDataCurta(proximoDoDono, d.fuso)}, às {formatarHora(proximoDoDono, d.fuso)}
                            </p>
                          )}
                        </div>
                        {proximoDoDono && diaDoProximo && (
                          <Botao variante="principal" onClick={() => escolherDia(diaDoProximo)}>
                            Agendar com o {primeiroNomeDoDono} {naSemana(semanaDoProximo)},{" "}
                            {Number(diaDoProximo.slice(8, 10))}
                          </Botao>
                        )}
                        {grupos.length > 0 && <p className="rotulo-secao">Ou {naSemana(semanaDoDia)}, com a equipe</p>}
                      </div>
                    );
                    if (grupos.length === 0)
                      return (
                        <div>
                          {avisoDoDono}
                          <p role="status">
                            {diaFechado(d)
                              ? textoDoDiaFechado(d.data, d.barbeiros[0]?.expediente?.motivoFechado)
                              : TEXTOS.diaCheio}
                          </p>
                          <Botao
                            onClick={() => void procurarProximoDiaComHorario(dataValida ? data : hoje)}
                            disabled={procurando}
                          >
                            {procurando ? "Procurando…" : "Ver o próximo dia com horário"}
                          </Botao>
                          {buscadoAte && (
                            <>
                              <Aviso tipo="aviso">{TEXTOS.buscaSemHorario}</Aviso>
                              <Botao
                                onClick={() => void procurarProximoDiaComHorario(buscadoAte)}
                                disabled={procurando}
                              >
                                Procurar mais {DIAS_DA_BUSCA} dias
                              </Botao>{" "}
                              <Botao onClick={() => document.getElementById("data")?.focus()}>
                                Escolher em Outro dia
                              </Botao>
                            </>
                          )}
                        </div>
                      );
                    const livres = grupos.reduce((n, g) => n + g.horarios.length, 0);
                    return (
                      <>
                        {avisoDoDono}
                        <div role="radiogroup" aria-labelledby="passo-horario">
                          <p className="etiqueta">
                            {livres} {livres === 1 ? "horário livre" : "horários livres"}
                          </p>
                          {grupos.map((b) => (
                            <div
                              key={b.barbeiroId}
                              role="group"
                              className={equipeAberta ? "grupo-equipe" : "grupo-dono"}
                              aria-label={`Horários de ${b.nomeExibicao}, ${formatarDiaDaSemana(dia, d.fuso)} ${formatarDataCurta(dia, d.fuso)}`}
                            >
                              <h3>{b.nomeExibicao}</h3>
                              {equipeAberta && b.dono !== true && <p className="nota">Equipe Altas Horas</p>}
                              {b.expediente?.aberto && b.expediente.inicio && b.expediente.fim && (
                                <p className="nota">
                                  Atende das {horaCurta(b.expediente.inicio, fusoDoDia)} às{" "}
                                  {horaCurta(b.expediente.fim, fusoDoDia)}
                                </p>
                              )}
                              {PERIODOS.map((periodo) => {
                                const almoco = b.expediente?.almoco;
                                const noAlmoco = (iso: string) =>
                                  !!almoco &&
                                  new Date(iso).getTime() >= new Date(almoco.inicio).getTime() &&
                                  new Date(iso).getTime() < new Date(almoco.fim).getTime();
                                const todos = comIndisponiveis(b.horarios).filter((h) => !noAlmoco(h.inicio));
                                const chips = todos.filter(
                                  (h) => periodoDe(formatarHora(h.inicio, fusoDoDia)) === periodo,
                                );
                                if (!chips.some((h) => h.livre)) return null;
                                // AF-11: a faixa "Fechado · 12h às 13h" entra antes do primeiro período que começa depois do almoço
                                const primeiroDepois = PERIODOS.find((p) =>
                                  todos.some(
                                    (h) =>
                                      h.livre &&
                                      periodoDe(formatarHora(h.inicio, fusoDoDia)) === p &&
                                      !!almoco &&
                                      new Date(h.inicio).getTime() >= new Date(almoco.fim).getTime(),
                                  ),
                                );
                                const faixa = almoco && primeiroDepois === periodo && (
                                  <p className="faixa-fechado">
                                    Fechado · {horaCurta(almoco.inicio, fusoDoDia)} às{" "}
                                    {horaCurta(almoco.fim, fusoDoDia)}
                                  </p>
                                );
                                return (
                                  <Fragment key={periodo}>
                                    {faixa}
                                    <div role="group" aria-label={periodo} className="periodo-horarios">
                                      <h4>{periodo}</h4>
                                      <div className="horarios horarios-chips">
                                        {chips.map((h) =>
                                          h.livre ? (
                                            <label
                                              key={h.inicio}
                                              className="botao botao-secundario horario chip-horario"
                                            >
                                              <input
                                                type="radio"
                                                name="horario"
                                                value={`${b.barbeiroId}|${h.inicio}`}
                                                className="radio-do-chip"
                                                checked={sel?.inicio === h.inicio && sel.barbeiroId === b.barbeiroId}
                                                onChange={() =>
                                                  setEscolhido({ chave, barbeiroId: b.barbeiroId, inicio: h.inicio })
                                                }
                                              />
                                              {formatarHora(h.inicio, fusoDoDia)}
                                            </label>
                                          ) : (
                                            <label
                                              key={h.inicio}
                                              className="botao botao-secundario horario chip-horario chip-indisponivel"
                                            >
                                              <input
                                                type="radio"
                                                name="horario"
                                                value={`${b.barbeiroId}|${h.inicio}`}
                                                className="radio-do-chip"
                                                disabled
                                                checked={false}
                                                onChange={() => undefined}
                                              />
                                              {formatarHora(h.inicio, fusoDoDia)}
                                              <span className="so-leitor"> indisponível</span>
                                            </label>
                                          ),
                                        )}
                                      </div>
                                    </div>
                                  </Fragment>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      </>
                    );
                  }}
                </EstadoDaConsulta>
              )}
            </div>
          </section>
        )}

        {modoWhatsapp && sel && servico && (
          <>
            {!nomeDaSessao && (
              <Campo
                ref={campoNome}
                id="nome-no-pedido"
                rotulo="Seu nome"
                autoComplete="name"
                value={nomeNoPedido}
                onChange={(e) => {
                  setNomeNoPedido(e.target.value);
                  setErroNome(undefined);
                }}
                erro={erroNome}
                ajuda="O nome só vai na mensagem do WhatsApp. Não guardamos."
              />
            )}
            {textoDoPedido && (
              <div className="mensagem-pronta">
                <p className="rotulo-secao">Mensagem que vai pronta</p>
                <p className="mensagem-pronta-texto">{textoDoPedido}</p>
              </div>
            )}
            {hrefDaReserva && (
              <p className="nota">
                Prefere pagar pelo app? <Link href={hrefDaReserva}>Reservar este horário</Link>
              </p>
            )}
          </>
        )}
        <p className="nota">{TEXTOS.notaAgendar}</p>
        {!modoWhatsapp && (
          <>
            <p className="nota">
              Pagamento antecipado por Pix ou cartão. Você terá um prazo curto para pagar, que aparece na próxima etapa;
              sem pagamento nesse prazo, o horário volta para a agenda.
            </p>
          </>
        )}
      </div>
    </>
  );

  if (!modoWhatsapp) {
    return (
      <div className="agendar-grade">
        <div className="agendar-principal">{conteudo}</div>
        {/* A43: UM só elemento, o cartão lateral (60rem em diante) e o rodapé fixo (abaixo disso), pelo CSS. */}
        <aside
          aria-labelledby="t-seu-agendamento"
          className="resumo-fixo seu-agendamento"
          data-pronto={revelado}
          data-barra="linha"
        >
          <h2 id="t-seu-agendamento" className="seu-agendamento-titulo">
            Seu agendamento
          </h2>
          {/* A44: o texto muda uma vez por escolha; o contador do Pix não é aria-live (quem anuncia é a caixa do último minuto). */}
          <p className="seu-agendamento-linha" aria-hidden={sel ? true : undefined} data-vazio={!sel}>
            <span className="seu-agendamento-texto">{linhaDoCartao}</span>
            {sel && precoDoCartao && (
              <>
                {" "}
                <span className="seu-agendamento-preco">{precoDoCartao}</span>
              </>
            )}
          </p>
          {/* só anuncia quando a escolha vira um valor definido; trocar de dia (sem horário) não anuncia nada */}
          <p className="so-leitor" aria-live="polite" aria-atomic="true">
            {sel ? `${linhaDoCartao}${precoDoCartao ? ` ${precoDoCartao}` : ""}` : ""}
          </p>
          <dl className="seu-agendamento-dados">
            <dt>{somaVarios ? "Serviços" : "Serviço"}</dt>
            <dd>{nomeDosServicos ?? "-"}</dd>
            <dt>Duração</dt>
            <dd>{servico ? duracaoEmTexto(somaVarios ? somaDuracao : servico.duracaoMin) : "-"}</dd>
            <dt>Com</dt>
            <dd>{barbeiroDoCartao ?? "-"}</dd>
            <dt>Dia</dt>
            <dd>{sel ? `${diaDoCartao} · ${formatarHora(sel.inicio, fusoDoDia)}` : (diaDoCartao ?? "-")}</dd>
            <dt>Total</dt>
            <dd className="seu-agendamento-total">{precoDoCartao ?? "-"}</dd>
          </dl>
          <Botao variante="principal" disabled={!sel} onClick={continuar}>
            Continuar
          </Botao>
          <p className="nota seu-agendamento-nota">
            O pagamento é feito agora, por Pix ou cartão. Pagou, o horário é seu.
          </p>
        </aside>
      </div>
    );
  }

  // C10 e D07: o mesmo cartão "Seu agendamento" (rodapé fixo no celular, lateral no computador) com "Pedir este horário no WhatsApp".
  return (
    <div className="agendar-grade">
      {/* CLS: o título, o aviso e o botão do WhatsApp dependem dos barbeiros; a tela espera por eles invisível no lugar. */}
      <div className="agendar-principal" data-pronto={revelado}>
        {/* o aviso fica no alto da tela, que não se move quando o título e o botão do WhatsApp chegam */}
        <AvisoDeEspera revelado={revelado} />
        {conteudo}
      </div>
      <SeuAgendamento
        pronto={revelado}
        barra="acao"
        servicos={nomeDosServicos}
        duracaoMin={servico ? (somaVarios ? somaDuracao : servico.duracaoMin) : undefined}
        com={barbeiroDoPedido?.nomeExibicao ?? barbeiroDoCartao}
        inicio={sel?.inicio}
        total={precoDoCartao}
        acao={
          hrefDoPedido ? (
            <a
              href={hrefDoPedido}
              target="_blank"
              rel="noopener noreferrer"
              className="botao botao-principal"
              aria-label="Pedir este horário no WhatsApp (abre o WhatsApp)"
            >
              <Icone nome="conversa" />
              <span>Pedir este horário no WhatsApp</span>
            </a>
          ) : (
            <Botao
              variante="principal"
              disabled={!sel}
              onClick={() => {
                if (nomeDaSessao) return;
                const erro = erroDoNomeNoPedido(nomeNoPedido);
                setErroNome(erro ?? "Informe seu nome.");
                campoNome.current?.focus();
              }}
            >
              Pedir este horário no WhatsApp
            </Botao>
          )
        }
        nota={`O ${nomeNoTitulo ?? "barbeiro"} responde e fecha o horário com você.`}
      />
    </div>
  );
}
