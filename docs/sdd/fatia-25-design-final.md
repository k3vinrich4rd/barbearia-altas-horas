# Fatia 25 · Site e painel iguais ao design final de 07/12/2026 (25A a 25G)

| | |
|---|---|
| **Status** | fatiamento proposto em 10/12/2026 · **25A** (base visual, só front) em implementação na branch `feature/ux-design-final-25a` · 25B a 25G planejadas |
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

### Contrato 1.15.0 (D235, ADR 0016)
Critérios do contrato que as fatias 25E a 25G usam, numerados a partir de A30 para não colidir com os A11 a A29 da 25B. O teste lê o `docs/contrato/openapi.yaml` e confere cada campo, limite e erro; a implementação tem os próprios testes nas fatias.

| # | Onde | Critério | Teste |
|---|---|---|---|
| A30 | Vários serviços (C02, C03, D01, E04, E13, F04, F07) | `servicoIds` com 1 a 3 `uuid`, sem repetir, em `AgendamentoRequest`, `ReservaManualRequest` e `GET /disponibilidade`; exatamente um entre `servicoId` e `servicoIds` (`oneOf`); `servicoId` `deprecated`. | `contrato-1-15-0.test.ts` |
| A31 | Vários serviços: somas e "soma com outro" (C03, D01, E06, E07, F03) | A resposta da reserva e a disponibilidade trazem `servicos[]`, `duracaoMin` e `precoCentavos` somados; `Servico.somaComOutro` e `ServicoRequest.somaComOutro` existem; lista com serviço que não soma dá `422 SERVICO_NAO_SOMA`. | `contrato-1-15-0.test.ts` |
| A32 | Regra da equipe (C04, D02, E09, F06) | `Disponibilidade.equipeLiberada` e `BarbeiroPublico.dono` existem; a reserva pública com a equipe e o dono livre dá `422 EQUIPE_SO_COM_AGENDA_CHEIA`; a reserva manual do painel não tem esse erro, e a grade do dia diz que a regra não vale nela. | `contrato-1-15-0.test.ts` |
| A33 | Próximo horário do dono (C04, D02) | `Disponibilidade.proximoHorarioDoDono` é data-hora ou nulo; o exemplo do sábado com o dia do dono completo traz `2026-12-22T08:00:00-03:00`. | `contrato-1-15-0.test.ts` |
| A34 | Duração em horas cheias (E07, F03) | `ServicoRequest.duracaoMin` tem `multipleOf: 60`, mínimo 60 e máximo 120; o `PUT /admin/servicos/{id}` herda o `ServicoRequest` pelo `allOf`. | `contrato-1-15-0.test.ts` |
| A35 | WhatsApp opcional na reserva manual (F07) | `ReservaManualRequest.whatsappCliente` é opcional e aceita máscara (até 20 caracteres, `^[0-9()+ .-]+$`). | `contrato-1-15-0.test.ts` |
| A36 | "pago com Pix" e "pago às 21:14" (C11, D08, E03, F02) | `Agendamento.pagamento` é `PagamentoDaReserva {metodo, status, pagoEm}` ou nulo; o `AgendamentoAdmin` herda o `Agendamento`; nenhum campo de CPF. | `contrato-1-15-0.test.ts` |
| A37 | "cliente com conta · 4º atendimento" (E03, F02) | `AgendamentoAdmin.cliente.comConta` é booleano e `cliente.atendimentos` é inteiro a partir de 1 ou nulo. | `contrato-1-15-0.test.ts` |
| A38 | "cancelado em 14/12" (E05, F04) | `CobrancaAdmin.reserva.canceladaEm` é data-hora ou nulo. | `contrato-1-15-0.test.ts` |
| A39 | Convite com nome e WhatsApp (E11) | `ConviteAceiteRequest.nomeExibicao` (2 a 40) e `whatsapp` (máscara aceita) são opcionais; os obrigatórios continuam `codigo` e `email`. | `contrato-1-15-0.test.ts` |

### 25B a 25G
Os critérios de cada fatia entram nesta spec antes do código da fatia (A11 em diante).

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

## 7. Testes e CI
- Vitest `frontend/src/telas/design-final-25a.test.tsx`; E2E `frontend/e2e/design-final-25a.spec.ts` (390 e 1440, três temas, forced-colors claro e escuro, axe, LCP e CLS reais).
- CI: `sh scripts/conferir-spec.sh 25 --exigir --ate 10` (só a 25A); cada fatia seguinte sobe o `--ate`.

## 8. Prints da 25A (design × implementação)
Lado a lado, o design final à esquerda e a 25A à direita, a 1440 e 390 px, em [`fatia-25-prints/`](fatia-25-prints/):
[topo 1440](fatia-25-prints/25a-topo-1440.jpg) · [topo 390](fatia-25-prints/25a-topo-390.jpg) · [Como marcar 1440](fatia-25-prints/25a-como-marcar-1440.jpg) · [Como marcar 390](fatia-25-prints/25a-como-marcar-390.jpg) · [fim e rodapé 1440](fatia-25-prints/25a-rodape-1440.jpg) · [fim e rodapé 390](fatia-25-prints/25a-rodape-390.jpg).
A ordem das seções, os textos, o cabeçalho e o rodapé ainda são os de antes: mudam na 25B.
