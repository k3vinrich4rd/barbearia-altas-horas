package io.github.k3vinrich4rd.altashoras.pagamento;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noMethods;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.domain.JavaField;
import com.tngtech.archunit.core.domain.JavaMethod;
import com.tngtech.archunit.core.domain.JavaModifier;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.github.k3vinrich4rd.altashoras.comum.valor.Cpf;

/**
 * Fatia 25, A3 (R9, ADR 0009): nenhuma classe de produção guarda o CPF. Vale também para o código que ainda vai ser
 * escrito: uma entidade, um evento ou um campo novo com CPF quebra este teste.
 */
class CpfNuncaGuardadoTest {

    private static final JavaClasses CLASSES = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("io.github.k3vinrich4rd.altashoras");

    /** Os únicos portadores: a entrada do POST, o pedido a caminho do provedor e a máscara da resposta do 201. */
    private static final String REQUEST = "io.github.k3vinrich4rd.altashoras.pagamento.cobranca.CobrancaRequest.cpf";
    private static final String PEDIDO_AO_PROVEDOR = "io.github.k3vinrich4rd.altashoras.pagamento.gateway.NovaCobranca.cpf";
    private static final Map<String, String> PORTADORES = Map.of(
            REQUEST, "entrada do POST /pagamentos/cobrancas",
            PEDIDO_AO_PROVEDOR, "pedido ao provedor de pagamento",
            "io.github.k3vinrich4rd.altashoras.pagamento.cobranca.CobrancaResposta.cpfMascarado", "só a máscara, no 201");

    private static final Set<String> ANOTACOES_DE_LISTENER = Set.of(
            "org.springframework.context.event.EventListener",
            "org.springframework.transaction.event.TransactionalEventListener",
            "org.springframework.modulith.events.ApplicationModuleListener");

    private static boolean ehDeCpf(JavaField campo) {
        return campo.getRawType().isEquivalentTo(Cpf.class) || campo.getName().toLowerCase().contains("cpf");
    }

    private static String nome(JavaField campo) {
        return campo.getOwner().getName() + "." + campo.getName();
    }

    @Test
    @DisplayName("A3: só CobrancaRequest.cpf, NovaCobranca.cpf e CobrancaResposta.cpfMascarado têm campo de CPF; nenhuma entidade JPA nem evento tem")
    void soOsPortadoresConhecidos() {
        Set<String> encontrados = new TreeSet<>();
        Set<String> emEntidade = new TreeSet<>();
        for (JavaClass classe : CLASSES) {
            boolean entidade = classe.isAnnotatedWith("jakarta.persistence.Entity")
                    || classe.isAnnotatedWith("jakarta.persistence.Embeddable")
                    || classe.isAnnotatedWith("jakarta.persistence.MappedSuperclass");
            for (JavaField campo : classe.getFields()) {
                if (campo.getModifiers().contains(JavaModifier.STATIC) || !ehDeCpf(campo)) {
                    continue;
                }
                encontrados.add(nome(campo));
                if (entidade) {
                    emEntidade.add(nome(campo));
                }
            }
        }
        assertThat(emEntidade).as("entidade JPA com CPF").isEmpty();
        assertThat(encontrados).as("campos de CPF fora da lista da D-3").isSubsetOf(PORTADORES.keySet());
        assertThat(encontrados).as("os portadores conhecidos ainda existem (o teste não ficou cego)")
                .contains(REQUEST, PEDIDO_AO_PROVEDOR);
    }

    @Test
    @DisplayName("A3: nenhum evento publicado (parâmetro de um listener) tem campo de CPF, e os portadores não são entidade nem evento")
    void eventosSemCpf() {
        Set<JavaClass> eventos = new TreeSet<>((a, b) -> a.getName().compareTo(b.getName()));
        for (JavaClass classe : CLASSES) {
            for (JavaMethod metodo : classe.getMethods()) {
                if (ANOTACOES_DE_LISTENER.stream().anyMatch(metodo::isAnnotatedWith)) {
                    metodo.getRawParameterTypes().forEach(eventos::add);
                }
            }
        }
        assertThat(eventos).as("o teste achou os eventos do outbox").isNotEmpty();
        assertThat(eventos.stream().map(JavaClass::getSimpleName)).contains("ReservaConfirmada");
        for (JavaClass evento : eventos) {
            List<String> comCpf = evento.getAllFields().stream().filter(CpfNuncaGuardadoTest::ehDeCpf)
                    .map(CpfNuncaGuardadoTest::nome).toList();
            assertThat(comCpf).as("evento " + evento.getSimpleName() + " com CPF").isEmpty();
        }
        for (String portador : PORTADORES.keySet()) {
            String classe = portador.substring(0, portador.lastIndexOf('.'));
            assertThat(eventos.stream().map(JavaClass::getName)).as(classe + " não é evento").doesNotContain(classe);
            assertThat(CLASSES.get(classe).isAnnotatedWith("jakarta.persistence.Entity")).as(classe + " não é entidade")
                    .isFalse();
        }
    }

    @Test
    @DisplayName("A3: o módulo de pagamento não usa cache nem sessão HTTP, e nenhum repositório recebe ou devolve Cpf")
    void semCacheNemSessao() {
        noClasses().that().resideInAPackage("..pagamento..")
                .should().dependOnClassesThat().resideInAnyPackage("org.springframework.cache..", "javax.cache..")
                .orShould().dependOnClassesThat().haveFullyQualifiedName("jakarta.servlet.http.HttpSession")
                .because("o CPF passa pelo pagamento e não pode parar em cache nem em sessão (R9)")
                .check(CLASSES);
        noMethods().should().beAnnotatedWith("org.springframework.cache.annotation.Cacheable")
                .because("hoje nada é cacheado; se for, o CPF não pode entrar (R9)").check(CLASSES);
        for (JavaClass classe : CLASSES) {
            if (!classe.isAssignableTo("org.springframework.data.repository.Repository")) {
                continue;
            }
            for (JavaMethod metodo : classe.getMethods()) {
                assertThat(metodo.getRawParameterTypes().stream().anyMatch(t -> t.isEquivalentTo(Cpf.class))
                        || metodo.getRawReturnType().isEquivalentTo(Cpf.class))
                        .as(classe.getSimpleName() + "." + metodo.getName() + " com Cpf").isFalse();
            }
        }
    }
}
