# Fatia 19 · Acabamento do beta (auditoria de 01/12/2026)

**Status:** pedido do Kevin em 01/12/2026 ("analise o site de ponta a ponta e aplique as melhorias") · **Base:** `develop` · **PR:** `feat/acabamento-do-beta`

## Objetivo · Usuários · Fora do escopo
- **Objetivo:** fechar o beta sem bug visível, sem texto interno publicado e com o site pronto para ser compartilhado (prévia no WhatsApp) e instalado. Itens P1 e P2 da auditoria de 01/12/2026 (axe zerado em todas as telas; o que segue são acabamentos).
- **Usuários:** cliente no celular (principal), quem recebe o link pelo WhatsApp/LinkedIn, o Eduardo no painel.
- **Fora do escopo (pós-beta, fase da Play Store):** página offline e cache no service worker, `/.well-known/assetlinks.json` (depende da chave da Play), domínio próprio, recuperação de senha por e-mail (precisa de e-mail transacional), lembrete na véspera, Reserve com o Google. Nada muda na API.

## Decisões (D223)
1. **Dois manifestos.** O de `app/manifest.ts` passa a ser do **cliente**: `start_url: "/"`, `description: "Agende seu horário na Barbearia Altas Horas, em Osasco."`. O painel ganha o seu (`/painel/manifest.webmanifest` ou rota equivalente) com `start_url: "/painel"`, `scope: "/painel"` e a descrição atual, declarado no `metadata` do layout do painel. O Web Push do iOS (D177) continua funcionando para quem instala pelo painel.
2. **Ícones de verdade:** gerar a partir de `logo-altas-horas.png` os arquivos 192×192 e 512×512 (`any`) e 512×512 `maskable` com 20% de margem no fundo `#0A0A0A`, cada um otimizado (alvo ≤ 30 KB), mais `favicon`/`icon` e `apple-icon` pelas convenções do App Router. Usar os novos nos dois manifestos.
3. **Prévia ao compartilhar:** `metadata` global com `metadataBase` (URL de produção), `openGraph` e `twitter` (título, descrição, `locale: pt_BR`, imagem 1200×630 com o logo e "Agende seu horário" sobre o preto da marca, gerada como arquivo estático ou `opengraph-image`), `alternates.canonical` por página e `themeColor` no `viewport`. Descrição própria em `/agendar`, `/reserva`, `/entrar`, `/cadastro` e `/privacidade`.
4. **SEO local:** JSON-LD `HairSalon` na home com nome, endereço, telefone/WhatsApp público, horário (ter–sáb 07:00–20:00) e Instagram, usando os MESMOS dados já exibidos em "Onde estamos" (nenhum dado novo). `app/robots.ts` (bloqueia `/painel`, `/meus-agendamentos`, `/minha-conta`, `/agendar/pagamento`, `/agendar/confirmacao`, `/pagamento-simulado`, `/api`) e `app/sitemap.ts` (home, agendar, reserva, privacidade, entrar, cadastro).
5. **Privacidade legível:** as tabelas da política aparecem como tabelas (ou lista) de verdade, não como texto com `|---|`. O aviso de rascunho troca para: "Versão beta. Este texto ainda passa por revisão jurídica antes de a agenda receber pagamentos reais." Sai qualquer código interno (ex.: "H13").
6. **Regra antes de pagar:** em `/agendar/dados`, logo acima do botão Reservar e sempre visível (não só acima de 30 dias): "Pagamento antecipado. Depois de pagar, não há cancelamento nem devolução." (sem repetir quando o aviso "Confira a data" já aparece).
7. **Reservar desabilitado explica o motivo:** com campos obrigatórios vazios, um texto de ajuda ligado ao botão por `aria-describedby`: "Preencha nome, e-mail e WhatsApp para reservar." (e, com data distante sem confirmar, "Marque Confirmo a data para reservar.").
8. **Preferências lembradas:** tema, tamanho de letra, alto contraste e sem animação ficam em `localStorage` (com try/catch) e valem em todas as páginas; sem preferência salva, o tema segue o padrão atual da marca (escuro).
9. **Entrar:** abaixo do formulário, "Esqueceu a senha? Consulte sua reserva pelo número e código, ou fale com o Eduardo no WhatsApp." com os dois links (`/reserva` e o `wa.me` público).
10. **Cadastro coerente:** o texto do consentimento de região só fala do que o formulário pede. Conferir o comportamento atual (Fatia 11): se o CEP aparece só depois de marcar a caixa, o texto deixa isso claro ("ao marcar, aparece o campo CEP"); se não existe campo, ajustar o texto.
11. **Toque e clareza:** "Abrir no mapa" e o rótulo "Confirmo a data" com área de toque ≥ 44 px; tocar num dia fechado mostra "Fechado aos domingos e segundas." (ou o motivo da folga); "Pague no app" vira "Pague pelo site"; datas de outro ano no resumo mostram o ano (ex.: "quarta, 10/03/2027"); `/reserva` ganha a dica "O número e o código estão na confirmação que você recebeu."; a dúvida de pagamento explica o contador e o pedido de mais tempo, sem número fixo (o prazo é configurável no painel; A19 da Fatia 14).

## Critérios de aceite (Dado/Quando/Então)
| # | Dado | Quando | Então | Teste |
|---|---|---|---|---|
| A1 | o manifesto público | lido | `start_url` "/", descrição de cliente, ícones 192 e 512 `any` e 512 `maskable` com arquivos diferentes e tamanhos reais | `acabamento-manifesto.test.ts` |
| A2 | o layout do painel | renderiza | declara o manifesto do painel com `start_url` "/painel" e `scope` "/painel" | `acabamento-manifesto.test.ts` |
| A3 | os arquivos de ícone | lidos do disco | dimensões batem com o declarado e cada um tem ≤ 30 KB | `acabamento-manifesto.test.ts` |
| A4 | o `metadata` global | lido | tem `metadataBase`, `openGraph` (com imagem 1200×630), `twitter`, `themeColor` e `icons` | `acabamento-metadados.test.ts` |
| A5 | /agendar, /reserva, /entrar, /cadastro, /privacidade | `metadata` lido | cada uma tem description própria e canonical | `acabamento-metadados.test.ts` |
| A6 | a home | renderiza | há um `script[type="application/ld+json"]` `HairSalon` com endereço, telefone e horário iguais aos de "Onde estamos" | `acabamento-seo.test.tsx` |
| A7 | robots e sitemap | gerados | robots bloqueia as rotas privadas da decisão 4; sitemap lista as 6 públicas | `acabamento-seo.test.tsx` |
| A8 | /privacidade | renderiza | nenhuma ocorrência de "\|---" nem "H13"; as tabelas viram `table` (ou lista); aparece o aviso de beta da decisão 5 | `acabamento-privacidade.test.tsx` |
| A9 | /agendar/dados, data a 5 dias | abre | a linha "Pagamento antecipado. Depois de pagar, não há cancelamento nem devolução." aparece acima de Reservar | `acabamento-reserva.test.tsx` |
| A10 | /agendar/dados, campos vazios | olha o botão | Reservar desabilitado com `aria-describedby` apontando para "Preencha nome, e-mail e WhatsApp para reservar." | `acabamento-reserva.test.tsx` |
| A11 | resumo com data em outro ano | renderiza | a data inclui o ano | `acabamento-reserva.test.tsx` |
| A12 | tema claro e letra maior escolhidos | navego para outra página (remonta) | as preferências continuam aplicadas; com `localStorage` lançando erro, nada quebra | `acabamento-preferencias.test.tsx` |
| A13 | /entrar | renderiza | mostra a ajuda da decisão 9 com links para /reserva e para o WhatsApp público | `acabamento-textos.test.tsx` |
| A14 | home, /reserva e a dúvida de pagamento | renderizam | "Pague pelo site" (nenhum "Pague no app"), a dica da /reserva e a dúvida de pagamento sem número fixo | `acabamento-textos.test.tsx` |
| A15 | um dia fechado em /agendar | toco nele | aparece a mensagem de fechado (via `role="status"`) | `acabamento-textos.test.tsx` |
| A16 | home e /agendar/dados no celular (375 px) | Playwright + axe | 0 violações; "Abrir no mapa" e "Confirmo a data" com alvo ≥ 44 px; `/manifest.webmanifest` com `start_url` "/" | `acabamento.spec.ts` |

## Docs a atualizar
`docs/guia-testes.md`, `docs/como-foi-construido.md` (linha da Fatia 19), D223 em `docs/planejamento/decisoes.md`, README (o que tem para visitantes, se mudar) e `docs/fluxo-ponta-a-ponta.md` se algum texto citado mudar.
