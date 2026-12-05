# Fatia 23 · Desenhos de barbearia e de agenda (23A, 23B e 23C)

| | |
|---|---|
| **Status** | aprovada pelo Kevin em 05/12/2026 (9h20 BRT), com a decisão 1 mudada às 9h23 e o acréscimo das 9h22 · **23A** implementada na branch `feature/ux-ilustracoes-icones-23a` · **23B** implementada na branch `feature/ux-ilustracoes-23b` (sai da `develop`, que já tem a 23A) · **23C** implementada na branch `feature/ux-ilustracoes-23c` (empilhada na 23B) |
| **Base** | 23A: `develop` em cce48d3 (com a Fatia 22, PR #199, e o PR #176) · 23B: sai da `develop` em 071c089, que já tem a 23A (merge do PR #201) · 23C: empilhada na 23B |
| **Origem** | proposta “fatia 23 ilustrações de barbearia” (Drive, 05/12/2026): o Kevin achou o site vazio e pediu mais cara de barbearia e de agenda, com desenhos |
| **Decisão** | D232: desenhos próprios em SVG no código; cor só em dois tons novos de desenho (vermelho e azul do poste); poste estático; ícone pelo nome do serviço; 3 PRs; poste e cadeira a partir do tablet; textura só em faixas |
| **Não cobre** | fotos de clientes (nunca entram); fotos ou pessoas geradas; animação; novas fontes; mudança no logo |

## 1. Objetivo · Usuários · Fora do escopo
- **Objetivo:** a home e a agenda deixam de ser só texto e filete: cada serviço, cada jeito de marcar, o endereço e, nas próximas partes, o poste, a cadeira, a fachada, os vazios da agenda e os estilos de corte ganham um desenho de barbearia, leve e acessível.
- **Usuários:** visitante no celular (principal, 360 px) e no computador (1280 px); cliente que agenda; quem usa leitor de tela, alto contraste ou “sem animação”.
- **Fora do escopo:** foto de cliente (sem autorização; há rostos e crianças); pessoa gerada ou rosto identificável; ativo pago; animação.

## 2. Decisões (D232)
1. **Cor (mudada às 9h23):** traço branco no preto **mais** dois tons novos, só para desenho e nunca para texto: `vermelho-poste` (#d13a3a) e `azul-poste` (#3f74c9), em `design/tokens.json`, com os semânticos `desenho-destaque` (serviços, tesoura, poste) e `desenho-agenda` (calendário, bilhete, conversa, pino, relógio). No alto contraste os dois viram a cor do texto ao lado (`currentColor`).
2. **Poste estático.**
3. **Ícone pelo nome do serviço, no front** (`IconeDeServico.tsx`), sem campo novo na API. Regras, na ordem, comparando sem acento e em minúsculas: `acabamento|sobrancelha|pezinho` → máquina · `barba` → barba · `classico|social` → pente · `degrade|fade|navalh` → navalha · `descolor|platin|quimica` → frasco · qualquer outro → tesoura.
4. **3 PRs:** 23A, 23B e 23C (seção 6).
5. **Poste e cadeira só a partir do tablet** (48rem).
6. **Textura só em faixas** (listras do poste), nunca atrás de texto.

**Acréscimo das 9h22:** em “Onde estamos” a foto da fachada é trocada por uma **ilustração SVG da própria barbearia** (23B), e entram **ilustrações dos estilos de corte e barba** (23C). Sem foto de cliente.

### Contraste dos tons novos (WCAG 2.2, 1.4.11: 3:1 para gráfico)

| Tom | preto #0a0a0a | superfície escura #141414 | branco #ffffff | superfície clara #e6e6e6 |
|---|---|---|---|---|
| `vermelho-poste` #d13a3a | 4,13:1 | 3,84:1 | 4,80:1 | 3,84:1 |
| `azul-poste` #3f74c9 | 4,29:1 | 3,99:1 | 4,61:1 | 3,70:1 |

O cartão de serviço marcado tem fundo branco (tema escuro) ou preto (tema claro): os dois tons continuam acima de 3:1. Nenhum texto usa esses tons.

## 3. O que entra em cada parte

| Parte | Onde | Desenho | Tamanho |
|---|---|---|---|
| **23A** | Home, “O que fazemos” | um ícone por serviço, à esquerda do nome, em `desenho-destaque` | 2rem (32 px) |
| **23A** | /agendar, passo 1 | o mesmo ícone, na ponta direita de cada cartão de serviço | 2rem |
| **23A** | /agendar, sobretítulo | tesoura antes de “Agenda · Eduardo Candido” | 1,1em |
| **23A** | Home, “Como marcar” | agenda com visto, bilhete e conversa, um por cartão, em `desenho-agenda` | 2rem |
| **23A** | Home, “Onde estamos” | pino ao lado do endereço e relógio ao lado de “Horário de funcionamento” | 2rem |
| 23B | Home, “Quem somos” (≥ 48rem) | poste de barbeiro em destaque (faixas vermelha, branca e azul) e cadeira | poste 4,5rem (em destaque); cadeira 9rem |
| 23B | Home, entre seções e antes do rodapé | divisor com tesoura, kit de bancada e faixa de listras do poste | divisor até 15rem; kit até 21,75rem; faixa 8 px; cantos de moldura fora da foto do herói |
| 23B | Home, “Onde estamos” | **ilustração da fachada** (porta de vidro, logo de 1997, 313, parede e calçada), no lugar da foto, ocupando a caixa | a coluna inteira de “Onde estamos”, em 4:3 (no computador, a coluna larga) |
| 23C | /agendar e Meus agendamentos | dia cheio (relógio), dia fechado (cadeira vazia), sem agendamentos (agenda aberta) | 7,5rem |
| 23C | Confirmação | selo “horário garantido” acima do título e calendário com o horário marcado no resumo | selo 7rem; calendário 7,5rem |
| 23C | Home, “O que fazemos” | “Estilos da casa”: seis cabeças estilizadas de frente, sem rosto (social, degradê, navalhado, moderno, barba completa, platinado), com o nome escrito embaixo | 5rem cada; 3 colunas no celular e 6 a partir de 48rem |

## 4. Critérios de aceite

### 23A (este PR)

| # | Onde | Critério | Teste |
|---|---|---|---|
| A1 | Home e /agendar | Cada serviço tem 1 desenho, escolhido pelo nome (mapa da seção 2, item 3); um serviço desconhecido fica com a tesoura. No /agendar o sobretítulo ganha a tesoura. | `ilustracoes-23a.test.tsx` |
| A2 | Todos os desenhos | Decorativos: `aria-hidden="true"`, `focusable="false"`, sem `title`, `desc`, `role` ou `alt`. Os nomes acessíveis dos rádios, links e títulos não mudam. | `ilustracoes-23a.test.tsx` · `ilustracoes-23a.spec.ts` |
| A3 | Peso | Cada desenho tem até 3 KB; todos os `<svg>` da home, juntos e com gzip, cabem em 1,5 KB (1.536 bytes). | `ilustracoes-23a.test.tsx` · `ilustracoes-23a.spec.ts` |
| A4 | Tokens | A cor dos desenhos vem só de `var(--desenho-destaque)` e `var(--desenho-agenda)`; os primitivos `vermelho-poste` e `azul-poste` estão em `design/tokens.json` com a D232 no uso; nenhum hex solto no CSS; no alto contraste os dois viram `currentColor`. | `ilustracoes-23a.test.tsx` |
| A5 | Contraste | Os dois tons passam de 3:1 contra o fundo e a superfície dos dois temas e contra o cartão marcado; na página real, todo desenho da home e do /agendar passa de 3:1 contra o fundo atrás dele, nos temas escuro, claro e alto contraste. | `ilustracoes-23a.test.tsx` · `ilustracoes-23a.spec.ts` |
| A6 | /agendar, cartão marcado | O desenho do serviço marcado continua visível, a 3:1 ou mais contra o fundo invertido do cartão, nos três temas. | `ilustracoes-23a.spec.ts` |
| A7 | Home e /agendar, 360 e 1280 | Sem rolagem horizontal; cada desenho tem 32 × 32 px fixos (sem CLS), não recebe clique e não cobre nenhum texto do seu bloco. | `ilustracoes-23a.spec.ts` |
| A8 | Home e /agendar, 360 e 1280 | Axe WCAG 2.2 AA (`wcag22aa`) com 0 violações. | `ilustracoes-23a.spec.ts` |
| A9 | Home a 360 | O LCP continua sendo o título do herói (`h1`), e nenhum desenho fica acima dele. Medição real no navegador do E2E (`PerformanceObserver` de `largest-contentful-paint`), não pelo Lighthouse. | `ilustracoes-23a.spec.ts` |
| A10 | Código | Sem atributo `style`, sem animação ou transição nos desenhos, sem `<img>`, `<image>` ou `next/image` nos componentes desta parte. | `ilustracoes-23a.test.tsx` |

### 23B (implementada)

| # | Onde | Critério | Teste |
|---|---|---|---|
| A11 | Quem somos | Poste (faixas em `vermelho-poste`, branco e `azul-poste`, estático) e cadeira aparecem só a partir de 48rem; no celular não existem na tela. | `ilustracoes-23b.test.tsx` · `ilustracoes-23b.spec.ts` |
| A12 | Onde estamos | A foto da fachada dá lugar à ilustração SVG da barbearia (porta de vidro, logo de 1997, 313, parede e calçada), sem canos e sem pessoas, com `role="img"` e o alt descritivo da Fatia 21 adaptado; ocupa a caixa sem faixa vazia. | `ilustracoes-23b.test.tsx` · `ilustracoes-23b.spec.ts` |
| A13 | Peso | Cada desenho até 3 KB (a fachada até 6 KB); todos os `<svg>` da home, com gzip, cabem em 6 KB; nenhuma requisição de imagem nova. | `ilustracoes-23b.test.tsx` · `ilustracoes-23b.spec.ts` |
| A14 | Contraste e tokens | Faixas e destaques passam de 3:1 nos três temas; só tokens. No alto contraste do sistema (`@media (forced-colors: active)`), todos os desenhos usam `currentColor`. | `ilustracoes-23b.test.tsx` · `ilustracoes-23b.spec.ts` |
| A15 | Layout | Divisor, kit, faixa e cantos não cobrem texto; sem rolagem horizontal a 360 e 1280; textura só em faixa. | `ilustracoes-23b.test.tsx` · `ilustracoes-23b.spec.ts` |
| A16 | Desempenho | LCP a 360 continua o título e CLS 0, medidos no navegador do E2E (`PerformanceObserver` de `largest-contentful-paint` e `layout-shift`), não pelo Lighthouse; desenhos abaixo da dobra em seção com `content-visibility: auto` e tamanho reservado. No `/agendar` a 1280, a lista de serviços reserva a altura de 2 linhas de cartões e não empurra mais o “Dia” (CLS 0,023 medido na QA do PR #201, anterior a esta fatia; agora abaixo de 0,01). | `ilustracoes-23b.test.tsx` · `ilustracoes-23b.spec.ts` |
| A17 | Acessibilidade | Axe `wcag22aa` 0 na home a 360 e 1280. | `ilustracoes-23b.spec.ts` |
| A18 | Sem fotos de clientes | A home não carrega nenhuma foto além das já aprovadas (a fachada do herói e as fotos do Eduardo sozinho: retrato e trajetória); nenhuma imagem nova entra em `docs/assets` (de onde o build copia `frontend/public/assets`). | `ilustracoes-23b.test.tsx` |

### 23C (implementada)

| # | Onde | Critério | Teste |
|---|---|---|---|
| A19 | /agendar | Dia cheio e dia fechado ganham relógio e cadeira vazia antes do texto; o texto e os botões ficam exatamente como hoje. | `ilustracoes-23c.test.tsx` · `ilustracoes-23c.spec.ts` |
| A20 | Meus agendamentos | Sem agendamentos: agenda aberta antes do texto, que não muda. | `ilustracoes-23c.test.tsx` · `ilustracoes-23c.spec.ts` |
| A21 | Confirmação | Selo “horário garantido” acima do título, decorativo; o calendário com o horário marcado enfeita o resumo, e o texto do resumo não muda. | `ilustracoes-23c.test.tsx` · `ilustracoes-23c.spec.ts` |
| A22 | Serviços e galeria | Estilos de corte e barba ilustrados (cabeça estilizada de frente, sem rosto identificável, sem pessoa real: sem olhos, nariz nem boca no desenho), com o nome escrito. Ficam em “O que fazemos”; a galeria de fotos (`GALERIA`) hoje está vazia e fora da home, então não recebe desenho. | `ilustracoes-23c.test.tsx` · `ilustracoes-23c.spec.ts` |
| A23 | Peso | Cada desenho até 3 KB; nada de imagem raster nova. Os `<svg>` da home, com gzip, continuam em até 6 KB (A13). | `ilustracoes-23c.test.tsx` · `ilustracoes-23b.spec.ts` |
| A24 | Sem fotos de clientes | Nenhuma foto de cliente em tela nenhuma; a galeria só mostra desenhos ou fotos já aprovadas sem pessoas. | `ilustracoes-23c.test.tsx` · `ilustracoes-23c.spec.ts` |
| A25 | Contraste, acessibilidade e leveza | 3:1 nos três temas; no alto contraste do sistema (`forced-colors: active`) tudo usa `currentColor`; axe `wcag22aa` 0 em /agendar, Meus agendamentos, confirmação e na home; o LCP a 360 continua o título; componentes novos sem `useEffect`, timer nem observador (nada sobrevive ao unmount). | `ilustracoes-23c.test.tsx` · `ilustracoes-23c.spec.ts` |

## 5. Acessibilidade e desempenho
- Desenho é decoração: o sentido está sempre no texto ao lado. A ilustração da fachada (23B) é a exceção: substitui uma foto e leva alt descritivo.
- SVG desenhado no código (componente `Icone`), sem requisição, sem `<img>`; herda a cor por `currentColor`, então funciona nos temas e no cartão marcado.
- Tamanho fixo por token (`--medida-icone-desenho`, 2rem): sem CLS. Nada no topo da home: o LCP a 360 continua o título (medido no E2E com `PerformanceObserver`, não pelo Lighthouse).
- Alto contraste do sistema (Windows, `forced-colors: active`): os tokens `--desenho-destaque` e `--desenho-agenda` viram `currentColor`, e as faixas, traços e letras da fachada também; nenhum desenho fica com cor própria.
- Sem movimento; o botão “Sem animação” e o `prefers-reduced-motion` continuam valendo para o resto do site.
- Medido na 23A (build de produção local): os `<svg>` da home somam 4.442 bytes, **839 bytes com gzip**.

## 6. Testes e CI
- 23A: Vitest `frontend/src/telas/ilustracoes-23a.test.tsx`; E2E `frontend/e2e/ilustracoes-23a.spec.ts` (360 e 1280, três temas, axe).
- 23C: Vitest `frontend/src/telas/ilustracoes-23c.test.tsx`; E2E `frontend/e2e/ilustracoes-23c.spec.ts` (360 e 1280, três temas, forced-colors, axe). O dia cheio e a reserva da confirmação são simulados no navegador (`page.route`), porque a API real não oferece um dia cheio nem uma reserva pronta sem fluxo longo.
- CI: `sh scripts/conferir-spec.sh 23 --exigir` (23A, 23B e 23C, sem `--ate`).
- Com a fachada desenhada, os critérios da foto da rua em “Onde estamos” (Fatia 22, A2 e A4) passam a valer pelo A12 desta fatia; o arquivo `fachada-rua-313.webp` continua no repositório e conferido.
- Ordem: a 23A já está na `develop` (PR #201); a 23B sai da `develop` (usa o `Icone`, os tokens e o CSS da 23A); a 23C sai da `develop` depois.
