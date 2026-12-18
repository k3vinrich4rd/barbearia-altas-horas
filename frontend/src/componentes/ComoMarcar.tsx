// "Como marcar" (Fatia 16, F3; refeito na Fatia 25B, D237, como nas telas A03 e B03): os três jeitos de marcar, o do meio
// invertido e com a etiqueta "Mais rápido", e os quatro passos. O bloco "Antes de pagar" saiu da home (não está no PDF).
import { AcaoDoJeito } from "./AcaoDoJeito";
import { CabecalhoDeSecao } from "./SecoesDoDesignFinal";
import { PASSOS_PARA_MARCAR, TEXTO_DE_COMO_MARCAR, TRES_JEITOS } from "@/conteudo/historia";

// Fatia 25A (D234): a numeração do design final (i., ii., iii.), decorativa.
export const NUMERAIS_DOS_JEITOS = ["i.", "ii.", "iii."] as const;

export function ComoMarcar() {
  return (
    <section id="como-marcar" aria-labelledby="t-como-marcar" className="secao">
      <CabecalhoDeSecao
        numero="01"
        rotulo="Como marcar"
        id="t-como-marcar"
        titulo={
          <>
            Três jeitos de garantir <em>o seu horário</em>
          </>
        }
        apoio={TEXTO_DE_COMO_MARCAR}
      />
      <ul className="tres-jeitos">
        {TRES_JEITOS.map((j, i) => (
          <li key={j.titulo}>
            <article className={j.acao.principal ? "cartao jeito jeito-invertido" : "cartao jeito"}>
              {j.acao.principal && <span className="etiqueta-rapido">Mais rápido</span>}
              <p className="numeral-romano" aria-hidden="true">
                {NUMERAIS_DOS_JEITOS[i]}
              </p>
              <p className="sobretitulo rotulo-jeito">{j.rotulo}</p>
              <h3>{j.titulo}</h3>
              <p>{j.texto}</p>
              <p className="jeito-acoes">
                <AcaoDoJeito jeito={j} />
              </p>
            </article>
          </li>
        ))}
      </ul>
      <ol className="passos">
        {PASSOS_PARA_MARCAR.map((p) => (
          <li key={p.palavra}>
            <em>{p.palavra}</em> <span>{p.resto}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
