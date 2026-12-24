package io.github.k3vinrich4rd.altashoras;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noFields;
import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;

import io.github.k3vinrich4rd.altashoras.privacidade.ExclusaoSolicitada;
import io.github.k3vinrich4rd.altashoras.privacidade.FonteDeDadosDoTitular;

/** A10: regras de arquitetura que o compilador não pega. */
class ArquiteturaTest {

    private static final JavaClasses CLASSES = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("io.github.k3vinrich4rd.altashoras");

    @Test
    @DisplayName("A10: ninguém lê o relógio do sistema direto; o tempo vem do Clock injetado (ADR 0004)")
    void tempoSoPeloClock() {
        noClasses().that().resideOutsideOfPackage("..plataforma.tempo..")
                .should().callMethod(Instant.class, "now")
                .orShould().callMethod(LocalDate.class, "now")
                .orShould().callMethod(LocalDateTime.class, "now")
                .orShould().callMethod(OffsetDateTime.class, "now")
                .orShould().callMethod(ZonedDateTime.class, "now")
                .orShould().callMethod(System.class, "currentTimeMillis")
                .because("o relógio injetado deixa testar a expiração de 3 minutos sem esperar")
                .check(CLASSES);
    }

    @Test
    @DisplayName("ADR 0011: o núcleo da regra (Calculadora*) não conhece Spring, JPA nem JDBC")
    void nucleoDaRegraSemFramework() {
        noClasses().that().haveSimpleNameStartingWith("Calculadora")
                .should().dependOnClassesThat().resideInAnyPackage("org.springframework..", "jakarta..", "org.hibernate..",
                        "java.sql..")
                .because("regra pura se testa em milissegundos e sobrevive a troca de framework")
                .check(CLASSES);
    }

    @Test
    @DisplayName("A44: a porta do gateway e a máquina de estados da reserva não conhecem Spring, JPA nem Hibernate")
    void portaEEstadosSemFramework() {
        noClasses().that().haveSimpleName("GatewayDePagamento").or().haveSimpleName("StatusReserva")
                .should().dependOnClassesThat().resideInAnyPackage("org.springframework..", "jakarta..", "org.hibernate..")
                .because("a regra de estados e a porta do gateway são código puro (ADR 0011): trocar o provedor ou o "
                        + "framework não as toca")
                .check(CLASSES);
    }

    @Test
    @DisplayName("A10: dinheiro nunca em double ou float (ADR 0004)")
    void dinheiroSemPontoFlutuante() {
        noFields().that().haveNameMatching("(?i).*(preco|valor|centavos).*")
                .should().haveRawType(double.class)
                .orShould().haveRawType(float.class)
                .orShould().haveRawType(Double.class)
                .orShould().haveRawType(Float.class)
                .because("dinheiro é long em centavos")
                .allowEmptyShould(true)
                .check(CLASSES);
    }

    @Test
    @DisplayName("A71: os cadastros do admin chamam a agenda só por PainelDaAgenda e a conta só por Contas; não usam repositório, entidade nem SQL alheios")
    void cadastrosDoAdminSoPelaApiPublica() {
        noClasses().that().resideInAPackage("..admin.cadastro..")
                .should().dependOnClassesThat().resideInAnyPackage("..agenda.catalogo..", "..agenda.disponibilidade..",
                        "..agenda.reserva..", "..conta.usuario..", "..conta.sessao..", "..conta.cadastro..",
                        "..conta.admin..", "..pagamento..")
                .because("o catálogo, a jornada, a folga e a configuração são da agenda, e a conta é da conta (ADR 0002)")
                .check(CLASSES);
        noClasses().that().resideInAPackage("..admin.cadastro..")
                .should().dependOnClassesThat(com.tngtech.archunit.base.DescribedPredicate.describe(
                        "classes da agenda que não são o PainelDaAgenda",
                        classe -> classe.getPackageName().equals("io.github.k3vinrich4rd.altashoras.agenda")
                                && !classe.getName().startsWith("io.github.k3vinrich4rd.altashoras.agenda.PainelDaAgenda")
                                // D245: os dois enums do contrato do serviço (sem lógica) viajam no cadastro
                                && !classe.getSimpleName().equals("CategoriaServico")
                                && !classe.getSimpleName().equals("GrupoExclusivo")))
                .because("PainelDaAgenda é a única porta do painel para os cadastros da agenda")
                .check(CLASSES);
        noClasses().that().resideInAPackage("..admin.cadastro..")
                .should().dependOnClassesThat().haveFullyQualifiedName("jakarta.persistence.EntityManager")
                .orShould().dependOnClassesThat().haveFullyQualifiedName("org.springframework.jdbc.core.simple.JdbcClient")
                .check(CLASSES);
    }

    @Test
    @DisplayName("A21: o módulo cep só expõe CepApi, Endereco, CepIndisponivel e a tabela do IBGE; os clientes dos provedores, o controller e o cache não são acessíveis de fora")
    void cepSoExpoeAPortaEOsTiposDela() {
        var publicas = CLASSES.stream().filter(c -> c.getPackageName().equals("io.github.k3vinrich4rd.altashoras.cep"))
                .filter(c -> !c.getSimpleName().equals("package-info"))
                .map(c -> c.getSimpleName()).toList();
        org.assertj.core.api.Assertions.assertThat(publicas)
                .containsExactlyInAnyOrder("CepApi", "Endereco", "Fonte", "CepIndisponivel", "TabelaIbge", "Municipio");
        noClasses().that().resideOutsideOfPackage("..cep.consulta..")
                .should().dependOnClassesThat().resideInAPackage("..cep.consulta..")
                .because("os clientes ViaCEP e BrasilAPI, o cache e o controller são detalhes do módulo cep (ADR 0002)")
                .check(CLASSES);
        noClasses().that().resideInAPackage("..cep..")
                .should().dependOnClassesThat().resideInAnyPackage("..conta..", "..agenda..", "..pagamento..",
                        "..privacidade..", "..admin..")
                .because("o cep não conhece quem o usa")
                .check(CLASSES);
    }

    @Test
    @DisplayName("A25: a tabela do IBGE, a tradução de região e o alcance não têm cliente HTTP (RestClient, HttpClient, WebClient, URL): nenhuma chamada de rede traduz região em tempo de execução")
    void traducaoDeRegiaoSemRede() {
        noClasses().that().haveSimpleName("TabelaIbge").or().haveSimpleName("ResolverRegiao")
                .or().resideInAPackage("..agenda.alcance..").or().haveSimpleName("AlcanceDaAgenda")
                .should().dependOnClassesThat().haveFullyQualifiedName("org.springframework.web.client.RestClient")
                .orShould().dependOnClassesThat().haveFullyQualifiedName("java.net.http.HttpClient")
                .orShould().dependOnClassesThat().haveFullyQualifiedName("org.springframework.web.reactive.function.client.WebClient")
                .orShould().dependOnClassesThat().haveFullyQualifiedName("org.springframework.web.client.RestTemplate")
                .orShould().dependOnClassesThat().haveFullyQualifiedName("java.net.URL")
                .orShould().dependOnClassesThat().haveFullyQualifiedName("java.net.HttpURLConnection")
                .because("a tabela do IBGE é um arquivo do jar, gerado por scripts/gerar-tabela-ibge.sh (E16)")
                .check(CLASSES);
        noClasses().that().resideInAPackage("..agenda.alcance..")
                .should().dependOnClassesThat().resideInAPackage("..cep.consulta..")
                .because("o alcance usa só a tabela pública do módulo cep, nunca os clientes dos provedores")
                .check(CLASSES);
    }

    @Test
    @DisplayName("A60: a privacidade não importa conta, agenda, pagamento, admin nem plataforma; conta e agenda implementam FonteDeDadosDoTitular e escutam ExclusaoSolicitada (com o pagamento e, desde a Fatia 13, o painel das notificações), todos com @Order, e a agenda roda antes da conta")
    void privacidadePublicaPortasEQuemTemDadoImplementa() {
        noClasses().that().resideInAPackage("..privacidade..")
                .should().dependOnClassesThat().resideInAnyPackage("..conta..", "..agenda..", "..pagamento..", "..admin..",
                        "..plataforma..", "..cep..")
                .because("a privacidade só publica portas e eventos; quem tem dado pessoal a implementa (ADR 0002, E10)")
                .check(CLASSES);

        var fontes = CLASSES.stream().filter(c -> c.isAssignableTo(FonteDeDadosDoTitular.class)
                && !c.isInterface()).map(c -> c.getPackageName()).toList();
        org.assertj.core.api.Assertions.assertThat(fontes)
                .anyMatch(pacote -> pacote.contains(".conta.")).anyMatch(pacote -> pacote.contains(".agenda."));

        var ouvintes = CLASSES.stream().flatMap(c -> c.getMethods().stream())
                .filter(m -> m.isAnnotatedWith(EventListener.class)
                        && m.getRawParameterTypes().stream().anyMatch(t -> t.isEquivalentTo(ExclusaoSolicitada.class)))
                .toList();
        org.assertj.core.api.Assertions.assertThat(ouvintes).hasSize(4)
                .allSatisfy(m -> org.assertj.core.api.Assertions.assertThat(m.isAnnotatedWith(Order.class))
                        .as("@Order explícito em " + m.getOwner().getSimpleName()).isTrue());
        org.assertj.core.api.Assertions.assertThat(ouvintes.stream().map(m -> m.getOwner().getPackageName()).toList())
                .anyMatch(pacote -> pacote.contains(".conta.")).anyMatch(pacote -> pacote.contains(".agenda."));
        org.assertj.core.api.Assertions.assertThat(ExclusaoSolicitada.ORDEM_DO_PAGAMENTO).isLessThan(ExclusaoSolicitada.ORDEM_DA_AGENDA);
        org.assertj.core.api.Assertions.assertThat(ExclusaoSolicitada.ORDEM_DA_AGENDA)
                .as("a agenda confere o bloqueio ANTES de a conta anonimizar").isLessThan(ExclusaoSolicitada.ORDEM_DA_CONTA);
    }

    @Test
    @DisplayName("A60: só a privacidade toca as tabelas consentimento e solicitacao_titular (nenhum outro módulo as menciona em SQL)")
    void soAPrivacidadeToscaSuasTabelas() throws java.io.IOException {
        java.nio.file.Path fontes = java.nio.file.Path.of("src/main/java/io/github/k3vinrich4rd/altashoras");
        java.util.regex.Pattern sql = java.util.regex.Pattern
                .compile("(?is)\\b(from|into|update|join|delete\\s+from)\\s+(consentimento|solicitacao_titular)\\b");
        try (var arquivos = java.nio.file.Files.walk(fontes)) {
            var infratores = arquivos.filter(p -> p.toString().endsWith(".java"))
                    .filter(p -> !p.toString().replace('\\', '/').contains("/privacidade/"))
                    .filter(p -> {
                        try {
                            return sql.matcher(java.nio.file.Files.readString(p)).find();
                        } catch (java.io.IOException falha) {
                            throw new java.io.UncheckedIOException(falha);
                        }
                    }).toList();
            org.assertj.core.api.Assertions.assertThat(infratores).isEmpty();
        }
    }

    /** O Modulith confere classes, mas não enxerga SQL. As tabelas vêm das migrações: uma tabela nova já nasce protegida. */
    @Test
    @DisplayName("Cada tabela tem um módulo dono: nenhum outro a usa em SQL nem em entidade (única exceção: a agenda lê usuario)")
    void cadaTabelaTemUmModuloDono() throws IOException {
        Set<String> tabelas = new TreeSet<>();
        for (Path migracao : arquivos("src/main/resources/db/migration", ".sql")) {
            Pattern.compile("(?i)create table (?:if not exists )?(\\w+)").matcher(Files.readString(migracao)).results()
                    .forEach(m -> tabelas.add(m.group(1)));
        }
        assertThat(tabelas).contains("reserva", "usuario", "cobranca");

        Pattern uso = Pattern.compile("(?i)\\b(from|join|into|update)\\s+(" + String.join("|", tabelas) + ")\\b"
                + "|Table\\(name = \"(" + String.join("|", tabelas) + ")\"");
        Path raiz = Path.of("src/main/java/io/github/k3vinrich4rd/altashoras");
        Map<String, Set<String>> modulosPorTabela = new TreeMap<>();
        Set<String> escritas = new TreeSet<>();
        for (Path fonte : arquivos(raiz.toString(), ".java")) {
            String modulo = raiz.relativize(fonte).getName(0).toString();
            String codigo = Files.readString(fonte).replaceAll("(?s)/\\*.*?\\*/", "").replaceAll("(?m)^\\s*//.*$", "");
            uso.matcher(codigo).results().forEach(m -> {
                String tabela = m.group(2) != null ? m.group(2) : m.group(3);
                modulosPorTabela.computeIfAbsent(tabela, t -> new TreeSet<>()).add(modulo);
                if (m.group(1) != null && codigo.substring(0, m.end(1)).matches("(?is).*\\b(into|update|delete\\s+from)$")) {
                    escritas.add(modulo + " escreve em " + tabela);
                }
            });
        }

        modulosPorTabela.values().removeIf(modulos -> modulos.size() == 1);
        assertThat(modulosPorTabela).as("tabelas usadas por mais de um módulo: peça o dado ao módulo dono (ADR 0002)")
                .isEqualTo(Map.of("usuario", Set.of("agenda", "conta")));
        assertThat(escritas).contains("agenda escreve em reserva").doesNotContain("agenda escreve em usuario");
    }

    private static List<Path> arquivos(String pasta, String extensao) throws IOException {
        try (Stream<Path> todos = Files.walk(Path.of(pasta))) {
            return todos.filter(p -> p.toString().endsWith(extensao)).toList();
        }
    }

    @Test
    @DisplayName("A40: ninguém depende do módulo admin, e o admin só usa JdbcClient, JdbcTemplate ou EntityManager na própria auditoria")
    void adminIsoladoDasTabelasAlheias() {
        noClasses().that().resideOutsideOfPackage("..admin..")
                .should().dependOnClassesThat().resideInAPackage("..admin..")
                .because("o painel chama os donos; nenhum dono chama o painel (ADR 0002)")
                .check(CLASSES);
        noClasses().that().resideInAPackage("..admin..").and().resideOutsideOfPackage("..admin.auditoria..")
                .and().resideOutsideOfPackage("..admin.notificacao..")
                .should().dependOnClassesThat().haveFullyQualifiedName("org.springframework.jdbc.core.simple.JdbcClient")
                .orShould().dependOnClassesThat().haveFullyQualifiedName("org.springframework.jdbc.core.JdbcTemplate")
                .orShould().dependOnClassesThat().haveFullyQualifiedName("jakarta.persistence.EntityManager")
                .because("o admin só enxerga SQL de auditoria_admin e, desde a Fatia 13, das duas tabelas de notificacao (aviso_barbeiro e inscricao_push, que são dele); as outras tabelas são dos donos (ADR 0002)")
                .check(CLASSES);
    }

    @Test
    @DisplayName("A1: só AcessoAgenda liga a conta ao barbeiro (findByUsuarioId); nenhum outro fonte da agenda filtra barbeiro por usuario_id em SQL")
    void soAcessoAgendaLigaContaEBarbeiro() throws java.io.IOException {
        noClasses().that().doNotHaveSimpleName("AcessoAgenda")
                .should().callMethod(io.github.k3vinrich4rd.altashoras.agenda.catalogo.BarbeiroRepository.class,
                        "findByUsuarioId", java.util.UUID.class)
                .because("a política de quem mexe na agenda de quem é única (ADR 0013, D151)")
                .check(CLASSES);
        java.nio.file.Path fontes = java.nio.file.Path.of("src/main/java/io/github/k3vinrich4rd/altashoras/agenda");
        java.util.regex.Pattern filtro = java.util.regex.Pattern.compile("(?is)where\\s+(\\w+\\.)?usuario_id\\s*=");
        try (var arquivos = java.nio.file.Files.walk(fontes)) {
            var infratores = arquivos.filter(p -> p.toString().endsWith(".java"))
                    .filter(p -> !p.getFileName().toString().equals("AcessoAgenda.java"))
                    .filter(p -> {
                        try {
                            return filtro.matcher(java.nio.file.Files.readString(p)).find();
                        } catch (java.io.IOException falha) {
                            throw new java.io.UncheckedIOException(falha);
                        }
                    }).toList();
            org.assertj.core.api.Assertions.assertThat(infratores).isEmpty();
        }
    }

    @Test
    @DisplayName("A34: a conta não depende da agenda nem do admin; só o admin gera o convite; /auth/convite é a única rota de convite liberada no SegurancaConfig")
    void conviteSoPeloAdminERotaPublicaUnica() throws java.io.IOException {
        noClasses().that().resideInAPackage("..conta..")
                .should().dependOnClassesThat().resideInAnyPackage("..agenda..", "..admin..")
                .because("a conta não sabe que a agenda existe: o vínculo do barbeiro vem por evento (ADR 0002)")
                .check(CLASSES);
        noClasses().that().resideOutsideOfPackage("..admin..").and().doNotHaveSimpleName("Contas")
                .should().callMethod(io.github.k3vinrich4rd.altashoras.conta.Contas.class, "emitirConvite",
                        java.util.UUID.class, String.class, java.util.UUID.class)
                .because("gerar convite é do dono (ADMIN); a rota que o aceita não gera nenhum")
                .check(CLASSES);
        String seguranca = java.nio.file.Files.readString(java.nio.file.Path.of(
                "src/main/java/io/github/k3vinrich4rd/altashoras/plataforma/seguranca/SegurancaConfig.java"));
        // GET e POST são as duas liberações da mesma rota (25G-6). Nenhuma outra rota de convite é pública.
        org.assertj.core.api.Assertions.assertThat(seguranca.split("\"/auth/convite\"", -1)).hasSize(3);
        org.assertj.core.api.Assertions.assertThat(seguranca).doesNotContain("\"/auth/**\"").doesNotContain("\"/admin/barbeiros/*/convite\"");
    }

    @Test
    @DisplayName("A47: agenda não depende de admin; admin.notificacao não abre BarbeiroRepository nem usa tipo interno da agenda; nenhuma classe usa biblioteca de Web Push nem BouncyCastle (a criptografia é do JDK, D172); só a porta e o Despachante conhecem os canais")
    void notificacaoRespeitaAsFronteiras() {
        noClasses().that().resideInAPackage("io.github.k3vinrich4rd.altashoras.agenda..").should().dependOnClassesThat().resideInAPackage("io.github.k3vinrich4rd.altashoras.admin..")
                .because("a agenda publica o evento e não conhece o painel (ADR 0002)").check(CLASSES);
        noClasses().that().resideInAPackage("..admin.notificacao..").should().dependOnClassesThat()
                .resideInAnyPackage("..agenda.catalogo..", "..agenda.reserva..", "..agenda.disponibilidade..", "..conta.usuario..")
                .because("o painel só usa a API pública da agenda e da conta").check(CLASSES);
        noClasses().should().dependOnClassesThat().resideInAnyPackage("nl.martijndwars..", "org.bouncycastle..")
                .because("o Web Push usa só o JDK: sem BouncyCastle nem segundo cliente HTTP na memória pequena").check(CLASSES);
        noClasses().that().resideOutsideOfPackage("..admin.notificacao..").should().dependOnClassesThat()
                .resideInAPackage("..admin.notificacao.canal..").because("os canais são detalhe do painel").check(CLASSES);
    }
}
