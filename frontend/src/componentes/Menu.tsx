"use client";
// Cabeçalho do site (Fatia 25B, D237; telas A01 e B01): marca, menu com as âncoras da home, "Entrar" e "Agendar". Com sessão,
// os links da conta ocupam o lugar do "Entrar". No celular o PDF mostra a marca e "Entrar"; o botão "Menu" (diferença listada)
// guarda as seções e a conta. No computador tudo fica visível, numa linha. Esc fecha e devolve o foco ao botão; trocar de rota fecha.
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, chamar } from "@/api/cliente";
import { desativarNoAparelho, tirarAparelhoNoLogout } from "@/api/push";
import { IMAGENS } from "@/conteudo/historia";
import { useSessao } from "./Sessao";
import { ehPaginaDeTarefa } from "./tipoDePagina";

/** Itens do menu (Fatia 25B, D237; telas A01 e B01): as cinco seções do design final, na ordem da home. "Trajetória" aponta para
 * `quem-somos` (a seção da história do Eduardo). */
export const SECOES_DA_HOME: { href: string; texto: string }[] = [
  { href: "/#como-marcar", texto: "Como marcar" },
  { href: "/#servicos", texto: "Serviços" },
  { href: "/#o-salao", texto: "O salão" },
  { href: "/#quem-somos", texto: "Trajetória" },
  { href: "/#onde-estamos", texto: "Onde estamos" },
];

/** O "Agendar" do topo não aparece nas telas de tarefa (Fatia 16, A15). */
export const mostraAgendarNoTopo = (caminho: string) => !ehPaginaDeTarefa(caminho);

export function Menu() {
  const sessao = useSessao();
  const router = useRouter();
  const caminho = usePathname();
  const equipe = sessao.papeis?.some((p) => p === "ADMIN" || p === "BARBEIRO");
  const [aberto, setAberto] = useState(false);
  const botaoMenu = useRef<HTMLButtonElement>(null);

  // Trocou de rota: o menu fecha (o FocoNoTitulo leva o foco ao h1 da página nova).
  useEffect(() => {
    setAberto(false);
  }, [caminho]);

  useEffect(() => {
    if (!aberto) return;
    function aoTeclar(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setAberto(false);
      botaoMenu.current?.focus();
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  async function aoSair() {
    // O barbeiro que sai leva o aparelho junto das notificações (a inscrição é da conta); falha aqui nunca trava o logout.
    if (sessao.papeis?.some((p) => p === "ADMIN" || p === "BARBEIRO")) {
      await tirarAparelhoNoLogout(desativarNoAparelho, (endpoint) =>
        chamar(api().DELETE("/admin/notificacoes/inscricao", { body: { endpoint } })).then(() => undefined),
      );
    }
    await sessao.encerrar();
    router.push("/");
    router.refresh();
  }

  const atual = (href: string) => (caminho === href ? ("page" as const) : undefined);
  const fechar = () => setAberto(false);

  return (
    <header className="cabecalho">
      <div className="cabecalho-interno">
        <Link href="/" className="marca">
          <Image src={IMAGENS.logo.src} alt="" width={48} height={48} />
          <span className="marca-texto">
            <span className="marca-nome">Altas Horas</span> <span className="marca-sub">Barbearia · Osasco</span>
          </span>
        </Link>
        {!sessao.autenticado && (
          <Link href="/entrar" className="botao botao-secundario botao-entrar" aria-current={atual("/entrar")}>
            Entrar
          </Link>
        )}
        <button
          ref={botaoMenu}
          type="button"
          className="botao-mini botao-menu"
          aria-expanded={aberto}
          aria-controls="menu-do-site"
          onClick={() => setAberto(!aberto)}
        >
          {aberto ? "Fechar menu" : "Menu"}
        </button>
        <div id="menu-do-site" className="menu-do-site" data-aberto={aberto}>
          <nav aria-label="Principal" className="menu menu-principal">
            <ul>
              {SECOES_DA_HOME.map((s) => (
                <li key={s.href}>
                  <Link href={s.href} onClick={fechar}>
                    {s.texto}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {sessao.autenticado && (
            <nav aria-label="Conta" className="menu menu-conta">
              <ul>
                {equipe && (
                  <li>
                    <Link href="/painel" aria-current={atual("/painel")}>
                      Painel
                    </Link>
                  </li>
                )}
                <li>
                  <Link href="/meus-agendamentos" aria-current={atual("/meus-agendamentos")}>
                    Meus agendamentos
                  </Link>
                </li>
                <li>
                  <Link href="/minha-conta" aria-current={atual("/minha-conta")}>
                    Meus dados
                  </Link>
                </li>
                <li>
                  <button type="button" className="botao botao-secundario" onClick={aoSair}>
                    Sair
                  </button>
                </li>
              </ul>
            </nav>
          )}
          {mostraAgendarNoTopo(caminho) && (
            <Link href="/agendar" onClick={fechar} className="botao botao-principal botao-agendar-topo">
              Agendar
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
