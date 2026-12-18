"use client";
// Menu do painel (A44; Fatia 25D, E02 e F01): cada item só aparece para quem tem o papel. A autorização de verdade continua
// na API (403). No computador é a barra lateral (marca, itens com ícone, usuário no pé); no celular os itens ficam na tela
// Menu (`/painel/menu`) e o topo traz o link "Menu".
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone, type NomeDeIcone } from "./Icone";
import { SeloDeNovidades } from "./Novidades";
import { usePendencias } from "./PendenciasDoPainel";
import { useSessao } from "./Sessao";
import { useSair } from "./useSair";

interface ItemDoPainel {
  href: string;
  texto: string;
  papeis: string[];
  icone: NomeDeIcone;
  /** Texto de apoio da tela Menu do celular (E02). */
  descricao?: string;
  /** Texto próprio do BARBEIRO (F07): a tela é a mesma, o rótulo muda. */
  textoDoBarbeiro?: string;
}

export const ITENS_DO_PAINEL: ItemDoPainel[] = [
  { href: "/painel", texto: "Agenda", textoDoBarbeiro: "Minha agenda", papeis: ["ADMIN", "BARBEIRO"], icone: "agenda" },
  {
    href: "/painel/reserva-manual",
    texto: "Reserva manual",
    textoDoBarbeiro: "Agendar cliente",
    papeis: ["ADMIN", "BARBEIRO"],
    icone: "mais",
    descricao: "fechar horário do WhatsApp",
  },
  { href: "/painel/pendencias", texto: "Pendências", papeis: ["ADMIN"], icone: "documento", descricao: "devoluções de pagamento" },
  { href: "/painel/cadastros", texto: "Cadastros", papeis: ["ADMIN"], icone: "tesoura", descricao: "serviços, horários" },
  { href: "/painel/folgas", texto: "Férias e folgas", papeis: ["ADMIN"], icone: "sol" },
  { href: "/painel/alcance", texto: "Alcance", papeis: ["ADMIN", "BARBEIRO"], icone: "pino", descricao: "de onde vêm os clientes" },
  { href: "/painel/novidades", texto: "Novidades", papeis: ["ADMIN", "BARBEIRO"], icone: "estrela" },
  { href: "/painel/notificacoes", texto: "Notificações", papeis: ["ADMIN", "BARBEIRO"], icone: "sino" },
  { href: "/painel/auditoria", texto: "Auditoria", papeis: ["ADMIN"], icone: "documento", descricao: "histórico de alterações" },
];

/** O papel ADMIN aparece como "Dono/Admin" (ADR 0013); só texto, o papel no contrato continua ADMIN. */
export function rotuloDoPapel(papeis: string[] | undefined): string | undefined {
  if (papeis?.includes("ADMIN")) return "Dono/Admin";
  if (papeis?.includes("BARBEIRO")) return "Barbeiro";
  return undefined;
}

/** O papel no pé da barra e no topo do Menu (D-25D-1): "Dono" ou "Equipe". */
export function papelCurto(papeis: string[] | undefined): string | undefined {
  if (papeis?.includes("ADMIN")) return "Dono";
  if (papeis?.includes("BARBEIRO")) return "Equipe";
  return undefined;
}

export function NavegacaoDoPainel() {
  const sessao = useSessao();
  const sair = useSair();
  const caminho = usePathname();
  const { total: pendencias } = usePendencias();
  const admin = !!sessao.papeis?.includes("ADMIN");
  const itens = ITENS_DO_PAINEL.filter((i) => sessao.papeis?.some((p) => i.papeis.includes(p)));
  const naTelaMenu = caminho === "/painel/menu";
  const naRaiz = caminho === "/painel" || caminho === "/painel/agenda";
  const primeiroNome = sessao.usuario?.nome?.split(" ")[0];
  return (
    <>
      <header className="painel-topo" data-raiz={naRaiz || undefined}>
        <Link href="/painel" className="painel-marca">
          Altas Horas
        </Link>
        <Link href="/painel/menu" aria-current={naTelaMenu ? "page" : undefined} aria-label={naTelaMenu ? undefined : "Painel, abrir o menu"}>
          {naTelaMenu ? "Menu" : naRaiz ? "Painel" : <span aria-hidden="true">‹</span>}
        </Link>
      </header>
      <nav aria-label="Painel" className="painel-menu" data-tela-menu={naTelaMenu || undefined}>
        <p className="painel-marca-lateral" aria-hidden="true">
          <span className="painel-marca">Altas Horas</span>
          <span className="painel-marca-sub">PAINEL</span>
        </p>
        <div className="painel-menu-titulo">
          <h2>Menu</h2>
          {primeiroNome && (
            <p>
              {primeiroNome} · {papelCurto(sessao.papeis)}
            </p>
          )}
        </div>
        <ul>
          {itens.map((i) => {
            const texto = !admin && i.textoDoBarbeiro ? i.textoDoBarbeiro : i.texto;
            // Equipe (acessos e convites) fica dentro de Cadastros, como no desenho (F06): o item continua marcado
            const atual =
              caminho === i.href ||
              (i.href === "/painel" && caminho === "/painel/agenda") ||
              (i.href === "/painel/cadastros" && caminho === "/painel/equipe");
            return (
              <li key={i.href}>
                <Link href={i.href} aria-current={atual ? "page" : undefined}>
                  <Icone nome={i.icone} />
                  <span className="painel-menu-texto" data-descricao={i.descricao}>
                    {texto}
                  </span>
                  {i.href === "/painel/novidades" && <SeloDeNovidades />}
                  {i.href === "/painel/pendencias" && pendencias !== null && pendencias > 0 && (
                    <span className="selo-novidades" data-testid="selo-pendencias">
                      <span aria-hidden="true">{pendencias > 99 ? "99+" : pendencias}</span>
                      <span className="so-leitor">
                        , {pendencias} {pendencias === 1 ? "pendente" : "pendentes"}
                      </span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="painel-usuario">
          {sessao.usuario?.nome && <strong>{sessao.usuario.nome}</strong>}
          {papelCurto(sessao.papeis) && <span aria-hidden="true">{papelCurto(sessao.papeis)}</span>}
          {rotuloDoPapel(sessao.papeis) && <p className="painel-papel so-leitor">Você entrou como {rotuloDoPapel(sessao.papeis)}</p>}
          <div className="painel-usuario-acoes">
            <Link href="/">Voltar ao site</Link>
            <button type="button" onClick={sair}>
              Sair
            </button>
          </div>
        </div>
      </nav>
    </>
  );
}
