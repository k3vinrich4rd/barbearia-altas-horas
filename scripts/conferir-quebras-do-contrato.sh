#!/bin/sh
# Compara o contrato do PR com o da main (D229). Falha em toda quebra que não está em
# docs/contrato/oasdiff-quebras-aceitas.txt, com os ramos do allOf juntos (--flatten-allof). Cada linha cita a D### que a justifica, e a D###
# precisa existir como linha da tabela de decisões em docs/planejamento/decisoes.md; título não vale).
# Uso: sh scripts/conferir-quebras-do-contrato.sh [ref-base] [contrato]   (padrão: origin/main e docs/contrato/openapi.yaml)
set -eu
BASE_REF="${1:-origin/main}"
CONTRATO="${2:-docs/contrato/openapi.yaml}"
ACEITAS="${ACEITAS:-docs/contrato/oasdiff-quebras-aceitas.txt}"
DECISOES="${DECISOES:-docs/planejamento/decisoes.md}"
OASDIFF="${OASDIFF:-oasdiff}"
if grep -v '^[[:space:]]*$' "$ACEITAS" | grep -v -q 'D[0-9][0-9][0-9]'; then
  echo "Erro: toda linha de $ACEITAS precisa citar a D### que justifica a quebra." >&2
  exit 1
fi
# Cada D### citada precisa ser uma decisão de verdade: só vale a linha da tabela ("| D226 |").
# Título ("## D226") e menção solta no meio de um texto não valem.
faltando=""
for d in $(grep -o 'D[0-9][0-9][0-9]' "$ACEITAS" | sort -u); do
  if ! grep -Eq "^\| *$d *\|" "$DECISOES"; then
    faltando="$faltando $d"
  fi
done
if [ -n "$faltando" ]; then
  echo "Erro: $ACEITAS cita decisão que não existe em $DECISOES:$faltando. Registre a decisão como linha da tabela (\"| D### |\") ou corrija a citação." >&2
  exit 1
fi
BASE="$(mktemp)"
trap 'rm -f "$BASE"' EXIT
# BASE_ARQUIVO (só no autoteste): um contrato-base fixo no lugar do da main, para o teste não depender do estado da main.
if [ -n "${BASE_ARQUIVO:-}" ]; then cp "$BASE_ARQUIVO" "$BASE"; else git show "$BASE_REF:docs/contrato/openapi.yaml" > "$BASE"; fi
if cmp -s "$BASE" "$CONTRATO"; then
  echo "Aviso: o contrato é igual ao de $BASE_REF (nada a comparar nesta mudança)."
fi
echo "Base: $BASE_REF ($(grep -m1 '^  version:' "$BASE" | tr -d ' ')) · PR: $(grep -m1 '^  version:' "$CONTRATO" | tr -d ' ')"
# --flatten-allof: junta os ramos do allOf antes de comparar. Sem ele, uma quebra dentro de um schema com
# allOf (ex.: ServicoUpdateRequest = allOf[ServicoRequest, ...]) sai só como aviso e o gate deixaria passar.
"$OASDIFF" breaking "$BASE" "$CONTRATO" --flatten-allof --fail-on ERR --err-ignore "$ACEITAS"
