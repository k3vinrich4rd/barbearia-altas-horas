package io.github.k3vinrich4rd.altashoras.agenda.disponibilidade;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.jspecify.annotations.Nullable;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import io.github.k3vinrich4rd.altashoras.agenda.ListaDeServicos;

/** Adaptador de entrada HTTP. Muda a cada reserva, então nunca fica em cache (E12). */
@RestController
class DisponibilidadeController {

    private final ConsultaDisponibilidade consulta;
    private final ConsultaProximoHorario proximo;

    DisponibilidadeController(ConsultaDisponibilidade consulta, ConsultaProximoHorario proximo) {
        this.consulta = consulta;
        this.proximo = proximo;
    }

    @GetMapping("/disponibilidade")
    ResponseEntity<DisponibilidadeResposta> disponibilidade(
            @RequestParam(required = false) @Nullable UUID servicoId,
            @RequestParam(required = false) @Nullable List<UUID> servicoIds,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data,
            @RequestParam(required = false) @Nullable UUID barbeiroId) {
        // 1.15.0 (D235): exatamente um entre servicoId (deprecated) e servicoIds (separados por vírgula), 400 antes de tudo.
        List<UUID> servicos = ListaDeServicos.validar(servicoId, servicoIds);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(consulta.consultar(servicos, data, barbeiroId));
    }

    /** O chip da home (1.17.0, D242): o próximo início livre do dono, numa chamada, sem cache. */
    @GetMapping("/disponibilidade/proximo")
    ResponseEntity<ProximoHorarioLivre> proximo() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(proximo.consultar());
    }
}
