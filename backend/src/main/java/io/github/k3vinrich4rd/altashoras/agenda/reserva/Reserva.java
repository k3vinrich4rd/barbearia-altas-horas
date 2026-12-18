package io.github.k3vinrich4rd.altashoras.agenda.reserva;

import java.time.Instant;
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

import io.github.k3vinrich4rd.altashoras.comum.erro.CodigoErro;
import io.github.k3vinrich4rd.altashoras.comum.erro.ExcecaoDeNegocio;

/**
 * A reserva de um horário. Serviço e barbeiro ficam como ids (sem associação JPA): a leitura usa projeção com
 * JOIN (sem N+1, E12) e a escrita não precisa carregar o catálogo. O preço é copiado do serviço na criação (E6).
 * {@code @Version} protege duas transições ao mesmo tempo (ex.: webhook confirmando enquanto o job expira).
 */
@Entity
@Table(name = "reserva")
public class Reserva {

    /** MANUAL: horário combinado por fora do app e travado pelo painel (Fatia 6D): nasce CONFIRMADO, sem cobrança. */
    public enum Origem { CLIENTE, GUEST, MANUAL }

    @Id
    private UUID id;

    /** Referência humana da confirmação (25G-1, D238). Única e imutável; não autentica. */
    @Column(name = "codigo_curto", nullable = false, updatable = false, length = 7)
    private String codigoCurto;

    @Column(name = "barbeiro_id", nullable = false)
    private UUID barbeiroId;

    @Column(name = "servico_id", nullable = false)
    private UUID servicoId;

    @Column(name = "cliente_id")
    private @Nullable UUID clienteId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Origem origem;

    @Column(nullable = false)
    private Instant inicio;

    @Column(nullable = false)
    private Instant fim;

    @Column(name = "fim_ocupacao", nullable = false)
    private Instant fimOcupacao;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private StatusReserva status;

    @Column(name = "preco_centavos", nullable = false)
    private long precoCentavos;

    @Column(name = "expira_em")
    private @Nullable Instant expiraEm;

    @Column(name = "motivo_cancelamento")
    private @Nullable String motivoCancelamento;

    /**
     * Quando o cliente pediu mais tempo para pagar pela última vez (Fatia 14A, E2; Fatia 15: o último de até 10 pedidos).
     * Só leitura aqui: quem grava é o caso de uso ProrrogarPagamento, por SQL com a trava da linha, e nunca volta a nulo.
     */
    @Column(name = "prorrogada_em", insertable = false, updatable = false)
    private @Nullable Instant prorrogadaEm;

    /** Quantos pedidos de mais tempo já foram usados (Fatia 15, ADR 0015). Só leitura aqui, como {@code prorrogadaEm}. */
    @Column(name = "prorrogacoes", insertable = false, updatable = false)
    private Integer prorrogacoes = 0;

    @Column(name = "cancelado_por")
    private @Nullable UUID canceladoPor;

    @Column(name = "cancelado_em")
    private @Nullable Instant canceladoEm;

    @Column(name = "finalizado_por")
    private @Nullable UUID finalizadoPor;

    @Column(name = "finalizado_em")
    private @Nullable Instant finalizadoEm;

    /** Cópia da região de quem foi atendido, tirada quando a reserva nasce (Fatia 6C, E30). Nula quando não se conhece. */
    @Column(name = "regiao_bairro")
    private @Nullable String regiaoBairro;

    @Column(name = "regiao_cidade")
    private @Nullable String regiaoCidade;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "regiao_uf", length = 2)
    private @Nullable String regiaoUf;

    /** Município do IBGE (7 dígitos) e a versão do texto de autorização aceito: a prova do consentimento (Fatia 11, E1). */
    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "regiao_municipio_ibge", length = 7)
    private @Nullable String regiaoMunicipioIbge;

    @Column(name = "regiao_consentimento_versao")
    private @Nullable String regiaoConsentimentoVersao;

    /** Só na reserva manual (6D): nome e observação digitados pela barbearia. Dado pessoal; viram NULL na retenção. */
    @Column(name = "nome_cliente")
    private @Nullable String nomeCliente;

    @Column(name = "observacao")
    private @Nullable String observacao;

    /** WhatsApp opcional de quem foi marcado na reserva manual (D240): só dígitos, ou nulo. Dado pessoal; zera na retenção. */
    @Column(name = "whatsapp_cliente", length = 13)
    private @Nullable String whatsappCliente;

    @Column(name = "criado_por")
    private @Nullable UUID criadoPor;

    @Column(name = "criado_em", nullable = false)
    private Instant criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;

    /** Objeto, não primitivo: nulo = entidade nova, e o persist não confunde com uma reserva que já existe. */
    @Version
    private @Nullable Long version;

    protected Reserva() {
    }

    private Reserva(Horario horario, @Nullable UUID clienteId, long precoCentavos, Instant expiraEm, Instant agora) {
        this.id = UUID.randomUUID();
        this.barbeiroId = horario.barbeiroId();
        this.servicoId = horario.servicoId();
        this.clienteId = clienteId;
        this.origem = clienteId == null ? Origem.GUEST : Origem.CLIENTE;
        this.inicio = horario.inicio();
        this.fim = horario.fim();
        this.fimOcupacao = horario.fimOcupacao();
        this.status = StatusReserva.AGUARDANDO_PAGAMENTO;
        this.precoCentavos = precoCentavos;
        this.expiraEm = expiraEm;
        this.criadoEm = agora;
        this.atualizadoEm = agora;
    }

    /** O código curto nasce junto com a reserva e não muda (D238). Formato inválido não chega ao banco. */
    void definirCodigoCurto(String codigo) {
        if (!CodigoCurto.valido(codigo)) {
            throw new IllegalArgumentException("código curto fora do formato");
        }
        this.codigoCurto = codigo;
    }

    /** Toda reserva nasce aguardando o pagamento de 100%, com prazo (R6, R7). Sem cliente = visitante. */
    static Reserva nova(Horario horario, @Nullable UUID clienteId, long precoCentavos, Instant expiraEm, Instant agora) {
        return new Reserva(horario, clienteId, precoCentavos, expiraEm, agora);
    }

    /**
     * Reserva manual (Fatia 6D): o horário foi combinado por WhatsApp e a barbearia só o trava. Nasce {@code CONFIRMADO},
     * sem cliente, sem prazo e sem aceite de política; o preço do serviço fica só como referência (nenhuma cobrança nasce).
     * {@code whatsappCliente} (D240) já vem só com dígitos, ou nulo.
     */
    static Reserva manual(Horario horario, long precoCentavos, @Nullable String nomeCliente, @Nullable String observacao,
            @Nullable String whatsappCliente, UUID criadoPor, Instant agora) {
        Reserva reserva = new Reserva(horario, null, precoCentavos, agora, agora);
        reserva.origem = Origem.MANUAL;
        reserva.status = StatusReserva.CONFIRMADO;
        reserva.expiraEm = null;
        reserva.nomeCliente = nomeCliente;
        reserva.observacao = observacao;
        reserva.whatsappCliente = whatsappCliente;
        reserva.criadoPor = criadoPor;
        return reserva;
    }

    /** Copia a região na criação (E30). Nunca é alterada depois: mudar o endereço da conta não muda a estatística. */
    void definirRegiao(RegiaoDaReserva regiao) {
        this.regiaoBairro = regiao.bairro();
        this.regiaoCidade = regiao.cidade();
        this.regiaoUf = regiao.uf();
        this.regiaoMunicipioIbge = regiao.municipioIbge();
        this.regiaoConsentimentoVersao = regiao.versaoConsentimento();
    }

    @Nullable String getRegiaoConsentimentoVersao() {
        return regiaoConsentimentoVersao;
    }

    /** Muda o status só se a máquina de estados permitir; qualquer outra mudança é 422 TRANSICAO_INVALIDA. */
    public void mudarPara(StatusReserva destino, Instant agora) {
        if (!status.podeIrPara(destino)) {
            throw new ExcecaoDeNegocio(CodigoErro.TRANSICAO_INVALIDA,
                    "Uma reserva " + status + " não pode ir para " + destino + ".");
        }
        this.status = destino;
        this.atualizadoEm = agora;
    }

    /**
     * Fechamento do atendimento (R19 a R21): CONCLUIDO ou NAO_COMPARECEU, só a partir do início (inclusivo, E7).
     * A máquina de estados responde primeiro; "antes do início" reaproveita TRANSICAO_INVALIDA com texto próprio.
     */
    public void fechar(StatusReserva destino, UUID por, Instant agora) {
        if (status.podeIrPara(destino) && agora.isBefore(inicio)) {
            throw new ExcecaoDeNegocio(CodigoErro.TRANSICAO_INVALIDA,
                    "O atendimento só pode ser fechado a partir do horário de início.");
        }
        mudarPara(destino, agora);
        this.finalizadoPor = por;
        this.finalizadoEm = agora;
    }

    /** Cancelamento pela barbearia (R22): o motivo é obrigatório e fica na reserva, que já é o registro (E9, E11). */
    public void cancelarPelaBarbearia(String motivo, UUID por, Instant agora) {
        mudarPara(StatusReserva.CANCELADO, agora);
        this.motivoCancelamento = motivo;
        this.canceladoPor = por;
        this.canceladoEm = agora;
    }

    public UUID getId() {
        return id;
    }

    public String getCodigoCurto() {
        return codigoCurto;
    }

    public UUID getBarbeiroId() {
        return barbeiroId;
    }

    public Instant getInicio() {
        return inicio;
    }

    public long getVersion() {
        return version == null ? 0 : version;
    }

    public StatusReserva getStatus() {
        return status;
    }
}
