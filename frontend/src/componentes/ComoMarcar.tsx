// "Como marcar" (Fatia 16, F3; substitui o C2 da spec 09): o único lugar da home que explica os jeitos de marcar
// e as regras antes de pagar. Substitui a faixa "Como funciona" do herói e a seção "Dúvidas".
// O bloco "Antes de pagar" mantém o id "duvidas", para os links antigos (/#duvidas) e o menu atual continuarem chegando aqui.
import { AcaoDoJeito } from "./AcaoDoJeito";
import { Icone, type NomeDeIcone } from "./Icone";
import { WhatsappDireto } from "./SecoesDaHome";
import { DUVIDAS, TRES_JEITOS } from "@/conteudo/historia";

// Fatia 23 (D232): um desenho por jeito, na mesma ordem de TRES_JEITOS (com conta, sem cadastro, WhatsApp).
export const ICONES_DOS_JEITOS: readonly NomeDeIcone[] = ["agenda", "bilhete", "conversa"];
// Fatia 25A (D234): a numeração do design final (i., ii., iii.), decorativa; o título do cartão não muda.
export const NUMERAIS_DOS_JEITOS = ["i.", "ii.", "iii."] as const;

export function ComoMarcar() {
  return (
    <section id="como-marcar" aria-labelledby="t-como-marcar" className="secao">
      <p className="sobretitulo">Como marcar</p>
      <h2 id="t-como-marcar" tabIndex={-1}>
        Três jeitos de marcar
      </h2>
      <ul className="tres-jeitos">
        {TRES_JEITOS.map((j, i) => (
          <li key={j.titulo}>
            <article className={j.acao.principal ? "cartao jeito jeito-principal" : "cartao jeito"}>
              <p className="numeral-romano" aria-hidden="true">
                {NUMERAIS_DOS_JEITOS[i]}
              </p>
              <Icone nome={ICONES_DOS_JEITOS[i] ?? "agenda"} tamanho="desenho" />
              <p className="sobretitulo">{j.numero}</p>
              <h3>{j.titulo}</h3>
              <p>{j.texto}</p>
              <p className="jeito-acoes">
                <AcaoDoJeito jeito={j} />
                {i === TRES_JEITOS.length - 1 && <WhatsappDireto />}
              </p>
            </article>
          </li>
        ))}
      </ul>
      <div id="duvidas" className="antes-de-pagar" aria-labelledby="t-antes-de-pagar" role="group">
        <h3 id="t-antes-de-pagar" tabIndex={-1}>
          Antes de pagar
        </h3>
        <div>
          {DUVIDAS.map((d) => (
            <details key={d.pergunta} className="duvida">
              <summary>
                {d.pergunta}
                <span aria-hidden="true" className="mais">
                  +
                </span>
              </summary>
              <p>{d.resposta}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
