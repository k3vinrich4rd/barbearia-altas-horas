# Fatia 20 · Correções de UX e front do beta (revisão T2, 04/12/2026)

| | |
|---|---|
| **Status** | rascunho · aprovada pelo Kevin em 04/12/2026 (revisão T2 do beta no ar) |
| **Base** | `develop` |
| **PRs** | docs: `docs/fatia-20-correcoes-ux-do-beta` · front: `fix/ux-correcoes-do-beta-fatia-20` |
| **Não cobre** | fotos novas da fachada (spec à parte); gateway de pagamento; conta de demonstração no ar; apresentação do beta (QR, balcão, redes); remarcar e cancelar; etapa de pagamento e confirmação após Reservar |

## 1. Objetivo · Usuários · Fora do escopo
- **Objetivo:** fechar as falhas de UX e front encontradas na revisão T2 do beta no ar (04/12/2026, celular 390×844, visitante e cliente com conta de teste), para o fluxo de criar conta, entrar, marcar e ver os próprios dados não deixar a pessoa no escuro, com dado pela metade ou com texto escondido atrás de uma barra.
- **Usuários:** cliente no celular (principal), visitante sem cadastro, quem chega pelo `/entrar`.
- **Fora do escopo:** fotos novas (herói e “Como chegar”); gateway de pagamento e conta de pagamento; guia de visitante do beta e conta de demonstração; qualquer texto da política de privacidade que dependa de revisão jurídica; edição do WhatsApp em “Meus dados” (depende de contrato e da API; ver D227); mudar o contrato `GET /me`.

## 2. Origem
Revisão T2 de fluxo e apresentação do beta, 04/12/2026 (America/Sao_Paulo), no site público. Cada critério abaixo aponta a linha da tabela “Melhorias por impacto” (tela · problema). As linhas de fotos novas, de conta de demonstração e de anúncio do beta não viram critério desta fatia.

## 3. Referências
| Fonte | O que copiar |
|---|---|
| [GOV.UK Design System — Botões](https://design-system.service.gov.uk/components/button/) | Enquanto envia, o botão muda o rótulo, não aceita segundo clique e o foco não some. |
| [WCAG 2.2 · 4.1.3 Status Messages](https://www.w3.org/WAI/WCAG22/quickref/#status-messages) | “Criando conta…” e “Entrando…” são anunciados (`aria-busy` e região viva). |
| [WCAG 2.2 · 2.4.11 Focus Not Obscured (Minimum)](https://www.w3.org/WAI/WCAG22/quickref/#focus-not-obscured-minimum) | Barra fixa não cobre o alvo nem o texto; `scroll-padding` e espaço inferior iguais à altura da barra. |
| [WCAG 2.2 · 3.3.7 Redundant Entry](https://www.w3.org/WAI/WCAG22/quickref/#redundant-entry) | Com sessão, nome e e-mail já conhecidos aparecem em `/agendar/dados`, sem pedir de novo. |
| [Heurística 1 da NN/g (visibilidade do estado)](https://www.nngroup.com/articles/ten-usability-heuristics/) | Espera longa sem rótulo novo confunde; a lista de preços não pode sumir atrás de “a agenda está acordando”. |
| [GOV.UK — datas](https://design-system.service.gov.uk/patterns/dates/) | No Brasil a data é **dd/mm/aaaa**. O seletor nativo segue o idioma do navegador; a tela mostra a data escolhida em pt-BR, para ninguém ler 05/12 como 12 de maio. |

Nada do contrato da API muda nesta fatia. O BFF `/api/sessao` passa a devolver o **e-mail** que `GET /me` já traz (o JavaScript continua sem ler o cookie HttpOnly). O WhatsApp da conta não entra no perfil (`GET /me` hoje não tem o campo; só a exportação LGPD `GET /me/dados` tem, e essa rota não serve para montar a tela).

## 4. Decisões (D226, D227 e D228)
1. **Envio de Cadastro e Entrar (D226).** Ao enviar, o botão mostra “Criando conta…” ou “Entrando…”, fica `aria-busy="true"`, uma região viva anuncia o mesmo texto, o controle permanece focado e um segundo envio é ignorado. Se o `disabled` nativo tirar o foco, o front devolve o foco ao botão (ou usa `aria-disabled` com o envio bloqueado no código). Abaixo, o mesmo aviso de que a API do beta pode levar um instante, no tom já usado na home.
2. **`/agendar/dados` com sessão (D226).** A tela passa a se chamar “Confirmar horário”, alinhada ao indicador “1 · Horário” (as três etapas Horário, Pagamento e Confirmação não mudam). Mostra nome e e-mail da sessão, com um recado curto de que a reserva fica nesse nome. Os dados vêm de `/api/sessao` (BFF, `cache: "no-store"`). Sem sessão, o formulário do visitante continua como está.
3. **Barras fixas (D226).** Em `/agendar` (e no modo WhatsApp), em `/agendar/dados`, na home (“Onde estamos”) e em “Meus dados”, o conteúdo de baixo — horários da tarde, faixa de expediente, último serviço, foto da porta, texto de consentimento — fica acima da barra, com espaço inferior e `scroll-padding` iguais à altura visível da barra (incluindo a área segura do aparelho). Nas telas de tarefa a barra “Agendar horário” continua fora (Fatia 16, A15); o resumo fixo dessas telas também reserva o espaço.
4. **“Outro dia” em pt-BR (D226).** O valor do campo continua em ISO (`yyyy-mm-dd`) para `min`/`max`. A tela mostra a data escolhida em **dd/mm/aaaa** (e por extenso, se couber), com `lang="pt-BR"` no controle. O teste não depende do desenho interno do seletor nativo do Chrome.
5. **“O que fazemos” na primeira carga (D226).** Não se inventa preço estático. Se houver lista válida da última visita (armazenamento da sessão, com try/catch), ela aparece na hora, com um estado “confirmando os preços”. Sem cache, entra o esqueleto da lista (não só o aviso “a agenda estava descansando…”). A disponibilidade e a confirmação dos preços vêm da API depois.
6. **Esqueleto do cadastro e do entrar (D226).** O `Suspense` de `/cadastro` e `/entrar` (hoje só o texto “Só um instante, já estamos trazendo.”, por causa do `useSearchParams`) passa a mostrar o esqueleto do formulário, com o mesmo layout, para a tela não pular.
7. **Acessibilidade no celular (D226).** O recurso permanece no mesmo lugar em todas as telas (WCAG 3.2.6). No celular, o controle fica compacto (ícone ou rótulo curto + painel, alvo ≥ 44 px), para ocupar menos que uma linha inteira acima da marca.
8. **Links `wa.me` (D226).** O número visível em “Onde estamos” e o “fale com o Eduardo no WhatsApp” de `/entrar` usam o mesmo destino já usado na home, com `?text=` codificado e a mensagem curta em pt-BR de `TEXTOS.whatsappDiretoMensagem` (a da home). Com horário escolhido, o modo WhatsApp de `/agendar` continua com a mensagem do pedido. Nenhum número novo é escrito no código.
9. **WhatsApp em “Meus dados” (D227, DEPENDENTE).** A exibição entra quando o `GET /me` (ou equivalente de leitura do perfil, não a exportação LGPD) devolver o número. A edição depende de contrato e da API. Esta fatia **não** implementa a edição e **não** dispara `GET /me/dados` só para montar a tela.
10. **Política de privacidade (D228, DEPENDENTE).** Alinhar o aviso de beta (“antes de a agenda receber pagamentos reais”) com o estado atual do site só depois da revisão jurídica. Esta fatia não muda o texto.

## 5. Fluxo (o que muda para a pessoa)
```mermaid
flowchart TD
  C[Cadastro ou Entrar] -->|envia| E[Botão: Criando conta… ou Entrando…]
  E -->|ok| S[Sessão pelo BFF]
  S --> A["/agendar/dados: Confirmar horário com nome e e-mail"]
  A --> P[Pagamento]
  H[Home] --> L["O que fazemos: lista ou esqueleto na hora"]
  H --> O["Onde estamos: número com mensagem pronta"]
  M[Meus dados] --> W["WhatsApp: só quando o perfil da API trouxer"]
```

## 6. Critérios de aceite (Dado/Quando/Então)
A coluna “Tela · T2” cita a linha da revisão. A coluna “Teste” fica por último, para o `conferir-spec.sh`. Critérios A16 e A17 são **DEPENDENTES**: o teste documenta o estado atual e trava regressão; a implementação completa fica para depois do contrato, da API ou da revisão jurídica.

| # | Tela · T2 | Problema | Proposta | Dado | Quando | Então | Teste |
|---|---|---|---|---|---|---|---|
| A1 | Cadastro e Entrar (médio) | Depois de tocar em “Criar conta” ou “Entrar”, o botão só desabilita e o rótulo não muda | Trocar o rótulo, anunciar a espera e bloquear o segundo envio, sem perder o foco | o formulário de `/cadastro` preenchido | a pessoa envia e a API ainda não respondeu | o botão visível e o nome acessível são “Criando conta…”, com `aria-busy="true"`, uma região viva anuncia o mesmo texto, o foco permanece no controle e um segundo envio não dispara outro pedido | `cadastro-entrar-envio.test.tsx` |
| A2 | Cadastro e Entrar (médio) | O mesmo no Entrar | O mesmo, com “Entrando…” | o formulário de `/entrar` preenchido | a pessoa envia e a API ainda não respondeu | vale o mesmo de A1, com o texto “Entrando…” | `cadastro-entrar-envio.test.tsx` |
| A3 | Agendar · dados logado (médio) | A tela “Seus dados”, com sessão, não mostra nome nem e-mail (fica um vazio grande) | Mostrar nome e e-mail da sessão pelo BFF, sem ler o cookie HttpOnly | uma sessão de cliente cuja `/api/sessao` devolve nome e e-mail | abre `/agendar/dados` com serviço e horário | a tela mostra esse nome e esse e-mail e o recado de que a reserva fica nesse nome; o pedido a `/api/sessao` vai com `cache: "no-store"` e `credentials: "same-origin"` | `agendar-dados-sessao.test.tsx` |
| A4 | Agendar · dados logado (médio) | O indicador continua em “1 · Horário” enquanto o título fala “Seus dados” | Retitular “Confirmar horário”, alinhado às três etapas já existentes | a mesma tela de A3 | lê o título e o indicador | o h1 é “Confirmar horário”; o indicador tem “1 · Horário” como etapa atual; não nasce uma quarta etapa | `agendar-dados-sessao.test.tsx` |
| A5 | Agendar e modo WhatsApp (alto) | A barra “Continuar” / “Pedir este horário no WhatsApp” cobre a faixa do expediente e os horários da tarde; na lista, os últimos serviços também ficam atrás da barra | Reservar espaço inferior e `scroll-padding` iguais à altura da barra | `/agendar` a 360 px, com a lista de serviços e com horários à tarde | a página termina de pintar | o último serviço, a faixa de expediente e o último horário da tarde ficam acima da barra, tocáveis; o `scroll-padding-bottom` do documento é no mínimo a altura visível da barra | `correcoes-beta.spec.ts` |
| A6 | Agendar · dados (médio, barra) | A barra fixa do resumo cobre o texto do WhatsApp | O mesmo ajuste de espaço | `/agendar/dados` a 360 px, com sessão | a página termina de pintar | o texto “outra pessoa pode marcar pelo site” (aviso do WhatsApp) fica acima da barra do resumo | `correcoes-beta.spec.ts` |
| A7 | Onde estamos (alto) | A barra “Agendar horário” cobre a base da foto da porta | O mesmo ajuste de espaço | a home a 360 px, com a barra visível sobre “Onde estamos” | rola até a seção | a base da foto da porta fica acima da barra | `correcoes-beta.spec.ts` |
| A8 | Meus dados (médio, barra) | A barra “Agendar horário” cobre o texto do consentimento de ofertas | O mesmo ajuste de espaço | `/minha-conta` a 360 px, com sessão e a barra visível | a página termina de pintar | o texto do consentimento de ofertas fica acima da barra | `correcoes-beta.spec.ts` |
| A9 | Telas de tarefa (alto, complemento) | Conferir se o espaço da barra vale no caminho de tarefa | A barra “Agendar horário” continua fora dessas telas; o resumo fixo reserva espaço | `/agendar`, `/agendar/dados`, `/entrar` e `/cadastro` a 360 px | carrega | não há a barra “Agendar horário”; em `/agendar` e `/agendar/dados` o espaço do resumo fixo existe | `correcoes-beta.spec.ts` |
| A10 | Agendar · “Outro dia” (alto) | Com o dia 05/12 selecionado, o campo mostrou 12/05/2026 (mm/dd/aaaa) | Mostrar a data escolhida em dd/mm/aaaa e pt-BR | `/agendar` com o dia 05/12/2026 escolhido em “Outro dia” | lê a tela | aparece “05/12/2026” (e não “12/05/2026” como data escolhida); o controle tem `lang="pt-BR"`; o valor enviado segue ISO | `agendar-data-ptbr.test.tsx` · `correcoes-beta.spec.ts` |
| A11 | Home · O que fazemos (alto) | Na primeira carga apareceu só o aviso de que a agenda estava acordando, sem a lista de preços | Esqueleto ou cache da última lista; buscar a confirmação depois | a home, na primeira visita (sem cache) e com a API ainda acordando | pinta “O que fazemos” | não fica só o aviso vazio: há esqueleto da lista (ou a lista em cache, se houver); com cache, um estado anuncia que os preços estão sendo confirmados | `servicos-primeira-carga.test.tsx` |
| A12 | Cadastro (médio, primeira ida) | A tela ficou em “Só um instante, já estamos trazendo.” e o formulário demorou ~2 s | Esqueleto do formulário no `Suspense` | `/cadastro` (e `/entrar`) no fallback do `Suspense` | o fallback está visível | há o esqueleto do formulário (campos reservados), não só o texto de espera; o layout não perde a altura do formulário | `cadastro-entrar-envio.test.tsx` |
| A13 | Cabeçalho no celular (baixo) | “Acessibilidade +” ocupa uma linha inteira acima da marca e empurra o herói | Compactar o controle (ícone ou rótulo curto + painel), alvo ≥ 44 px, no mesmo lugar em todas as telas | a home a 360 px | mede o controle de Acessibilidade | o alvo tem pelo menos 44 px; a faixa do recurso é mais baixa do que a da `develop` (fica registrada no teste); o painel continua no mesmo lugar em `/agendar` e `/entrar` | `correcoes-beta.spec.ts` |
| A14 | WhatsApp · número da home e `/entrar` (médio) | Esses dois links abrem o número certo, mas sem texto pré-preenchido | Unificar com a mensagem curta já usada no “Abrir o WhatsApp” da home | a home e `/entrar`, com o número público da API | lê os `href` `wa.me` | o número visível em “Onde estamos” e o “fale com o Eduardo no WhatsApp” têm `?text=` com a mensagem de `TEXTOS.whatsappDiretoMensagem`, URL-codificada; o destino é o mesmo número; o JavaScript não lê cookie | `whatsapp-mensagem-pronta.test.tsx` · `correcoes-beta.spec.ts` |
| A15 | Telas desta fatia, 360 e 1280 | — | axe wcag22aa 0, alvos ≥ 44 px, `prefers-reduced-motion`, sem `style=` novo | home, `/cadastro`, `/entrar`, `/agendar` e `/agendar/dados` (com sessão nesta última), a 360 e a 1280 px | Playwright + axe `wcag22aa` | 0 violações; alvos dos controles novos ≥ 44 px; com movimento reduzido, as transições das barras ficam em 0 s; nenhum `style=` novo nesta fatia | `correcoes-beta.spec.ts` |
| A16 | Meus dados (médio) · **DEPENDENTE** | O WhatsApp, obrigatório no cadastro, não aparece e não pode ser alterado | Exibir quando o perfil de leitura da API trouxer o dado; a edição espera contrato e API | `GET /me` como está no contrato vigente e a tela “Meus dados” | lê o contrato e a tela | o schema de `Perfil` não tem `whatsapp`; a tela não mostra o número e não tem campo de edição; o teste deixa isso explícito até o contrato e a API entregarem o campo (D227) | `meus-dados-whatsapp.test.tsx` |
| A17 | Política de privacidade (médio) · **DEPENDENTE** | O texto ainda fala em revisão jurídica “antes de a agenda receber pagamentos reais”, mas o site já fala em pagar na hora | Alinhar o texto só depois da revisão jurídica | `/privacidade` | lê o aviso de beta | o aviso atual da Fatia 19 permanece; esta fatia não o altera (D228) | `acabamento-privacidade.test.tsx` |

## 7. Acessibilidade, dados e desempenho
- Envio: 4.1.3 (status), foco visível, sem armadilha; o botão ocupado não some da ordem de tabulação.
- Barras: 2.4.11; alvos ≥ 44 px; `prefers-reduced-motion` zera a transição das barras.
- Data: conteúdo em pt-BR, independente do idioma da interface do navegador.
- LGPD: nome e e-mail da sessão já são do titular; o BFF não devolve token; WhatsApp da conta não é buscado na exportação LGPD só para decorar a tela.
- Desempenho: esqueleto e cache evitam o vazio da primeira carga; nada de estilo inline novo; Lighthouse da home e de `/agendar` sem piora em relação à `develop`.

## 8. Testes e CI
- Vitest nos arquivos da coluna “Teste”.
- E2E (`correcoes-beta.spec.ts`) a **360 e 1280** px, com clique real onde o critério pede (A5 a A10, A13 a A15).
- CI: `sh scripts/conferir-spec.sh 20 --exigir` no workflow do front.

## 9. Riscos e perguntas abertas
- O seletor nativo `type="date"` pode continuar desenhando mm/dd em Chrome com interface em inglês; por isso A10 exige a data **visível na página** em dd/mm/aaaa, não o pixels do widget.
- Sem cache e com a API fria, A11 mostra esqueleto, não preços inventados.
- A16 e A17 ficam abertos até o contrato/API (WhatsApp no perfil) e a revisão jurídica (política).
