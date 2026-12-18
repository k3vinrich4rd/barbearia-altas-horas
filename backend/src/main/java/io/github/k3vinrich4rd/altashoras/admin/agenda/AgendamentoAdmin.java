package io.github.k3vinrich4rd.altashoras.admin.agenda;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import org.jspecify.annotations.Nullable;

import io.github.k3vinrich4rd.altashoras.admin.FormatoDeData;
import io.github.k3vinrich4rd.altashoras.agenda.PagamentosDasReservas;
import io.github.k3vinrich4rd.altashoras.agenda.PainelDaAgenda;
import io.github.k3vinrich4rd.altashoras.agenda.ProrrogacaoDoPagamento;
import io.github.k3vinrich4rd.altashoras.agenda.ServicoReservado;

/**
 * O "AgendamentoAdmin" do contrato (1.6.0 acrescentou {@code observacao} e a origem {@code MANUAL}): o Agendamento mais o contato de quem vem (nome e WhatsApp, nunca e-mail
 * nem CPF, D-4) e o status da cobrança. O toString só mostra o id e o status (R30). Desde a 1.15.0 (D235):
 * {@code servicos} congelados, {@code duracaoMin} somada, {@code pagamento} e {@code cliente.comConta}/{@code atendimentos}.
 * Desde a 1.16.0 (D238): {@code codigoCurto}, a mesma referência humana da confirmação.
 */
public record AgendamentoAdmin(UUID id, String codigoCurto, String status, String origem, Servico servico,
        List<ServicoReservado> servicos,
        Barbeiro barbeiro, String inicio, String fim, int duracaoMin, long precoCentavos, @Nullable String expiraEm,
        @Nullable String motivoCancelamento, long version, Cliente cliente, @Nullable String cobrancaStatus,
        @Nullable String observacao, @Nullable Pagamento pagamento, @Nullable Prorrogacao prorrogacao) {

    /** {@code PagamentoDaReserva} (1.15.0): a cobrança mais recente, ou a PAGA; nunca CPF, copia e cola nem link. */
    public record Pagamento(String metodo, String status, @Nullable String pagoEm) {
    }

    /**
     * A janela do "mais tempo para pagar" (1.11.0; 1.12.0 com {@code usadas}, {@code maximo} e {@code restantes}): o
     * Eduardo entende um pagamento que chegou perto do fim do prazo.
     */
    public record Prorrogacao(boolean usada, int usadas, int maximo, int restantes, long segundos, String abreEm,
            String fechaEm) {
    }

    /** Reserva manual sem nome informado (ou já anonimizada): a tela mostra este texto. */
    static final String SEM_NOME = "Sem nome";

    public record Servico(UUID id, String nome, int duracaoMin) {
    }

    public record Barbeiro(UUID id, String nomeExibicao) {
    }

    public record Cliente(String nome, @Nullable String whatsapp, boolean comConta, @Nullable Integer atendimentos) {

        @Override
        public String toString() {
            return "Cliente[dados pessoais omitidos]";
        }
    }

    /** Sem janela de prorrogação: serve às respostas que nunca estão AGUARDANDO_PAGAMENTO (reserva manual, fechamento e cancelamento). */
    static AgendamentoAdmin de(PainelDaAgenda.Item item, @Nullable String cobrancaStatus,
            PagamentosDasReservas.@Nullable Pagamento pagamento, ZoneId fuso) {
        return de(item, cobrancaStatus, pagamento, fuso, null, null, 0);
    }

    static AgendamentoAdmin de(PainelDaAgenda.Item item, @Nullable String cobrancaStatus,
            PagamentosDasReservas.@Nullable Pagamento pagamento, ZoneId fuso, @Nullable Instant agora,
            @Nullable Duration prorrogacao, int maximoDeProrrogacoes) {
        ProrrogacaoDoPagamento janela = agora == null || prorrogacao == null ? null
                : ProrrogacaoDoPagamento.de(item.status(), item.origem(), item.expiraEm(), item.prorrogacoes(), agora,
                        prorrogacao, maximoDeProrrogacoes);
        return new AgendamentoAdmin(item.id(), item.codigoCurto(), item.status(), item.origem(),
                new Servico(item.servicoId(), item.servicoNome(), item.duracaoMin()), item.servicos(),
                new Barbeiro(item.barbeiroId(), item.barbeiroNome()), FormatoDeData.formatar(item.inicio(), fuso),
                FormatoDeData.formatar(item.fim(), fuso), ServicoReservado.duracaoMin(item.servicos()),
                item.precoCentavos(), FormatoDeData.formatar(item.expiraEm(), fuso), item.motivoCancelamento(),
                item.version(), new Cliente(item.clienteNome() == null ? SEM_NOME : item.clienteNome(),
                        item.clienteWhatsapp(), item.comConta(), item.atendimentos()),
                cobrancaStatus, item.observacao(),
                pagamento == null ? null : new Pagamento(pagamento.metodo(), pagamento.status(),
                        FormatoDeData.formatar(pagamento.pagoEm(), fuso)),
                janela == null ? null : new Prorrogacao(janela.usada(), janela.usadas(),
                        janela.maximo(), janela.restantes(), janela.segundos(),
                        FormatoDeData.formatar(janela.abreEm(), fuso), FormatoDeData.formatar(janela.fechaEm(), fuso)));
    }

    @Override
    public String toString() {
        return "AgendamentoAdmin[" + id + ", " + status + "]";
    }
}
