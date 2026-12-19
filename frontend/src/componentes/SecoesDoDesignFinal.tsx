// Fatia 25B (D237): as seções novas da home do design final (telas A01 a A08 e B01 a B08). Servidor, sem estado:
// os textos são os da transcrição e as imagens são as já aprovadas em docs/assets.
import Image from "next/image";
import { ImagemApos } from "./ImagemApos";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  FATOS_DO_HEROI,
  FOTO_DA_FACHADA,
  FOTOS_DO_SALAO,
  FRASE_DE_ABERTURA,
  ITENS_DO_PAGAMENTO,
  NUMEROS_DA_HOME,
  ROTULO_DA_FRASE,
  ROTULO_DO_HEROI,
  SUBTITULO_DA_HOME,
  TEXTO_DO_SALAO,
  TITULO_DA_HOME,
} from "@/conteudo/historia";
import { LinkBotao } from "./Botao";
import { BotaoWhatsapp } from "./ContatoDoEduardo";
import { Icone } from "./Icone";

/** "01 COMO MARCAR": o número é decorativo e não entra no nome do título. */
export function RotuloDeSecao({ numero, children }: { numero: string; children: ReactNode }) {
  return (
    <p className="sobretitulo rotulo-secao">
      <span className="numero-secao" aria-hidden="true">
        {numero}
      </span>
      <span>{children}</span>
    </p>
  );
}

/** Título e texto de apoio lado a lado no computador, empilhados no celular (A03, A04, A05). */
export function CabecalhoDeSecao({
  numero,
  rotulo,
  id,
  titulo,
  apoio,
}: {
  numero: string;
  rotulo: string;
  id: string;
  titulo: ReactNode;
  apoio?: ReactNode;
}) {
  return (
    <header className="cabecalho-secao">
      <div>
        <RotuloDeSecao numero={numero}>{rotulo}</RotuloDeSecao>
        <h2 id={id} tabIndex={-1}>
          {titulo}
        </h2>
      </div>
      {apoio && <p className="secao-apoio">{apoio}</p>}
    </header>
  );
}

export function Heroi() {
  return (
    <section id="inicio" aria-labelledby="t-inicio" className="heroi">
      <div className="heroi-texto">
        <p className="sobretitulo">{ROTULO_DO_HEROI}</p>
        <h1 id="t-inicio" className="tipo-titulo-hero">
          {TITULO_DA_HOME.replace(/garantido\.$/, "")}
          <em>garantido.</em>
        </h1>
        <p className="destaque">{SUBTITULO_DA_HOME}</p>
        <p className="acoes acoes-heroi">
          <LinkBotao href="/agendar" variante="principal">
            Agendar sem cadastro
          </LinkBotao>
          <BotaoWhatsapp />
        </p>
        <ul className="fatos-heroi">
          {FATOS_DO_HEROI.map((f) => (
            <li key={f.destaque}>
              <strong>{f.destaque}</strong> <span>{f.detalhe}</span>
            </li>
          ))}
        </ul>
      </div>
      {/* No celular o LCP é o título, não a foto: sem preload (nem priority nem eager) para os 146 KB não disputarem a
          banda com o título no 4G lento (Fatia 21, A1). */}
      <figure className="foto-heroi">
        <ImagemApos
          src={FOTO_DA_FACHADA.src}
          alt={FOTO_DA_FACHADA.alt}
          width={FOTO_DA_FACHADA.largura}
          height={FOTO_DA_FACHADA.altura}
          sizes="(min-width: 60rem) 26rem, 100vw"
        />
        <span className="selo-1997" aria-hidden="true">
          <span>Est.</span> <span className="selo-ano">1997</span> <span>Osasco</span>
        </span>
      </figure>
      <div className="xadrez" aria-hidden="true" />
    </section>
  );
}

export function Numeros() {
  return (
    <section id="numeros" aria-label="A barbearia em números" className="secao-numeros">
      <ul className="numeros">
        {NUMEROS_DA_HOME.map((n) => (
          <li key={n.legenda}>
            <span className="numero">{n.numero}</span> <span className="legenda">{n.legenda}</span>
          </li>
        ))}
      </ul>
      <p className="frase">
        {FRASE_DE_ABERTURA[0]} <br />
        {FRASE_DE_ABERTURA[1]}
      </p>
      <p className="sobretitulo rotulo-frase">{ROTULO_DA_FRASE}</p>
    </section>
  );
}

export function OSalao() {
  return (
    <section id="o-salao" aria-labelledby="t-o-salao" className="secao">
      <CabecalhoDeSecao
        numero="03"
        rotulo="O salão"
        id="t-o-salao"
        titulo={
          <>
            Onde o Eduardo <em>atende</em>
          </>
        }
        apoio={TEXTO_DO_SALAO}
      />
      <ul className="grade-salao">
        {FOTOS_DO_SALAO.map((f) => (
          <li key={f.src}>
            <figure>
              <Image
                src={f.src}
                alt={f.alt}
                width={f.largura}
                height={f.altura}
                sizes="(min-width: 60rem) 24rem, 50vw"
              />
              <figcaption>{f.legenda}</figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function FaixaDePagamento() {
  return (
    <section id="pagamento" aria-label="Como funciona o pagamento" className="faixa-pagamento">
      <ul>
        {ITENS_DO_PAGAMENTO.map((i) => (
          <li key={i.destaque}>
            <span className="icone-circulo" aria-hidden="true">
              <Icone nome={i.icone} tamanho="medio" />
            </span>
            <span className="pagamento-texto">
              <strong>{i.destaque}</strong> <span>{i.detalhe}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ChamadaFinal() {
  return (
    <section id="sua-vez" aria-labelledby="t-sua-vez" className="chamada-final">
      <p className="sobretitulo">Sua vez</p>
      <h2 id="t-sua-vez" tabIndex={-1}>
        Marque agora. <em>Leva menos de um minuto.</em>
      </h2>
      <p className="acoes acoes-centro">
        <LinkBotao href="/agendar" variante="principal">
          Agendar sem cadastro
        </LinkBotao>
        <Link href="/entrar" className="botao botao-secundario">
          Criar conta ou entrar
        </Link>
        <BotaoWhatsapp />
      </p>
    </section>
  );
}
