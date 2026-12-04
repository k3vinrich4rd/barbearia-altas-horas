# Fatia 20 · Correções de UX e front do beta (revisão T2, 04/12/2026)

| | |
|---|---|
| **Status** | rascunho · aprovada pelo Kevin em 04/12/2026 (revisão T2 do beta no ar) |
| **Base** | `develop` |
| **PRs** | docs: `docs/fatia-20-correcoes-ux-do-beta` · front: `fix/ux-correcoes-do-beta-fatia-20` · contrato do WhatsApp no perfil: #184 (D226, OpenAPI 1.14.0) · implementação de A16 e A17: PR de backend e front da D226, depois do #184 |
| **Não cobre** | fotos novas da fachada (spec à parte); gateway de pagamento; conta de demonstração no ar; apresentação do beta (QR, balcão, redes); remarcar e cancelar; etapa de pagamento e confirmação após Reservar; o código de exibir e editar o WhatsApp em “Meus dados” (A16 e A17 ficam no PR de implementação da D226) |

## 1. Objetivo · Usuários · Fora do escopo
- **Objetivo:** fechar as falhas de UX e front encontradas na revisão T2 do beta no ar (04/12/2026, celular 390×844, visitante e cliente com conta de teste), para o fluxo de criar conta, entrar, marcar e ver os próprios dados não deixar a pessoa no escuro, com dado pela metade ou com texto escondido atrás de uma barra.
- **Usuários:** cliente no celular (principal), visitante sem cadastro, quem chega pelo `/entrar` ou pelo `/agendar?via=whatsapp`.
- **Fora do escopo desta fatia de front:** fotos novas (herói e “Como chegar”); gateway de pagamento e conta de pagamento; guia de visitante do beta e conta de demonstração; o texto da política 1.3 e o backend da política (ficam em outro PR); implementar a exibição e a edição do WhatsApp em “Meus dados” (contrato 1.14.0 na D226 / #184; o código é o PR de backend e front da D226). O JavaScript continua sem ler o cookie HttpOnly.

## 2. Origem
Revisão T2 de fluxo e apresentação do beta, 04/12/2026 (America/Sao_Paulo), no site público. Cada critério abaixo aponta a linha da tabela “Melhorias por impacto” (tela · problema), salvo A18, pedido do Kevin no mesmo dia: a mensagem pronta do `/agendar?via=whatsapp` também leva o nome da pessoa. As linhas de fotos novas, de conta de demonstração e de anúncio do beta não viram critério desta fatia.

## 3. Referências
| Fonte | O que copiar |
|---|---|
| [GOV.UK Design System — Botões](https://design-system.service.gov.uk/components/button/) | Enquanto envia, o botão muda o rótulo, não aceita segundo clique e o foco não some. |
| [WCAG 2.2 · 4.1.3 Status Messages](https://www.w3.org/WAI/WCAG22/quickref/#status-messages) | “Criando conta…” e “Entrando…” são anunciados (`aria-busy` e região viva). |
| [WCAG 2.2 · 2.4.11 Focus Not Obscured (Minimum)](https://www.w3.org/WAI/WCAG22/quickref/#focus-not-obscured-minimum) | Barra fixa não cobre o alvo nem o texto; `scroll-padding` e espaço inferior iguais à altura da barra. |
| [WCAG 2.2 · 3.3.7 Redundant Entry](https://www.w3.org/WAI/WCAG22/quickref/#redundant-entry) | Com sessão, nome e e-mail já conhecidos aparecem em `/agendar/dados`, sem pedir de novo. No modo WhatsApp, o nome da sessão entra na mensagem, sem pedir de novo. |
| [Heurística 1 da NN/g (visibilidade do estado)](https://www.nngroup.com/articles/ten-usability-heuristics/) | Espera longa sem rótulo novo confunde; a lista de preços não pode sumir atrás de “a agenda está acordando”. |
| [GOV.UK — datas](https://design-system.service.gov.uk/patterns/dates/) | No Brasil a data é **dd/mm/aaaa**. O seletor nativo segue o idioma do navegador; a tela mostra a data escolhida em pt-BR, para ninguém ler 05/12 como 12 de maio. |
| Contrato 1.14.0 (D226, [PR #184](https://github.com/k3vinrich4rd/barbearia-altas-horas/pull/184)) | `Perfil.whatsapp` no `GET /me` (só dígitos ou `null`) e `PATCH /me` com `{ "whatsapp" }`, sem id na rota. Erros: `400 VALIDACAO_INVALIDA`, `400 CAMPO_DESCONHECIDO`, `401`. Não há código de “número já usado”. |

O BFF `/api/sessao` passa a devolver o **e-mail** que `GET /me` já traz (o JavaScript continua sem ler o cookie HttpOnly). A tela “Meus dados” não busca o WhatsApp em `GET /me/dados` (exportação LGPD).

## 4. Decisões (D226, D227 e D228)
1. **WhatsApp em “Meus dados” (D226, contrato 1.14.0 / #184).** O `GET /me` passa a expor `whatsapp` e entra o `PATCH /me` para atualizar o número. A **implementação** da exibição e da edição (A16 e A17) fica no PR de backend e front da D226, depois do #184. Esta fatia de front **não** altera o WhatsApp em “Meus dados”; em “Meus dados” ela só trata a barra fixa (A8).
2. **Envio de Cadastro e Entrar (D227).** Ao enviar, o botão mostra “Criando conta…” ou “Entrando…”, fica `aria-busy="true"`, uma região viva anuncia o mesmo texto, o controle permanece focado e um segundo envio é ignorado. Se o `disabled` nativo tirar o foco, o front devolve o foco ao botão (ou usa `aria-disabled` com o envio bloqueado no código). Abaixo, o mesmo aviso de que a API do beta pode levar um instante, no tom já usado na home.
3. **`/agendar/dados` com sessão (D227).** A tela passa a se chamar “Confirmar horário”, alinhada ao indicador “1 · Horário” (as três etapas Horário, Pagamento e Confirmação não mudam). Mostra nome e e-mail da sessão, com um recado curto de que a reserva fica nesse nome. Os dados vêm de `/api/sessao` (BFF, `cache: "no-store"`). Sem sessão, o formulário do visitante continua como está.
4. **Barras fixas (D227).** Em `/agendar` (e no modo WhatsApp), em `/agendar/dados`, na home (“Onde estamos”) e em “Meus dados”, o conteúdo de baixo — horários da tarde, faixa de expediente, último serviço, foto da porta, texto de consentimento — fica acima da barra, com espaço inferior e `scroll-padding` iguais à altura visível da barra (incluindo a área segura do aparelho). Nas telas de tarefa a barra “Agendar horário” continua fora (Fatia 16, A15); o resumo fixo dessas telas também reserva o espaço.
5. **Links `wa.me` com mensagem pronta (D227).** O número visível em “Onde estamos” e o “fale com o Eduardo no WhatsApp” de `/entrar` usam o mesmo destino já usado na home, com `?text=` codificado (`encodeURIComponent`) e a mensagem curta em pt-BR de `TEXTOS.whatsappDiretoMensagem` (a da home). No `/agendar?via=whatsapp`, com horário escolhido, a mensagem do pedido **também leva o nome da pessoa**, além do serviço, do dia e do horário que já vinham: com sessão, o nome vem de `/api/sessao` (BFF; o JavaScript não lê o cookie HttpOnly); sem sessão, o campo obrigatório **Seu nome** aparece antes do botão **Pedir este horário no WhatsApp**. O texto vai pré-preenchido no `wa.me`; não há API paga nem envio automático — o clique da pessoa é que abre o WhatsApp. O nome **não é guardado** (nada de `localStorage`, `sessionStorage`, cookie, IndexedDB ou query string persistida), não entra em log nem em analytics e **não vai para nenhuma requisição ao servidor**. O texto de ajuda do campo permanece “O nome só vai na mensagem do WhatsApp. Não guardamos.” Nenhum número novo é escrito no código.
6. **“Outro dia” em pt-BR (D227).** O valor do campo continua em ISO (`yyyy-mm-dd`) para `min`/`max`. A tela mostra a data escolhida em **dd/mm/aaaa** (e por extenso, se couber), com `lang="pt-BR"` no controle. O teste não depende do desenho interno do seletor nativo do Chrome.
7. **“O que fazemos” na primeira carga (D227).** Não se inventa preço estático. Se houver lista válida da última visita (armazenamento da sessão, com try/catch), ela aparece na hora, com um estado “confirmando os preços”. Sem cache, entra o esqueleto da lista (não só o aviso “a agenda estava descansando…”). A disponibilidade e a confirmação dos preços vêm da API depois.
8. **Esqueleto do cadastro e do entrar (D227).** O `Suspense` de `/cadastro` e `/entrar` (hoje só o texto “Só um instante, já estamos trazendo.”, por causa do `useSearchParams`) passa a mostrar o esqueleto do formulário, com o mesmo layout, para a tela não pular.
9. **Acessibilidade no celular (D227).** O recurso permanece no mesmo lugar em todas as telas (WCAG 3.2.6). No celular, o controle fica compacto (ícone ou rótulo curto + painel, alvo ≥ 44 px), para ocupar menos que uma linha inteira acima da marca.
10. **Política de privacidade (D228).** O aviso de beta no site passa a ser exatamente: “Versão beta. Este texto descreve o que o site faz hoje e ainda passa por revisão jurídica.” A política 1.3 e o backend da política não mudam nesta fatia.

### 4.1 Textos exatos (A16 e A17 — WhatsApp em “Meus dados”, D226)

A implementação é do PR de backend e front da D226. Voz da barbearia (E21): as mensagens não usam “sessão”, “inválido” nem “falha”. O contrato 1.14.0 **não** prevê unicidade do WhatsApp no `PATCH /me` (repetir o mesmo número válido é `200`); **não há** mensagem de “número já usado”.

| Peça | Texto exato |
|---|---|
| Rótulo do campo e da definição na lista | `WhatsApp` |
| Sem número (`whatsapp` nulo ou ausente) | `Você ainda não tem um WhatsApp nesta conta.` |
| Botão para abrir a edição, com número | `Alterar WhatsApp` |
| Botão para abrir a edição, sem número | `Informar WhatsApp` |
| Botão de salvar | `Salvar WhatsApp` |
| Estado de salvando (rótulo do botão e região viva) | `Salvando…` |
| Sucesso (`role="status"`) | `WhatsApp atualizado.` |
| Erro de formato (cliente ou `400 VALIDACAO_INVALIDA` em `whatsapp`, “deve ter de 10 a 13 dígitos”) | `O WhatsApp deve ter de 10 a 13 dígitos.` |
| Erro de campo obrigatório (ausente, vazio ou `null`) | `Informe o WhatsApp.` |
| Falha de rede | `A agenda não respondeu desta vez. Toque em Tentar de novo; se continuar, chame a gente no WhatsApp.` |
| Conta expirada ou `401` / `NAO_AUTENTICADO` | `Entre na sua conta para continuar.` (com o link **Entrar**) |
| Máscara (a mesma de `formatarWhatsapp`) | Nacional, 11 dígitos: `(11) 99999-9999`; 10 dígitos: `(11) 9999-9999`. Com DDI 55, 12 ou 13 dígitos: `+55 (11) 9999-9999` ou `+55 (11) 99999-9999`, e é assim que Meus dados mostra o número salvo com 55. Outro DDI (12 ou 13 dígitos, ou um número de fora de 10 ou 11): só `+` e os dígitos, sem máscara (ex.: `+351912345678`). O `PATCH` aceita a máscara; a resposta devolve só dígitos. |
| Controle | `type="tel"`, `inputMode="tel"`, `autoComplete="tel"`. No erro de formato, o foco vai para o campo `#whatsapp`, anunciado com `aria-describedby` e `aria-invalid`. |

### 4.2 Textos exatos (A18 — nome no pedido pelo WhatsApp)

| Peça | Texto exato |
|---|---|
| Rótulo do campo (sem sessão) | `Seu nome` |
| Ajuda | `O nome só vai na mensagem do WhatsApp. Não guardamos.` |
| Botão | `Pedir este horário no WhatsApp` (nome acessível: `Pedir este horário no WhatsApp (abre o WhatsApp)`) |
| Erro: vazio ou só espaços | `Informe seu nome.` |
| Erro: fora de 2 a 60 caracteres (depois do `trim`) | `O nome deve ter de 2 a 60 caracteres.` |
| Erro: caractere que não seja letra (incluindo acentuada), espaço, hífen ou apóstrofo | `Use só letras, espaços, hífen e apóstrofo.` |
| Modelo da mensagem (`TEXTOS.pedidoWhatsappMensagem`, sempre com o nome) | `Olá, {primeiroNome}! Meu nome é {nome}.` / `Vi no site da Altas Horas e quero marcar:` / `• Serviço: {servico} ({preco} · {duracaoMin} min)` / `• Dia: {dia}, {data}, às {hora}` / `Esse horário ainda está livre?` (cinco linhas, unidas por `\n`) |

Validação, depois do `trim`: de 2 a 60 caracteres; só letras Unicode, espaços, hífen (`-`) e apóstrofo (`'` ou `’`). O campo tem `autoComplete="name"`. O erro usa `aria-describedby` e o foco vai para o campo. Sem nome válido, o `href` `wa.me` não é montado. O `?text=` usa `encodeURIComponent` da mensagem inteira.

## 5. Fluxo (o que muda para a pessoa)
```mermaid
flowchart TD
  C[Cadastro ou Entrar] -->|envia| E[Botão: Criando conta… ou Entrando…]
  E -->|ok| S[Sessão pelo BFF]
  S --> A["/agendar/dados: Confirmar horário com nome e e-mail"]
  A --> P[Pagamento]
  H[Home] --> L["O que fazemos: lista ou esqueleto na hora"]
  H --> O["Onde estamos: número com mensagem pronta"]
  W["/agendar?via=whatsapp"] --> N["Mensagem com nome da sessão ou Seu nome"]
  M[Meus dados] --> Q["WhatsApp: exibir e editar no PR da D226"]
```

## 6. Critérios de aceite (Dado/Quando/Então)
A coluna “Tela · T2” cita a linha da revisão (A18 é o pedido do Kevin do mesmo dia). A coluna “Teste” fica por último, para o `conferir-spec.sh`. Os critérios **A16 e A17** são implementados pelo PR de backend e front da **D226** (depois do #184). O critério **A19** é o aviso de beta da D228. O CI confere todos os critérios, sem exceção.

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
| A16 | Meus dados (médio) · **D226** | O WhatsApp, obrigatório no cadastro, não aparece e não pode ser alterado | Exibir o número do `GET /me` e permitir atualizar com `PATCH /me` (contrato 1.14.0) | uma sessão cuja `GET /me` devolve `whatsapp` (dígitos ou `null`), no contrato 1.14.0 | abre “Meus dados” | com número, a definição **WhatsApp** mostra o valor na máscara de `formatarWhatsapp`; sem número (`null` ou ausente), aparece “Você ainda não tem um WhatsApp nesta conta.”; a tela não chama `GET /me/dados`. Implementação: PR de backend e front da D226 | `meus-dados-whatsapp.test.tsx` |
| A17 | Meus dados (médio) · **D226** | Não há como alterar o WhatsApp | Campo com máscara, `inputMode="tel"`, `autoComplete="tel"`, textos da §4.1, foco no erro | a mesma tela, com o formulário de edição aberto | a pessoa salva, ou o formato falha, ou a rede cai, ou a conta expirou | o botão de abrir é “Alterar WhatsApp” (ou “Informar WhatsApp” sem número); o de salvar é “Salvar WhatsApp”; enquanto envia, o rótulo e a região viva são “Salvando…”; o sucesso é “WhatsApp atualizado.”; formato: “O WhatsApp deve ter de 10 a 13 dígitos.”, com `aria-describedby`, `aria-invalid` e foco no campo; obrigatório: “Informe o WhatsApp.”; rede: “A agenda não respondeu desta vez. Toque em Tentar de novo; se continuar, chame a gente no WhatsApp.”; 401: “Entre na sua conta para continuar.”, com o link Entrar. O contrato não tem “número já usado”. Implementação: PR de backend e front da D226 | `meus-dados-whatsapp.test.tsx` |
| A18 | Agendar · modo WhatsApp (item 5, nome na mensagem) | A mensagem pronta já leva serviço, dia e horário, mas o nome da pessoa pode faltar ou ir como campo opcional | Com sessão, usar o nome do BFF; sem sessão, “Seu nome” obrigatório, só no `wa.me` | `/agendar?via=whatsapp` com serviço e horário escolhidos, nos dois estados (logado e deslogado) | lê o `href` e tenta nomes válidos e inválidos | logado: não há o campo “Seu nome”; a mensagem traz “Meu nome é {nome da sessão}.”, vindo de `/api/sessao` (`no-store`, `same-origin`; o JavaScript não lê o cookie). Deslogado: o rótulo é “Seu nome”, `autoComplete="name"`, a ajuda é “O nome só vai na mensagem do WhatsApp. Não guardamos.”; vazio: “Informe seu nome.”; fora de 2 a 60: “O nome deve ter de 2 a 60 caracteres.”; caractere fora da regra: “Use só letras, espaços, hífen e apóstrofo.”; o erro tem `aria-describedby` e o foco no campo; sem nome válido não há `href` `wa.me`. Com nome válido, o `?text=` é `encodeURIComponent` do modelo da §4.2 (acentos, `&`, `#` e emoji no nome ou no texto saem percent-encoded). O nome não é gravado em `localStorage`, `sessionStorage`, cookie, IndexedDB nem query string persistida, não entra em log nem analytics e não vai para nenhuma requisição ao servidor (URL, cabeçalhos ou corpo). Isso vale logado e deslogado. O texto de ajuda continua “O nome só vai na mensagem do WhatsApp. Não guardamos.” Só aparece no `href` do `wa.me`, com `encodeURIComponent`. Não há API paga nem envio automático: o clique é que abre o WhatsApp | `agendar-whatsapp-nome.test.tsx` · `correcoes-beta.spec.ts` |
| A19 | Política de privacidade (médio) | O aviso de beta ainda fala em revisão jurídica “antes de a agenda receber pagamentos reais”, mas o site já fala em pagar na hora | Trocar só o aviso de beta (D228); a política 1.3 e o backend não mudam | `/privacidade` | lê o aviso de beta | o aviso visível é exatamente “Versão beta. Este texto descreve o que o site faz hoje e ainda passa por revisão jurídica.” | `politica-privacidade.test.tsx` |

## 7. Acessibilidade, dados e desempenho
- Envio: 4.1.3 (status), foco visível, sem armadilha; o botão ocupado não some da ordem de tabulação.
- Barras: 2.4.11; alvos ≥ 44 px; `prefers-reduced-motion` zera a transição das barras.
- Data: conteúdo em pt-BR, independente do idioma da interface do navegador.
- LGPD: nome e e-mail da sessão já são do titular; o BFF não devolve token; WhatsApp da conta não é buscado na exportação LGPD só para decorar a tela; o nome no pedido pelo WhatsApp existe só no `href` montado no navegador: não é armazenado, não entra em log nem analytics e não vai para nenhuma requisição ao servidor.
- Desempenho: esqueleto e cache evitam o vazio da primeira carga; nada de estilo inline novo; Lighthouse da home e de `/agendar` sem piora em relação à `develop`.

## 8. Testes e CI
- Vitest nos arquivos da coluna “Teste”.
- E2E (`correcoes-beta.spec.ts`) a **360 e 1280** px, com clique real onde o critério pede (A5 a A10, A13 a A15, A18).
- CI: o `frontend-ci.yml` roda `sh scripts/conferir-spec.sh 20 --exigir`, sem `--exceto`: A1 a A19 têm teste (A16 e A17 vieram com o PR da D226, A19 com `politica-privacidade.test.tsx`).

## 9. Riscos e perguntas abertas
- O seletor nativo `type="date"` pode continuar desenhando mm/dd em Chrome com interface em inglês; por isso A10 exige a data **visível na página** em dd/mm/aaaa, não o pixels do widget.
- Sem cache e com a API fria, A11 mostra esqueleto, não preços inventados.
- A16 e A17 esperam o merge do contrato 1.14.0 (#184) e o PR de implementação da D226.
