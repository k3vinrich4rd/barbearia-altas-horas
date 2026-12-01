import type { MetadataRoute } from "next";
import { ROTAS_PUBLICAS, URL_DO_SITE } from "@/conteudo/app";

// Fatia 19 (D223, decisão 4): as seis páginas públicas, sem data de alteração inventada.
export default function sitemap(): MetadataRoute.Sitemap {
  return ROTAS_PUBLICAS.map((rota) => ({ url: rota === "/" ? URL_DO_SITE : `${URL_DO_SITE}${rota}` }));
}
