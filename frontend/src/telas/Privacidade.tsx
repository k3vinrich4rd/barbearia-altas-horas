"use client";
// Política de privacidade (A42): Markdown sem HTML cru. Os títulos do texto descem um nível (o h1 é da página).
import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { api, chamar } from "@/api/cliente";
import { formatarDataLonga } from "@/api/formato";
import { useConsulta } from "@/api/hooks";
import { EstadoDaConsulta } from "@/componentes/EstadoDaConsulta";

const slug = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const textoDe = (c: unknown): string => (typeof c === "string" ? c : Array.isArray(c) ? c.map(textoDe).join("") : "");

/** Telefone brasileiro já formatado no texto da política vira link wa.me/55, sem número escrito no código. */
const TELEFONE_BR = /\((\d{2})\) (\d{4,5})-(\d{4})/g;

export function linkificarTelefoneNaPolitica(md: string): string {
  return md.replace(TELEFONE_BR, (visivel, ddd: string, prefixo: string, sufixo: string) => {
    const digitos = `${ddd}${prefixo}${sufixo}`;
    return `[${visivel}](https://wa.me/55${digitos})`;
  });
}

/** O aviso de beta que vale no site (Fatia 19, D223, decisão 5): no lugar do "rascunho técnico" que vem no texto da API. */
export const AVISO_DE_BETA =
  "Versão beta. Este texto ainda passa por revisão jurídica antes de a agenda receber pagamentos reais.";

/**
 * Deixa o texto da API pronto para ler (Fatia 19, A8): o primeiro bloco de citação ("Rascunho técnico...") vira o aviso de
 * beta e nenhum código interno de hipótese (H13, H14...) chega à pessoa. O texto de verdade continua vindo da API.
 */
export function prepararPolitica(md: string): string {
  return md
    .replace(/^> \*\*Rascunho técnico[^\n]*(\n>[^\n]*)*/m, `> **${AVISO_DE_BETA}**`)
    .replace(/\s*\(H\d+\)/g, "")
    .replace(/,\s*H\d+(?=\))/g, "");
}

const componentes = (): Components => {
  let tabelas = 0;
  return {
    h1: ({ children }) => <h2>{children}</h2>,
    h2: ({ children }) => <h3 id={slug(textoDe(children))}>{children}</h3>,
    h3: ({ children }) => <h4>{children}</h4>,
    h4: ({ children }) => <h5>{children}</h5>,
    h5: ({ children }) => <h6>{children}</h6>,
    a: ({ href, children }) => {
      const texto = textoDe(children);
      if (href?.startsWith("https://wa.me/")) {
        return (
          <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${texto} (abre o WhatsApp)`}>
            {children}
          </a>
        );
      }
      // o GFM transforma e-mail solto em link; a política sempre mostrou o e-mail como texto (Fatia 11), e segue assim
    if (href?.startsWith("mailto:")) return <>{children}</>;
    return <a href={href}>{children}</a>;
    },
    // Tabelas largas rolam numa região com nome e foco (axe: scrollable-region-focusable), sem estourar a tela no celular
    table: ({ children }) => (
      <div className="tabela-rolavel" tabIndex={0} role="region" aria-label={`Tabela ${++tabelas} da política`}>
        <table>{children}</table>
      </div>
    ),
  };
};

const sumario = (md: string) =>
  md
    .split(/\r?\n/)
    .filter((l) => l.startsWith("## "))
    .map((l) => l.slice(3).trim());

export function Privacidade() {
  const consulta = useConsulta(() => chamar(api().GET("/politica-privacidade")), []);
  return (
    <>
      <h1>Política de privacidade</h1>
      <EstadoDaConsulta consulta={consulta}>
        {(p) => (
          <>
            <p className="nota">
              Versão {p.versao} · atualizada em {formatarDataLonga(p.atualizadaEm)}
            </p>
            {sumario(p.politica).length > 0 && (
              <nav aria-labelledby="t-sumario" className="cartao">
                <h2 id="t-sumario">Nesta página</h2>
                <ol className="sumario-politica">
                  {sumario(p.politica).map((t) => (
                    <li key={t}>
                      <a href={`#${slug(t)}`} className="link-solto">
                        {t}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            )}
            <article className="politica">
              <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]} components={componentes()}>
                {linkificarTelefoneNaPolitica(prepararPolitica(p.politica))}
              </ReactMarkdown>
            </article>
          </>
        )}
      </EstadoDaConsulta>
    </>
  );
}
