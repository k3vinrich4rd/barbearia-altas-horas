"use client";
// Equipe (25D-2, D-25D-12; E09, E10, F06): o Eduardo no alto, os profissionais com o estado do acesso e as ações de cada um.
// Só ADMIN. Jornada e folgas continuam em Cadastros; aqui ficam o acesso (convite, desligar) e o texto de como a equipe atende.
import { useState, type FormEvent } from "react";
import { api, chamar } from "@/api/cliente";
import { ErroApi } from "@/api/erro";
import { useConsulta, useEnvio } from "@/api/hooks";
import { Aviso, AvisoDeErro } from "@/componentes/Aviso";
import { Botao } from "@/componentes/Botao";
import { CabecalhoDaTela } from "@/componentes/CabecalhoDaTela";
import { Campo } from "@/componentes/Campo";
import { Dialogo } from "@/componentes/Dialogo";
import { EstadoDaConsulta } from "@/componentes/EstadoDaConsulta";
import { AcoesDeConvite } from "./PainelConvite";
import { primeiroNome } from "./formatos-25d";
import type { BarbeiroAdmin } from "./tipos";

/** "vence em 47 h": as horas que faltam (arredondadas para cima) até o fim do convite, nunca menos de 1. */
export function venceEm(expiraEm: string, agora: Date = new Date()): string {
  const horas = Math.max(1, Math.ceil((new Date(expiraEm).getTime() - agora.getTime()) / 3_600_000));
  return `vence em ${horas} h`;
}

export function PainelEquipe() {
  const lista = useConsulta(() => chamar(api().GET("/admin/barbeiros")), []);
  const [mensagem, setMensagem] = useState("");
  const [desligando, setDesligando] = useState<BarbeiroAdmin | null>(null);
  const [convidando, setConvidando] = useState(false);
  const [nomeNovo, setNomeNovo] = useState("");
  const [erroDoNome, setErroDoNome] = useState("");
  // o barbeiro que acabou de ser cadastrado: a linha dele já abre o convite
  const [novoId, setNovoId] = useState<string | null>(null);
  const envio = useEnvio();
  const cadastro = useEnvio();

  async function convidar(e: FormEvent) {
    e.preventDefault();
    const nome = nomeNovo.trim();
    if (nome.length < 2) {
      setErroDoNome("Digite o nome do profissional (de 2 a 40 letras).");
      return;
    }
    setErroDoNome("");
    const criado = await cadastro.executar(() =>
      chamar(api().POST("/admin/barbeiros", { body: { nomeExibicao: nome } })),
    );
    if (!criado) return;
    setConvidando(false);
    setNomeNovo("");
    setMensagem("");
    setNovoId(criado.id);
    lista.recarregar();
  }

  async function desligar() {
    if (!desligando) return;
    const alvo = desligando;
    const feito = await envio.executar(async () => {
      try {
        return await chamar(
          api().PUT("/admin/barbeiros/{id}", {
            params: { path: { id: alvo.id } },
            body: {
              nomeExibicao: alvo.nomeExibicao,
              ...(alvo.usuarioId ? { usuarioId: alvo.usuarioId } : {}),
              ...(alvo.whatsapp ? { whatsapp: alvo.whatsapp } : {}),
              ativo: false,
              version: alvo.version,
            },
          }),
        );
      } catch (falha) {
        if (falha instanceof ErroApi && falha.code === "CONFLITO_DE_VERSAO") lista.recarregar();
        throw falha;
      }
    });
    if (feito) {
      setDesligando(null);
      setMensagem(`${alvo.nomeExibicao} foi desligado. O histórico fica.`);
      lista.recarregar();
    }
  }

  return (
    <>
      <div className="painel-colunas">
        <div className="painel-colunas-lista">
          <CabecalhoDaTela
            titulo="Equipe"
            contexto={
              lista.dados?.find((b) => b.dono)
                ? `${primeiroNome(lista.dados.find((b) => b.dono)?.nomeExibicao ?? "")} · Dono`
                : undefined
            }
          />
          <div aria-live="polite">{mensagem && <Aviso tipo="sucesso">{mensagem}</Aviso>}</div>
          <div className="equipe-corpo">
            <EstadoDaConsulta consulta={lista}>
              {(barbeiros) => {
                const dono = barbeiros.filter((b) => b.dono);
                const equipe = barbeiros.filter((b) => !b.dono);
                return (
                  <>
                    <h2 className="reserva-rotulo">Barbearia Altas Horas</h2>
                    <ul className="lista equipe-cartoes" aria-label="Equipe">
                      {dono.map((b) => (
                        <li key={b.id} className="item equipe-cartao" data-dono="sim">
                          <span className="equipe-avatar" aria-hidden="true">
                            {b.nomeExibicao.trim().charAt(0).toUpperCase()}
                          </span>
                          <div className="equipe-texto">
                            <p className="equipe-nome">
                              <strong>{b.nomeExibicao}</strong>
                            </p>
                            <p className="campo-ajuda">Fundador · agenda principal · desde 1997</p>
                          </div>
                          <span className="etiqueta">DONO</span>
                        </li>
                      ))}
                      {equipe.map((b) => {
                        const estado = b.ativo ? (b.acesso ?? "SEM_CONTA") : "DESLIGADO";
                        return (
                          <li key={b.id} className="item equipe-cartao">
                            <span className="equipe-avatar" aria-hidden="true">
                              {b.nomeExibicao.trim().charAt(0).toUpperCase()}
                            </span>
                            <div className="equipe-texto">
                              <p className="equipe-nome">
                                <strong>{b.nomeExibicao}</strong>
                              </p>
                              <p className="campo-ajuda">
                                {estado === "ATIVO" && "Acesso ativo · vê só a própria agenda"}
                                {estado === "CONVITE_PENDENTE" &&
                                  `Convite enviado${b.conviteExpiraEm ? ` · ${venceEm(b.conviteExpiraEm)}` : ""}`}
                                {estado === "SEM_CONTA" && "Sem acesso ainda"}
                                {estado === "DESLIGADO" && "Desligado · o histórico fica"}
                              </p>
                            </div>
                            <div className="acoes equipe-acoes">
                              {estado === "ATIVO" && (
                                <Botao
                                  aria-label={`Desligar ${b.nomeExibicao}`}
                                  onClick={() => {
                                    envio.limparErro();
                                    setMensagem("");
                                    setDesligando(b);
                                  }}
                                >
                                  Desligar
                                </Botao>
                              )}
                              <AcoesDeConvite
                                barbeiro={b}
                                rotulos="equipe"
                                gerarAoMontar={b.id === novoId}
                                aoMudar={() => {
                                  setNovoId(null);
                                  lista.recarregar();
                                }}
                                aoAvisar={setMensagem}
                              />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                    <p className="equipe-nota">
                      Quando a sua agenda estiver completa, a equipe atende. Você acompanha todos os horários.
                    </p>
                    <div className="equipe-rodape">
                      <Botao
                        variante="principal"
                        onClick={() => {
                          cadastro.limparErro();
                          setErroDoNome("");
                          setConvidando(true);
                        }}
                      >
                        Convidar profissional
                      </Botao>
                    </div>
                  </>
                );
              }}
            </EstadoDaConsulta>
          </div>
        </div>
      </div>

      {convidando && (
        <Dialogo titulo="Convidar profissional" aoFechar={() => setConvidando(false)} lateral>
          <form onSubmit={convidar} noValidate aria-label="Convidar profissional">
            <p>Digite o nome do profissional. O convite com o link e o QR aparece em seguida.</p>
            <Campo
              id="equipe-nome-novo"
              rotulo="Nome do profissional"
              maxLength={40}
              autoComplete="off"
              value={nomeNovo}
              onChange={(e) => setNomeNovo(e.target.value)}
              erro={
                erroDoNome ||
                (cadastro.erro?.code === "VALIDACAO_INVALIDA" ? cadastro.erro.doCampo("nomeExibicao") : undefined)
              }
            />
            {cadastro.erro && cadastro.erro.code !== "VALIDACAO_INVALIDA" && (
              <AvisoDeErro erro={cadastro.erro} focar={false} />
            )}
            <div className="acoes">
              <Botao type="submit" variante="principal" disabled={cadastro.enviando}>
                Gerar convite
              </Botao>
              <Botao disabled={cadastro.enviando} onClick={() => setConvidando(false)}>
                Voltar
              </Botao>
            </div>
          </form>
        </Dialogo>
      )}

      {desligando && (
        <Dialogo titulo={`Desligar ${desligando.nomeExibicao}`} aoFechar={() => setDesligando(null)}>
          <p>
            Desligar tira o acesso dele ao painel agora e mantém o histórico: as reservas e a auditoria continuam. Se a
            conta for só de barbeiro, ela é desativada e anonimizada (nome e e-mail apagados); se ele também é cliente,
            a conta de cliente segue como está. O WhatsApp comercial some. Para ele voltar a ter acesso, gere um convite
            novo.
          </p>
          {envio.erro && <AvisoDeErro erro={envio.erro} focar={false} />}
          <div className="acoes">
            <Botao variante="principal" disabled={envio.enviando} onClick={desligar}>
              Desligar barbeiro
            </Botao>
            <Botao disabled={envio.enviando} onClick={() => setDesligando(null)}>
              Voltar
            </Botao>
          </div>
        </Dialogo>
      )}
    </>
  );
}
