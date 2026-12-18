package io.github.k3vinrich4rd.altashoras.privacidade;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import io.github.k3vinrich4rd.altashoras.DadosDeTeste;

/**
 * A231 da Fatia 25G-3 (D240): o WhatsApp da reserva manual some no mesmo prazo do nome, 90 dias depois do fim. O
 * relógio do teste está em 01/12/2026 09:30; 90 dias antes é 02/09/2026 09:30.
 */
class WhatsappOpcionalRetencaoIT extends PrivacidadeBase {

    private static final LocalDate DIA = LocalDate.of(2026, 9, 2);
    private static final String NUMERO = "11900000002";

    @Autowired
    RetencaoDeDados retencao;

    private UUID servico;
    private UUID barbeiro;
    private UUID outroBarbeiro;

    private UUID manual(OffsetDateTime inicio, String nome, String whatsapp, boolean outro) {
        if (servico == null) {
            servico = DadosDeTeste.servico(jdbc, "Corte Clássico", 30, 4500, true);
            barbeiro = DadosDeTeste.barbeiro(jdbc, true);
            outroBarbeiro = DadosDeTeste.barbeiro(jdbc, true);
        }
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO reserva (id, barbeiro_id, servico_id, origem, inicio, fim, fim_ocupacao, status, preco_centavos,
                                     nome_cliente, observacao, whatsapp_cliente)
                VALUES (?, ?, ?, 'MANUAL', ?, ?, ?, 'CONCLUIDO', 4500, ?, NULL, ?)
                """, id, outro ? outroBarbeiro : barbeiro, servico, inicio, inicio.plusMinutes(30), inicio.plusMinutes(30),
                nome, whatsapp);
        return id;
    }

    private Map<String, Object> linha(UUID id) {
        return jdbc.queryForMap("""
                SELECT nome_cliente, whatsapp_cliente, status, preco_centavos, version, atualizado_em
                FROM reserva WHERE id = ?
                """, id);
    }

    @Test
    @DisplayName("A231: aos 90 dias o WhatsApp some junto com o nome, mesmo sozinho; um minuto antes permanece, e rodar de novo não muda nada")
    void retencaoDoWhatsapp() {
        UUID noDia = manual(DadosDeTeste.em(DIA, 9, 0), "Fulano de Tal", NUMERO, false);
        UUID soNumero = manual(DadosDeTeste.em(DIA, 8, 0), null, NUMERO, false);
        UUID umMinuto = manual(DadosDeTeste.em(DIA, 9, 1), "Fulano de Tal", NUMERO, true);
        Map<String, Object> antesDia = linha(noDia);
        Map<String, Object> antesSo = linha(soNumero);
        Map<String, Object> antesUm = linha(umMinuto);

        assertThat(retencao.executarEm(relogio.instant()).get("reserva_manual")).isEqualTo(2);

        Map<String, Object> depoisDia = linha(noDia);
        assertThat(depoisDia.get("nome_cliente")).isNull();
        assertThat(depoisDia.get("whatsapp_cliente")).isNull();
        assertThat(depoisDia).containsEntry("status", "CONCLUIDO").containsEntry("preco_centavos", 4500L)
                .containsEntry("version", antesDia.get("version")).containsEntry("atualizado_em", antesDia.get("atualizado_em"));

        Map<String, Object> depoisSo = linha(soNumero);
        assertThat(depoisSo.get("nome_cliente")).isNull();
        assertThat(depoisSo.get("whatsapp_cliente")).isNull();
        assertThat(depoisSo).containsEntry("version", antesSo.get("version"))
                .containsEntry("atualizado_em", antesSo.get("atualizado_em"));

        assertThat(linha(umMinuto)).containsEntry("nome_cliente", "Fulano de Tal").containsEntry("whatsapp_cliente", NUMERO)
                .containsEntry("version", antesUm.get("version")).containsEntry("atualizado_em", antesUm.get("atualizado_em"));

        assertThat(retencao.executarEm(relogio.instant()).get("reserva_manual")).isZero();
        assertThat(linha(umMinuto)).containsEntry("whatsapp_cliente", NUMERO);
    }
}
