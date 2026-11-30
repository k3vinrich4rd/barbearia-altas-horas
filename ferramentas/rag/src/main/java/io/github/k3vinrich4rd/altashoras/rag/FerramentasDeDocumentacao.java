package io.github.k3vinrich4rd.altashoras.rag;

import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;

/**
 * Ferramentas (Tool Calling) que o servidor MCP oferece a um cliente como o Claude Code: consultar a documentação do
 * projeto pelo {@link Buscador}. Só leitura. O cliente lê a descrição de cada {@code @Tool} para decidir qual chamar
 * e devolve os argumentos em JSON; o retorno é um {@code record} (structured output), serializado em JSON de formato fixo.
 */
public class FerramentasDeDocumentacao {

    static final int QUANTOS = 5;
    /** Limite do texto de cada trecho devolvido, para não estourar o contexto do cliente. */
    static final int TEXTO_MAXIMO = 800;

    // Mesmos formatos que o Buscador trata como identificador: R15, D40, A7, HORARIO_INDISPONIVEL, ADR 0011.
    private static final Pattern IDENTIFICADOR = Pattern.compile("^(?=.*[0-9_])[A-Z][A-Z0-9_]{1,40}$");
    private static final Pattern ADR = Pattern.compile("^ADR ?\\d{4}$");

    /** O que a ferramenta devolve: de onde veio o trecho, o texto e a pontuação (nula na busca exata). */
    public record TrechoDaDocumentacao(String arquivo, String titulo, String linha, String trecho, String como,
            Double pontuacao) {
    }

    private final Buscador buscador;

    FerramentasDeDocumentacao(Buscador buscador) {
        this.buscador = buscador;
    }

    @Tool(name = "buscarNaDocumentacao", description = """
            Busca na documentação da Barbearia Altas Horas (regras, decisões, contrato, ADRs, guias) por uma PERGUNTA em \
            linguagem natural, por similaridade de significado. Devolve até 5 trechos com arquivo, linha, título, texto e \
            pontuação (cosseno, maior é mais parecido). Para um código como R15, D40 ou A7, use buscarPorIdentificador.""")
    public List<TrechoDaDocumentacao> buscarNaDocumentacao(
            @ToolParam(description = "pergunta em português, por exemplo: o cliente pode cancelar depois de pagar?") String pergunta) {
        if (pergunta == null || pergunta.isBlank()) {
            return List.of();
        }
        return buscador.buscar(pergunta, QUANTOS, true).stream().map(FerramentasDeDocumentacao::converter).toList();
    }

    @Tool(name = "buscarPorIdentificador", description = """
            Busca EXATA de um identificador estável da documentação: regra (R15), decisão (D40), critério (A7), código de erro \
            (HORARIO_INDISPONIVEL) ou ADR ("ADR 0011"). Devolve o trecho que define o identificador primeiro. Lista vazia \
            se o identificador não existe ou se o texto não é um identificador.""")
    public List<TrechoDaDocumentacao> buscarPorIdentificador(
            @ToolParam(description = "identificador, por exemplo R15, D40, A7, HORARIO_INDISPONIVEL ou ADR 0011") String id) {
        if (id == null) {
            return List.of();
        }
        String normalizado = id.strip().toUpperCase(Locale.ROOT);
        if (!IDENTIFICADOR.matcher(normalizado).matches() && !ADR.matcher(normalizado).matches()) {
            return List.of();
        }
        // Se a busca exata não achar, o Buscador cairia no vetor; aqui só vale o que é exato.
        return buscador.buscar(normalizado, QUANTOS, true).stream().filter(a -> "exata".equals(a.como()))
                .map(FerramentasDeDocumentacao::converter).toList();
    }

    private static TrechoDaDocumentacao converter(Buscador.Achado achado) {
        String texto = achado.texto().replaceAll("\\s+", " ").strip();
        if (texto.length() > TEXTO_MAXIMO) {
            texto = texto.substring(0, TEXTO_MAXIMO) + "...";
        }
        return new TrechoDaDocumentacao(achado.arquivo(), achado.titulo(), achado.linha(), texto, achado.como(),
                achado.pontuacao());
    }
}
