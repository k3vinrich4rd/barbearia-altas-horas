"use client";
// Convite do barbeiro (Fatia 10B, A36 a A38). AGUARDA DESENHO: layout neutro, só com tokens e os componentes que já existem.
// O código vem no fragmento da URL (#), que nem o servidor nem a prévia de link do WhatsApp recebem; abrir a página NÃO chama
// a API. Depois de lido, o código sai da barra de endereço (history.replaceState) e fica só na memória desta aba.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { aceitarConvite } from "@/api/bff";
import { textoDoCodigo } from "@/api/mensagens";
import { TEXTOS } from "@/conteudo/textos";
import { MENSAGEM_SENHA, senhaValida } from "@/api/validacao";
import { useEnvio } from "@/api/hooks";
import { Aviso } from "@/componentes/Aviso";
import { Botao } from "@/componentes/Botao";
import { Campo } from "@/componentes/Campo";
import { CampoSenha } from "@/componentes/CampoSenha";
import { useSessao } from "@/componentes/Sessao";
import { mascararWhatsapp, soNumeros, whatsappComFormatoValido } from "@/api/formato-painel";

const FORMATO_DO_CODIGO = /^[A-Za-z0-9_-]{43}$/;
/** Só para sobreviver ao desvio "Já tenho conta: entrar" na mesma aba; apagado ao aceitar. */
const CHAVE_DA_ABA = "ah_convite";

function lerCodigo(): string | null {
  const doFragmento = window.location.hash.replace(/^#/, "");
  if (doFragmento) {
    try {
      window.sessionStorage.setItem(CHAVE_DA_ABA, doFragmento);
    } catch {
      // sem armazenamento da aba: o código só vive nesta página
    }
    // o código sai da barra de endereço, do histórico e de qualquer cópia do endereço
    window.history.replaceState(null, "", window.location.pathname);
    return doFragmento;
  }
  try {
    return window.sessionStorage.getItem(CHAVE_DA_ABA);
  } catch {
    return null;
  }
}

function esquecerCodigo() {
  try {
    window.sessionStorage.removeItem(CHAVE_DA_ABA);
  } catch {
    // nada a apagar
  }
}

export function Convite() {
  const roteador = useRouter();
  const sessao = useSessao();
  const envio = useEnvio();
  // undefined = ainda lendo o fragmento; null = não há código nesta aba
  const [codigo, setCodigo] = useState<string | null | undefined>(undefined);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [erros, setErros] = useState<Partial<Record<"nome" | "whatsapp" | "email" | "senha", string>>>({});

  useEffect(() => {
    // lê o fragmento só no navegador (o servidor nunca o recebe) e o tira da barra de endereço
    setCodigo(lerCodigo());
  }, []);

  const conta = sessao.autenticado;
  const erroApi = envio.erro;
  const conviteInvalido = erroApi?.code === "CONVITE_INVALIDO";
  const doServidor: typeof erros = {};
  if (erroApi?.code === "VALIDACAO_INVALIDA") {
    doServidor.nome = erroApi.doCampo("nomeExibicao");
    doServidor.whatsapp = erroApi.doCampo("whatsapp");
    doServidor.email = erroApi.doCampo("email");
    doServidor.senha = erroApi.doCampo("senha");
  }
  const campos = { ...doServidor, ...erros };
  const ordem = ["nome", "whatsapp", "email", "senha"] as const;
  const primeiroComErro = ordem.find((c) => campos[c]);

  useEffect(() => {
    if (primeiroComErro) document.getElementById(`convite-${primeiroComErro}`)?.focus();
  }, [primeiroComErro, erroApi]);

  if (codigo === undefined) return <p role="status">{TEXTOS.carregando}</p>;

  if (!codigo || !FORMATO_DO_CODIGO.test(codigo)) {
    return (
      <>
        <h1>Link do convite</h1>
        <Aviso tipo="erro">
          Este link não vale mais ou não pode ser usado aqui. Peça outro convite ao dono da barbearia.
        </Aviso>
        <p>
          <Link href="/entrar">Já tenho conta no site: entrar</Link>
        </p>
      </>
    );
  }

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    const novos: typeof erros = {};
    const nomeDigitado = nome.trim();
    const numeros = soNumeros(whatsapp);
    if (!conta && nomeDigitado && (nomeDigitado.length < 2 || nomeDigitado.length > 40))
      novos.nome = "O nome tem de 2 a 40 letras.";
    if (!conta && numeros && !whatsappComFormatoValido(numeros))
      novos.whatsapp = "Digite o DDD e o número (de 10 a 13 números).";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) novos.email = "Digite o seu e-mail.";
    if (!conta && !senhaValida(senha)) novos.senha = MENSAGEM_SENHA;
    setErros(novos);
    if (Object.keys(novos).length > 0 || !codigo) return;
    const ok = await envio.executar(async () => {
      await aceitarConvite(
        codigo,
        email.trim(),
        conta ? undefined : senha,
        conta ? {} : { nomeExibicao: nome.trim(), whatsapp: soNumeros(whatsapp) },
      );
      return true;
    });
    setSenha("");
    if (!ok) return;
    esquecerCodigo();
    setCodigo(null);
    if (conta) await sessao.atualizar(); // o BFF encerrou a sessão: o papel novo só vem no próximo login
    roteador.push(conta ? "/entrar?aviso=convite-aceito-conta" : "/entrar?aviso=convite-aceito");
    roteador.refresh();
  }

  const aviso = conviteInvalido ? (
    <Aviso tipo="erro" focar>
      {textoDoCodigo("CONVITE_INVALIDO")}
    </Aviso>
  ) : erroApi && erroApi.code !== "VALIDACAO_INVALIDA" && erroApi.status !== 429 ? (
    <Aviso tipo="erro" focar>
      {textoDoCodigo(erroApi.code)}
    </Aviso>
  ) : primeiroComErro ? (
    <Aviso tipo="erro">{textoDoCodigo("VALIDACAO_INVALIDA")}</Aviso>
  ) : null;

  return (
    <>
      <div className="tela-cabecalho">
        <h1>{conta ? "Aceitar convite" : "Criar meu acesso"}</h1>
        <p className="tela-contexto">Convite</p>
      </div>
      {conta ? (
        <p>
          Isto soma o papel de barbeiro à sua conta. Sua senha não muda. Digite o e-mail da sua conta para confirmar.
          Depois de aceitar, entre de novo para ver o painel.
        </p>
      ) : (
        <p className="tela-apoio">
          O Eduardo convidou você para a equipe da <strong>Barbearia Altas Horas</strong>.
        </p>
      )}
      <form onSubmit={aoEnviar} noValidate aria-label={conta ? "Aceitar convite" : "Criar meu acesso"}>
        {aviso}
        {!conta && (
          <>
            <Campo
              id="convite-nome"
              rotulo="Nome que o cliente vai ver"
              maxLength={40}
              autoComplete="name"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              erro={campos.nome}
            />
            <Campo
              id="convite-whatsapp"
              rotulo="WhatsApp de atendimento (opcional)"
              inputMode="tel"
              autoComplete="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(mascararWhatsapp(e.target.value))}
              erro={campos.whatsapp}
            />
          </>
        )}
        <Campo
          id="convite-email"
          rotulo={conta ? "Seu e-mail" : "E-mail de acesso"}
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          erro={campos.email}
        />
        {!conta && (
          <>
            <CampoSenha
              id="convite-senha"
              rotulo="Crie sua senha"
              autoComplete="new-password"
              ajuda="De 10 a 72 caracteres (acentos e símbolos contam mais)."
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              erro={campos.senha}
            />
            <p className="tela-apoio">Só você conhece a sua senha. Depois, entre pelo login normal.</p>
          </>
        )}
        {envio.esperando && <Aviso tipo="aviso">Muitas tentativas. Tente de novo em {envio.restante} s.</Aviso>}
        <Botao type="submit" variante="principal" disabled={envio.enviando || envio.esperando}>
          {conta ? "Aceitar convite" : "Criar meu acesso"}
        </Botao>
      </form>
      {!conta && (
        <p>
          <Link href="/entrar?voltar=%2Fconvite">Já tenho conta no site: entrar</Link>
        </p>
      )}
    </>
  );
}
