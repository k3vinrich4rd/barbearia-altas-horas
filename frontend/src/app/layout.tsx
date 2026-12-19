import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Playfair_Display } from "next/font/google";
import type { ReactNode } from "react";
import "@/estilos/tokens.css";
import "@/estilos/globais.css";
import "@/estilos/navegacao.css";
import "@/estilos/design-final.css";
import "@/estilos/design-final-painel.css";
import "@/estilos/design-final-painel-2.css";
import "@/estilos/fidelidade.css";
import "@/estilos/fidelidade-painel.css";
import "@/estilos/fidelidade-agendar.css";
import "@/estilos/fidelidade-site.css";
import { BarraAgendar } from "@/componentes/BarraAgendar";
import { Principal, SoForaDoPainel } from "@/componentes/FimDoPainel";
import { FocoNoTitulo } from "@/componentes/FocoNoTitulo";
import { Menu } from "@/componentes/Menu";
import { NavegacaoPorAncora } from "@/componentes/NavegacaoPorAncora";
import { PainelDeAcessibilidade } from "@/componentes/PainelDeAcessibilidade";
import { Rodape } from "@/componentes/Rodape";
import { SessaoProvider } from "@/componentes/Sessao";
import { FonteDoCorpo } from "@/componentes/FonteDoCorpo";
import { COR_DA_MARCA, DESCRICAO_DO_SITE, IMAGEM_DE_PREVIA, NOME_DO_APP, URL_DO_SITE } from "@/conteudo/app";

// D-1 (design system v2, 18/11/2026): Playfair Display 700, servida pelo nosso domínio no build (nenhum pedido ao Google
// em tempo de execução), com display: swap. A variável alimenta `--font-display` em globais.css; Georgia é a reserva.
// Fatia 25A (D234): também o itálico, para o trecho em itálico dos títulos do design final.
const playfair = Playfair_Display({
  weight: "700",
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
  variable: "--fonte-playfair",
});

// Fidelidade ao PDF: o texto do site e do painel é Inter (variável --fonte-inter, que alimenta --font-sans) e o link do
// convite usa a mono (--fonte-mono, que alimenta --font-mono). As duas vêm do build (next/font), com display: swap e
// ajuste de métrica da fonte de reserva (adjustFontFallback, padrão do next/font), que mantém o CLS abaixo de 0,01.
const inter = Inter({ subsets: ["latin"], display: "optional", preload: false, variable: "--fonte-inter" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], display: "swap", preload: false, variable: "--fonte-mono" });

// Fatia 19 (D223, decisão 3): prévia ao compartilhar (WhatsApp, LinkedIn), ícones e cor do navegador. Cada página
// acrescenta o seu `title`, a sua `description` e o seu `alternates.canonical` (relativo a `metadataBase`).
export const metadata: Metadata = {
  metadataBase: new URL(URL_DO_SITE),
  title: { default: NOME_DO_APP, template: `%s · ${NOME_DO_APP}` },
  description: DESCRICAO_DO_SITE,
  applicationName: NOME_DO_APP,
  alternates: { canonical: "/" },
  icons: {
    icon: [
      { url: "/assets/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/assets/icone-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/assets/apple-icon-180.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: NOME_DO_APP,
    title: NOME_DO_APP,
    description: DESCRICAO_DO_SITE,
    images: [IMAGEM_DE_PREVIA],
  },
  twitter: {
    card: "summary_large_image",
    title: NOME_DO_APP,
    description: DESCRICAO_DO_SITE,
    images: [IMAGEM_DE_PREVIA.url],
  },
};

export const viewport: Viewport = { themeColor: COR_DA_MARCA };

// A CSP usa um nonce novo por requisição (proxy.ts): as páginas precisam ser renderizadas a cada pedido.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" data-theme="escuro" className={`${playfair.variable} ${jetbrainsMono.variable}`}>
      <body>
        <FonteDoCorpo classe={inter.variable} />
        <a href="#conteudo" className="pular-conteudo">
          Pular para o conteúdo
        </a>
        {/* Fatia 25A (D234): faixa tracejada no topo e no fim de toda página, como no design final */}
        <div className="faixa-tracejada" aria-hidden="true" />
        <SessaoProvider adiarNaHome>
          <PainelDeAcessibilidade />
          <SoForaDoPainel>
            <Menu />
          </SoForaDoPainel>
          <FocoNoTitulo />
          <NavegacaoPorAncora />
          <Principal>{children}</Principal>
          <SoForaDoPainel>
            <Rodape />
          </SoForaDoPainel>
        </SessaoProvider>
        <div className="faixa-tracejada" aria-hidden="true" />
        <BarraAgendar />
      </body>
    </html>
  );
}
