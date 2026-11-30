package io.github.k3vinrich4rd.altashoras.rag;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.ai.tool.method.MethodToolCallbackProvider;

import io.github.k3vinrich4rd.altashoras.rag.Buscador.Achado;
import io.github.k3vinrich4rd.altashoras.rag.FerramentasDeDocumentacao.TrechoDaDocumentacao;

/**
 * Teste de UNIDADE das ferramentas do servidor MCP, com o {@link Buscador} mockado: não precisa de banco, de Docker nem do
 * modelo de embeddings. Os trechos abaixo são fabricados só para o teste; a busca real está em docs/ia/rag-vetorial.md.
 */
@ExtendWith(MockitoExtension.class)
class FerramentasDeDocumentacaoTest {

    @Mock Buscador buscador;
    @InjectMocks FerramentasDeDocumentacao ferramentas;

    @Test
    @DisplayName("EM-10: pergunta em linguagem natural: delega ao Buscador em modo híbrido e devolve um record por trecho com arquivo, linha, trecho e pontuação")
    void buscaPorPergunta() {
        when(buscador.buscar("o cliente pode cancelar?", 5, true)).thenReturn(
                List.of(new Achado("docs/contexto.md", "Regras", "120", "texto do trecho", "vetor", 0.82)));

        List<TrechoDaDocumentacao> achados = ferramentas.buscarNaDocumentacao("o cliente pode cancelar?");

        assertThat(achados).containsExactly(
                new TrechoDaDocumentacao("docs/contexto.md", "Regras", "120", "texto do trecho", "vetor", 0.82));
        ArgumentCaptor<String> pergunta = ArgumentCaptor.forClass(String.class);
        verify(buscador).buscar(pergunta.capture(), org.mockito.ArgumentMatchers.eq(5), org.mockito.ArgumentMatchers.eq(true));
        assertThat(pergunta.getValue()).isEqualTo("o cliente pode cancelar?");
    }

    @Test
    @DisplayName("EM-11: pergunta em branco ou nula: lista vazia, sem consultar o Buscador")
    void perguntaEmBranco() {
        assertThat(ferramentas.buscarNaDocumentacao("   ")).isEmpty();
        assertThat(ferramentas.buscarNaDocumentacao(null)).isEmpty();

        verifyNoInteractions(buscador);
    }

    @Test
    @DisplayName("EM-12: \" r15 \" com espaços e minúscula: normaliza para R15 e devolve o trecho exato")
    void identificadorNormalizado() {
        when(buscador.buscar("R15", 5, true)).thenReturn(
                List.of(new Achado("docs/contexto.md", "R15", "88", "| R15 | regra |", "exata", null)));

        List<TrechoDaDocumentacao> achados = ferramentas.buscarPorIdentificador(" r15 ");

        assertThat(achados).singleElement().satisfies(t -> {
            assertThat(t.arquivo()).isEqualTo("docs/contexto.md");
            assertThat(t.como()).isEqualTo("exata");
            assertThat(t.pontuacao()).isNull();
        });
        verify(buscador).buscar("R15", 5, true);
    }

    @Test
    @DisplayName("EM-13: frase que não é identificador, ou identificador inexistente: lista vazia (nunca trecho de vetor)")
    void naoEIdentificador() {
        assertThat(ferramentas.buscarPorIdentificador("como cancelar uma reserva")).isEmpty();
        assertThat(ferramentas.buscarPorIdentificador(null)).isEmpty();
        verify(buscador, never()).buscar(anyString(), anyInt(), anyBoolean());

        // Parece identificador, mas não existe: o Buscador cai no vetor, e a ferramenta descarta o que não é exato.
        when(buscador.buscar("R999", 5, true)).thenReturn(
                List.of(new Achado("docs/outro.md", "Algo parecido", "3", "texto", "vetor", 0.5)));
        assertThat(ferramentas.buscarPorIdentificador("R999")).isEmpty();
    }

    @Test
    @DisplayName("EM-14: trecho maior que o limite: o texto vem cortado em 800 caracteres mais reticências")
    void textoCortado() {
        String longo = "a".repeat(FerramentasDeDocumentacao.TEXTO_MAXIMO + 500);
        when(buscador.buscar("pergunta", 5, true)).thenReturn(List.of(new Achado("a.md", "t", "1", longo, "vetor", 0.7)));

        List<TrechoDaDocumentacao> achados = ferramentas.buscarNaDocumentacao("pergunta");

        assertThat(achados.getFirst().trecho()).hasSize(FerramentasDeDocumentacao.TEXTO_MAXIMO + 3).endsWith("...");
    }

    @Test
    @DisplayName("EM-16: o Spring AI descobre as duas ferramentas @Tool, com nome e esquema de entrada (o que o cliente MCP enxerga)")
    void ferramentasDescobertas() {
        var callbacks = MethodToolCallbackProvider.builder().toolObjects(ferramentas).build().getToolCallbacks();

        assertThat(Arrays.stream(callbacks).map(c -> c.getToolDefinition().name()))
                .containsExactlyInAnyOrder("buscarNaDocumentacao", "buscarPorIdentificador");
        assertThat(callbacks[0].getToolDefinition().inputSchema()).contains("\"properties\"");
    }
}
