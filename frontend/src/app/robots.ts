import type { MetadataRoute } from "next";
import { ROTAS_PRIVADAS, URL_DO_SITE } from "@/conteudo/app";

// Fatia 19 (D223, decisão 4): só as páginas públicas entram nos buscadores; o painel, as áreas logadas, o pagamento e a API não.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: [...ROTAS_PRIVADAS] }],
    sitemap: `${URL_DO_SITE}/sitemap.xml`,
  };
}
