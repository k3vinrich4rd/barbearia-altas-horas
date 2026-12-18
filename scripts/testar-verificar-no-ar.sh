#!/usr/bin/env sh
# Teste de shell da checagem 3 (CORS) do verificar-no-ar.sh: o NOME do cabeçalho vale em minúsculas ou em Caixa-Alta
# (o servidor responde "access-control-allow-origin" em minúsculas), mas o VALOR continua exato.
set -eu
raiz="$(cd "$(dirname "$0")/.." && pwd)"
# carrega só a função (o script inteiro faria curl)
eval "$(sed -n '/^valor_cors_allow_origin() {/,/^}/p' "$raiz/scripts/verificar-no-ar.sh")"
falhas=0
conferir() { # <descrição> <esperado> <cabeçalhos>
  obtido="$(printf '%s' "$3" | valor_cors_allow_origin || true)"
  if [ "$obtido" = "$2" ]; then echo "  ✅ $1"; else echo "  ❌ $1 (esperado '$2', veio '$obtido')"; falhas=$((falhas + 1)); fi
}
origem="https://front.exemplo.test"
conferir "nome em minúsculas (HTTP/2)" "$origem" "$(printf 'HTTP/2 200\r\naccess-control-allow-origin: %s\r\nvary: Origin\r\n' "$origem")"
conferir "nome em Caixa-Alta (HTTP/1.1)" "$origem" "$(printf 'HTTP/1.1 200\r\nAccess-Control-Allow-Origin: %s\r\n' "$origem")"
conferir "nome misto" "$origem" "$(printf 'HTTP/1.1 200\r\nACCESS-control-Allow-ORIGIN: %s\r\n' "$origem")"
conferir "sem o cabeçalho" "" "$(printf 'HTTP/1.1 403\r\nvary: Origin\r\n')"
# o valor continua exato: origem com outra caixa NÃO é igual à do front
obtido="$(printf 'access-control-allow-origin: https://FRONT.exemplo.test\r\n' | valor_cors_allow_origin)"
if [ "$obtido" != "$origem" ]; then echo "  ✅ valor com outra caixa não casa com a origem do front"; else echo "  ❌ valor comparado sem exatidão"; falhas=$((falhas + 1)); fi
[ "$falhas" -eq 0 ] && echo "verificar-no-ar (CORS): tudo certo" || { echo "$falhas falha(s)"; exit 1; }
