// Texto da história na home (D-10). Só fatos que já estão no repositório (README, contexto e design system).
// O Kevin revisa o texto. A voz: o Eduardo pelo nome quando é sobre a barbearia; o Kevin em primeira pessoa sobre o projeto.
import { TEXTOS } from "./textos";
export const TITULO_DA_HOME = "Seu horário com o Eduardo, garantido.";

// Subtítulo do herói: texto do PDF (p. 1), sem mudança (Fatia 16, F3; spec 09, TJ-1).
export const SUBTITULO_DA_HOME =
  "Escolha o serviço, veja os horários livres e pague na hora, por Pix ou cartão, com conta ou sem cadastro. Pagou, o horário é seu.";

// "Como marcar" (Fatia 16, F3, A11): os Três jeitos do PDF (p. 1), na ordem do PDF. Substituem a faixa "Como funciona"
// e os fatos do herói. Só "Agendar sem cadastro" é o botão principal.
export type JeitoDeMarcar = {
  /** O rótulo em caixa alta do cartão (Com conta, Sem cadastro, Pelo WhatsApp). */
  rotulo: string;
  titulo: string;
  texto: string;
  acao: { href: string; texto: string; principal?: boolean };
  /** Com sessão (Fatia 16, decisão 6, A29): a ação troca por esta, no mesmo lugar e com o mesmo estilo. */
  acaoComSessao?: { href: string; texto: string };
};

export const TRES_JEITOS: readonly JeitoDeMarcar[] = [
  {
    rotulo: "Com conta",
    titulo: "Criar conta e agendar",
    texto: "Pague pelo site e acompanhe seus horários em Meus agendamentos.",
    acao: { href: "/entrar", texto: "Criar conta ou entrar" },
    acaoComSessao: { href: "/meus-agendamentos", texto: "Meus agendamentos" },
  },
  {
    rotulo: "Sem cadastro",
    titulo: "Agendar sem cadastro",
    texto: "Só nome, e-mail e WhatsApp. Pague pelo site e receba o link da reserva.",
    acao: { href: "/agendar", texto: "Agendar sem cadastro", principal: true },
  },
  {
    rotulo: "Pelo WhatsApp",
    titulo: "Combinar com o Eduardo",
    texto: "Veja os horários livres do Eduardo e peça o seu na conversa. O pagamento é combinado direto com ele.",
    acao: { href: "/agendar?via=whatsapp", texto: "Ver horários livres" },
  },
];

// Trajetória (Fatia 14B, seção 6.2 da spec): só os fatos da tabela 6.1, cada um com fonte no repositório (A39).
// Fatos novos (primeiro mestre, ano da Academy, alunos, corte preferido) são melhoria futura (seção 10.1).
export const HISTORIA: readonly string[] = [
  "Em 1994, o Carlos Eduardo Candido, o Eduardo, começou no ofício aprendendo com o primeiro mestre. Três anos depois, em 1997, abriu a Barbearia Altas Horas no Jardim Bonança, em Osasco. E de lá não saiu mais: são quase 30 anos na mesma cadeira.",
  'O trabalho fala por ele. Em 2017, esse trabalho foi reconhecido duas vezes: com o Prêmio Barbeiros do Brasil, que ele fez questão de trazer para Osasco, e com o Prêmio Master Barber · Êxito Profissional. Ao receber o primeiro, resumiu tudo numa frase só: "Amor na ponta da tesoura!"',
  "Instrutor formado pela Ibel Formação, hoje ele também forma novos barbeiros na Altas Horas Barbearia Academy. Quase 30 anos depois, a cadeira e a tesoura são as mesmas. O que mudou foi o caminho até elas. O filho, Kevin, criou esta agenda para que cada cliente marque do seu jeito. Você pode criar o seu cadastro e marcar por ele. Se estiver na correria do dia a dia, pode só escolher o horário e pagar no Pix, sem cadastro nenhum. E, se preferir como antigamente, é só chamar o Eduardo no WhatsApp, que ele mesmo marca o seu horário.",
];

/** Foto do Eduardo sem data nem marco (o Kevin pediu, 30/11/2026): fica em "Quem somos", fora da linha do tempo. */
export const FOTO_SEM_DATA: FotoDoMarco = {
  src: "/assets/trajetoria/eduardo-no-salao-antigo.jpg",
  alt: "Eduardo Candido, de camisa azul e calça jeans, sentado numa moto vermelha dentro de uma barbearia, com uma prateleira de produtos ao fundo",
  largura: 600,
  altura: 750,
};

/** Foto de um marco da linha do tempo: só o Eduardo sozinho ou o salão sem ninguém (spec trajetoria-fotos-por-marco). */
export type FotoDoMarco = { src: string; alt: string; largura: number; altura: number };

// Trajetória em fotos (30/11/2026, spec trajetoria-fotos-por-marco): no lugar da galeria, cada marco mostra as fotos
// em que o Eduardo aparece sozinho (ou o salão vazio), na proporção real e sem legenda (o texto alternativo descreve).
// Os textos dos marcos ficaram mais longos, só com fatos do README e do que se vê nas fotos; os parágrafos de cima
// (HISTORIA) continuam na v3, iguais à narração em áudio.
export const MARCOS: readonly { ano: string; titulo: string; texto: string; fotos?: readonly FotoDoMarco[] }[] = [
  {
    ano: "1994",
    titulo: "O primeiro mestre",
    texto:
      "O Eduardo começa no ofício, aprendendo a cortar com o primeiro mestre. É o começo de um caminho de mais de 30 anos com a tesoura na mão, sempre na mesma profissão.",
  },
  {
    ano: "1997",
    titulo: "Abre a Altas Horas",
    texto:
      "Três anos depois, o Eduardo abre a própria barbearia, a Altas Horas, no Jardim Bonança, em Osasco. O logo de 1997 até hoje está na porta, e é ali que ele atende até hoje, na mesma cadeira.",
  },
  {
    ano: "2017",
    titulo: "Dois prêmios",
    texto:
      'O trabalho do Eduardo é reconhecido duas vezes: ele recebe o Prêmio Barbeiros do Brasil e o Prêmio Master Barber · Êxito Profissional, e faz questão de trazer os dois troféus para Osasco. Ao receber o primeiro, resume tudo numa frase: "Amor na ponta da tesoura!" Os troféus ficam na prateleira do salão, à vista de quem senta na cadeira dele.',
    fotos: [
      {
        src: "/assets/premios/premio-barbeiros-do-brasil-2017.jpg",
        alt: "Eduardo Candido, de terno escuro, segurando o troféu hexagonal do Prêmio Barbeiros do Brasil, com uma barra de barbeiro no centro",
        largura: 511,
        altura: 640,
      },
      {
        src: "/assets/premios/premio-master-barber-2017.jpg",
        alt: "Eduardo Candido, de terno preto e gravata, sorrindo e segurando o troféu dourado do Prêmio Master Barber",
        largura: 640,
        altura: 639,
      },
      {
        src: "/assets/trajetoria/eduardo-trofeus-2017.jpg",
        alt: "Eduardo Candido, de terno escuro, abotoando o paletó no salão, na frente da prateleira com o troféu dourado e o troféu hexagonal",
        largura: 576,
        altura: 720,
      },
    ],
  },
  {
    ano: "Hoje",
    titulo: "Cadeira e Academy",
    texto:
      "O Eduardo segue na cadeira e, instrutor formado pela Ibel Formação, também forma novos barbeiros na Altas Horas Barbearia Academy. O salão do Jardim Bonança acaba de passar por uma reforma, com luminárias e cadeiras pretas. E a agenda dele sai do caderno e vem para a internet.",
    fotos: [
      {
        src: "/assets/trajetoria/eduardo-no-salao-reformado.jpg",
        alt: "Eduardo Candido sorrindo, de óculos e camiseta preta, no salão reformado, com as cadeiras cobertas pelas capas do logo ao fundo",
        largura: 1078,
        altura: 1348,
      },
      {
        src: "/assets/trajetoria/salao-reformado.jpg",
        alt: "O salão reformado da Altas Horas, vazio: paredes brancas, luminárias pretas num trilho, duas cadeiras pretas, bancada com espelho e uma TV desligada",
        largura: 1080,
        altura: 1350,
      },
      {
        src: "/assets/trajetoria/eduardo-parede-do-logo.jpg",
        alt: "Eduardo Candido, de óculos escuros, camisa azul e gravata listrada, com as mãos juntas na frente da parede xadrez com o logo da Barbearia Altas Horas",
        largura: 1080,
        altura: 1350,
      },
    ],
  },
];

// "Antes de pagar", dentro de "Como marcar" (Fatia 16, F3, A11). Saíram "Preciso criar uma conta?" e "Como eu pago?",
// que os Três jeitos e o subtítulo já respondem. Ficam as 3 que só aparecem aqui: prazo, cancelamento e antecedência.
export const DUVIDAS: readonly { pergunta: string; resposta: string }[] = [
  {
    pergunta: "E se eu não pagar no prazo?",
    resposta: TEXTOS.duvidaPrazoDePagamento,
  },
  {
    pergunta: "Posso cancelar ou remarcar?",
    resposta:
      "Não. Antes de pagar, você confirma que não há cancelamento, remarcação nem devolução por desistência ou falta. Se a barbearia precisar cancelar, o valor é devolvido.",
  },
  {
    pergunta: "Com quanta antecedência posso agendar?",
    resposta: TEXTOS.duvidaAntecedencia,
  },
];

// Galeria da home: só fotos sem rosto identificável e sem criança (privacidade, 27/11/2026). As fotos de clientes saíram
// do site e da versão atual do repositório. A foto do salão, recortada sem as TVs e sem reflexo de pessoa, fica fora da
// galeria (cenário A da Fatia 16).
// Largura e altura são as reais do arquivo (o next/image reserva o espaço, sem salto de layout).
export type FotoDaGaleria = {
  src: string;
  legenda: string;
  alt: string;
  largura: number;
  altura: number;
  /** Foto sem pessoa (salão, ferramentas): a miniatura pode preencher o quadro (cover), como pede o design system. */
  semPessoas?: boolean;
};

/** A única foto aprovada sem pessoa (o salão). No cenário A ela sai da galeria; volta na home em "Onde estamos" (F6). */
export const FOTO_DO_SALAO: FotoDaGaleria = {
  src: "/assets/galeria/salao-vitrine-sem-tv.jpg",
  legenda: "O salão",
  alt: "Porta de vidro da barbearia com dois adesivos redondos do logo Altas Horas 1997 e, atrás do vidro, a cadeira preta, a bancada de ferramentas e um troféu na prateleira",
  largura: 1100,
  altura: 618,
  semPessoas: true,
};

/** Fotos de corte aprovadas para a galeria (critério: nenhum rosto, nenhuma criança, nenhuma TV com gente). Cenário A
 * (Fatia 16, decisão 5, A17): nenhuma ainda, então a seção e o link "Galeria" não existem. */
export const GALERIA: readonly FotoDaGaleria[] = [];

export const IMAGENS = {
  logo: {
    src: "/assets/logo-altas-horas.png",
    alt: "Logo da Barbearia Altas Horas: círculo preto com BARBEARIA em arco, monograma AA serifado com ALTAS HORAS na diagonal e ★ 19 ✂ 97 ★",
  },
  retrato: {
    src: "/assets/eduardo-candido-avatar.png",
    alt: "Eduardo Candido, barbeiro e professor da Altas Horas, de camisa branca e gravata",
  },
  fachada: {
    src: "/assets/fachada-sem-tv.jpg",
    alt: "Porta de vidro da Barbearia Altas Horas com dois adesivos redondos do logo e, atrás do vidro, a cadeira preta, a bancada e um troféu na prateleira",
  },
} as const;

/**
 * Fotos novas da fachada (Fatia 21, D230): autorizadas pelo Eduardo (01/12/2026), sem pessoas, sem placa e sem
 * metadados. No herói e em "Onde estamos" elas SUBSTITUEM o selo do logo e a vitrine (A2, decisão do Kevin).
 * Recorte sem ampliar (sem desfoque): 4:5 e 3:4 exatos, largura e altura reais para não ter CLS.
 */
export const FOTO_DA_FACHADA = {
  src: "/assets/fachada-frente.webp",
  alt: "Fachada da Barbearia Altas Horas, no número 313 da Rua São Judas Tadeu, com o logo nas portas de vidro.",
  largura: 928,
  altura: 1160,
} as const;

export const FOTO_DA_RUA = {
  src: "/assets/fachada-rua-313.webp",
  alt: "Prédio da barbearia visto da rua, com o número 313 na parede.",
  // Fatia 22 (D231): recorte 450×740, sem os canos; o alt da Fatia 21 (A4) permanece.
  largura: 450,
  altura: 740,
} as const;

// ---- Fatia 25B (D235): textos da home do design final (telas A01 a A08 e B01 a B08, transcrição do README) ----
export const ROTULO_DO_HEROI = "Barbearia em Osasco · desde 1997";

/** Os três fatos do herói: o texto fixo do PDF. Nenhum depende da API. */
export const FATOS_DO_HEROI: readonly { destaque: string; detalhe: string }[] = [
  { destaque: "Ter a sáb", detalhe: "7h às 20h" },
  { destaque: "60 min", detalhe: "por atendimento" },
  { destaque: "Pix ou cartão", detalhe: "confirmação na hora" },
];

/** Os quatro números fixos (A02): o ano, os anos de ofício, os prêmios de 2017 e a regra de um cliente por vez. */
export const NUMEROS_DA_HOME: readonly { numero: string; legenda: string }[] = [
  { numero: "1997", legenda: "atendendo em Osasco" },
  { numero: "30+", legenda: "anos de ofício" },
  { numero: "2", legenda: "prêmios em 2017" },
  { numero: "1", legenda: "cliente por vez" },
];
export const FRASE_DE_ABERTURA = ["Um cliente por vez. Hora marcada.", "Do jeito que é desde 1997."] as const;
export const ROTULO_DA_FRASE = "Barbearia Altas Horas · Jardim Bonança";

export const TEXTO_DE_COMO_MARCAR =
  "Escolha o que for mais prático para você. Nos três, o Eduardo atende um cliente por vez.";
export const PASSOS_PARA_MARCAR: readonly { palavra: string; resto: string }[] = [
  { palavra: "Primeiro", resto: "escolha o serviço" },
  { palavra: "Depois", resto: "veja os horários livres" },
  { palavra: "Em seguida", resto: "pague por Pix ou cartão" },
  { palavra: "Pronto", resto: "receba a confirmação" },
];

/** A ordem da tabela de preços (A04 e B04), lida linha a linha: duas colunas no computador, uma no celular. */
export const ORDEM_DA_TABELA: readonly RegExp[] = [
  /classic/,
  /barba/,
  /degrade|fade|navalh/,
  /acabamento|sobrancelha/,
  /moderno|visagismo/,
  /descolor|platin/,
];
export const TEXTO_DA_ESPERA = "Abrindo a agenda do Eduardo… os horários aparecem em instantes.";

export const TEXTO_DO_SALAO = "Cadeiras reformadas, um cliente por vez e o mesmo logo de 1997 na porta.";

/**
 * "O salão" (A05 e B05): as fotos atuais do Eduardo e do salão, todas já aprovadas em docs/assets (sem rosto de cliente e
 * sem criança). A ESCOLHA FINAL DAS FOTOS É DO KEVIN (marcada como pendente no PR): trocar uma foto é trocar o `src` aqui.
 */
export const FOTOS_DO_SALAO: readonly { legenda: string; src: string; alt: string; largura: number; altura: number }[] =
  [
    {
      legenda: "O Eduardo e o logo de 1997",
      src: "/assets/trajetoria/eduardo-parede-do-logo.jpg",
      alt: "Eduardo Candido, de óculos escuros, camisa azul e gravata listrada, com as mãos juntas na frente da parede xadrez com o logo da Barbearia Altas Horas",
      largura: 1080,
      altura: 1350,
    },
    {
      legenda: "O salão reformado",
      src: "/assets/trajetoria/salao-reformado.jpg",
      alt: "O salão reformado da Altas Horas, vazio: paredes brancas, luminárias pretas num trilho, duas cadeiras pretas, bancada com espelho e uma TV desligada",
      largura: 1080,
      altura: 1350,
    },
    {
      legenda: "A fachada",
      src: FOTO_DA_FACHADA.src,
      alt: FOTO_DA_FACHADA.alt,
      largura: FOTO_DA_FACHADA.largura,
      altura: FOTO_DA_FACHADA.altura,
    },
    {
      legenda: "No dia a dia",
      src: "/assets/trajetoria/eduardo-no-salao-reformado.jpg",
      alt: "Eduardo Candido sorrindo, de óculos e camiseta preta, no salão reformado, com as cadeiras cobertas pelas capas do logo ao fundo",
      largura: 1078,
      altura: 1348,
    },
    {
      legenda: "Os prêmios de 2017",
      src: "/assets/trajetoria/eduardo-trofeus-2017.jpg",
      alt: "Eduardo Candido, de terno escuro, abotoando o paletó no salão, na frente da prateleira com o troféu dourado e o troféu hexagonal",
      largura: 576,
      altura: 720,
    },
  ];

export const RETRATO_DE_QUEM_SOMOS = {
  src: "/assets/eduardo-candido.jpg",
  alt: "Eduardo Candido, barbeiro e professor da Altas Horas, de camisa branca e gravata preta, olhando para a câmera",
  largura: 480,
  altura: 480,
  legenda: "Eduardo Candido · Barbeiro desde 1994",
} as const;
export const TEXTO_DE_QUEM_SOMOS =
  "O Eduardo Candido começou no ofício em 1994 e abriu a Altas Horas em 1997, no Jardim Bonança, em Osasco. O logo de 1997 continua na porta. Em 2017, o trabalho dele foi reconhecido duas vezes.";
export const PONTOS_DA_LINHA_DO_TEMPO: readonly { ano: string; texto: string }[] = [
  { ano: "1994", texto: "Começa no ofício" },
  { ano: "1997", texto: "Abre a Altas Horas" },
  { ano: "2017", texto: "Dois prêmios" },
  { ano: "Hoje", texto: "Agenda on-line, 24 horas" },
];
export const PREMIOS_DA_HOME: readonly {
  nome: string;
  detalhe: string;
  src: string;
  alt: string;
  largura: number;
  altura: number;
}[] = [
  {
    nome: "Prêmio Barbeiros do Brasil",
    detalhe: "2017",
    src: "/assets/premios/premio-barbeiros-do-brasil-2017.jpg",
    alt: "Eduardo Candido, de terno escuro, segurando o troféu hexagonal do Prêmio Barbeiros do Brasil, com uma barra de barbeiro no centro",
    largura: 511,
    altura: 640,
  },
  {
    nome: "Prêmio Master Barber",
    detalhe: "Êxito Profissional · 2017",
    src: "/assets/premios/premio-master-barber-2017.jpg",
    alt: "Eduardo Candido, de terno preto e gravata, sorrindo e segurando o troféu dourado do Prêmio Master Barber",
    largura: 640,
    altura: 639,
  },
];

export const ITENS_DO_PAGAMENTO: readonly {
  icone: "relogio" | "visto" | "agenda" | "conversa";
  destaque: string;
  detalhe: string;
}[] = [
  { icone: "relogio", destaque: "Pix em 3 minutos", detalhe: "e mais tempo, se precisar" },
  { icone: "visto", destaque: "Pagou, é seu", detalhe: "horário reservado na hora" },
  { icone: "agenda", destaque: "Na sua agenda", detalhe: "arquivo para o calendário" },
  { icone: "conversa", destaque: "Dúvida?", detalhe: "fale direto com o Eduardo" },
];
