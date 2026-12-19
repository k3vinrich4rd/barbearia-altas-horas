#!/usr/bin/env sh
# Teste de shell do conferir-quebras-do-contrato.sh (D229): a exceção precisa citar uma D### que existe
# como decisão em docs/planejamento/decisoes.md. Usa arquivos temporários; não toca no projeto.
# Os casos que chegam ao oasdiff precisam dele no PATH ou em $OASDIFF e de origin/main buscada.
set -eu
raiz="$(cd "$(dirname "$0")/.." && pwd)"
cd "$raiz"
t="$(mktemp -d)"
trap 'rm -rf "$t"' EXIT
falhou=0
espera() { # espera <rc esperado> <nome> -- comando
  esperado="$1"; nome="$2"; shift 3
  if "$@" >"$t/saida" 2>&1; then rc=0; else rc=$?; fi
  if [ "$rc" -eq "$esperado" ]; then echo "ok   $nome (rc=$rc)"; else echo "FALHA $nome: rc=$rc, esperado $esperado"; cat "$t/saida"; falhou=1; fi
}
s=scripts/conferir-quebras-do-contrato.sh

printf 'PATCH /me exemplo de quebra (D999, decisão inexistente)\n' > "$t/d999.txt"
espera 1 "D999 inexistente falha" -- env ACEITAS="$t/d999.txt" sh "$s"
grep -q 'D999' "$t/saida" || { echo "FALHA mensagem não cita a D999"; falhou=1; }

printf 'PATCH /me exemplo de quebra (sem decisão)\n' > "$t/sem-d.txt"
espera 1 "linha sem D### falha" -- env ACEITAS="$t/sem-d.txt" sh "$s"

printf '| D226 | decisão |\n\nTexto que só menciona a D998 de passagem.\n' > "$t/decisoes.md"
printf 'PATCH /me exemplo (D998)\n' > "$t/solta.txt"
espera 1 "D### só mencionada no texto falha" -- env ACEITAS="$t/solta.txt" DECISOES="$t/decisoes.md" sh "$s"

printf '| D226 | decisão |\n\n## D996 · decisão só num título\n' > "$t/decisoes-titulo.md"
printf 'PATCH /me exemplo (D996)\n' > "$t/titulo.txt"
espera 1 "D### só num título (D996) falha" -- env ACEITAS="$t/titulo.txt" DECISOES="$t/decisoes-titulo.md" sh "$s"
grep -q 'D996' "$t/saida" || { echo "FALHA mensagem não cita a D996"; falhou=1; }

espera 0 "estado real (D226) passa" -- sh "$s"

# --flatten-allof (D235): uma quebra dentro de um schema com allOf, como o duracaoMin do PUT /admin/servicos/{id}
# (ServicoUpdateRequest = allOf[ServicoRequest, ...]), tem que ser vista como erro. Sem as 3 linhas do PUT nas aceitas,
# o gate falha; com elas, passa. Sem o --flatten-allof, essa quebra sai só como aviso e o gate passaria.
# A base é fixa (o contrato de hoje com o duracaoMin da 1.14.3, de 5 a 480 min), não a main: depois que a main recebe a 1.15.0 os dois
# contratos ficam iguais e o teste deixaria de ver a quebra.
sed 's/minimum: 60, maximum: 120, multipleOf: 60/minimum: 5, maximum: 480/' "$raiz/docs/contrato/openapi.yaml" > "$t/base-antiga.yaml"
grep -q 'minimum: 5, maximum: 480' "$t/base-antiga.yaml" || { echo "FALHA a base antiga não foi gerada (o duracaoMin mudou de formato?)"; falhou=1; }
grep -v '^PUT /admin/servicos/{id} the `duracaoMin`' "$raiz/docs/contrato/oasdiff-quebras-aceitas.txt" > "$t/sem-put.txt"
espera 1 "quebra de duracaoMin no PUT (allOf) sem exceção falha" -- env BASE_ARQUIVO="$t/base-antiga.yaml" ACEITAS="$t/sem-put.txt" sh "$s"
grep -q 'PUT /admin/servicos/{id}' "$t/saida" || { echo "FALHA a saída não mostra a quebra do PUT"; falhou=1; }
espera 0 "quebra de duracaoMin no PUT (allOf) com exceção passa" -- env BASE_ARQUIVO="$t/base-antiga.yaml" sh "$s"
exit "$falhou"
