import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { AvisoDaHome } from "@/componentes/AvisoDaHome";
import { LinkBotao } from "@/componentes/Botao";
import { AlcanceDaHome, ServicosDaHome } from "@/componentes/ListaDeServicos";
import { ComoMarcar } from "@/componentes/ComoMarcar";
import { OndeEstamos } from "@/componentes/OndeEstamos";
import { Cantos, Divisor, KitDeBancada } from "@/componentes/Ornamentos";
import { Trajetoria } from "@/componentes/SecoesDaHome";
import { FOTO_DA_FACHADA, SUBTITULO_DA_HOME, TITULO_DA_HOME } from "@/conteudo/historia";

// Ordem da home (Fatia 16, A4): herói enxuto, "Quem somos" (a Trajetória, com o barbeiro dentro), "O que
// fazemos", "Como marcar", o alcance (só com dado) e "Onde estamos" (F6), com a foto do prédio.
// Herói com a foto da fachada (Fatia 21, D230): substitui o selo do logo. "Onde estamos" mostra o prédio visto da rua.
export default function Home() {
  return (
    <>
      <Suspense>
        <AvisoDaHome />
      </Suspense>
      <section id="inicio" aria-labelledby="t-inicio" className="heroi">
        <div>
          <p className="sobretitulo" aria-hidden="true">
            ★ 19 ✂ 97 ★
          </p>
          <h1 id="t-inicio" className="tipo-titulo-hero">
            {TITULO_DA_HOME}
          </h1>
          <p className="destaque">{SUBTITULO_DA_HOME}</p>
          <p className="acoes">
            <LinkBotao href="/agendar" variante="principal">
              Agendar horário
            </LinkBotao>
            <Link href="#servicos" className="link-solto">
              Ver serviços e preços
            </Link>
          </p>
        </div>
        {/* Fatia 21 (A1, A2): a foto da fachada substitui o selo do logo. No celular o LCP é o título, não a foto:
            sem preload (nem priority nem eager, que o React 19 também pré-carrega), para os 146 KB não disputarem a banda
            com o título no 4G lento. Lighthouse mobile: com preload o LCP piorou ~280 ms; lazy mantém o da develop. */}
        <figure className="foto-heroi moldura">
          <Image
            src={FOTO_DA_FACHADA.src}
            alt={FOTO_DA_FACHADA.alt}
            width={FOTO_DA_FACHADA.largura}
            height={FOTO_DA_FACHADA.altura}
            sizes="(min-width: 60rem) 26rem, 100vw"
          />
          {/* Fatia 23B (D232): cantos de moldura fora da foto */}
          <Cantos />
        </figure>
      </section>
      <Divisor />
      <Trajetoria />
      <ServicosDaHome />
      <ComoMarcar />
      <AlcanceDaHome />
      <OndeEstamos />
      {/* Fatia 23B (D232): kit de bancada e a faixa do poste fecham a home; textura só nesta faixa (decisão 6) */}
      <div className="encerramento-home" aria-hidden="true">
        <KitDeBancada />
        <div className="faixa-poste" />
      </div>
    </>
  );
}
