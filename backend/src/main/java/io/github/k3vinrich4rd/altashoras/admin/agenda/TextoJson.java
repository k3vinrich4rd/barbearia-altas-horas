package io.github.k3vinrich4rd.altashoras.admin.agenda;

import tools.jackson.core.JsonParser;
import tools.jackson.core.JsonToken;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.ValueDeserializer;

/**
 * Só aceita texto JSON (entre aspas) no campo: número, booleano, objeto ou lista viram 400 JSON_MALFORMADO, sem
 * coerção escalar. O mesmo critério do {@code PATCH /me} (D226), agora no {@code whatsappCliente} da reserva manual
 * (D240). {@code null} não passa por aqui.
 */
class TextoJson extends ValueDeserializer<String> {

    @Override
    public String deserialize(JsonParser parser, DeserializationContext contexto) {
        if (parser.currentToken() == JsonToken.VALUE_STRING) {
            return parser.getString();
        }
        return (String) contexto.handleUnexpectedToken(String.class, parser);
    }
}
