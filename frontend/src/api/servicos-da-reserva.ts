// Fatia 25E (D-25E-6): quando a reserva soma serviços, a lista vai na URL do passo de dados (`servicoIds=a,b`) e esta camada a
// põe no corpo de POST /agendamentos e /agendamentos/guest no lugar do `servicoId` (um só), sem a tela de dados precisar saber.
// Sem `servicoIds` na URL (um serviço só) nada muda. Quando a tela de dados ler `servicoIds` sozinha, este arquivo sai.
import type { Middleware } from "openapi-fetch";

/** Contrato 1.15.0: de 1 a 3 serviços diferentes. */
export const MAXIMO_DE_SERVICOS = 3;

const CAMINHOS_DA_RESERVA = new Set(["/agendamentos", "/agendamentos/guest"]);

/** "a,b" (o valor de `servicoIds`) vira ["a", "b"]: sem vazios, sem repetidos, no máximo 3. Lista com menos de 2 serviços não conta. */
export function listaDeIds(bruto: string): string[] {
  const ids = [
    ...new Set(
      bruto
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ].slice(0, MAXIMO_DE_SERVICOS);
  return ids.length >= 2 ? ids : [];
}

/** O `servicoIds` de uma busca de URL ("?servicoIds=a,b&…"). */
export const servicosDaUrl = (busca: string) => listaDeIds(new URLSearchParams(busca).get("servicoIds") ?? "");

export const servicosNaReserva: Middleware = {
  async onRequest({ request, schemaPath }) {
    if (typeof window === "undefined" || request.method !== "POST" || !CAMINHOS_DA_RESERVA.has(schemaPath))
      return undefined;
    const ids = servicosDaUrl(window.location.search);
    if (ids.length === 0) return undefined;
    let corpo: Record<string, unknown>;
    try {
      corpo = (await request.clone().json()) as Record<string, unknown>;
    } catch {
      return undefined; // corpo vazio ou que não é JSON: segue como veio
    }
    // só troca quando o corpo é a reserva desta lista (o servicoId é o primeiro da URL); outra chamada fica como está
    if (!corpo || typeof corpo !== "object" || corpo.servicoId !== ids[0]) return undefined;
    const novo: Record<string, unknown> = { ...corpo, servicoIds: ids };
    delete novo.servicoId;
    return new Request(request, { body: JSON.stringify(novo) });
  },
};
