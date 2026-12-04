#!/bin/sh
# Compara o contrato do PR com o da main (D229). Falha em toda quebra que não está em
# docs/contrato/oasdiff-quebras-aceitas.txt (cada linha cita a D### que a justifica).
# Uso: sh scripts/conferir-quebras-do-contrato.sh [ref-base] [contrato]   (padrão: origin/main e docs/contrato/openapi.yaml)
set -eu
BASE_REF="${1:-origin/main}"
CONTRATO="${2:-docs/contrato/openapi.yaml}"
ACEITAS="docs/contrato/oasdiff-quebras-aceitas.txt"
OASDIFF="${OASDIFF:-oasdiff}"
BASE="$(mktemp)"
trap 'rm -f "$BASE"' EXIT
git show "$BASE_REF:docs/contrato/openapi.yaml" > "$BASE"
if cmp -s "$BASE" "$CONTRATO"; then
  echo "Aviso: o contrato é igual ao de $BASE_REF (nada a comparar nesta mudança)."
fi
if grep -v '^[[:space:]]*$' "$ACEITAS" | grep -v -q 'D[0-9][0-9][0-9]'; then
  echo "Erro: toda linha de $ACEITAS precisa citar a D### que justifica a quebra." >&2
  exit 1
fi
echo "Base: $BASE_REF ($(grep -m1 '^  version:' "$BASE" | tr -d ' ')) · PR: $(grep -m1 '^  version:' "$CONTRATO" | tr -d ' ')"
"$OASDIFF" breaking "$BASE" "$CONTRATO" --fail-on ERR --err-ignore "$ACEITAS"
