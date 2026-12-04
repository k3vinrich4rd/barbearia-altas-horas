"use client";
// Entrar (A36; A16 da Fatia 16). Uma única mensagem para credencial errada (não diz se foi e-mail ou senha).
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { entrar } from "@/api/bff";
import { useEnvio } from "@/api/hooks";
import { MENSAGENS } from "@/api/mensagens";
import { voltarSeguro } from "@/api/sessao-encerrada";
import { Aviso, AvisoDeErro } from "@/componentes/Aviso";
import { Botao } from "@/componentes/Botao";
import { Campo } from "@/componentes/Campo";
import { CampoSenha } from "@/componentes/CampoSenha";
import { linkDoWhatsapp } from "@/componentes/ContatoWhatsapp";
import { TEXTOS } from "@/conteudo/textos";
import { useContatoPublico } from "@/componentes/Rodape";
import { useSessao } from "@/componentes/Sessao";

const AVISOS: Record<string, string> = {
  sessao: MENSAGENS.REFRESH_INVALIDO,
  "conta-criada": "Conta criada. Entre para continuar.",
  "senha-trocada": "Senha trocada. Entre com a nova senha.",
  "convite-aceito": "Senha criada. Entre com seu e-mail e a nova senha.",
  "convite-aceito-conta": "Convite aceito. Entre de novo com a sua senha de sempre para ver o painel de barbeiro.",
};

export function Entrar() {
  const roteador = useRouter();
  const busca = useSearchParams();
  const sessao = useSessao();
  const envio = useEnvio();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const aviso = AVISOS[busca.get("aviso") ?? ""];
  const contato = useContatoPublico(true);
  const linkWa =
    contato.numero && contato.primeiroNome
      ? linkDoWhatsapp(contato.numero, TEXTOS.whatsappDiretoMensagem(contato.primeiroNome))
      : undefined;

  async function aoEnviar(e: React.FormEvent) {
    e.preventDefault();
    const r = await envio.executar(() => entrar(email, senha));
    if (!r) return;
    setSenha("");
    await sessao.atualizar();
    const papeis = r.usuario.papeis ?? [];
    let destino: string;
    if (r.deveTrocarSenha) destino = "/conta/trocar-senha";
    else if (papeis.includes("ADMIN") || papeis.includes("BARBEIRO")) destino = "/painel";
    else destino = voltarSeguro(busca.get("voltar"), "/meus-agendamentos");
    roteador.push(destino);
    roteador.refresh();
  }

  return (
    <>
      <nav aria-label="Entrar ou criar conta" className="alternador">
        <Link href="/entrar" aria-current="page">
          Entrar
        </Link>
        <Link href="/cadastro">Criar conta</Link>
      </nav>
      <h1>Entrar</h1>
      {aviso && <Aviso tipo="info">{aviso}</Aviso>}
      <form onSubmit={aoEnviar} aria-label="Entrar">
        <Campo
          id="email"
          rotulo="E-mail"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <CampoSenha
          id="senha"
          rotulo="Senha"
          autoComplete="current-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
        />
        {envio.erro && <AvisoDeErro erro={envio.erro} />}
        {envio.esperando && <Aviso tipo="aviso">Tente de novo em {envio.restante} s.</Aviso>}
        {envio.enviando && <p className="nota">Pode levar um instante.</p>}
        <p role="status" aria-live="polite" className="so-leitor">
          {envio.enviando ? "Entrando…" : ""}
        </p>
        <Botao
          type="submit"
          variante="principal"
          aria-busy={envio.enviando || undefined}
          aria-disabled={envio.enviando || envio.esperando || undefined}
        >
          {envio.enviando ? "Entrando…" : "Entrar"}
        </Botao>
      </form>
      {/* Fatia 19 (decisão 9): sem recuperação de senha por e-mail ainda; o caminho é a reserva ou o WhatsApp do Eduardo */}
      <p className="ajuda-senha">
        Esqueceu a senha?{" "}
        <Link href="/reserva" className="link-solto">
          Consulte sua reserva
        </Link>{" "}
        pelo número e código, ou{" "}
        {linkWa ? (
          <a href={linkWa} target="_blank" rel="noopener noreferrer" className="link-solto">
            fale com o Eduardo no WhatsApp <span className="so-leitor">(abre o WhatsApp)</span>
          </a>
        ) : (
          "fale com o Eduardo no WhatsApp"
        )}
        .
      </p>
      {/* A16 (Fatia 16, F2): "Criar conta" fica só nas abas; aqui, o atalho para quem só quer marcar */}
      <p>
        Só quer marcar?{" "}
        <Link href="/agendar" className="link-solto">
          Agende sem cadastro
        </Link>
      </p>
    </>
  );
}
