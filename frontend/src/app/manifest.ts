import type { MetadataRoute } from "next";
import { COR_DA_MARCA, DESCRICAO_DO_SITE, ICONES_DO_APP, NOME_DO_APP } from "@/conteudo/app";

// Manifesto do app do CLIENTE (Fatia 19, D223): abre na home. O painel tem o seu em /manifest-painel.webmanifest, declarado
// no layout do painel (start_url /painel), e o Web Push do iOS (D177) segue valendo para quem instala pelo painel.
// Cores dos tokens (design/tokens.json): fundo preto e texto branco da marca. Ícones gerados de logo-altas-horas.png.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: NOME_DO_APP,
    short_name: "Altas Horas",
    description: DESCRICAO_DO_SITE,
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: COR_DA_MARCA,
    theme_color: COR_DA_MARCA,
    icons: ICONES_DO_APP,
  };
}
