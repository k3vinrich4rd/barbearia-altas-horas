package io.github.k3vinrich4rd.altashoras.agenda.catalogo;

import java.time.Duration;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Catálogo público: o que o visitante vê antes de qualquer login. Muda pouco, então cabe cache curto (E12). */
@RestController
class CatalogoController {

    static final CacheControl CACHE_DO_CATALOGO = CacheControl.maxAge(Duration.ofSeconds(60)).cachePublic();

    private final ServicoRepository servicos;
    private final BarbeiroRepository barbeiros;
    private final DonosDaBarbearia donos;

    CatalogoController(ServicoRepository servicos, BarbeiroRepository barbeiros, DonosDaBarbearia donos) {
        this.servicos = servicos;
        this.barbeiros = barbeiros;
        this.donos = donos;
    }

    @GetMapping("/servicos")
    ResponseEntity<List<ServicoResumo>> servicos() {
        return ResponseEntity.ok().cacheControl(CACHE_DO_CATALOGO).body(servicos.listarAtivos());
    }

    /** {@code dono} (1.15.0, D235): o barbeiro da conta ADMIN (ADR 0013). A lista não muda com a regra da equipe. */
    @GetMapping("/barbeiros")
    ResponseEntity<List<BarbeiroNoCatalogo>> barbeiros() {
        Set<UUID> idsDosDonos = donos.idsAtivos();
        List<BarbeiroNoCatalogo> lista = barbeiros.listarAtivos().stream()
                .map(b -> b.comDono(idsDosDonos.contains(b.id())))
                .toList();
        return ResponseEntity.ok().cacheControl(CACHE_DO_CATALOGO).body(lista);
    }
}
