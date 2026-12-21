package io.github.k3vinrich4rd.altashoras.agenda.catalogo;

import io.github.k3vinrich4rd.altashoras.agenda.GrupoExclusivo;
import io.github.k3vinrich4rd.altashoras.agenda.CategoriaServico;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;

/**
 * Serviço do catálogo. Preço em centavos (ADR 0004). Nunca se apaga: sai de cena com {@code ativo = false}, porque
 * reservas e cobranças antigas apontam para ele (E16). {@code @Version} protege duas telas editando o mesmo serviço.
 */
@Entity
@Table(name = "servico")
public class Servico {

    @Id
    private UUID id;

    @Column(nullable = false)
    private String nome;

    private @Nullable String descricao;

    @Column(name = "duracao_min", nullable = false)
    private int duracaoMin;

    @Column(name = "preco_centavos", nullable = false)
    private long precoCentavos;

    @Column(nullable = false)
    private boolean ativo;

    /** 1.15.0 (D235): false = o serviço só entra sozinho numa reserva (422 SERVICO_NAO_SOMA numa lista de 2 ou 3). */
    @Column(name = "soma_com_outro", nullable = false)
    private boolean somaComOutro = true;

    /** 1.19.0 (D245): as abas do site em que o serviço aparece (1 ou mais), na ordem; a primeira é a principal. */
    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "categorias", nullable = false, columnDefinition = "varchar(12)[]")
    private List<String> categorias = List.of(CategoriaServico.CABELO.name());

    /** 1.19.0 (D245): CORTE ou BARBA = no máximo um de cada por reserva (422 SERVICOS_INCOMPATIVEIS); nulo soma com tudo. */
    @Enumerated(EnumType.STRING)
    @Column(name = "grupo_exclusivo")
    private @Nullable GrupoExclusivo grupoExclusivo;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;

    /** Objeto, não primitivo: nulo = entidade nova, e o persist não confunde com um serviço que já existe. */
    @Version
    private @Nullable Long version;

    protected Servico() {
    }

    public static Servico novo(String nome, @Nullable String descricao, int duracaoMin, long precoCentavos,
            Instant agora) {
        return novo(nome, descricao, duracaoMin, precoCentavos, true, agora);
    }

    public static Servico novo(String nome, @Nullable String descricao, int duracaoMin, long precoCentavos,
            boolean somaComOutro, Instant agora) {
        return novo(nome, descricao, duracaoMin, precoCentavos, somaComOutro, null, null, agora);
    }

    public static Servico novo(String nome, @Nullable String descricao, int duracaoMin, long precoCentavos,
            boolean somaComOutro, @Nullable List<CategoriaServico> categorias,
            @Nullable GrupoExclusivo grupoExclusivo, Instant agora) {
        Servico servico = new Servico();
        servico.id = UUID.randomUUID();
        servico.nome = nome;
        servico.descricao = descricao;
        servico.duracaoMin = duracaoMin;
        servico.precoCentavos = precoCentavos;
        servico.ativo = true;
        servico.somaComOutro = somaComOutro;
        servico.categorias = nomes(categorias == null || categorias.isEmpty() ? List.of(CategoriaServico.CABELO) : categorias);
        servico.grupoExclusivo = semNenhum(grupoExclusivo);
        servico.criadoEm = agora;
        servico.atualizadoEm = agora;
        return servico;
    }

    /** {@code somaComOutro} nulo mantém o valor de hoje (o PUT sem o campo não muda o serviço sem querer, D235). */
    public void alterar(String nome, @Nullable String descricao, int duracaoMin, long precoCentavos, boolean ativo,
            @Nullable Boolean somaComOutro, @Nullable List<CategoriaServico> categorias,
            @Nullable GrupoExclusivo grupoExclusivo, Instant agora) {
        if (somaComOutro != null) {
            this.somaComOutro = somaComOutro;
        }
        if (categorias != null && !categorias.isEmpty()) {
            this.categorias = nomes(categorias);
        }
        if (grupoExclusivo != null) {
            this.grupoExclusivo = semNenhum(grupoExclusivo);
        }
        this.nome = nome;
        this.descricao = descricao;
        this.duracaoMin = duracaoMin;
        this.precoCentavos = precoCentavos;
        this.ativo = ativo;
        this.atualizadoEm = agora;
    }

    public UUID getId() {
        return id;
    }

    public String getNome() {
        return nome;
    }

    public @Nullable String getDescricao() {
        return descricao;
    }

    public int getDuracaoMin() {
        return duracaoMin;
    }

    public long getPrecoCentavos() {
        return precoCentavos;
    }

    public boolean isAtivo() {
        return ativo;
    }

    private static @Nullable GrupoExclusivo semNenhum(@Nullable GrupoExclusivo grupo) {
        return grupo == GrupoExclusivo.NENHUM ? null : grupo;
    }

    private static List<String> nomes(List<CategoriaServico> categorias) {
        return categorias.stream().distinct().map(Enum::name).toList();
    }

    public List<CategoriaServico> getCategorias() {
        return categorias.stream().map(CategoriaServico::valueOf).toList();
    }

    public @Nullable GrupoExclusivo getGrupoExclusivo() {
        return grupoExclusivo;
    }

    public boolean isSomaComOutro() {
        return somaComOutro;
    }

    public long getVersion() {
        return version == null ? 0 : version;
    }
}
