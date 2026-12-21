"use client";
// Serviços do painel (A49; Fatia 25D, E06, E07 e F03): lista com os inativos marcados, criar e editar. Preço digitado vira
// centavos inteiros sem float; a duração é sempre em horas cheias (1 ou 2 horas, como o contrato 1.15.0 exige) e a chave
// "Pode somar com outro serviço" é o `somaComOutro`. Nenhum serviço é apagado: sai de cena com ativo = false.
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api, chamar } from "@/api/cliente";
import { ErroApi } from "@/api/erro";

import { centavosDoTexto, textoDeCentavos } from "@/api/formato-painel";
import { useConsulta, useEnvio } from "@/api/hooks";
import { mensagemDoErro } from "@/api/mensagens";
import { CATEGORIAS, rotuloDaCategoria, type Categoria } from "@/api/regras-de-servico";
import { Aviso, AvisoDeErro } from "@/componentes/Aviso";
import { Botao } from "@/componentes/Botao";
import { duracaoEmTexto, reais } from "./formatos-25d";
import { Campo } from "@/componentes/Campo";
import { Selecao } from "@/componentes/CamposDoPainel";
import { EstadoDaConsulta } from "@/componentes/EstadoDaConsulta";
import type { ServicoAdmin } from "./tipos";

type Campos = "nome" | "duracaoMin" | "preco";

/** `extra` entra na coluna da lista, abaixo da tabela (barbeiros e regras da agenda, sob demanda). */
export function CadastroDeServicos({ extra }: { extra?: ReactNode } = {}) {
  const lista = useConsulta(() => chamar(api().GET("/admin/servicos")), []);
  // No computador o painel "Novo serviço" fica sempre ao lado da tabela (F03); no celular a tela do formulário abre em "+ Novo serviço" (E07).
  const [editando, setEditando] = useState<ServicoAdmin | "novo">("novo");
  const [aberto, setAberto] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [nome, setNome] = useState("");
  const [duracao, setDuracao] = useState("60");
  const [preco, setPreco] = useState("");
  const [ativo, setAtivo] = useState(true);
  const [soma, setSoma] = useState(false);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [grupo, setGrupo] = useState<"" | "CORTE" | "BARBA" | "NENHUM">("");
  const [erroGrupo, setErroGrupo] = useState("");
  const [erroCategorias, setErroCategorias] = useState("");
  const [erros, setErros] = useState<Partial<Record<Campos, string>>>({});
  const envio = useEnvio();

  function abrir(servico: ServicoAdmin | "novo", mostrar = true) {
    envio.limparErro();
    setErros({});
    setErroCategorias("");
    setErroGrupo("");
    setMensagem("");
    setEditando(servico);
    setAberto(mostrar);
    if (servico === "novo") {
      setNome("");
      setDuracao("60");
      setPreco("");
      setAtivo(true);
      setSoma(false);
      setCategorias([]);
      setGrupo("");
    } else {
      setNome(servico.nome);
      setDuracao(String(servico.duracaoMin));
      setPreco(textoDeCentavos(servico.precoCentavos));
      setAtivo(servico.ativo);
      setSoma(servico.somaComOutro !== false);
      setCategorias(servico.categorias ?? []);
      setGrupo(servico.grupoExclusivo ?? "NENHUM");
    }
  }

  // depois do 409, a lista recarregada traz a version atual: o formulário aberto passa a usá-la (o que foi digitado fica)
  useEffect(() => {
    if (envio.erro?.code !== "CONFLITO_DE_VERSAO" || editando === "novo") return;
    const atual = lista.dados?.find((x) => x.id === editando.id);
    if (atual && atual.version !== editando.version) setEditando(atual);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lista.dados]);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const novos: Partial<Record<Campos, string>> = {};
    const centavos = centavosDoTexto(preco);
    const minutos = Number(duracao);
    if (nome.trim().length < 2 || nome.trim().length > 80) novos.nome = "O nome deve ter de 2 a 80 caracteres.";
    if (centavos === null) novos.preco = "Informe um preço maior que zero, como 55,90.";
    setErros(novos);
    // sem categoria padrão (A298): o dono escolhe ao menos uma aba do site
    const semCategoria = categorias.length === 0;
    setErroCategorias(semCategoria ? "Escolha ao menos uma categoria (Cabelo, Barba ou Tratamentos)." : "");
    // sem regra de sentido padrão (A300): o dono escolhe uma das três
    const semGrupo = grupo === "";
    setErroGrupo(semGrupo ? "Escolha a regra de sentido do serviço." : "");
    if (Object.keys(novos).length > 0 || centavos === null || semCategoria || semGrupo) return;
    const corpo = {
      nome: nome.trim(),
      duracaoMin: minutos,
      precoCentavos: centavos,
      somaComOutro: soma,
      categorias,
      grupoExclusivo: grupo as "CORTE" | "BARBA" | "NENHUM",
      ...(editando !== "novo" && editando.descricao ? { descricao: editando.descricao } : {}),
    };
    const salvo = await envio.executar(async () => {
      try {
        return editando === "novo"
          ? await chamar(api().POST("/admin/servicos", { body: corpo }))
          : await chamar(
              api().PUT("/admin/servicos/{id}", {
                params: { path: { id: editando.id } },
                body: { ...corpo, ativo, version: editando.version },
              }),
            );
      } catch (falha) {
        // alguém salvou antes: busca a versão atual e fecha o formulário (o próximo "Editar" já leva a version certa)
        if (falha instanceof ErroApi && falha.code === "CONFLITO_DE_VERSAO") lista.recarregar();
        throw falha;
      }
    });
    if (salvo) {
      abrir("novo", false);
      setMensagem("Serviço salvo.");
      lista.recarregar();
    }
  }

  const erroApi = envio.erro;
  /** Serviço antigo fora de hora cheia: a lista ganha uma opção extra com a duração de hoje (D-25D-7). */
  const duracaoAntiga = editando !== "novo" && ![60, 120].includes(editando.duracaoMin);
  const doCampo = (campo: Campos): string | undefined =>
    erros[campo] ??
    (erroApi?.code === "NOME_JA_EXISTE" && campo === "nome" ? mensagemDoErro(erroApi) : undefined) ??
    (erroApi?.code === "VALIDACAO_INVALIDA" ? erroApi.doCampo(campo === "preco" ? "precoCentavos" : campo) : undefined);
  const erroDeLinha =
    erroApi && erroApi.code !== "NOME_JA_EXISTE" && erroApi.code !== "VALIDACAO_INVALIDA" ? erroApi : undefined;

  return (
    <div className="painel-colunas cadastro-servicos" data-form-aberto={aberto || undefined}>
      <div className="painel-colunas-lista">
        <section aria-labelledby="t-servicos" className="cadastro-secao">
          <h2 id="t-servicos" className="so-leitor">
            Serviços
          </h2>
          {mensagem && <Aviso tipo="sucesso">{mensagem}</Aviso>}
          {erroDeLinha?.code === "CONFLITO_DE_VERSAO" && (
            <Aviso tipo="aviso">
              Alguém alterou este serviço antes de você. Atualizamos a versão: confira os campos e salve de novo.
            </Aviso>
          )}
          <EstadoDaConsulta consulta={lista}>
            {(servicos) => (
              <div className="tabela-rolavel" tabIndex={0} role="region" aria-label="Tabela de serviços">
                <table className="tabela-servicos">
                  <caption className="so-leitor">Serviços, inclusive os inativos</caption>
                  <thead>
                    <tr>
                      <th scope="col">Serviço</th>
                      <th scope="col">Duração</th>
                      <th scope="col">Preço</th>
                      <th scope="col">Soma com outro</th>
                      <th scope="col">Ativo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {servicos.map((s) => (
                      <tr
                        key={s.id}
                        data-ativo={s.ativo}
                        data-aberta={editando !== "novo" && editando.id === s.id ? "" : undefined}
                      >
                        <th scope="row">
                          <button
                            type="button"
                            className="agenda-abrir"
                            aria-label={`Editar ${s.nome}`}
                            onClick={() => abrir(s)}
                          >
                            {s.nome}
                          </button>
                        </th>
                        <td className="duracao">{duracaoEmTexto(s.duracaoMin)}</td>
                        <td className="preco">{reais(s.precoCentavos)}</td>
                        <td className="soma" data-soma={s.somaComOutro === false ? "nao" : "sim"}>
                          {s.somaComOutro === false ? "não" : "sim"}
                        </td>
                        <td className="ativo">{s.ativo ? "sim" : "não"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </EstadoDaConsulta>
        </section>
        {extra}
      </div>

      <form
        onSubmit={salvar}
        noValidate
        aria-label={editando === "novo" ? "Novo serviço" : `Editar ${editando.nome}`}
        className="painel-lateral cadastro-formulario"
        data-aberto={aberto || undefined}
      >
        <div className="cadastro-formulario-topo">
          <h2>{editando === "novo" ? "Novo serviço" : `Editar ${editando.nome}`}</h2>
          <span className="so-celular cadastro-formulario-voltar">Serviços</span>
        </div>
        {erroDeLinha && erroDeLinha.code !== "CONFLITO_DE_VERSAO" && <AvisoDeErro erro={erroDeLinha} focar={false} />}
        <Campo
          id="s-nome"
          rotulo="Nome"
          value={nome}
          maxLength={80}
          onChange={(e) => setNome(e.target.value)}
          erro={doCampo("nome")}
        />
        <Campo
          id="s-preco"
          rotulo="Preço (R$)"
          inputMode="decimal"
          value={preco}
          onChange={(e) => setPreco(e.target.value)}
          erro={doCampo("preco")}
          ajuda="Em reais, como 55,90. Vale só para as reservas novas."
        />
        <Selecao
          id="s-duracao"
          rotulo="Duração"
          value={duracao}
          onChange={(e) => setDuracao(e.target.value)}
          erro={doCampo("duracaoMin")}
        >
          <option value="60">1 hora</option>
          <option value="120">2 horas</option>
          {duracaoAntiga && (
            <option value={String(editando.duracaoMin)}>{editando.duracaoMin} min (ajuste para hora cheia)</option>
          )}
        </Selecao>
        <p className="tela-apoio">Sempre em horas cheias: 1 hora, 2 horas.</p>
        <div className="chave">
          <input
            id="s-ativo"
            type="checkbox"
            role="switch"
            checked={ativo}
            disabled={editando === "novo"}
            onChange={(e) => setAtivo(e.target.checked)}
          />
          <label htmlFor="s-ativo">
            Ativo <small>aparece para o cliente agendar</small>
          </label>
        </div>
        <fieldset
          className="cadastro-categorias"
          aria-describedby={erroCategorias ? "s-categorias-erro" : undefined}
          aria-invalid={erroCategorias ? true : undefined}
        >
          <legend>Categorias (abas do site)</legend>
          {CATEGORIAS.map((c) => (
            <label key={c} className="cadastro-categoria">
              <input
                type="checkbox"
                checked={categorias.includes(c)}
                onChange={(e) => {
                  // lê o valor antes: o atualizador roda depois e o React já devolveu o checkbox ao estado controlado
                  const marcou = e.target.checked;
                  setErroCategorias("");
                  setCategorias((atual) => (marcou ? [...atual, c] : atual.filter((x) => x !== c)));
                }}
              />{" "}
              {rotuloDaCategoria(c)}
            </label>
          ))}
          {erroCategorias && (
            <p id="s-categorias-erro" role="alert" className="campo-erro">
              {erroCategorias}
            </p>
          )}
        </fieldset>
        <Selecao
          id="s-grupo"
          rotulo="Regra de sentido"
          value={grupo}
          erro={erroGrupo || undefined}
          onChange={(e) => {
            setErroGrupo("");
            setGrupo(e.target.value as "" | "CORTE" | "BARBA" | "NENHUM");
          }}
        >
          <option value="">Escolha uma opção</option>
          <option value="NENHUM">Soma com tudo</option>
          <option value="CORTE">É um corte (só um corte por horário)</option>
          <option value="BARBA">É barba principal (só uma por horário)</option>
        </Selecao>
        <div className="chave">
          <input id="s-soma" type="checkbox" role="switch" checked={soma} onChange={(e) => setSoma(e.target.checked)} />
          <label htmlFor="s-soma">
            Pode somar com outro serviço <small>entra como +1 hora junto com corte ou barba</small>
          </label>
        </div>
        <div className="acoes cadastro-formulario-acoes">
          <Botao type="submit" variante="principal" disabled={envio.enviando}>
            Salvar serviço
          </Botao>
          {(editando !== "novo" || aberto) && (
            <Botao
              disabled={envio.enviando}
              onClick={() => {
                abrir("novo", false);
              }}
            >
              Cancelar
            </Botao>
          )}
        </div>
      </form>

      <div className="agenda-acao-principal cadastro-novo-servico">
        <Botao variante="principal" onClick={() => abrir("novo")}>
          <span aria-hidden="true">+</span> Novo serviço
        </Botao>
      </div>
    </div>
  );
}
