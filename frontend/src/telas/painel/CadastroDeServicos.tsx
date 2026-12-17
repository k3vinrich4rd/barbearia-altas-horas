"use client";
// Serviços do painel (A49; Fatia 25D, E06, E07 e F03): lista com os inativos marcados, criar e editar. Preço digitado vira
// centavos inteiros sem float; a duração é sempre em horas cheias (1 ou 2 horas, como o contrato 1.15.0 exige) e a chave
// "Pode somar com outro serviço" é o `somaComOutro`. Nenhum serviço é apagado: sai de cena com ativo = false.
import { useEffect, useState, type FormEvent } from "react";
import { api, chamar } from "@/api/cliente";
import { ErroApi } from "@/api/erro";

import { centavosDoTexto, textoDeCentavos } from "@/api/formato-painel";
import { useConsulta, useEnvio } from "@/api/hooks";
import { mensagemDoErro } from "@/api/mensagens";
import { Aviso, AvisoDeErro } from "@/componentes/Aviso";
import { Botao } from "@/componentes/Botao";
import { duracaoEmTexto, reais } from "./formatos-25d";
import { Campo } from "@/componentes/Campo";
import { Selecao } from "@/componentes/CamposDoPainel";
import { EstadoDaConsulta } from "@/componentes/EstadoDaConsulta";
import type { ServicoAdmin } from "./tipos";

type Campos = "nome" | "duracaoMin" | "preco";

export function CadastroDeServicos() {
  const lista = useConsulta(() => chamar(api().GET("/admin/servicos")), []);
  const [editando, setEditando] = useState<ServicoAdmin | "novo" | null>(null);
  const [mensagem, setMensagem] = useState("");
  const [nome, setNome] = useState("");
  const [duracao, setDuracao] = useState("60");
  const [preco, setPreco] = useState("");
  const [ativo, setAtivo] = useState(true);
  const [soma, setSoma] = useState(true);
  const [erros, setErros] = useState<Partial<Record<Campos, string>>>({});
  const envio = useEnvio();

  function abrir(servico: ServicoAdmin | "novo") {
    envio.limparErro();
    setErros({});
    setMensagem("");
    setEditando(servico);
    if (servico === "novo") {
      setNome("");
      setDuracao("60");
      setPreco("");
      setAtivo(true);
      setSoma(true);
    } else {
      setNome(servico.nome);
      setDuracao(String(servico.duracaoMin));
      setPreco(textoDeCentavos(servico.precoCentavos));
      setAtivo(servico.ativo);
      setSoma(servico.somaComOutro !== false);
    }
  }

  // depois do 409, a lista recarregada traz a version atual: o formulário aberto passa a usá-la (o que foi digitado fica)
  useEffect(() => {
    if (envio.erro?.code !== "CONFLITO_DE_VERSAO" || editando === null || editando === "novo") return;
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
    if (Object.keys(novos).length > 0 || centavos === null || editando === null) return;
    const corpo = {
      nome: nome.trim(),
      duracaoMin: minutos,
      precoCentavos: centavos,
      somaComOutro: soma,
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
      setMensagem("Serviço salvo.");
      setEditando(null);
      lista.recarregar();
    }
  }

  const erroApi = envio.erro;
  /** Serviço antigo fora de hora cheia: a lista ganha uma opção extra com a duração de hoje (D-25D-7). */
  const duracaoAntiga = editando !== null && editando !== "novo" && ![60, 120].includes(editando.duracaoMin);
  const doCampo = (campo: Campos): string | undefined =>
    erros[campo] ??
    (erroApi?.code === "NOME_JA_EXISTE" && campo === "nome" ? mensagemDoErro(erroApi) : undefined) ??
    (erroApi?.code === "VALIDACAO_INVALIDA" ? erroApi.doCampo(campo === "preco" ? "precoCentavos" : campo) : undefined);
  const erroDeLinha =
    erroApi && erroApi.code !== "NOME_JA_EXISTE" && erroApi.code !== "VALIDACAO_INVALIDA" ? erroApi : undefined;

  return (
    <section aria-labelledby="t-servicos" className="cadastro-secao">
      <div className="secao-cabecalho">
        <h2 id="t-servicos">Serviços</h2>
        <Botao variante="principal" onClick={() => abrir("novo")}>
          <span aria-hidden="true">+</span> Novo serviço
        </Botao>
      </div>
      {mensagem && <Aviso tipo="sucesso">{mensagem}</Aviso>}
      {erroDeLinha?.code === "CONFLITO_DE_VERSAO" && (
        <Aviso tipo="aviso">
          Alguém alterou este serviço antes de você. Atualizamos a versão: confira os campos e salve de novo.
        </Aviso>
      )}
      <EstadoDaConsulta consulta={lista}>
        {(servicos) => (
          <div className="tabela-rolavel" tabIndex={0} role="region" aria-label="Tabela de serviços">
            <table>
              <caption>Serviços, inclusive os inativos</caption>
              <thead>
                <tr>
                  <th scope="col">Nome</th>
                  <th scope="col">Duração</th>
                  <th scope="col">Preço</th>
                  <th scope="col">Soma com outro</th>
                  <th scope="col">Ativo</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {servicos.map((s) => (
                  <tr key={s.id} data-ativo={s.ativo}>
                    <th scope="row">{s.nome}</th>
                    <td>{duracaoEmTexto(s.duracaoMin)}</td>
                    <td className="preco">{reais(s.precoCentavos)}</td>
                    <td>{s.somaComOutro === false ? "não" : "sim"}</td>
                    <td>
                      <span className="etiqueta" data-status={s.ativo ? "confirmado" : "cancelado"}>
                        {s.ativo ? "sim" : "não"}
                      </span>
                    </td>
                    <td>
                      <Botao aria-label={`Editar ${s.nome}`} onClick={() => abrir(s)}>
                        Editar
                      </Botao>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </EstadoDaConsulta>

      {editando !== null && (
        <form
          onSubmit={salvar}
          noValidate
          aria-label={editando === "novo" ? "Novo serviço" : `Editar ${editando.nome}`}
        >
          <h3>{editando === "novo" ? "Novo serviço" : `Editar ${editando.nome}`}</h3>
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
            ajuda="Sempre em horas cheias: 1 hora, 2 horas."
          >
            <option value="60">1 hora</option>
            <option value="120">2 horas</option>
            {duracaoAntiga && (
              <option value={String(editando.duracaoMin)}>{editando.duracaoMin} min (ajuste para hora cheia)</option>
            )}
          </Selecao>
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
          <div className="chave">
            <input id="s-soma" type="checkbox" role="switch" checked={soma} onChange={(e) => setSoma(e.target.checked)} />
            <label htmlFor="s-soma">
              Pode somar com outro serviço <small>entra como +1 hora junto com corte ou barba</small>
            </label>
          </div>
          <div className="acoes">
            <Botao type="submit" variante="principal" disabled={envio.enviando}>
              Salvar serviço
            </Botao>
            <Botao disabled={envio.enviando} onClick={() => setEditando(null)}>
              Cancelar
            </Botao>
          </div>
        </form>
      )}
    </section>
  );
}
