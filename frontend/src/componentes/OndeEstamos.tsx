"use client";
// "Onde estamos" (Fatia 16, F6): endereço e mapa, horário, Instagram e WhatsApp e a foto do salão, num lugar só.
// Antes isso morava no rodapé do layout; agora o rodapé da home fica enxuto (A5, A7, A12).
// O WhatsApp é o número PÚBLICO do barbeiro, vindo de GET /barbeiros (Fatia 6D); sem número, a linha some.
// O mapa é só um link (sem mapa embutido, sem script de terceiros).
import Image from "next/image";
import { NOME_DO_APP, URL_DO_SITE } from "@/conteudo/app";
import { FOTO_DA_RUA } from "@/conteudo/historia";
import { linkDoWhatsapp } from "./ContatoWhatsapp";
import { Icone } from "./Icone";
import { TEXTOS } from "@/conteudo/textos";
import { ENDERECO_NO_MAPA, formatarWhatsapp, useContatoPublico } from "./Rodape";

const INSTAGRAMS = [
  "https://www.instagram.com/altashorascabeleireiros/",
  "https://www.instagram.com/eduardo_candido_barber/",
];

/**
 * Dados estruturados (Fatia 19, A6): o JSON-LD `HairSalon` usa SÓ o que esta seção já mostra (endereço, horário,
 * Instagram e o WhatsApp público); nenhum dado novo. O telefone entra quando a API responde, como na tela.
 */
export function dadosEstruturados(numero: string | undefined) {
  const digitos = numero?.replace(/\D/g, "");
  return {
    "@context": "https://schema.org",
    "@type": "HairSalon",
    name: NOME_DO_APP,
    url: URL_DO_SITE,
    image: `${URL_DO_SITE}/assets/og-altas-horas.png`,
    address: {
      "@type": "PostalAddress",
      streetAddress: "Rua São Judas Tadeu, 313",
      addressLocality: "Osasco",
      addressRegion: "SP",
      addressCountry: "BR",
    },
    ...(digitos ? { telephone: `+${digitos.startsWith("55") ? digitos : `55${digitos}`}` } : {}),
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        opens: "07:00",
        closes: "20:00",
      },
    ],
    sameAs: INSTAGRAMS,
  };
}

export function OndeEstamos() {
  const contato = useContatoPublico(true);
  const numero = contato.numero;
  const link =
    numero && contato.primeiroNome
      ? linkDoWhatsapp(numero, TEXTOS.whatsappDiretoMensagem(contato.primeiroNome))
      : undefined;
  return (
    <section id="onde-estamos" aria-labelledby="t-onde-estamos" className="secao">
      {/* "<" escapado para o JSON nunca fechar a tag; type application/ld+json não executa, a CSP não se aplica */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEstruturados(numero)).replace(/</g, "\\u003c") }}
      />
      <div className="duas-colunas">
        <div>
          <p className="sobretitulo">Onde estamos</p>
          <h2 id="t-onde-estamos" tabIndex={-1}>
            A porta da barbearia.
          </h2>
          {/* Fatia 23 (D232): pino ao lado do endereço e relógio ao lado do horário, só decoração */}
          <div className="com-desenho">
            <Icone nome="pino" tamanho="desenho" />
            <address>
              R. São Judas Tadeu, 313
              <br />
              Jd. Bonança · Osasco/SP
            </address>
          </div>
          <p>
            <a href={ENDERECO_NO_MAPA} target="_blank" rel="noopener noreferrer" className="link-solto">
              Abrir no mapa (nova aba)
            </a>
          </p>
          <h3 className="com-desenho">
            <Icone nome="relogio" tamanho="desenho" />
            Horário de funcionamento
          </h3>
          <p>Terça a sábado, das 7h às 20h</p>
          <p>Almoço das 12h às 13h · domingo e segunda: fechado</p>
          <h3>Contato</h3>
          <ul className="rodape-lista">
            <li>
              <a href={INSTAGRAMS[0]} rel="noopener noreferrer" className="link-solto">
                @altashorascabeleireiros
              </a>
            </li>
            <li>
              <a href={INSTAGRAMS[1]} rel="noopener noreferrer" className="link-solto">
                @eduardo_candido_barber
              </a>
            </li>
            {link && numero && (
              <li>
                <a href={link} target="_blank" rel="noopener noreferrer" className="link-solto">
                  {formatarWhatsapp(numero)} <span className="so-leitor">(abre o WhatsApp)</span>
                </a>
              </li>
            )}
          </ul>
        </div>
        {/* Fatia 21 (A2, A3): o prédio visto da rua substitui a foto da vitrine */}
        <figure className="foto-inteira foto-da-rua">
          <Image
            src={FOTO_DA_RUA.src}
            alt={FOTO_DA_RUA.alt}
            width={FOTO_DA_RUA.largura}
            height={FOTO_DA_RUA.altura}
            sizes="(min-width: 60rem) 24rem, 100vw"
          />
        </figure>
      </div>
    </section>
  );
}
