"use client";
// "Onde estamos" (Fatia 16, F6; refeito na Fatia 25B, D237): endereço e mapa, horário e o WhatsApp do Eduardo, num lugar só.
// O WhatsApp é o número PÚBLICO do barbeiro, vindo de GET /barbeiros (Fatia 6D); sem número, o botão some.
// O mapa é só um link (sem mapa embutido, sem script de terceiros).
import { NOME_DO_APP, URL_DO_SITE } from "@/conteudo/app";
import { BotaoWhatsapp, ContatoDoEduardo, useContatoDaHome } from "./ContatoDoEduardo";
import { CabecalhoDeSecao } from "./SecoesDoDesignFinal";
import { FachadaIlustrada } from "./FachadaIlustrada";
import { ENDERECO_NO_MAPA } from "./Rodape";

/**
 * Dados estruturados (Fatia 19, A6): o JSON-LD `HairSalon` usa SÓ o que esta seção já mostra (endereço, horário
 * e o WhatsApp público; o Instagram saiu da tela e dos dados, Fatia 25B); nenhum dado novo. O telefone entra quando a API responde, como na tela.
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
        closes: "22:00",
      },
    ],
  };
}

export function OndeEstamos() {
  return (
    <ContatoDoEduardo>
      <OndeEstamosComContato />
    </ContatoDoEduardo>
  );
}

function OndeEstamosComContato() {
  const { numero } = useContatoDaHome();
  return (
    <section id="onde-estamos" aria-labelledby="t-onde-estamos" className="secao">
      {/* "<" escapado para o JSON nunca fechar a tag; type application/ld+json não executa, a CSP não se aplica */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEstruturados(numero)).replace(/</g, "\\u003c") }}
      />
      <CabecalhoDeSecao
        numero="05"
        rotulo="Onde estamos"
        id="t-onde-estamos"
        titulo={
          <>
            Jardim Bonança, <em>Osasco</em>
          </>
        }
      />
      {/* Fatia 25B (D237, tela A07): cartão em duas metades, a fachada em traço e os dados. O Instagram e o número escrito saíram
          (o PDF só tem o WhatsApp do Eduardo); o JSON-LD segue com o que já tinha. */}
      <div className="cartao-local">
        <figure className="ilustracao-fachada">
          <FachadaIlustrada />
        </figure>
        <div className="local-texto">
          <dl className="dados-local">
            <div>
              <dt>Endereço</dt>
              <dd>
                <span>Rua São Judas Tadeu, 313</span> <span>Jardim Bonança · Osasco · SP</span>
              </dd>
            </div>
            <div>
              <dt>Horário</dt>
              <dd>
                <span>Terça a sábado 7h às 22h · último horário às 21h</span> <span>Almoço 12h às 13h</span>{" "}
                <span>Domingo e segunda fechado</span>
              </dd>
            </div>
            <div>
              <dt>Contato</dt>
              <dd>WhatsApp do Eduardo</dd>
            </div>
          </dl>
          <p className="acoes">
            <a href={ENDERECO_NO_MAPA} target="_blank" rel="noopener noreferrer" className="botao botao-principal">
              Abrir no mapa<span className="so-leitor"> (abre em nova aba)</span>
            </a>
            <BotaoWhatsapp texto="Chamar no WhatsApp" />
          </p>
        </div>
      </div>
    </section>
  );
}
