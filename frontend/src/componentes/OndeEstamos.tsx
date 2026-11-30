"use client";
// "04 · Onde estamos" (Fatia 16, F6): endereço e mapa, horário, Instagram e WhatsApp e a foto do salão, num lugar só.
// Antes isso morava no rodapé do layout; agora o rodapé da home fica enxuto (A5, A7, A12).
// O WhatsApp é o número PÚBLICO do barbeiro, vindo de GET /barbeiros (Fatia 6D); sem número, a linha some.
// O mapa é só um link (sem mapa embutido, sem script de terceiros).
import Image from "next/image";
import { FOTO_DO_SALAO } from "@/conteudo/historia";
import { linkDoWhatsapp } from "./ContatoWhatsapp";
import { ENDERECO_NO_MAPA, formatarWhatsapp, useWhatsappPublico } from "./Rodape";

export function OndeEstamos() {
  const numero = useWhatsappPublico(true);
  const link = numero ? linkDoWhatsapp(numero) : undefined;
  return (
    <section id="onde-estamos" aria-labelledby="t-onde-estamos" className="secao">
      <div className="duas-colunas">
        <div>
          <p className="sobretitulo">04 · Onde estamos</p>
          <h2 id="t-onde-estamos" tabIndex={-1}>
            A porta da barbearia.
          </h2>
          <address>
            R. São Judas Tadeu, 313
            <br />
            Jd. Bonança · Osasco/SP
          </address>
          <p>
            <a href={ENDERECO_NO_MAPA} target="_blank" rel="noopener noreferrer">
              Abrir no mapa (nova aba)
            </a>
          </p>
          <h3>Horário de funcionamento</h3>
          <p>Terça a sábado, das 7h às 20h</p>
          <p>Almoço das 12h às 13h · domingo e segunda: fechado</p>
          <h3>Contato</h3>
          <ul className="rodape-lista">
            <li>
              <a
                href="https://www.instagram.com/altashorascabeleireiros/"
                rel="noopener noreferrer"
                className="link-solto"
              >
                @altashorascabeleireiros
              </a>
            </li>
            <li>
              <a
                href="https://www.instagram.com/eduardo_candido_barber/"
                rel="noopener noreferrer"
                className="link-solto"
              >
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
        <figure className="foto-inteira">
          <Image
            src={FOTO_DO_SALAO.src}
            alt={FOTO_DO_SALAO.alt}
            width={FOTO_DO_SALAO.largura}
            height={FOTO_DO_SALAO.altura}
            sizes="(min-width: 60rem) 32rem, 100vw"
          />
        </figure>
      </div>
    </section>
  );
}
