package io.github.k3vinrich4rd.altashoras.agenda.disponibilidade;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import io.github.k3vinrich4rd.altashoras.agenda.catalogo.Barbeiro;
import io.github.k3vinrich4rd.altashoras.agenda.catalogo.DonosDaBarbearia;
import io.github.k3vinrich4rd.altashoras.agenda.catalogo.ServicoRepository;
import io.github.k3vinrich4rd.altashoras.agenda.catalogo.ServicoResumo;
import io.github.k3vinrich4rd.altashoras.agenda.disponibilidade.CalculadoraDeHorarios.Regras;
import io.github.k3vinrich4rd.altashoras.agenda.disponibilidade.RegraDaEquipe.InicioLivre;

/**
 * O chip "Próximo horário livre" da home (D242). Uma leitura: a configuração, o serviço ativo mais curto, os donos
 * com jornada e a agenda deles de mês em mês, parando no primeiro início. Não olha a equipe e não escreve log
 * (não há dado de cliente nesta conta).
 */
@Service
class ConsultaProximoHorario {

    /** O ISO padrão do Java omite ":00" dos segundos; o contrato sempre mostra (E7). */
    private static final DateTimeFormatter FORMATO_DO_CONTRATO = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ssXXX");

    private final ConfiguracaoAgendaRepository configuracoes;
    private final ServicoRepository servicos;
    private final DonosDaBarbearia donos;
    private final RegraDaEquipe regraDaEquipe;
    private final Clock clock;

    ConsultaProximoHorario(ConfiguracaoAgendaRepository configuracoes, ServicoRepository servicos,
            DonosDaBarbearia donos, RegraDaEquipe regraDaEquipe, Clock clock) {
        this.configuracoes = configuracoes;
        this.servicos = servicos;
        this.donos = donos;
        this.regraDaEquipe = regraDaEquipe;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public ProximoHorarioLivre consultar() {
        ConfiguracaoAgenda config = configuracoes.findById(ConfiguracaoAgenda.ID_UNICO).orElseThrow();
        ZoneId fuso = ZoneId.of(config.getFuso());
        Instant agora = clock.instant();
        // Sem serviço ativo não há bloco para medir: o chip some, e o fuso continua (a home sabe o relógio).
        Optional<ServicoResumo> servico = servicos.listarAtivos().stream()
                .min(Comparator.comparingInt(ServicoResumo::duracaoMin).thenComparing(ServicoResumo::id));
        if (servico.isEmpty()) {
            return new ProximoHorarioLivre(config.getFuso(), null, null, null, null, null);
        }
        ServicoResumo escolhido = servico.get();
        Regras regras = new Regras(config.getIntervaloEntreAtendimentosMin(), config.getGranularidadeMin());
        Optional<InicioLivre> livre = regraDaEquipe.primeiroDoDonoDesde(donos.ativosComJornadas(donos.contasDosDonos()),
                LocalDate.ofInstant(agora, fuso), config.ultimaDataAgendavel(agora), fuso, escolhido.duracaoMin(), regras,
                agora);
        return new ProximoHorarioLivre(config.getFuso(),
                livre.map(inicio -> FORMATO_DO_CONTRATO.format(inicio.inicio())).orElse(null), escolhido.duracaoMin(),
                escolhido.id(), livre.map(InicioLivre::barbeiroId).orElse(null),
                livre.map(InicioLivre::nomeExibicao).orElse(null));
    }
}
