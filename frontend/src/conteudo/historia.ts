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
  numero: string;
  titulo: string;
  texto: string;
  acao: { href: string; texto: string; principal?: boolean };
  /** Com sessão (Fatia 16, decisão 6, A29): a ação troca por esta, no mesmo lugar e com o mesmo estilo. */
  acaoComSessao?: { href: string; texto: string };
};

export const TRES_JEITOS: readonly JeitoDeMarcar[] = [
  {
    numero: "1 · Com conta",
    titulo: "Criar conta e agendar",
    texto: "Pague pelo site e acompanhe seus horários em Meus agendamentos.",
    acao: { href: "/entrar", texto: "Criar conta ou entrar" },
    acaoComSessao: { href: "/meus-agendamentos", texto: "Meus agendamentos" },
  },
  {
    numero: "2 · Sem cadastro",
    titulo: "Agendar sem cadastro",
    texto: "Só nome, e-mail e WhatsApp. Pague pelo site e receba o link da reserva.",
    acao: { href: "/agendar", texto: "Agendar sem cadastro", principal: true },
  },
  {
    numero: "3 · Pelo WhatsApp",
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
