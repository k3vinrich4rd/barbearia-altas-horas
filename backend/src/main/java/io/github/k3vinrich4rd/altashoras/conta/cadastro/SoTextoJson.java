package io.github.k3vinrich4rd.altashoras.conta.cadastro;

import tools.jackson.core.JsonParser;
import tools.jackson.core.JsonToken;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.ValueDeserializer;

/**
 * Só aceita texto JSON (entre aspas) no campo: número, booleano, objeto ou lista viram 400 JSON_MALFORMADO, sem coerção
 * escalar. Vale só para o campo anotado; o Jackson global continua como está. {@code null} não passa por aqui e segue para
 * a validação ("obrigatório").
 */
class SoTextoJson extends ValueDeserializer<String> {

    @Override
    public String deserialize(JsonParser parser, DeserializationContext contexto) {
        if (parser.currentToken() == JsonToken.VALUE_STRING) {
            return parser.getString();
        }
        return (String) contexto.handleUnexpectedToken(String.class, parser);
    }
}
