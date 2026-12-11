package io.github.k3vinrich4rd.altashoras.agenda.disponibilidade;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import io.github.k3vinrich4rd.altashoras.agenda.catalogo.Barbeiro;
import io.github.k3vinrich4rd.altashoras.agenda.catalogo.BarbeiroRepository;
import io.github.k3vinrich4rd.altashoras.agenda.catalogo.DonosDaBarbearia;
import io.github.k3vinrich4rd.altashoras.agenda.catalogo.ServicoRepository;
import io.github.k3vinrich4rd.altashoras.agenda.catalogo.ServicoResumo;
import io.github.k3vinrich4rd.altashoras.agenda.catalogo.ServicosDoPedido;
import io.github.k3vinrich4rd.altashoras.agenda.disponibilidade.CalculadoraDeHorarios.Bloqueio;
import io.github.k3vinrich4rd.altashoras.agenda.disponibilidade.CalculadoraDeHorarios.Regras;
import io.github.k3vinrich4rd.altashoras.agenda.disponibilidade.CalculadoraDeHorarios.Turno;
import io.github.k3vinrich4rd.altashoras.agenda.disponibilidade.DisponibilidadeResposta.HorariosDoBarbeiro;
import io.github.k3vinrich4rd.altashoras.comum.erro.CodigoErro;
import io.github.k3vinrich4rd.altashoras.comum.erro.ExcecaoDeNegocio;

/**
 * Caso de uso "quais horários estão livres neste dia?". Só orquestra: valida, busca os dados num número fixo de
 * consultas (configuração, serviço, barbeiros com jornada, contas do dono, bloqueios), nunca uma por barbeiro, e entrega
 * para a CalculadoraDeHorarios. Desde a 1.15.0 aplica a regra da equipe ({@link RegraDaEquipe}). O expediente do dia (1.12.0) sai dos mesmos dados, sem consulta nova.
 * É uma foto: quem garante que dois clientes não pegam o mesmo horário é a constraint
 * do banco, na reserva (E11).
 */
@Service
public class ConsultaDisponibilidade {

    /** O ISO padrão do Java omite ":00" dos segundos; o contrato sempre mostra (E7). */
    private static final DateTimeFormatter FORMATO_DO_CONTRATO = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ssXXX");

    private final ConfiguracaoAgendaRepository configuracoes;
    private final ServicoRepository servicos;
    private final BarbeiroRepository barbeiros;
    private final FonteDeBloqueios bloqueios;
    private final DonosDaBarbearia donos;
    private final RegraDaEquipe regraDaEquipe;
    private final Clock clock;

    ConsultaDisponibilidade(ConfiguracaoAgendaRepository configuracoes, ServicoRepository servicos,
            BarbeiroRepository barbeiros, FonteDeBloqueios bloqueios, DonosDaBarbearia donos,
            RegraDaEquipe regraDaEquipe, Clock clock) {
        this.configuracoes = configuracoes;
        this.servicos = servicos;
        this.barbeiros = barbeiros;
        this.bloqueios = bloqueios;
        this.donos = donos;
        this.regraDaEquipe = regraDaEquipe;
        this.clock = clock;
    }

    /**
     * {@code servicoIds} já com a forma conferida (1 a 3, sem repetir; 400 no controller). Desde a 1.15.0 (D235) a
     * duração é a soma: só aparece o início em que o bloco inteiro (as horas seguidas) cabe num turno, sem atravessar o
     * almoço nem uma folga, e está livre (a mesma CalculadoraDeHorarios, com a duração somada).
     */
    @Transactional(readOnly = true)
    public DisponibilidadeResposta consultar(List<UUID> servicoIds, LocalDate data, @Nullable UUID barbeiroId) {
        ConfiguracaoAgenda config = configuracoes.findById(ConfiguracaoAgenda.ID_UNICO).orElseThrow();
        ZoneId fuso = ZoneId.of(config.getFuso());
        Instant agora = clock.instant();

        ServicosDoPedido pedidos = ServicosDoPedido.carregar(servicos, servicoIds).conferir();
        int duracaoMin = pedidos.duracaoMin();

        LocalDate hoje = LocalDate.ofInstant(agora, fuso);
        // D197: não há antecedência mínima; a regra de data é não ser anterior a hoje (no fuso da barbearia).
        if (data.isBefore(hoje)) {
            throw new ExcecaoDeNegocio(CodigoErro.ANTECEDENCIA_INSUFICIENTE, "Este horário já passou.");
        }
        // D222: depois da data-limite não há horário (200 com lista vazia, sem erro): o calendário não deixa chegar lá.
        LocalDate ultimaData = config.ultimaDataAgendavel(agora);
        boolean alemDoLimite = data.isAfter(ultimaData);

        // D233: com um barbeiro específico busca só ele (e as jornadas), em vez de carregar todos para filtrar na memória.
        List<Barbeiro> ativos = barbeiroId == null
                ? barbeiros.listarAtivosComJornadas()
                : List.of(barbeiros.buscarAtivoComJornadas(barbeiroId).orElseThrow(
                        () -> new ExcecaoDeNegocio(CodigoErro.RECURSO_NAO_ENCONTRADO, "Barbeiro não encontrado.")));

        // D235: quem é dono (a conta ADMIN, ADR 0013). Sem filtro, os donos já estão entre os ativos; com o barbeiroId,
        // os donos vêm numa consulta própria, para a regra olhar a agenda deles mesmo quando o pedido é de outro.
        // Com a regra desligada nada disso é lido: as contas do dono nem são consultadas e barbeiros[].dono sai false
        // (o rótulo real continua em GET /barbeiros).
        boolean regraLigada = regraDaEquipe.ligada();
        Set<UUID> contasDosDonos = regraLigada ? donos.contasDosDonos() : Set.of();
        List<Barbeiro> donosAtivos = !regraLigada ? List.<Barbeiro>of()
                : barbeiroId == null
                        ? ativos.stream().filter(b -> DonosDaBarbearia.ehDono(b, contasDosDonos)).toList()
                        : donos.ativosComJornadas(contasDosDonos);
        if (regraLigada && donosAtivos.isEmpty()) {
            regraDaEquipe.avisarSemDono();
        }

        Instant inicioDoDia = data.atStartOfDay(fuso).toInstant();
        Instant fimDoDia = data.plusDays(1).atStartOfDay(fuso).toInstant();
        Map<UUID, List<Bloqueio>> bloqueiosDoDia = bloqueios.noPeriodo(inicioDoDia, fimDoDia, agora);

        Regras regras = new Regras(config.getIntervaloEntreAtendimentosMin(), config.getGranularidadeMin());

        // ADR 0016: a equipe está liberada quando nenhum dono tem início livre no dia (além do limite ninguém tem).
        // Com a regra desligada, sempre liberada e sem próximo horário (não há "dia do dono completo" para mostrar).
        boolean equipeLiberada = !regraLigada || alemDoLimite
                || RegraDaEquipe.equipeLiberada(donosAtivos, bloqueiosDoDia, data, fuso, duracaoMin, regras, agora);
        String proximoHorarioDoDono = !regraLigada || !equipeLiberada ? null
                : regraDaEquipe.proximoHorarioDoDono(donosAtivos, data, ultimaData, fuso, duracaoMin, regras, agora)
                        .map(FORMATO_DO_CONTRATO::format).orElse(null);

        List<HorariosDoBarbeiro> resposta = ativos.stream()
                // Com a equipe fechada só o dono aparece; com o barbeiroId da equipe, lista vazia (sem erro, decisão 4).
                .filter(barbeiro -> equipeLiberada || DonosDaBarbearia.ehDono(barbeiro, contasDosDonos))
                .map(barbeiro -> {
                    List<Turno> turnos = RegraDaEquipe.turnos(barbeiro, data);
                    List<Bloqueio> doBarbeiro = bloqueiosDoDia.getOrDefault(barbeiro.getId(), List.of());
                    List<String> horarios = alemDoLimite ? List.<String>of() : CalculadoraDeHorarios.calcular(data, fuso,
                                    turnos, doBarbeiro, duracaoMin, regras, agora)
                            .stream().map(FORMATO_DO_CONTRATO::format).toList();
                    ExpedienteDoDia expediente = ExpedienteDoDia.calcular(data, fuso, turnos, doBarbeiro, FORMATO_DO_CONTRATO);
                    return new HorariosDoBarbeiro(barbeiro.getId(), barbeiro.getNomeExibicao(),
                            DonosDaBarbearia.ehDono(barbeiro, contasDosDonos), horarios, expediente);
                }).toList();

        return new DisponibilidadeResposta(data.toString(), config.getFuso(), ultimaData.toString(),
                pedidos.primeiro().getId(), pedidos.ids(), pedidos.itens().stream().map(ServicoResumo::de).toList(),
                duracaoMin, pedidos.precoCentavos(), equipeLiberada, proximoHorarioDoDono, resposta);
    }
}
