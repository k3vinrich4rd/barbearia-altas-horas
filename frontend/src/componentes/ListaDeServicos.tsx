"use client";
// Serviços e alcance da home (A16, A17). Os dados vêm da API pelo BFF; nada escrito à mão.
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, chamar } from "@/api/cliente";
import type { components } from "@/api/schema";
import { formatarPreco } from "@/api/formato";
import { useConsulta } from "@/api/hooks";
import { ordenarComoOCardapio } from "@/api/ordem-do-cardapio";
import { categoriasDe, categoriaPrincipal, CATEGORIAS, rotuloDaCategoria } from "@/api/regras-de-servico";
import { useAposCarregar } from "./useAposCarregar";
import { TEXTO_DA_ESPERA } from "@/conteudo/historia";
import { EstadoDaConsulta } from "./EstadoDaConsulta";
import { IconeDeServico } from "./IconeDeServico";
import { CabecalhoDeSecao } from "./SecoesDoDesignFinal";

export type Servico = components["schemas"]["Servico"];
export type AlcancePublico = components["schemas"]["AlcancePublico"];

export const buscarServicos = () => chamar(api().GET("/servicos"));

/**
 * "O que fazemos" (Fatia 16, F5, A9 e A10): uma linha por serviço com nome e preço, e a própria linha leva a
 * `/agendar?servicoId=<id>` com o serviço marcado (sem botão "Agendar este serviço" nem link "Ver todos": a lista
 * completa é esta). Com todos os serviços da mesma duração, ela aparece uma vez só, no apoio; com durações diferentes,
 * em cada linha.
 */
const CHAVE_SERVICOS = "altas-horas:servicos";

function lerServicosGuardados(): Servico[] | undefined {
  try {
    const bruto = sessionStorage.getItem(CHAVE_SERVICOS);
    if (!bruto) return undefined;
    const lido: unknown = JSON.parse(bruto);
    return Array.isArray(lido) && lido.length > 0 ? (lido as Servico[]) : undefined;
  } catch {
    return undefined;
  }
}

function guardarServicos(lista: Servico[]) {
  try {
    sessionStorage.setItem(CHAVE_SERVICOS, JSON.stringify(lista));
  } catch {
    // armazenamento indisponível: a próxima visita cai no esqueleto
  }
}

/** "R$ 45,00" vira "R$ 45" (A04): só quando os centavos são zero. */
export function precoSemCentavos(texto: string): string {
  return texto.replace(/,00$/, "");
}

/** A ordem do cardápio (A04 e B04, D245): por categoria, e dentro dela a ordem do cardápio; os criados no painel vêm depois. */
export function ordenarParaTabela(servicos: Servico[]): Servico[] {
  return ordenarComoOCardapio(servicos);
}

function ListaDosServicos({ servicos }: { servicos: Servico[] }) {
  if (servicos.length === 0) return <p>Sem serviços no momento.</p>;
  const ordenados = ordenarParaTabela(servicos);
  return (
    <div className="tabela-precos-grupos">
      {CATEGORIAS.map((categoria) => {
        const doGrupo = ordenados.filter((s) => categoriaPrincipal(s) === categoria);
        if (doGrupo.length === 0) return null;
        return (
          <div key={categoria} role="group" aria-labelledby={`tabela-${categoria}`} className="grupo-da-tabela">
            <h3 id={`tabela-${categoria}`} className="grupo-da-tabela-titulo">
              {rotuloDaCategoria(categoria)}
            </h3>
            <ItensDoGrupo servicos={doGrupo} />
          </div>
        );
      })}
    </div>
  );
}

function ItensDoGrupo({ servicos }: { servicos: Servico[] }) {
  return (
    <ul className="lista-servicos tabela-precos">
      {servicos.map((s) => (
        <li key={s.id}>
          <span className="icone-circulo" aria-hidden="true">
            <IconeDeServico nome={s.nome} />
          </span>
          <span className="linha-servico-corpo">
            <span className="linha-servico-nome">{s.nome}</span>
            <span className="hora">{s.duracaoMin} min</span>
            {categoriasDe(s).length > 1 && (
              <span className="nota">
                também em{" "}
                {categoriasDe(s)
                  .slice(1)
                  .map((c) => rotuloDaCategoria(c))
                  .join(" e ")}
              </span>
            )}
          </span>
          <span className="preco">{precoSemCentavos(formatarPreco(s))}</span>
          <Link href={`/agendar?servicoId=${s.id}`} className="agendar-servico" aria-label={`Agendar ${s.nome}`}>
            <span className="agendar-texto">Agendar</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A faixa de espera do PDF (A04): ocupa o lugar da tabela (altura reservada, sem CLS) até os serviços chegarem. */
function FaixaDeEspera() {
  return (
    <div className="espera-elegante" role="status" aria-busy="true">
      <span className="barra-girando" aria-hidden="true" />
      <span>{TEXTO_DA_ESPERA}</span>
    </div>
  );
}

/**
 * Serviços da home (Fatia 25B, D237; telas A04 e B04): a "Tabela de preços" com os serviços da API, na ordem do PDF, com
 * ícone em círculo, duração, preço em serifa e o link "Agendar" para `/agendar?servicoId=<id>`. Os nomes são os da API
 * (a correção por migração é da 25G).
 */
export function ServicosDaHome() {
  // Abaixo da dobra: o pedido sai depois do primeiro quadro (a faixa de espera já segura o lugar da tabela).
  const depoisDoLoad = useAposCarregar();
  const consulta = useConsulta(buscarServicos, [], depoisDoLoad);
  const [guardados, setGuardados] = useState<Servico[] | undefined>();
  useEffect(() => {
    setGuardados(lerServicosGuardados());
  }, []);
  useEffect(() => {
    if (consulta.dados && consulta.dados.length > 0) {
      guardarServicos(consulta.dados);
      setGuardados(consulta.dados);
    }
  }, [consulta.dados]);

  const lista = consulta.dados ?? guardados;
  const confirmando = Boolean(lista) && (consulta.carregando || consulta.acordando);
  const duracoes = new Set((lista ?? []).map((s) => s.duracaoMin));
  const apoio =
    lista && duracoes.size > 1
      ? "Toque em um serviço para ver os horários."
      : `Todos os atendimentos têm ${duracoes.size === 1 ? [...duracoes][0] : 60} minutos, com um cliente por vez.`;

  return (
    <section id="servicos" aria-labelledby="servicos-titulo" className="secao secao-servicos">
      <CabecalhoDeSecao
        numero="02"
        rotulo="Serviços"
        id="servicos-titulo"
        titulo={
          <>
            Tabela de <em>preços</em>
          </>
        }
        apoio={apoio}
      />
      <div className="tabela-reserva">
        {lista ? (
          <>
            <ListaDosServicos servicos={lista} />
            {confirmando && (
              <p role="status" className="nota">
                Confirmando os preços…
              </p>
            )}
          </>
        ) : consulta.erro && !consulta.acordando ? (
          <EstadoDaConsulta consulta={consulta}>{() => null}</EstadoDaConsulta>
        ) : (
          <>
            <FaixaDeEspera />
            {consulta.acordando && <EstadoDaConsulta consulta={consulta}>{() => null}</EstadoDaConsulta>}
          </>
        )}
      </div>
    </section>
  );
}

/** "cerca de 15%" ou "menos de 5%": a faixa que a API manda, nunca um número de pessoas (A50, ADR 0014). */
export function textoDaFaixa(faixa: string): string {
  return faixa === "<5" ? "menos de 5%" : `cerca de ${faixa}%`;
}

/**
 * "De onde vêm nossos clientes" (Fatia 11, A50, e Fatia 16, A8): o bloco só existe com dados que passam no k (ADR 0014).
 * Com dados, os municípios; ao clicar, os bairros com a faixa de porcentagem, só o nome ou o "Outros bairros" sem faixa.
 * NUNCA número de pessoas. Sem dados (lista vazia, erro ou limite) ou carregando, a seção não aparece: uma seção vazia
 * ocupava uma rolagem inteira sem finalidade (Fatia 16, R5).
 */
export function AlcanceDaHome() {
  // undefined = ainda carregando; null = sem dados (vazio ou erro)
  const [alcance, setAlcance] = useState<AlcancePublico | null | undefined>();
  const [aberto, setAberto] = useState<string | undefined>();
  useEffect(() => {
    let vivo = true;
    chamar(api().GET("/alcance")).then(
      (dados) => vivo && setAlcance(dados.regioes.length > 0 ? dados : null),
      () => vivo && setAlcance(null),
    );
    return () => {
      vivo = false;
    };
  }, []);
  if (!alcance) return null;
  return (
    <section id="alcance" aria-labelledby="alcance-titulo" className="secao">
      <p className="sobretitulo">Clientes da região</p>
      <h2 id="alcance-titulo">De onde vêm nossos clientes</h2>
      <ul className="lista-regioes">
        {alcance.regioes.map((r) => {
          const lista = `bairros-${r.codigoIbge}`;
          const expandido = aberto === r.codigoIbge;
          return (
            <li key={r.codigoIbge}>
              <button
                type="button"
                className="botao botao-secundario"
                aria-expanded={expandido}
                aria-controls={lista}
                onClick={() => setAberto(expandido ? undefined : r.codigoIbge)}
              >
                {r.cidade} - {r.uf}
              </button>
              {expandido && (
                <ul id={lista} className="lista-bairros" aria-label={`Bairros de ${r.cidade}`}>
                  {r.bairrosComFaixa.length === 0 && <li>Ainda sem bairros para mostrar.</li>}
                  {r.bairrosComFaixa.map((b) => (
                    <li key={b.bairro}>
                      {b.bairro}
                      {b.faixaPercentual ? (
                        <span className="destaque"> · {textoDaFaixa(b.faixaPercentual)}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
