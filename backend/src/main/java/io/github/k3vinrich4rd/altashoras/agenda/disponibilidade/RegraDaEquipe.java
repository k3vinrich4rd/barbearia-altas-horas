package io.github.k3vinrich4rd.altashoras.agenda.disponibilidade;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import io.github.k3vinrich4rd.altashoras.agenda.catalogo.Barbeiro;
import io.github.k3vinrich4rd.altashoras.agenda.catalogo.DonosDaBarbearia;
import io.github.k3vinrich4rd.altashoras.agenda.disponibilidade.CalculadoraDeHorarios.Bloqueio;
import io.github.k3vinrich4rd.altashoras.agenda.disponibilidade.CalculadoraDeHorarios.Regras;
import io.github.k3vinrich4rd.altashoras.agenda.disponibilidade.CalculadoraDeHorarios.Turno;
import io.github.k3vinrich4rd.altashoras.comum.erro.CodigoErro;
import io.github.k3vinrich4rd.altashoras.comum.erro.ExcecaoDeNegocio;

/**
 * A equipe só com a agenda do dono completa (D235, ADR 0016, decisões 3 a 5 e escolhas 1, 2, 4 e 5). A equipe fica
 * liberada num dia quando NENHUM dono ativo tem início livre para a duração pedida (agenda cheia, folga, férias, fora do
 * expediente) ou quando não há dono ativo, para a barbearia nunca ficar sem ninguém para marcar. Tudo sai só da agenda do
 * dono, que já é pública, com a mesma {@link CalculadoraDeHorarios} da tela: reserva do dono em AGUARDANDO_PAGAMENTO com o
 * prazo aberto conta como ocupada. É regra de produto lida sem trava (a garantia contra duas reservas segue no banco).
 * <p>
 * {@code app.agenda.equipe-so-com-agenda-cheia} (padrão {@code true}, fora do contrato): desligada, a equipe está sempre
 * liberada e ninguém recebe o 422. O rótulo {@code dono} não depende dela.
 */
@Component
public class RegraDaEquipe {

    /** Quantos dias cada leitura da agenda do dono cobre na busca do próximo horário: um mês resolve quase sempre. */
    static final int DIAS_POR_LEITURA = 31;

    private static final Logger LOG = LoggerFactory.getLogger(RegraDaEquipe.class);

    private final boolean ligada;
    private final DonosDaBarbearia donos;
    private final FonteDeBloqueios bloqueios;

    RegraDaEquipe(@Value("${app.agenda.equipe-so-com-agenda-cheia:true}") boolean ligada, DonosDaBarbearia donos,
            FonteDeBloqueios bloqueios) {
        this.ligada = ligada;
        this.donos = donos;
        this.bloqueios = bloqueios;
    }

    public boolean ligada() {
        return ligada;
    }

    /**
     * Regra ligada e nenhum dono ativo: a equipe fica liberada (decisão 3), mas isso costuma ser configuração errada (a
     * conta ADMIN desativada ou sem barbeiro ligado). Um aviso por chamada, sem id, nome nem contato.
     */
    void avisarSemDono() {
        LOG.warn("Regra da equipe ligada sem dono ativo (barbeiro ligado a conta ADMIN ativa): a equipe fica liberada.");
    }

    /** Os turnos do barbeiro no dia da semana da data. */
    static List<Turno> turnos(Barbeiro barbeiro, LocalDate data) {
        int diaDaSemana = data.getDayOfWeek().getValue();
        return barbeiro.getJornadas().stream()
                .filter(j -> j.getDiaSemana() == diaDaSemana)
                .map(j -> new Turno(j.getHoraInicio(), j.getHoraFim()))
                .toList();
    }

    /** O primeiro início livre do barbeiro no dia, com os bloqueios já lidos. */
    private static Optional<ZonedDateTime> primeiroLivre(Barbeiro barbeiro, LocalDate data, ZoneId fuso,
            List<Bloqueio> doBarbeiro, int duracaoMin, Regras regras, Instant agora) {
        List<Turno> turnos = turnos(barbeiro, data);
        if (turnos.isEmpty()) {
            return Optional.empty();
        }
        return CalculadoraDeHorarios.calcular(data, fuso, turnos, doBarbeiro, duracaoMin, regras, agora).stream().findFirst();
    }

    /**
     * {@code true} quando nenhum dos donos tem início livre no dia (ou não há dono). Os bloqueios do dia já lidos (todos
     * os barbeiros ou só os donos, tanto faz).
     */
    static boolean equipeLiberada(List<Barbeiro> donosAtivos, Map<UUID, List<Bloqueio>> bloqueiosDoDia, LocalDate data,
            ZoneId fuso, int duracaoMin, Regras regras, Instant agora) {
        return donosAtivos.stream().noneMatch(dono -> primeiroLivre(dono, data, fuso,
                bloqueiosDoDia.getOrDefault(dono.getId(), List.of()), duracaoMin, regras, agora).isPresent());
    }

    /**
     * O primeiro início livre de algum dono DEPOIS de {@code data}, até {@code ultimaData} inclusive (escolha 2). Uma busca
     * só: lê a agenda dos donos de mês em mês (uma consulta por mês, só deles) e para no primeiro dia com horário; o dia em
     * que o dono não trabalha nem é calculado. Vazio sem dono ou sem horário no horizonte.
     */
    Optional<ZonedDateTime> proximoHorarioDoDono(List<Barbeiro> donosAtivos, LocalDate data, LocalDate ultimaData,
            ZoneId fuso, int duracaoMin, Regras regras, Instant agora) {
        return primeiroDoDonoDesde(donosAtivos, data.plusDays(1), ultimaData, fuso, duracaoMin, regras, agora)
                .map(InicioLivre::inicio);
    }

    /**
     * O primeiro início livre de algum dono a partir de {@code desde} inclusive, até {@code ultimaData} inclusive
     * (D242, o chip da home). A mesma leitura de mês em mês de {@link #proximoHorarioDoDono}: uma consulta por mês, só
     * dos donos, e o dia sem turno nem é calculado. Com mais de um dono no mesmo instante, fica o de menor id. Vazio sem
     * dono, com todos sem jornada, ou sem horário no horizonte.
     */
    Optional<InicioLivre> primeiroDoDonoDesde(List<Barbeiro> donosAtivos, LocalDate desde, LocalDate ultimaData,
            ZoneId fuso, int duracaoMin, Regras regras, Instant agora) {
        if (donosAtivos.isEmpty() || desde.isAfter(ultimaData)
                || donosAtivos.stream().allMatch(d -> d.getJornadas().isEmpty())) {
            return Optional.empty();
        }
        Set<UUID> ids = Set.copyOf(donosAtivos.stream().map(Barbeiro::getId).toList());
        for (LocalDate janela = desde; !janela.isAfter(ultimaData); janela = janela.plusDays(DIAS_POR_LEITURA)) {
            LocalDate ate = janela.plusDays(DIAS_POR_LEITURA - 1L);
            if (ate.isAfter(ultimaData)) {
                ate = ultimaData;
            }
            Map<UUID, List<Bloqueio>> lidos = bloqueios.noPeriodo(janela.atStartOfDay(fuso).toInstant(),
                    ate.plusDays(1).atStartOfDay(fuso).toInstant(), agora, ids);
            for (LocalDate dia = janela; !dia.isAfter(ate); dia = dia.plusDays(1)) {
                LocalDate esteDia = dia;
                Optional<InicioLivre> primeiro = donosAtivos.stream()
                        .map(dono -> primeiroLivre(dono, esteDia, fuso, lidos.getOrDefault(dono.getId(), List.of()),
                                duracaoMin, regras, agora)
                                .map(inicio -> new InicioLivre(inicio, dono.getId(), dono.getNomeExibicao())))
                        .flatMap(Optional::stream)
                        .min(Comparator.comparing(InicioLivre::inicio).thenComparing(InicioLivre::barbeiroId));
                if (primeiro.isPresent()) {
                    return primeiro;
                }
            }
        }
        return Optional.empty();
    }

    /** Um início livre de um dono. O id desempata dois donos no mesmo instante (D242). */
    record InicioLivre(ZonedDateTime inicio, UUID barbeiroId, String nomeExibicao) {
    }

    /**
     * A reserva PÚBLICA (cliente e visitante) com barbeiro da equipe enquanto algum dono tem início livre no dia:
     * {@code 422 EQUIPE_SO_COM_AGENDA_CHEIA} (decisão 4). Quem chama confere isto ANTES de expediente, folga e ocupação do
     * barbeiro da equipe (decisão 5, sem oráculo). A reserva manual do painel não passa por aqui (escolha 5).
     */
    public void conferirReservaPublica(Barbeiro barbeiro, LocalDate data, ZoneId fuso, int duracaoMin, Regras regras,
            Instant agora) {
        if (!ligada) {
            return;
        }
        Set<UUID> contasDosDonos = donos.contasDosDonos();
        if (DonosDaBarbearia.ehDono(barbeiro, contasDosDonos)) {
            return;
        }
        List<Barbeiro> donosAtivos = donos.ativosComJornadas(contasDosDonos);
        if (donosAtivos.isEmpty()) {
            avisarSemDono();
            return;
        }
        Map<UUID, List<Bloqueio>> doDia = bloqueios.noPeriodo(data.atStartOfDay(fuso).toInstant(),
                data.plusDays(1).atStartOfDay(fuso).toInstant(), agora,
                donosAtivos.stream().map(Barbeiro::getId).toList());
        if (!equipeLiberada(donosAtivos, doDia, data, fuso, duracaoMin, regras, agora)) {
            throw new ExcecaoDeNegocio(CodigoErro.EQUIPE_SO_COM_AGENDA_CHEIA);
        }
    }
}
