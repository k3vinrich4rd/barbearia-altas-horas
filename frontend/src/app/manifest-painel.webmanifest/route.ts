import { PAINEL_MANIFESTO } from "@/conteudo/app";

// Manifesto do PAINEL (Fatia 19, D223, decisão 1): quem instala pelo painel abre direto nele (start_url e scope /painel).
// Fica fora de /painel porque o navegador busca o manifesto sem cookie e o proxy mandaria para /entrar.
export function GET() {
  return new Response(JSON.stringify(PAINEL_MANIFESTO), {
    headers: { "content-type": "application/manifest+json; charset=utf-8" },
  });
}
