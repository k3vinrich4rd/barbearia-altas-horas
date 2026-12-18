package io.github.k3vinrich4rd.altashoras.admin.agenda;

import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import io.github.k3vinrich4rd.altashoras.admin.Ator;
import io.github.k3vinrich4rd.altashoras.admin.auditoria.Auditor;
import io.github.k3vinrich4rd.altashoras.agenda.ListaDeServicos;
import io.github.k3vinrich4rd.altashoras.agenda.PainelDaAgenda;
import io.github.k3vinrich4rd.altashoras.comum.valor.Telefone;

/**
 * Travar um horário combinado por WhatsApp (Fatia 6D). Esta classe NÃO é {@code @Transactional}: a agenda abre a
 * transação da reserva (para refazer o deadlock) e chama a auditoria lá dentro, então a reserva e a auditoria ficam na
 * mesma transação (E11): se a auditoria falhar, a reserva desfaz. O detalhe da auditoria leva só o que é técnico: nunca
 * o nome, a observação nem o WhatsApp (R30, D240).
 */
@Service
class CriarReservaManual {

    private final PainelDaAgenda agenda;
    private final Auditor auditor;
    private final ZoneId fuso;

    CriarReservaManual(PainelDaAgenda agenda, Auditor auditor, @Value("${app.fuso:America/Sao_Paulo}") String fuso) {
        this.agenda = agenda;
        this.auditor = auditor;
        this.fuso = ZoneId.of(fuso);
    }

    AgendamentoAdmin criar(Ator ator, ReservaManualRequest pedido) {
        // 1.15.0 (D235): a forma do pedido (400) vem antes de tudo; o 404 do barbeiro alheio, antes dos erros de serviço.
        List<UUID> servicos = ListaDeServicos.validar(pedido.servicoId(), pedido.servicoIds());
        // D240: a máscara já foi aceita; o banco e a resposta ficam só com os dígitos.
        String whatsapp = pedido.whatsappCliente() == null ? null : Telefone.de(pedido.whatsappCliente()).digitos();
        PainelDaAgenda.Item item = agenda.criarReservaManual(new PainelDaAgenda.Escopo(ator.id(), ator.admin()),
                new PainelDaAgenda.NovaReservaManual(servicos, pedido.barbeiroId(), pedido.inicio(),
                        pedido.nomeCliente(), pedido.observacao(), whatsapp),
                id -> auditor.registrar(ator, "AGENDAMENTO_MANUAL_CRIADO", "agendamento", id,
                        Map.of("origem", "MANUAL", "para", "CONFIRMADO", "barbeiroId", pedido.barbeiroId().toString())));
        // Reserva manual não tem cobrança: pagamento nulo.
        return AgendamentoAdmin.de(item, null, null, fuso);
    }
}
