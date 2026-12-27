// @vitest-environment node
import { afterEach, describe, expect, test, vi } from "vitest";
import { apiFalsa, json, requisicao, tokensDeExemplo } from "@/testes/bff";
import { encaminhar } from "./proxy";
import { cadastro, convite, login } from "./sessao";

const CORPO = { email: "a@exemplo.test", senha: "x" };

/** Uma chamada por caminho do BFF: login, cadastro, convite e o proxy genérico. */
async function chamarTudo(headers: Record<string, string> = {}) {
  const api = apiFalsa((c) => (c.caminho === "/auth/login" ? json(tokensDeExemplo()) : json({}, 201)));
  await login(requisicao("/api/auth/login", { metodo: "POST", corpo: CORPO, headers }), api.deps);
  await cadastro(requisicao("/api/auth/cadastro", { metodo: "POST", corpo: CORPO, headers }), api.deps);
  await convite(requisicao("/api/convite", { metodo: "POST", corpo: CORPO, headers }), api.deps);
  await encaminhar(requisicao("/api/servicos", { headers }), ["servicos"], api.deps);
  expect(new Set(api.chamadas.map((c) => c.caminho)).size).toBeGreaterThanOrEqual(4);
  return api.chamadas.map((c) => c.headers.get("x-bff-segredo"));
}

describe("segredo do BFF (Fatia 28)", () => {
  afterEach(() => vi.unstubAllEnvs());

  test("A6: com BFF_SEGREDO, toda chamada à API leva o segredo; sem ele, nenhuma leva", async () => {
    vi.stubEnv("BFF_SEGREDO", " segredo-falso \n");
    expect(new Set(await chamarTudo())).toEqual(new Set(["segredo-falso"]));
    vi.stubEnv("BFF_SEGREDO", "");
    expect(new Set(await chamarTudo())).toEqual(new Set([null]));
  });

  test("A7: o segredo que o navegador mandar é descartado", async () => {
    const forjado = { "x-bff-segredo": "do-navegador" };
    vi.stubEnv("BFF_SEGREDO", "");
    expect(new Set(await chamarTudo(forjado))).toEqual(new Set([null]));
    vi.stubEnv("BFF_SEGREDO", "segredo-falso");
    expect(new Set(await chamarTudo(forjado))).toEqual(new Set(["segredo-falso"]));
  });
});
