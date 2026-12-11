# Fatia 25 · Site e painel iguais ao design final de 07/12/2026 (25A a 25G)

| | |
|---|---|
| **Status** | fatiamento proposto em 10/12/2026 · **25A** (base visual, só front) na branch `feature/ux-design-final-25a` (PR #211) · **25B** (home, só front) em implementação na branch `feature/ux-design-final-25b`, que sai da 25A (e7e30f6) · **25C** (agendamento com um serviço) com critérios A30 a A48 propostos em 11/12/2026, à mesa antes do código, em três PRs empilhados na 25B · 25D a 25G planejadas |
| **Base** | `develop` em 13fc778 (merge do PR #208, que trouxe `frontend/design/telas-versao-final/`) |
| **Origem** | pedido do Kevin de 10/12/2026: site e painel **exatamente** iguais às telas A a F do PDF de 07/12/2026 (`frontend/design/telas-versao-final/`), inclusive E13 e F7 |
| **Decisão** | D234: o design final de 07/12/2026 prevalece; as cores e os desenhos da Fatia 23 que não estão no PDF saem |
| **Não cobre** | backend (regras de soma de serviços, equipe, código curto, CPF no back e nomes dos serviços ficam com o time de back e entram nas fatias 25E a 25G); fotos novas |

## 1. Objetivo · Usuários · Fora do escopo
- **Objetivo:** o site (A, B), o agendamento (C, D) e o painel (E, F) ficam iguais às imagens do PDF, em 1440 px (A, D, F) e 390 px (B, C, E): mesma ordem das seções, mesmos textos, Playfair Display com trecho em itálico nos títulos, texto sans, só preto, branco e cinzas (sem cor de destaque), botão principal branco, faixas tracejada e xadrez, numeração i/ii/iii e 01 a 05.
- **Usuários:** visitante e cliente no celular (principal) e no computador; o Eduardo (dono) e os barbeiros da equipe no painel; quem usa leitor de tela, alto contraste ou "sem animação".
- **Fora do escopo:** mudar contrato ou backend nesta fatia; foto nova sem aprovação.

## 2. Referência e decisões
- **A imagem manda no layout; a transcrição do `telas-versao-final/README.md` manda no conteúdo.** Toda diferença vai listada no PR e precisa de aprovação do Kevin antes do merge.
- **Cor:** o PDF só tem preto, branco e cinzas fora das fotos (todas as imagens foram medidas; só as fotos de A05, A06, B05 e B06 têm cor). Por isso saem as cores da Fatia 23 (`vermelho-poste`, `azul-poste` e os semânticos `desenho-destaque` e `desenho-agenda`).
- **Tokens:** o `design/tokens.json` **não muda** na 25A. Os tokens do poste (`vermelho-poste`, `azul-poste`, `desenho-destaque`, `desenho-agenda`) ficam **no arquivo, sem uso** no CSS do site (D234). Apagá-los é decisão do Kevin.

### Padrões de 10/12/2026 (enquanto o Kevin não decide; cada um é diferença aberta no PR)
1. **Barra de acessibilidade** (A−, A+, tema claro, alto contraste, sem animação): **fica**, embora não esteja no PDF.
2. **Fonte do texto:** **fica a Helvetica** (token `sans`); o PDF usa Inter. A troca exige mudar o token e só entra com pedido do Kevin.
3. **Tema claro e alto contraste do site:** **ficam** (o PDF só mostra o tema escuro).
4. **"Consultar reserva"** (caminho do visitante até a própria reserva): **fica no rodapé**, como diferença listada.
5. **Rodapé:** o selo BETA e o crédito "Agenda online feita por Kevin Richard…" seguem o PDF (saem) na 25B, que refaz o rodapé.
6. **Nomes dos serviços:** corrigidos por **migração no back**, na 25G. Até lá o front mostra o nome que vem da API.
7. **Fotos de "O salão":** a escolha ainda está com o Kevin. Na 25B a seção fica pronta com as fotos atuais do salão, sem rosto de cliente, e a escolha vai marcada como pendente no PR.
8. **Branch da 23C:** não é apagada; nada dela entra além do que a 25A reaproveita (forced-colors e a regra "sem efeitos que sobrevivam ao unmount").

## 3. Fatiamento (em ordem; cada fatia é um PR pequeno para a `develop`)
| Fatia | Escopo | Telas | Depende do back? |
|---|---|---|---|
| **25A** | Base visual: Playfair em itálico nos títulos, botões (principal branco, secundário contorno, caixa normal), faixa tracejada no topo e no fim, xadrez ao fim do herói, divisor de tesoura em cinza, numeração i/ii/iii, remoção das cores e dos desenhos da F23 que não estão no PDF | o que é global em A e B | não |
| 25B | Home: ordem e textos de A01 a A08 e B01 a B08, cabeçalho e rodapé do PDF, próximo horário livre, números, Tabela de preços, O salão, Quem somos, faixa de 4 itens, Onde estamos com a fachada simplificada, chamada final; numeração 01 a 05; saem a FAQ e o Alcance da home | A, B | não |
| 25C | Agendamento com um serviço: C01, C02 (sem somar), C05 a C11, D01 (sem somar), D03 a D08; CPF mascarado no passo de dados, sem CEP; Pix com 3 min, "Mais 2 minutos" e tempo esgotado | C, D | não (o código curto da confirmação fica como diferença até a 25G) |
| 25D | Painel visual: barra lateral e Menu, ordem do menu, agenda do dia com números e grade por barbeiro, reserva aberta, serviços, pendências, férias, equipe e convite com QR, criar acesso, minha agenda do barbeiro | E, F (sem somar serviços) | não |
| 25E | Somar até 3 serviços (1 h cada), "Quanto tempo ocupa", horários com N horas livres seguidas, chave "pode somar com outro" | C02, C03, D01, E04, E13, F03, F04, F07 | **sim** (contrato com lista de serviços, disponibilidade pela duração somada, preço total, reserva de várias horas) |
| 25F | Equipe só quando o dia do Eduardo está completo | C04, D02 | **sim** (barbeiro principal ou regra no back) |
| 25G | Código curto da reserva, "4º atendimento", WhatsApp opcional na reserva feita pelo barbeiro, nomes dos serviços por migração | C09, D06, E03, F02, E13, F07 | **sim** |

## 4. Critérios de aceite

### 25A (este PR)
Larguras de teste: 390 e 1440 px. Temas: escuro, claro e alto contraste do app.

| # | Onde | Critério | Teste |
|---|---|---|---|
| A1 | Home e /agendar, 390 e 1440, três temas | Nenhum elemento fora das fotos é pintado com cor saturada (cor, fundo, borda, `fill` e `stroke` só em preto, branco e cinzas); os desenhos que ficam (ícones, divisor, fachada) passam de 3:1 contra o fundo. | `design-final-25a.spec.ts` |
| A2 | Títulos | A Playfair Display 700 é carregada em normal e **itálico** pelo próprio domínio (`next/font`); o h1 da home é "Seu horário com o Eduardo, *garantido.*", com o trecho em `<em>` na Playfair itálica; o nome acessível do h1 não muda; a 390 o LCP continua o h1 (medido com `PerformanceObserver`). | `design-final-25a.test.tsx` · `design-final-25a.spec.ts` |
| A3 | Botões | `.botao` sem caixa alta nem espaçamento de rótulo; o principal tem fundo `acao-fundo` (branco no tema escuro) e texto `acao-texto`; o secundário tem fundo transparente e contorno `borda-forte`. | `design-final-25a.test.tsx` · `design-final-25a.spec.ts` |
| A4 | Faixas | Faixa **tracejada** (listras diagonais) no topo e no fim de toda página; faixa **xadrez** só ao fim do herói da home; todas decorativas (`aria-hidden`, sem texto), sem cobrir texto e sem rolagem horizontal; no alto contraste do app viram texto e fundo. | `design-final-25a.test.tsx` · `design-final-25a.spec.ts` |
| A5 | Como marcar | Os três jeitos levam *i.*, *ii.* e *iii.* em Playfair itálica, na cor `texto-suave`, decorativos (`aria-hidden`): os títulos dos cartões não incluem o numeral. A numeração 01 a 05 das seções entra na 25B, com a ordem nova. | `design-final-25a.test.tsx` |
| A6 | Alto contraste do sistema | Com `forced-colors: active`, nos esquemas claro e escuro, todo desenho que fica (ícones, divisor, fachada) pinta com `CanvasText` (os ícones dentro de link, com a cor do link) e nunca com a cor do fundo `Canvas`. | `design-final-25a.spec.ts` |
| A7 | Tokens | O CSS do site não usa `--desenho-destaque`, `--desenho-agenda`, `--vermelho-poste` nem `--azul-poste`; o `tokens.json` continua igual (os tokens do poste ficam sem uso) e o `tokens.css` confere com ele. | `design-final-25a.test.tsx` |
| A8 | Desenhos da F23 | A home não tem poste, cadeira, kit de bancada, cantos de moldura nem a faixa colorida do poste; a fachada desenhada não tem traço azul nem ponto vermelho; nenhum desses componentes existe no código. Também saem os desenhos que o PDF não tem: os dos três jeitos de marcar (A03), o pino e o relógio de Onde estamos (A07) e, no /agendar, os dos cartões de serviço e a tesoura do sobretítulo (D01). Ficam os desenhos de serviço da home, um por serviço pelo nome (A04 tem um por linha). | `design-final-25a.test.tsx` |
| A9 | Desempenho | CLS abaixo de 0,01 na home (390 e 1440) e no /agendar a 1440, medido com `PerformanceObserver` de `layout-shift` (não Lighthouse). | `design-final-25a.spec.ts` |
| A10 | Acessibilidade | Axe `wcag22aa` com 0 violações na home e no /agendar, a 390 e 1440, nos três temas. | `design-final-25a.spec.ts` |

### 25B (home como A01 a A08 e B01 a B08)
Só front. Larguras de teste: 390 e 1440 px. A imagem manda no layout e a transcrição do `telas-versao-final/README.md` manda no conteúdo; toda diferença vai no PR.

| # | Onde | Critério | Teste |
|---|---|---|---|
| A11 | Home, ordem | As seções aparecem nesta ordem: herói `#inicio`, números `#numeros`, Como marcar `#como-marcar` (01), Serviços `#servicos` (02), O salão `#o-salao` (03), Quem somos `#quem-somos` (04), faixa de pagamento `#pagamento`, Onde estamos `#onde-estamos` (05) e chamada final `#sua-vez`. O bloco "Antes de pagar" (`#duvidas`), o alcance (`#alcance`) e a linha do tempo clicável não existem mais na home. A numeração 01 a 05 é decorativa (`aria-hidden`) e não entra no nome dos títulos. **Substitui, no que muda, os critérios A3, A4, A5, A12, A13 e A22 da Fatia 16 (home enxuta) e A1 a A3 da Fatia 17: A4 → A11; A12 → A12; A3 e A13 → A13; A5 → A20; A22 → A18; A1 da 17 → A11, A2 → A13, A3 → A15.** | `design-final-25b.test.tsx` |
| A12 | Herói | Rótulo "Barbearia em Osasco · desde 1997"; h1 "Seu horário com o Eduardo, *garantido.*"; o texto da transcrição; botão principal "Agendar sem cadastro" (`/agendar`) e secundário "Combinar pelo WhatsApp" (link do WhatsApp do Eduardo, que só existe com o número vindo da API); três fatos (Ter a sáb · 7h às 20h, 60 min · por atendimento, Pix ou cartão · confirmação na hora); foto da porta **horizontal (3:2), recortada da mesma imagem 4:5 com `aspect-ratio` e `object-fit: cover`** (sem trocar o arquivo, sem esticar, sem CLS; as duas portas com o logo ficam inteiras; **substitui, no herói, o A1 e o A5 da Fatia 21**, que pediam a foto inteira em 4:5), com o selo "EST. 1997 OSASCO" (decorativo) e o xadrez no fim. Sem o selo "★ 19 ✂ 97 ★" no topo e sem "Próximo horário livre" (depende do back, ver seção 6). | `design-final-25b.test.tsx` |
| A13 | Cabeçalho | Marca "Altas Horas" com "Barbearia · Osasco"; menu Como marcar, Serviços, O salão, Trajetória e Onde estamos, cada um para uma âncora que existe; sem sessão, os botões "Entrar" (contorno) e "Agendar" (branco); com sessão, no lugar de "Entrar", os links da conta (Painel para a equipe, Meus agendamentos, Meus dados e Sair). "Consultar reserva" sai do cabeçalho. Nas telas de tarefa não há "Agendar". A 390 px o cabeçalho mostra a marca, "Entrar" e o botão "Menu" (que guarda o menu das seções e a conta). | `design-final-25b.test.tsx` · `design-final-25b.spec.ts` |
| A14 | Números | Quatro números, na ordem: 1997 "atendendo em Osasco", 30+ "anos de ofício", 2 "prêmios em 2017", 1 "cliente por vez"; frase em itálico "Um cliente por vez. Hora marcada. Do jeito que é desde 1997." e o rótulo "Barbearia Altas Horas · Jardim Bonança". Nenhum total de clientes nem contador de atendimentos; os números são fixos, tirados da transcrição. | `design-final-25b.test.tsx` |
| A15 | Como marcar | Rótulo 01; título "Três jeitos de garantir *o seu horário*" e o texto ao lado; três cartões *i.*, *ii.* e *iii.* com "Com conta", "Sem cadastro" e "Pelo WhatsApp", os títulos e botões da transcrição; o do meio é invertido (fundo `acao-fundo`, texto `acao-texto`) e leva a etiqueta "Mais rápido"; o cartão iii não tem o botão "Abrir o WhatsApp"; os numerais *i.*, *ii.* e *iii.* usam o tom apagado do tema (`texto-apagado`), não o cinza claro da 25A; quatro passos (Primeiro escolha o serviço, Depois veja os horários livres, Em seguida pague por Pix ou cartão, Pronto receba a confirmação). | `design-final-25b.test.tsx` · `design-final-25b.spec.ts` |
| A16 | Serviços | Rótulo 02; título "Tabela de *preços*"; o texto "Todos os atendimentos têm 60 minutos, com um cliente por vez."; os serviços vindos da API em duas colunas, lidos linha a linha na ordem do PDF (clássico, barba, degradê, acabamento, moderno e descoloração: duas colunas no computador, uma no celular), cada um com ícone em círculo, nome, duração ("60 min"), preço em serifa sem centavos quando redondo ("R$ 45") e o link "Agendar" para `/agendar?servicoId=`; **a 390 px (abaixo de 60 rem) a palavra "Agendar" não aparece, como no B04: o link cobre a linha inteira (alvo de toque de ponta a ponta, nome acessível "Agendar <serviço>", foco visível) e a palavra fica só para leitor de tela; a 1440 ela aparece ao lado do preço**; enquanto a API não responde e não há lista guardada, a faixa "Abrindo a agenda do Eduardo… os horários aparecem em instantes." (`role="status"`) ocupa o lugar da tabela, com altura reservada maior que a lista real em todas as larguras (a troca não gera CLS). | `design-final-25b.test.tsx` |
| A17 | O salão | Rótulo 03; título "Onde o Eduardo *atende*"; o texto ao lado; cinco fotos com a legenda do PDF (O Eduardo e o logo de 1997, O salão reformado, A fachada, No dia a dia, Os prêmios de 2017), todas de arquivos já aprovados em `docs/assets` (só o Eduardo e o salão, nenhum cliente nem criança), com `alt` descritivo, largura e altura; o divisor com tesoura fecha a seção. A escolha das fotos fica pendente com o Kevin. | `design-final-25b.test.tsx` |
| A18 | Quem somos | Rótulo 04; título "Mais de 30 anos de *tesoura e navalha*"; o texto da transcrição; foto do Eduardo com a legenda "Eduardo Candido · Barbeiro desde 1994"; linha do tempo de 4 pontos (1994, 1997, 2017, Hoje) com o texto de cada um; dois cartões de prêmio com miniatura; botão de play "Ouvir a trajetória" que continua tocando a narração (áudio só carregado ao apertar, com o plano B do MP3 e da voz do aparelho). | `design-final-25b.test.tsx` |
| A19 | Pagamento | Faixa de quatro itens: Pix em 3 minutos · e mais tempo, se precisar; Pagou, é seu · horário reservado na hora; Na sua agenda · arquivo para o calendário; Dúvida? · fale direto com o Eduardo. | `design-final-25b.test.tsx` |
| A20 | Onde estamos | Rótulo 05; título "Jardim Bonança, *Osasco*"; cartão em duas metades: à esquerda a fachada desenhada só em traço, simplificada como no A07 (duas portas com o logo, número 313, grade ao fundo, sem prédio vizinho nem calçada colorida); à direita ENDEREÇO, HORÁRIO (Terça a sábado 7h às 20h, Almoço 12h às 13h, Domingo e segunda fechado) e CONTATO "WhatsApp do Eduardo"; botões "Abrir no mapa" (branco) e "Chamar no WhatsApp". Os dados estruturados (JSON-LD) continuam. | `design-final-25b.test.tsx` · `design-final-25b.spec.ts` |
| A21 | Chamada final | Rótulo "Sua vez"; título "Marque agora. *Leva menos de um minuto.*"; botões "Agendar sem cadastro" (branco), "Criar conta ou entrar" e "Combinar pelo WhatsApp", **os três em uma linha a 1440 px e empilhados, sem estourar a tela, a 360 e 390 px**. | `design-final-25b.test.tsx` · `design-final-25b.spec.ts` |
| A22 | Rodapé | "© Barbearia Altas Horas · Rua São Judas Tadeu, 313 · Osasco · desde 1997" e os links Privacidade, Meus agendamentos e Entrar (sem sessão; com sessão, sem "Entrar"); "Consultar reserva" fica no rodapé como diferença listada. Saem o selo BETA, o crédito "Agenda online feita por…", o "★ 19 ✂ 97 ★" e o "Voltar ao topo". A faixa tracejada continua ao fim. | `design-final-25b.test.tsx` |
| A23 | 25A, diferença 1 | O xadrez do herói vai de ponta a ponta da tela (1440 e 390 px), sem criar rolagem lateral. | `design-final-25b.spec.ts` |
| A24 | 25A, diferenças 2 e 4 | O ícone de cada serviço fica dentro de um círculo de contorno fino; o cartão "Sem cadastro" é invertido (ver A15). | `design-final-25b.test.tsx` · `design-final-25b.spec.ts` |
| A25 | Sem número do back | A home não mostra total de clientes, contador de atendimentos nem "próximo horário livre"; os únicos números são os fixos do A14, as durações e os preços da API. | `design-final-25b.test.tsx` |
| A26 | Alto contraste do sistema | Com `forced-colors: active` (esquemas claro e escuro), o círculo dos ícones, o selo do herói e a fachada desenhada pintam com `CanvasText` e nunca com `Canvas`; o cartão invertido continua legível. | `design-final-25b.spec.ts` |
| A27 | Desempenho e código | CLS abaixo de 0,01 na home a 390 e 1440 px; o LCP real a 390 continua o h1; nenhum elemento da home com atributo `style`; o axe `wcag22aa` dá 0 violações na home nos três temas a 390 e 1440 px; sem rolagem horizontal. | `design-final-25b.spec.ts` |
| A28 | Faixas no alto contraste | A faixa tracejada e o xadrez são só fundo. No alto contraste do site (`data-contraste="alto"`) e nas cores forçadas do sistema (`forced-colors: active`, esquemas claro e escuro), cada uma tem borda visível de 1 traço em cima e embaixo, na cor do texto (`CanvasText` nas cores forçadas), diferente da cor do fundo, mesmo quando o sistema tira o gradiente. | `design-final-25b.test.tsx` · `design-final-25b.spec.ts` |
| A29 | CLS em várias larguras | O CLS fica abaixo de 0,01 na home e no `/agendar` a 360, 390, 768 e 1440 px (com a página rolada inteira, para o conteúdo adiado desenhar). | `design-final-25b.spec.ts` |

### 25C (agendamento com um serviço: C01, C02, C05 a C11, D01, D03 a D08) · proposta de 11/12/2026, vai à mesa antes do código

**Base:** empilhada na 25B (`feature/ux-design-final-25b`, PR #213). **Sem mudança de contrato nem de backend.** A 25C sai em **três PRs empilhados**, nesta ordem, cada um com os seus critérios e prints:

| PR | Telas | Critérios |
|---|---|---|
| 25C-1 · Horário | C02, D01 (um serviço) e o cartão "Seu agendamento" | A30 a A34 |
| 25C-2 · Dados e pagamento | C05, C06, C07, C08, D03, D04, D05 | A35 a A41 |
| 25C-3 · Confirmação, WhatsApp e Meus agendamentos | C09, C10, C11, D06, D07, D08 | A42 a A45 |
| todos | | A46 a A48 |

**Decisões da 25C** (cada uma vai como diferença aberta no PR, se o Kevin quiser outra):
- **D-25C-1 · Um passo só para dados e pagamento (C05/D03).** Nome, e-mail, WhatsApp, CPF, aceite da política e Pix|Cartão ficam na mesma tela, com o botão "Gerar Pix" (ou "Pagar com cartão"). O front chama, em sequência, o `POST /agendamentos` (ou `/agendamentos/guest`) que já existe e o `POST /pagamentos/cobrancas`, que também já existe. O CPF é validado no navegador **antes** de criar a reserva. Se a cobrança falhar (ex.: `400 CPF_INVALIDO` ou provedor fora), a tela fica onde está, com a mesma reserva, e o novo clique reusa o `reservaId` e a mesma chave de idempotência; nada é criado duas vezes.
- **D-25C-2 · Sem CEP no agendamento.** O campo de CEP e o consentimento de região saem do passo de dados, como no PDF. O contrato não muda (o CEP já é opcional na reserva; se não for, a 25C-2 para e volta à mesa). O alcance por região (ADR 0014) continua no painel com os dados que já existem; reabrir a coleta é decisão do Kevin.
- **D-25C-3 · CPF no campo.** Rótulo "CPF (o banco pede para o Pix)" (no cartão: "CPF (o banco pede para o pagamento)"). O campo formata enquanto a pessoa digita (`000.000.000-00`), com `inputmode="numeric"` e `autocomplete="off"`, para ela conferir o que digitou; os pontos "●●●" do PDF representam o dado protegido e não um campo cego. Depois do "Gerar Pix" o campo esvazia e só aparece o `cpfMascarado` (regras da Fatia 26).
- **D-25C-4 · Dias.** "Próximo dia livre" com **4** dias no celular (C02) e fila de **8** dias no computador (D01), a partir de 60rem; o primeiro dia mostrado é o primeiro com horário livre.
- **D-25C-5 · Textos que mudam.** "Acrescentar 2 minutos" → **"Mais 2 minutos"**; caixa do último minuto com o título **"O tempo está acabando"**; tempo esgotado com **"Escolher horário de novo"** e **"Falar com o Eduardo"**; confirmação **"Pagou, o horário é *seu.*"**; Meus agendamentos com **Próximo** e **Histórico**. A regra do "mais tempo" não muda (janela do último minuto, +2 min, até 10 vezes, `POST …/prorrogacao`).
- **D-25C-6 · Recebedor do Pix.** "Recebedor: Barbearia Altas Horas" é texto fixo da tela (o nome oficial), sem campo novo na API.
- **D-25C-7 · O que fica para depois.** Somar serviços (25E), equipe quando o dia do Eduardo está cheio (25F, C04/D02) e o código curto `K7Q-29M` (25G): até lá a confirmação mostra o código que já existe, como diferença listada.

| # | Onde | Critério | Teste |
|---|---|---|---|
| A30 | C02, 390 px | `/agendar` mostra os passos "1 · Horário", "2 · Pagamento", "3 · Confirmação" (o 1 ativo, `aria-current="step"`); o serviço escolhido aparece num cartão (nome, "60 min", preço) com o link **"Trocar"**, que reabre a lista; "Próximo dia livre" com 4 dias (dia da semana, número, mês); os horários de hora cheia do dia, com os indisponíveis riscados e não clicáveis. | `design-final-25c.test.tsx` · `design-final-25c.spec.ts` |
| A31 | C02, rodapé | Rodapé fixo com "Ter, 15/12 · 10:00 · Corte R$ 45" (dia, hora, serviço e preço reais) e o botão **"Continuar"**, desabilitado até haver horário. | `design-final-25c.test.tsx` |
| A32 | D01, 1440 px | Fila de 8 dias; lista de serviços com o escolhido marcado e "+ Ver todos os serviços"; a linha "Não achou o corte que quer? Pergunte ao Eduardo no WhatsApp" com o link do WhatsApp do Eduardo. | `design-final-25c.test.tsx` · `design-final-25c.spec.ts` |
| A33 | "Seu agendamento" (D01 a D07) | A partir de 60rem há um cartão lateral fixo (`position: sticky`) "Seu agendamento" com Serviço, Duração, Com (barbeiro), Dia, Total e o botão do passo; sem escolha, diz "Escolha um horário ao lado". Abaixo de 60rem ele não existe e o rodapé fixo faz o papel. Um só elemento com o nome acessível "Seu agendamento" por página. | `design-final-25c.test.tsx` · `design-final-25c.spec.ts` |
| A34 | Teclado e leitor | Dias e horários são grupos de rádio (setas mudam a escolha); o rodapé e o cartão lateral anunciam a mudança em `aria-live="polite"`, uma vez por escolha. | `design-final-25c.test.tsx` |
| A35 | C05/D03, campos | Um passo só: Nome, E-mail, WhatsApp, CPF (D-25C-3), a caixa "Li e aceito a política de agendamento" com link, e "Forma de pagamento" Pix (marcado) · Cartão; o texto "Ao gerar o Pix, o horário fica guardado por **3 minutos**" usa o prazo real da configuração; sem campo de CEP. Com conta, nome, e-mail e WhatsApp vêm preenchidos. | `design-final-25c.test.tsx` |
| A36 | C05, botão | O botão diz "Gerar Pix" (ou "Pagar com cartão" com Cartão marcado) e fica habilitado só com os campos válidos, o CPF válido pela regra da classe `Cpf` e o aceite marcado. Um clique faz, nesta ordem, a reserva e a cobrança (D-25C-1); dois cliques rápidos não criam duas reservas. | `design-final-25c.test.tsx` · `design-final-25c.spec.ts` |
| A37 | C05, falha | Se a cobrança voltar `400 CPF_INVALIDO`, o erro aparece no campo do CPF (sem repetir o número), a reserva é a mesma e o novo clique não cria outra; se o provedor falhar, aparece a mensagem de "tente de novo" sem perder os dados digitados (menos o CPF). | `design-final-25c.test.tsx` |
| A38 | C06/D04, Pix | Título "Pagar com Pix · Ter 15 · 10:00"; "Seu horário fica guardado por" com o contador mm:ss e a barra; QR; "Recebedor Barbearia Altas Horas" e "Valor R$ 45,00"; o código copia-e-cola; o botão **"Copiar código Pix"**; o texto "Abra o app do banco, escolha Pix copia e cola e cole o código. Confirmamos sozinhos assim que o Pix cair." No computador, QR à esquerda e contador à direita, com o cartão lateral. | `design-final-25c.test.tsx` · `design-final-25c.spec.ts` |
| A39 | C07/D05, último minuto | Quando falta 1 minuto aparece a caixa "O tempo está acabando · Ainda não recebemos o seu Pix. Precisa de mais tempo?" e o botão **"Mais 2 minutos"**, com a linha "Sempre que faltar 1 minuto, você pode pedir mais tempo, até 10 vezes." A regra e o endpoint são os de hoje (D-25C-5); o 11º pedido mostra o aviso de limite. | `design-final-25c.test.tsx` · `prorrogacao-pix.spec.ts` |
| A40 | C08, tempo esgotado | Com o prazo vencido, a tela do Pix fica esmaecida (QR e código sem uso) e por cima aparece "O tempo para pagar acabou · Este Pix não vale mais e o horário foi liberado. Se ainda estiver livre, é só escolher de novo." com **"Escolher horário de novo"** (volta ao `/agendar` com o mesmo serviço) e **"Falar com o Eduardo"** (WhatsApp do Eduardo). | `design-final-25c.test.tsx` |
| A41 | Cartão | Com Cartão, depois do clique a pessoa vai para a página de pagamento do provedor (`urlCheckout`) na mesma aba, com o aviso de que o cartão é pago lá; o CPF tem as mesmas garantias do Pix (Fatia 26). | `design-final-25c.test.tsx` |
| A42 | C09/D06, confirmação | "Pagou, o horário é *seu.*" (trecho em `<em>`); "Terça, 15/12, às 10:00 · Corte clássico" (no computador, "das 10:00 às 11:00"); o código da reserva em caixa tracejada e monoespaçada (o atual, até a 25G); "Guarde o código. O link da reserva foi para o seu e-mail."; botões **"Adicionar à minha agenda"** (arquivo .ics) e **"Falar com o Eduardo"**; rodapé com **"Voltar ao início"**. | `design-final-25c.test.tsx` |
| A43 | C10/D07, WhatsApp | `/agendar?via=whatsapp`: "Horários livres do Eduardo", a caixa "Aqui você só consulta. O horário só fica seu quando o Eduardo confirmar.", serviço com "Trocar" (no computador, a lista), dias, horários e a caixa **"Mensagem que vai pronta"** com o texto exato que vai no link; o botão "Pedir este horário no WhatsApp" abre `wa.me` com essa mensagem. Sem passos. | `design-final-25c.test.tsx` |
| A44 | C11/D08, Meus agendamentos | Seções **Próximo** (o mais próximo em destaque, com etiqueta CONFIRMADO, serviço, preço, "pago com Pix", **"Adicionar à agenda"** e **"Ver reserva"**) e **Histórico** (etiqueta ATENDIDO); rodapé ou atalho **"Agendar de novo"**; no computador, cartão "Atalhos" com "Para mudar um horário pago, fale com o Eduardo pelo WhatsApp." | `design-final-25c.test.tsx` |
| A45 | Visual | Só preto, branco e cinzas, botão principal branco, títulos em Playfair com trecho itálico, faixa tracejada no topo (regras A1 a A4 valendo para `/agendar`, `/agendar/pagamento/[id]`, `/agendar/confirmacao/[id]` e `/meus-agendamentos`). | `design-final-25c.spec.ts` |
| A46 | **CLS no limite de 60rem** | O CLS fica abaixo de 0,01 em `/agendar`, no passo de dados e na tela do Pix a **360, 390, 768, 959, 960, 961 e 1440 px** (o limite de 60rem = 960 px é onde o cartão lateral entra; a QA do #213 mediu 0,0186 na home a 960–961). Cartão lateral, cartão do serviço, fila de dias e grade de horários têm altura reservada antes dos dados chegarem. | `design-final-25c.spec.ts` |
| A47 | Acessibilidade | Axe `wcag22aa` com 0 violações nas quatro rotas do A45, a 390 e 1440, nos três temas; o contador não anuncia a cada segundo (só no último minuto e no fim). | `design-final-25c.spec.ts` |
| A48 | Prints | O PR de cada sub-fatia traz o print do PDF ao lado do print da tela, a 390 (C) e 1440 (D), com a lista das diferenças para o Kevin aprovar. | revisão do PR |

### 25D a 25G
Os critérios de cada fatia entram nesta spec antes do código da fatia (A49 em diante).

## 5. O que a 25A reaproveita da Fatia 23
- O bloco `@media (forced-colors: active)` com `CanvasText` (agora só para ícones, divisor e fachada) e o teste que compara a cor computada com `CanvasText` e `Canvas`.
- A guarda de montado do `Sessao.tsx` e o teste de regressão dela (sem mudança).
- A altura reservada da lista de serviços do /agendar (CLS) e o LCP medido no navegador do E2E.
- Os ícones de serviço da home (23A), agora na cor do texto (o desenho de cada um, dentro de um círculo como no A04, entra na 25B); o divisor com tesoura (23B), em cinza; a fachada desenhada (23B), só em traço da cor do texto (a versão simplificada do A07 entra na 25B). Os ícones do Como marcar, de Onde estamos e do /agendar saem (não estão no PDF).
- Critérios da Fatia 23 trocados por esta: A1 e A6 (desenhos no /agendar e no cartão marcado) → A8; A4 e A5 (cores e contraste dos tons do poste) → A7 e A1; A11 (poste e cadeira) → A8; A14 (contraste das faixas e forced-colors) → A6; A15 (layout de divisor, kit, faixa e cantos) → A4. A 23C não é feita (D234).

## 6. Diferenças abertas da 25A em relação ao PDF (vão no PR)
- Barra de acessibilidade no topo (padrão 1).
- Texto em Helvetica, não Inter (padrão 2).
- Tema claro e alto contraste mantidos (padrão 3).
- "Consultar reserva" no cabeçalho e no rodapé (padrão 4; o cabeçalho novo é da 25B).
- Ordem das seções, textos, cabeçalho, rodapé, numeração 01 a 05 e os blocos que faltam na home: 25B.

## 6b. Diferenças e pendências da 25B (vão no PR da 25B)
- **Barra de acessibilidade, Helvetica, temas claro e alto contraste, "Consultar reserva" no rodapé:** como na 25A.
- **Menu do celular:** a 390 px o PDF não tem "Menu"; ele fica para guardar as seções, o Painel e o Sair, que sem ele ficariam sem caminho.
- **Barra fixa "Agendar horário" do celular:** continua (o PDF não a tem); só some enquanto o herói ou "Como marcar" aparecem.
- **"Próximo horário livre" (A01 e B01):** fica de fora. A API só responde por dia (`/disponibilidade`); calcular o próximo horário exigiria várias chamadas a cada visita, então depende de um campo novo no back (25G).
- **Nomes dos serviços:** a tabela mostra o nome que vem da API ("Corte Moderno / Visagismo (Tesoura)"); a correção por migração é da 25G. A ordem dos seis segue o PDF.
- **Ícones dos serviços:** os desenhos de barbearia da Fatia 23, dentro do círculo; os glifos do PDF (por exemplo, a sobrancelha) são outros.
- **FAQ "Antes de pagar" e alcance saem da home** (o PDF não os tem). Os textos continuam em `conteudo/historia.ts`; o destino deles (página própria?) é decisão do Kevin.
- **Linha do tempo interativa com fotos por marco e o texto longo da história saem da home.** A narração em áudio continua a mesma, e por isso lê mais do que o texto da tela.
- **Instagram e telefone** de "Onde estamos" saem (o PDF só tem o WhatsApp do Eduardo).
- **Cabeçalho a 390 px:** o botão "Menu" fica (o PDF não o tem), e a linha "Barbearia · Osasco" some abaixo de 30 rem para o cabeçalho caber em uma linha de 48 px com ou sem "Entrar".
- **Numerais i., ii. e iii.:** em `texto-apagado` (mais escuros que o cinza claro do PDF, para o contraste AA); no cartão invertido usam `acao-texto`.
- **Terceiro cartão de Como marcar:** sem o segundo botão do WhatsApp; fica só "Ver horários livres".
- **Herói:** foto horizontal (3:2, recorte da imagem 4:5 da fachada) com moldura deslocada, selo 1997 e três fatos; sem o chip "Próximo horário livre" e sem totais de clientes. O recorte do PDF mostra um pedaço maior da porta; o nosso mostra as duas portas com o logo inteiras.
- **Faixa "Abrindo a agenda do Eduardo…" (A04 e B04):** é o estado de carregamento da tabela (o texto "ESPERA ELEGANTE · SUBSTITUI AS CAIXAS CINZAS" do PDF é nota do design, não vai para a tela). Aparece só enquanto os serviços não chegaram e não há lista guardada na sessão; com a lista pronta ela some, e por isso não aparece nos prints da home carregada. O PDF mostra a faixa e a lista juntas, só para documentar os dois estados.
- **"Agendar" por linha a 390 px:** sai da vista (B04), mas o link continua e cobre a linha inteira. Sem a palavra, o toque na linha não tem pista visual de que leva ao agendamento; a barra fixa "Agendar horário" continua como caminho visível.
- **Erros de CSP no console da home (10):** cada imagem do `next/image` sai com `style="color:transparent"` e a CSP (`style-src 'self'`, sem hash) bloqueia o atributo; sem efeito visual. São 10 imagens (logo, herói, 5 de O salão, 3 de Quem somos); antes eram 4. Liberar exige `style-src-attr 'unsafe-hashes'` com o hash `sha256-zlqnbDt84zf1iSefLU/ImC54isoprH/MRiVZGskwexk=`, uma mudança de segurança que não é desta fatia (decisão do Kevin e da revisão de segurança).
- **Retrato de Quem somos:** quadrado, com legenda (não redondo).
- **Onde estamos:** o painel de contato do PDF está na página (Endereço, Horário, Contato); a fachada é só traço.
- **Rodapé:** sem BETA, sem crédito e sem "★ 19 ✂ 97 ★"; "Consultar reserva" fica no rodapé.
- **Agendar, pagamento e painel** seguem no layout antigo até a 25C e a 25D.
- **Fotos de "O salão":** as atuais do salão e do Eduardo (sem cliente nem criança). **A escolha final é do Kevin e está pendente.**

## 7. Testes e CI
- Vitest `frontend/src/telas/design-final-25a.test.tsx` e E2E `frontend/e2e/design-final-25a.spec.ts` (390 e 1440, três temas, forced-colors claro e escuro, axe, LCP e CLS reais); a 25B tem `design-final-25b.test.tsx` e `design-final-25b.spec.ts`.
- CI: `sh scripts/conferir-spec.sh 25 --exigir --ate 29` (25A e 25B); cada fatia seguinte sobe o `--ate` (25C-1 → 34, 25C-2 → 41, 25C-3 → 48).

## 8a. Prints da 25B (design × implementação)
Design final à esquerda e a 25B à direita, a 1440 e 390 px, em [`fatia-25-prints/`](fatia-25-prints/), com um par por seção (A01 a A08 e B01 a B08): topo, números, Como marcar, serviços, O salão, Quem somos, pagamento e Onde estamos, final e rodapé (arquivos `25b-<seção>-<largura>.jpg`).

## 8. Prints da 25A (design × implementação)
Lado a lado, o design final à esquerda e a 25A à direita, a 1440 e 390 px, em [`fatia-25-prints/`](fatia-25-prints/):
[topo 1440](fatia-25-prints/25a-topo-1440.jpg) · [topo 390](fatia-25-prints/25a-topo-390.jpg) · [Como marcar 1440](fatia-25-prints/25a-como-marcar-1440.jpg) · [Como marcar 390](fatia-25-prints/25a-como-marcar-390.jpg) · [fim e rodapé 1440](fatia-25-prints/25a-rodape-1440.jpg) · [fim e rodapé 390](fatia-25-prints/25a-rodape-390.jpg).
A ordem das seções, os textos, o cabeçalho e o rodapé ainda são os de antes: mudam na 25B.
