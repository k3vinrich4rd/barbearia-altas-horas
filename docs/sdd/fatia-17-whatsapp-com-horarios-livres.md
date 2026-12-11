# Fatia 17 · Home sem numeração e WhatsApp com horários livres

**Status:** pedido do Kevin em 01/12/2026 (conversa com o Claude) · **Base:** `develop` (`459d86b`) · **PR:** `feat/home-sem-numeros-e-whatsapp`

## Objetivo · Usuários · Fora do escopo
- **Objetivo:** (1) tirar a numeração "01 ·", "02 ·", "03 ·" e "04 ·" das seções da home e do menu; (2) no cartão 3 de "Como marcar" (Pelo WhatsApp), "Abrir o WhatsApp" vira botão de verdade; (3) "Ver horários livres" do cartão 3 abre a agenda em **modo WhatsApp**: a pessoa vê os horários livres do Eduardo e, de lá, pede o horário no WhatsApp com uma mensagem pronta e completa (nome, serviço, preço, duração, dia e hora), sem reserva e sem pagar pelo app.
- **Usuários:** cliente que prefere combinar pelo WhatsApp (sobretudo no celular); o Eduardo, que recebe o pedido já com tudo o que precisa para lançar no painel (reserva manual).
- **Fora do escopo:** API e contrato (nada muda no backend); segurar o horário; os cartões 1 (Com conta) e 2 (Sem cadastro), que continuam como estão, com o número "1 ·" e "2 ·" dos jeitos (o Kevin listou os jeitos como 1, 2 e 3); o fluxo de pagamento.

## Decisões
1. Os rótulos das seções ficam sem número: "Quem somos", "O que fazemos", "Como marcar", "Onde estamos". No menu, o `<span class="menu-numero">` sai (o campo `numero` de `SECOES_DA_HOME` sai junto).
2. Cartão 3: dois botões lado a lado (empilham no celular), mesmo componente `LinkBotao`: **"Ver horários livres"** (secundário, `href="/agendar?via=whatsapp"`) e **"Abrir o WhatsApp"** (`<a>` com a classe de botão secundário, ícone `conversa`, `target="_blank"`, `rel="noopener noreferrer"`, `aria-label="Abrir o WhatsApp do Eduardo (abre o WhatsApp)"`). O link "Ou abrir o WhatsApp direto" sai. Sem número público na API, só o botão de horários aparece. Texto do cartão: "Veja os horários livres do Eduardo e peça o seu na conversa. O pagamento é combinado direto com ele."
3. Mensagem do WhatsApp direto (sem horário escolhido): `Olá, Eduardo! Vim pelo site da Altas Horas e quero marcar um horário.` (o primeiro nome vem da API).
4. **Modo WhatsApp** em `/agendar?via=whatsapp` (mesma tela `Agendar`, mesmos filtros de serviço, dia e barbeiro):
   - título "Horários livres do Eduardo" (com um barbeiro só com número: o primeiro nome dele; senão "Horários livres");
   - aviso logo abaixo: "Aqui você só consulta. Escolha o serviço e o horário e mande o pedido pelo WhatsApp. O horário só fica seu quando o Eduardo confirmar, e o pagamento é combinado direto com ele.";
   - o botão "Abrir o WhatsApp" (decisão 3) aparece no topo, sempre;
   - somem o indicador de passos e as notas de pagamento antecipado;
   - ao escolher um horário, **não** vai para `/agendar/dados`: o resumo fixo mostra o campo opcional **"Seu nome (opcional)"** e o botão principal **"Pedir este horário no WhatsApp"**, que abre `wa.me` com a mensagem da decisão 5; um link "Prefere pagar pelo app? Reservar este horário" leva ao fluxo normal (`/agendar/dados` com o mesmo horário).
5. Mensagem pronta do pedido (modo WhatsApp e também a que já existe em `/agendar/dados`), uma linha por informação:
   ```
   Olá, Eduardo! Meu nome é Lúcia.
   Vi no site da Altas Horas e quero marcar:
   • Serviço: Corte de cabelo (R$ 45,00 · 30 min)
   • Dia: sexta, 27/11, às 07:00
   Esse horário ainda está livre?
   ```
   Sem nome, a primeira linha é só "Olá, Eduardo!". O preço usa `precoFormatado` (ou `precoCentavos` formatado em BRL) e a duração `duracaoMin`. Em `/agendar/dados`, o nome vem do campo Nome do formulário, se preenchido.
6. **LGPD:** o nome só entra no texto do link `wa.me`, montado no navegador; não vai para a nossa API, não é guardado nem registrado em log. Nada de e-mail ou telefone na mensagem (o WhatsApp já mostra o número de quem escreve).

## Critérios de aceite (Dado/Quando/Então)
| # | Dado | Quando | Então | Teste |
|---|---|---|---|---|
| A1 | a home | renderiza | nenhuma seção mostra "01 ·", "02 ·", "03 ·" ou "04 ·"; os rótulos "Quem somos", "O que fazemos", "Como marcar" e "Onde estamos" continuam | `home-sem-numeros.test.tsx` · substituído pela Fatia 25 (A11): a home do design final |
| A2 | o menu aberto | renderiza | os itens da home não têm número | `home-sem-numeros.test.tsx` · substituído pela Fatia 25 (A13): a home do design final |
| A3 | a API com o número público do Eduardo | a home renderiza o cartão 3 | aparecem os botões "Ver horários livres" (`/agendar?via=whatsapp`) e "Abrir o WhatsApp" (`wa.me` com a mensagem da decisão 3, nova aba, `rel` seguro) e não aparece mais "Ou abrir o WhatsApp direto" | `como-marcar.test.tsx` · substituído pela Fatia 25 (A15): a home do design final |
| A4 | a API sem número público | a home renderiza o cartão 3 | só "Ver horários livres" aparece | `como-marcar.test.tsx` |
| A5 | os cartões 1 e 2 | a home renderiza | continuam com "1 · Com conta" e "2 · Sem cadastro" e as mesmas ações | `como-marcar.test.tsx` |
| A6 | `/agendar?via=whatsapp` | a tela abre | título "Horários livres do Eduardo", o aviso da decisão 4 e o botão "Abrir o WhatsApp" no topo; sem indicador de passos e sem a nota de pagamento antecipado | `agendar-modo-whatsapp.test.tsx` |
| A7 | modo WhatsApp | a pessoa escolhe serviço e horário | não navega para `/agendar/dados`; aparece "Pedir este horário no WhatsApp" e o campo "Seu nome (opcional)" | `agendar-modo-whatsapp.test.tsx` |
| A8 | modo WhatsApp, nome "Lúcia", Corte de cabelo R$ 45,00 30 min, sexta 27/11 07:00 | clica em "Pedir este horário no WhatsApp" | o `href` é `wa.me/55…?text=` com exatamente a mensagem da decisão 5 | `agendar-modo-whatsapp.test.tsx` |
| A9 | modo WhatsApp sem nome | monta o link | a primeira linha é "Olá, Eduardo!" e o resto igual | `agendar-modo-whatsapp.test.tsx` |
| A10 | modo WhatsApp | a pessoa pede pelo WhatsApp | nenhuma chamada `POST /agendamentos` nem `/agendamentos/guest` é feita | `agendar-modo-whatsapp.test.tsx` |
| A11 | modo WhatsApp com horário escolhido | clica em "Reservar este horário" | vai para `/agendar/dados` com o mesmo serviço, barbeiro e início | `agendar-modo-whatsapp.test.tsx` |
| A12 | `/agendar/dados` com o nome preenchido | monta o link do WhatsApp | usa a mesma mensagem da decisão 5 (com nome, preço e duração) | `agendar-whatsapp.test.tsx` |
| A13 | a home no celular (390 px) | Playwright + axe | sem violação de acessibilidade; os dois botões do cartão 3 têm alvo de pelo menos 44 px; "Ver horários livres" abre o modo WhatsApp com o botão do topo | `home-whatsapp.spec.ts` |

## Docs a atualizar
`docs/guia-testes.md` (roteiro manual do modo WhatsApp), `docs/fluxo-ponta-a-ponta.md` (o terceiro jeito agora passa pelos horários livres), `docs/como-foi-construido.md` (linha da Fatia 17), README (o que tem para visitantes: "3 jeitos de marcar") e uma decisão D221 em `docs/` onde estão as D# (sem número nas seções; modo WhatsApp sem reserva).
