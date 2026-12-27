package io.github.k3vinrich4rd.altashoras.comum.erro;

import java.sql.SQLException;

import org.jspecify.annotations.Nullable;

/** O SQLSTATE do PostgreSQL escondido na cadeia de causas (o flush do JPA devolve a exceção sem tradução). */
public final class EstadoSql {

    private EstadoSql() {
    }

    public static @Nullable String de(Throwable erro) {
        for (Throwable causa = erro; causa != null; causa = causa.getCause()) {
            if (causa instanceof SQLException sql && sql.getSQLState() != null) {
                return sql.getSQLState();
            }
        }
        return null;
    }
}
