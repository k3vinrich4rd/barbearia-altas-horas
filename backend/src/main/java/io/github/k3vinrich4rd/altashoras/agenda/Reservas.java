package io.github.k3vinrich4rd.altashoras.agenda;

import java.sql.SQLException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

import org.jspecify.annotations.Nullable;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import io.github.k3vinrich4rd.altashoras.agenda.reserva.Reserva;
import io.github.k3vinrich4rd.altashoras.agenda.reserva.StatusReserva;
import io.github.k3vinrich4rd.altashoras.agenda.reserva.TokenGuest;
import io.github.k3vinrich4rd.altashoras.comum.erro.CodigoErro;
import io.github.k3vinrich4rd.altashoras.comum.erro.ExcecaoDeNegocio;

/**
 * API pública da agenda para o módulo de pagamento (ADR 0002): ler os dados para cobrar, gravar o aceite da política
 * e confirmar a reserva depois do pagamento. O pagamento nunca toca a tabela nem as classes internas da reserva.
 */
@Service
public class Reservas {

    /** SQLSTATE do PostgreSQL para violação de EXCLUDE: o horário já é de outra reserva. */
    private static final String EXCLUSAO_VIOLADA = "23P01";
    private static final String HASH_INEXISTENTE = "0".repeat(64);

    /** Quem está pedindo: o cliente logado (id do token) ou o visitante (token da reserva). */
    public record Dono(@Nullable UUID clienteId, @Nullable String tokenGuest) {

        public static Dono cliente(UUID clienteId) {
            return new Dono(clienteId, null);
        }

        public static Dono visitante(String tokenGuest) {
            return new Dono(null, tokenGuest);
        }

        @Override
        public String toString() {
            return "Dono[" + (clienteId != null ? clienteId : "visitante, token omitido") + "]";
        }
    }

    /**
     * O que a cobrança precisa saber da reserva. {@code nomePagador} vai só ao gateway; nunca para log.
     * {@code validadeMaxima} (Fatia 15, E23) é até quando o Pix precisa valer no gateway: o prazo de agora mais todos os
     * pedidos de mais tempo que a reserva ainda pode fazer, calculado das propriedades. O horário continua preso só pelo
     * {@code expiraEm}.
     */
    public record DadosParaCobranca(UUID id, boolean aguardandoPagamento, long precoCentavos, @Nullable Instant expiraEm,
            String nomePagador, boolean vencida, @Nullable Instant validadeMaxima) {

        @Override
        public String toString() {
            return "DadosParaCobranca[" + id + ", aguardandoPagamento=" + aguardandoPagamento + "]";
        }
    }

    private final JdbcClient jdbc;
    private final EntityManager em;
    private final TransactionTemplate transacao;
    private final Clock clock;
    private final ApplicationEventPublisher eventos;
    private final Duration prorrogacao;
    private final int maximoDeProrrogacoes;

    Reservas(JdbcClient jdbc, EntityManager em, PlatformTransactionManager gerenciador, Clock clock,
            ApplicationEventPublisher eventos, @Value("${app.agenda.prorrogacao-pagamento:PT2M}") Duration prorrogacao,
            @Value("${app.agenda.prorrogacao-maximo:10}") int maximoDeProrrogacoes) {
        this.eventos = eventos;
        this.prorrogacao = prorrogacao;
        this.maximoDeProrrogacoes = maximoDeProrrogacoes;
        this.jdbc = jdbc;
        this.em = em;
        this.transacao = new TransactionTemplate(gerenciador);
        this.clock = clock;
    }

    /**
     * Reserva inexistente, de outro dono ou com token errado respondem igual: 404 (R23). Para o cliente logado o
     * nome do pagador vem de {@code usuario.nome}: é só leitura do nome; a Fatia 6 pode trocar por uma API da conta.
     */
    @Transactional(readOnly = true)
    public DadosParaCobranca paraCobranca(UUID reservaId, Dono dono) {
        Linha linha = jdbc.sql("""
                SELECT r.status, r.preco_centavos, r.expira_em, r.cliente_id, g.nome AS nome_guest, g.token_hash,
                       r.prorrogacoes
                FROM reserva r LEFT JOIN reserva_guest g ON g.reserva_id = r.id
                WHERE r.id = :id
                """)
                .param("id", reservaId)
                .query((rs, n) -> new Linha(StatusReserva.valueOf(rs.getString("status")), rs.getLong("preco_centavos"),
                        rs.getObject("expira_em", OffsetDateTime.class), rs.getObject("cliente_id", UUID.class),
                        rs.getString("nome_guest"), rs.getString("token_hash"), rs.getInt("prorrogacoes")))
                .optional().orElseThrow(Reservas::naoEncontrada);

        String nome;
        if (dono.clienteId() != null) {
            if (!dono.clienteId().equals(linha.clienteId())) {
                throw naoEncontrada();
            }
            nome = jdbc.sql("SELECT nome FROM usuario WHERE id = :id").param("id", dono.clienteId())
                    .query(String.class).optional().orElseThrow(Reservas::naoEncontrada);
        } else {
            // Compara sempre, mesmo sem visitante: o tempo de resposta não separa "id inexistente" de "token errado".
            String hash = linha.tokenHash() == null ? HASH_INEXISTENTE : linha.tokenHash();
            if (!TokenGuest.confere(dono.tokenGuest(), hash) || linha.tokenHash() == null) {
                throw naoEncontrada();
            }
            nome = linha.nomeGuest();
        }

        Instant expiraEm = linha.expiraEm() == null ? null : linha.expiraEm().toInstant();
        boolean vencida = linha.status() == StatusReserva.EXPIRADO || (linha.status() == StatusReserva.AGUARDANDO_PAGAMENTO
                && expiraEm != null && !expiraEm.isAfter(clock.instant()));
        Instant validadeMaxima = expiraEm == null ? null
                : ProrrogacaoDoPagamento.prazoMaximo(expiraEm, linha.prorrogacoes(), prorrogacao, maximoDeProrrogacoes);
        return new DadosParaCobranca(reservaId, linha.status() == StatusReserva.AGUARDANDO_PAGAMENTO, linha.precoCentavos(),
                expiraEm, nome, vencida, validadeMaxima);
    }

    private record Linha(StatusReserva status, long precoCentavos, @Nullable OffsetDateTime expiraEm,
            @Nullable UUID clienteId, @Nullable String nomeGuest, @Nullable String tokenHash, int prorrogacoes) {
    }

    /** Prova do aceite da política (R18): versão e data na própria reserva. Entra na transação de quem chama. */
    @Transactional
    public void registrarAceite(UUID reservaId, int versao, Instant agora) {
        int linhas = jdbc.sql("""
                UPDATE reserva SET aceite_politica_versao = :versao, aceite_politica_em = :agora,
                                   atualizado_em = :agora, version = version + 1
                WHERE id = :id
                """)
                .param("versao", versao).param("agora", OffsetDateTime.ofInstant(agora, ZoneOffset.UTC))
                .param("id", reservaId).update();
        if (linhas != 1) {
            throw naoEncontrada();
        }
    }

    /**
     * Pagamento confirmado (R13, R14), numa transação própria: AGUARDANDO_PAGAMENTO ou EXPIRADO vira CONFIRMADO
     * pela máquina de estados; já CONFIRMADO é a mesma resposta (idempotente). Se a reserva expirou e o horário já
     * é de outra pessoa, a constraint recusa (23P01), a transação desfaz e a reserva continua EXPIRADO.
     * <p>
     * Fatia 15 (E7, A14): a constraint não enxerga folgas. A reserva vencida (EXPIRADO, ou ainda AGUARDANDO_PAGAMENTO
     * com o prazo já passado) que cai numa folga ou em férias criadas depois NÃO volta a CONFIRMADO: o pagamento trava
     * a linha do barbeiro com {@code FOR SHARE} (a mesma trava do {@code ReservarHorario}, que a folga espera com
     * {@code FOR UPDATE}), confere a folga e responde HORARIO_OCUPADO; a cobrança vira PAGA_APOS_EXPIRACAO. A reserva
     * mantida pelo dono e paga dentro do prazo confirma normalmente (E6).
     */
    public ResultadoConfirmacao confirmarPagamento(UUID reservaId) {
        try {
            return transacao.execute(status -> {
                Reserva reserva = em.find(Reserva.class, reservaId, LockModeType.PESSIMISTIC_WRITE);
                if (reserva == null) {
                    throw naoEncontrada();
                }
                if (reserva.getStatus() == StatusReserva.CONFIRMADO) {
                    return ResultadoConfirmacao.CONFIRMADA;
                }
                if (vencida(reserva) && caiEmFolga(reserva)) {
                    return ResultadoConfirmacao.HORARIO_OCUPADO;
                }
                reserva.mudarPara(StatusReserva.CONFIRMADO, clock.instant());
                em.flush();
                // Só aqui, depois do flush: se a constraint recusar (23P01) a transação desfaz e o evento some junto (A5).
                eventos.publishEvent(new ReservaConfirmada(reservaId, reserva.getBarbeiroId(), reserva.getInicio()));
                return ResultadoConfirmacao.CONFIRMADA;
            });
        } catch (ExcecaoDeNegocio regra) {
            throw regra;
        } catch (RuntimeException falha) {
            if (EXCLUSAO_VIOLADA.equals(sqlState(falha))) {
                return ResultadoConfirmacao.HORARIO_OCUPADO;
            }
            throw falha;
        }
    }

    /** EXPIRADO, ou AGUARDANDO_PAGAMENTO com o prazo já passado (o job ainda não passou): o horário não era mais dela. */
    private boolean vencida(Reserva reserva) {
        if (reserva.getStatus() == StatusReserva.EXPIRADO) {
            return true;
        }
        if (reserva.getStatus() != StatusReserva.AGUARDANDO_PAGAMENTO) {
            return false;
        }
        OffsetDateTime expiraEm = jdbc.sql("SELECT expira_em FROM reserva WHERE id = :id").param("id", reserva.getId())
                .query(OffsetDateTime.class).optional().orElse(null);
        return expiraEm != null && !expiraEm.toInstant().isAfter(clock.instant());
    }

    /**
     * Trava a linha do barbeiro ({@code FOR SHARE}) e só DEPOIS confere se alguma folga atravessa a ocupação da reserva
     * ([inicio, fim_ocupacao), meio aberto, R2): uma folga que esteja sendo gravada agora termina antes e é enxergada.
     */
    private boolean caiEmFolga(Reserva reserva) {
        jdbc.sql("SELECT 1 FROM barbeiro WHERE id = :id FOR SHARE").param("id", reserva.getBarbeiroId())
                .query(Integer.class).optional();
        return jdbc.sql("""
                SELECT count(*) FROM folga f JOIN reserva r ON r.barbeiro_id = f.barbeiro_id
                WHERE r.id = :id AND f.inicio < r.fim_ocupacao AND f.fim > r.inicio
                """).param("id", reserva.getId()).query(Long.class).single() > 0;
    }

    /**
     * O que o painel de pagamentos mostra de cada reserva (E12): quando, qual serviço, em que pé está e quem pagou
     * (nome e WhatsApp, para o Eduardo saber para quem fazer o Pix de volta). Em lote, uma consulta para N reservas.
     * O toString não imprime o contato (R30).
     */
    public record Resumo(UUID id, Instant inicio, String servico, String status, @Nullable String motivoCancelamento,
            String contatoNome, @Nullable String contatoWhatsapp, @Nullable Instant canceladaEm) {

        @Override
        public String toString() {
            return "Resumo[" + id + ", " + status + "]";
        }
    }

    @Transactional(readOnly = true)
    public Map<UUID, Resumo> resumos(Collection<UUID> ids) {
        if (ids.isEmpty()) {
            return Map.of();
        }
        List<Resumo> linhas = jdbc.sql("""
                SELECT r.id, r.inicio, """ + ServicosReservados.NOMES_SQL + """
                        AS servico, r.status, r.motivo_cancelamento, r.cancelado_em,
                       COALESCE(g.nome, u.nome) AS contato_nome, COALESCE(g.whatsapp, u.whatsapp) AS contato_whatsapp
                FROM reserva r
                JOIN servico s ON s.id = r.servico_id
                LEFT JOIN usuario u ON u.id = r.cliente_id
                LEFT JOIN reserva_guest g ON g.reserva_id = r.id
                WHERE r.id IN (:ids)
                """)
                .param("ids", ids)
                .query((rs, n) -> new Resumo(rs.getObject("id", UUID.class),
                        rs.getObject("inicio", OffsetDateTime.class).toInstant(), rs.getString("servico"),
                        rs.getString("status"), rs.getString("motivo_cancelamento"), rs.getString("contato_nome"),
                        rs.getString("contato_whatsapp"), canceladaEm(rs.getObject("cancelado_em", OffsetDateTime.class))))
                .list();
        Map<UUID, Resumo> porId = new HashMap<>();
        linhas.forEach(linha -> porId.put(linha.id(), linha));
        return porId;
    }

    /**
     * Os ids de todas as reservas em que a conta é o cliente (a exclusão da conta, Fatia 6B): o pagamento pergunta aqui e
     * olha só as próprias cobranças, sem ler a tabela da reserva. Só ids: nenhum dado pessoal.
     */
    @Transactional(readOnly = true)
    public List<UUID> idsDasReservasDoCliente(UUID clienteId) {
        return jdbc.sql("SELECT id FROM reserva WHERE cliente_id = :cliente").param("cliente", clienteId)
                .query(UUID.class).list();
    }

    /** O pagamento pergunta, depois de marcar a cobrança paga, se a barbearia cancelou a reserva no meio (D77). */
    @Transactional(readOnly = true)
    public boolean estaCancelada(UUID reservaId) {
        return jdbc.sql("SELECT count(*) FROM reserva WHERE id = :id AND status = 'CANCELADO'").param("id", reservaId)
                .query(Long.class).single() > 0;
    }

    private static @Nullable Instant canceladaEm(@Nullable OffsetDateTime cancelada) {
        return cancelada == null ? null : cancelada.toInstant();
    }

    /**
     * O que o aviso ao barbeiro precisa da reserva: o nome do serviço (desde a 1.15.0, os nomes juntados com " + ") e o
     * horário. Nada do cliente (E2).
     */
    public record DadosDoAviso(String servico, Instant inicio) {
    }

    @Transactional(readOnly = true)
    public Optional<DadosDoAviso> paraAviso(UUID reservaId) {
        return jdbc.sql("""
                SELECT """ + ServicosReservados.NOMES_SQL + """
                 AS nome, r.inicio FROM reserva r JOIN servico s ON s.id = r.servico_id WHERE r.id = :id
                """)
                .param("id", reservaId)
                .query((rs, n) -> new DadosDoAviso(rs.getString("nome"),
                        rs.getObject("inicio", OffsetDateTime.class).toInstant()))
                .optional();
    }

    /**
     * A conta do barbeiro, para o painel avisar (Fatia 13, E4): só de barbeiro ATIVO com conta ligada. Desligado, inativo ou
     * sem conta: vazio. Só o id da conta sai.
     */
    @Transactional(readOnly = true)
    public Optional<UUID> contaDoBarbeiroAtivo(UUID barbeiroId) {
        return jdbc.sql("SELECT usuario_id FROM barbeiro WHERE id = :id AND ativo AND usuario_id IS NOT NULL")
                .param("id", barbeiroId).query(UUID.class).optional();
    }

    private static ExcecaoDeNegocio naoEncontrada() {
        return new ExcecaoDeNegocio(CodigoErro.RECURSO_NAO_ENCONTRADO, "Reserva não encontrada.");
    }

    private static @Nullable String sqlState(Throwable erro) {
        for (Throwable causa = erro; causa != null; causa = causa.getCause()) {
            if (causa instanceof SQLException sql && sql.getSQLState() != null) {
                return sql.getSQLState();
            }
        }
        return null;
    }
}
