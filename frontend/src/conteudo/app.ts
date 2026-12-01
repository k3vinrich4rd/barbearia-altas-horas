// Dados do app e da prévia ao compartilhar (Fatia 19, D223): num lugar só, para manifestos, metadata, robots e sitemap.

/** URL pública do site (D223): a base de canonical, prévia (Open Graph) e sitemap. */
export const URL_DO_SITE = process.env.NEXT_PUBLIC_URL_DO_SITE ?? "https://barbearia-altas-horas.vercel.app";

export const NOME_DO_APP = "Barbearia Altas Horas";
export const DESCRICAO_DO_SITE = "Agende seu horário na Barbearia Altas Horas, em Osasco.";

/** Cor de fundo e do tema (token da marca, design/tokens.json). */
export const COR_DA_MARCA = "#0A0A0A";

/** Ícones de docs/assets (copiados para public/assets no build); os mesmos nos dois manifestos. */
export const ICONES_DO_APP = [
  { src: "/assets/icone-192.png", sizes: "192x192", type: "image/png", purpose: "any" as const },
  { src: "/assets/icone-512.png", sizes: "512x512", type: "image/png", purpose: "any" as const },
  { src: "/assets/icone-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" as const },
];

export const IMAGEM_DE_PREVIA = {
  url: "/assets/og-altas-horas.png",
  width: 1200,
  height: 630,
  alt: "Barbearia Altas Horas: agende seu horário",
};

/** Rotas públicas do sitemap (decisão 4). */
export const ROTAS_PUBLICAS = ["/", "/agendar", "/reserva", "/privacidade", "/entrar", "/cadastro"] as const;

/** Rotas que os buscadores não devem visitar (decisão 4). */
export const ROTAS_PRIVADAS = [
  "/painel",
  "/meus-agendamentos",
  "/minha-conta",
  "/agendar/pagamento",
  "/agendar/confirmacao",
  "/pagamento-simulado",
  "/api",
] as const;

/** Caminho do manifesto do painel (route handler fora de /painel: o proxy exige login lá dentro). */
export const MANIFESTO_DO_PAINEL = "/manifest-painel.webmanifest";

/** Manifesto do painel (decisão 1): abre em /painel e só vale dentro dele. */
export const PAINEL_MANIFESTO = {
  name: `${NOME_DO_APP} · Painel`,
  short_name: "Altas Horas",
  description: "Painel da barbearia: agenda e avisos de horários novos.",
  lang: "pt-BR",
  start_url: "/painel",
  scope: "/painel",
  display: "standalone",
  background_color: COR_DA_MARCA,
  theme_color: COR_DA_MARCA,
  icons: ICONES_DO_APP,
};
