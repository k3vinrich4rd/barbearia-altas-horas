# Telas da versão final (07/12/2026)

Referência visual **oficial** do site e do painel da Barbearia Altas Horas. Quem implementar o front (Grok, Claude, Copilot ou pessoa) entrega **exatamente** estas telas.

- PDF original (63 páginas, 55 telas): [`barbearia-telas-versao-final-2026-12-07.pdf`](barbearia-telas-versao-final-2026-12-07.pdf)
- Cada tela abaixo tem a imagem (JPEG, 1600 px de largura) e o texto transcrito do PDF. A **imagem manda no layout**; a **transcrição manda no conteúdo** (títulos, botões, rótulos, preços, horários).
- Os tokens (cores, fontes, raios) continuam em [`../tokens.json`](../tokens.json) e no [`../README.md`](../README.md).

## ✅ Critério de pronto para quem implementar (Grok, Claude, Copilot ou pessoa)

O site só está pronto quando **cada tela deste PDF bate com a implementada** em:

1. **Layout e ordem das seções**: a mesma sequência de blocos, a mesma grade, o mesmo resumo lateral nas telas de computador.
2. **Textos**: títulos, botões, rótulos, mensagens, preços (`R$ 45`, `R$ 75,00` no Pix) e horários exatamente como transcritos abaixo.
3. **Tipografia**: títulos serifados em **Playfair Display** (700) com um trecho em *itálico* (ex.: "Seu horário com o Eduardo, *garantido*."); texto, botões e rótulos em sans (Inter, como no PDF; reserva Helvetica/Arial). Rótulos pequenos em CAIXA ALTA espaçada.
4. **Cores**: só preto e branco e os cinzas. **Sem cor de destaque.** O botão principal é **branco** com texto preto; o secundário é contorno cinza com texto branco. O estado de cada coisa vem da forma (preenchido, contorno, tracejado, riscado) e do texto, nunca só da cor.
5. **Divisores**: faixa **tracejada** (listras diagonais) no topo e no rodapé, faixa **xadrez** ao fim do bloco inicial, linhas finas entre seções, tesoura (✂) centralizada entre seções, traço tracejado fino em listas.
6. **Numeração romana minúscula** `i.` `ii.` `iii.` nos três jeitos de marcar (cinza escuro, itálico serifado) e numeração das seções `01` a `05` em itálico serifado ao lado do rótulo.
7. **Dois tamanhos de tela**: **1440 px** (computador) e **390 px** (celular). As telas A, D e F valem para 1440 px; B, C e E para 390 px.

**Como conferir:** abra a tela implementada na largura certa e compare **lado a lado** com a imagem do PDF (print do front à esquerda, imagem daqui à direita), tela por tela, na ordem do índice. Qualquer diferença (mesmo de uma palavra) precisa ser **listada na descrição do PR e aprovada pelo Kevin antes do merge**. Não decida visual por conta própria.

Observações para não errar:
- Os nomes (Lúcia Teste, Rafael Teste, Bianca Teste, Marcos Teste etc.), o código `K7Q-29M`, o Pix `00020126580014br.gov.bcb.pix0136…` e o QR são **dados de exemplo** do PDF; no produto vêm da API. O texto fixo da tela é o que importa.
- Datas do PDF: terça, 15/12/2026 (hoje fictício); janeiro de 2027 no calendário de folgas.
- O rodapé de cada página do PDF ("Barbearia Altas Horas · versão final · N/55") e as legendas "A01 topo (computador)" são do documento, não do site.

## Como vai funcionar (regras)

![Como vai funcionar](00b-como-vai-funcionar.jpg)

Transcrição:

- **Horários de 1 em 1 hora.** Cada serviço dura 1 hora e começa sempre em hora cheia: 9h, 10h, 11h...
- **Até 3 serviços juntos.** Cada um ocupa 1 hora: corte + barba = 2 horas; corte + barba + sobrancelha = 3 horas.
- **Corte diferente? Pergunte no WhatsApp.** O Eduardo responde se dá e quanto fica, e marca o horário para você.
- **Pix na hora, sem pressa.** 3 minutos para pagar e, se precisar, mais 2 minutos (até 10 vezes).
- **A equipe ajuda quando a agenda enche.** Só quando o dia do Eduardo está completo aparecem os barbeiros da equipe.
- **O Eduardo comanda tudo.** No painel ele cadastra serviços e preços, folgas e convida barbeiros novos.
- **Cada barbeiro com a sua agenda.** Os barbeiros da equipe marcam os próprios clientes, somando serviços como o Eduardo (E13 e F7).

## Capa do documento

![Capa](00a-capa.jpg)

BARBEARIA ALTAS HORAS · **Prévia do novo site** · *Versão final · 07/12/2026*

Índice do documento: A O site no computador · 8 páginas; B O site no celular · 8 páginas; C O agendamento no celular · 11 páginas; D O agendamento no computador · 8 páginas; E O painel do Eduardo no **celular** · 13 páginas; F O painel no **computador** · 7 páginas.

Rodapé: Rua São Judas Tadeu, 313 · Jardim Bonança · Osasco · Barbearia Altas Horas · Altas Horas Barber Academy · imagens ilustrativas.

> Atenção: no PDF, **E é o painel no celular (13 telas)** e **F é o painel no computador (7 telas)**. Os subtítulos das seções: A "Página inicial, de cima para baixo"; B "A mesma página inicial em uma tela de 390 px"; C "Do início à confirmação, com serviço a mais, Pix, a equipe e o WhatsApp"; D "O mesmo caminho, com o resumo sempre ao lado"; E "A visão do administrador e o que cada barbeiro da equipe vê"; F "A visão do Eduardo e, no fim, o barbeiro da equipe marcando um cliente".

## Índice

| Seção | Telas |
| --- | --- |
| A · Site no computador (1440 px) | [A01](#a01) · [A02](#a02) · [A03](#a03) · [A04](#a04) · [A05](#a05) · [A06](#a06) · [A07](#a07) · [A08](#a08) |
| B · Site no celular (390 px) | [B01](#b01) · [B02](#b02) · [B03](#b03) · [B04](#b04) · [B05](#b05) · [B06](#b06) · [B07](#b07) · [B08](#b08) |
| C · Agendamento no celular | [C01](#c01) · [C02](#c02) · [C03](#c03) · [C04](#c04) · [C05](#c05) · [C06](#c06) · [C07](#c07) · [C08](#c08) · [C09](#c09) · [C10](#c10) · [C11](#c11) |
| D · Agendamento no computador | [D01](#d01) · [D02](#d02) · [D03](#d03) · [D04](#d04) · [D05](#d05) · [D06](#d06) · [D07](#d07) · [D08](#d08) |
| E · Painel no celular | [E01](#e01) · [E02](#e02) · [E03](#e03) · [E04](#e04) · [E05](#e05) · [E06](#e06) · [E07](#e07) · [E08](#e08) · [E09](#e09) · [E10](#e10) · [E11](#e11) · [E12](#e12) · [E13](#e13) |
| F · Painel no computador | [F01](#f01) · [F02](#f02) · [F03](#f03) · [F04](#f04) · [F05](#f05) · [F06](#f06) · [F07](#f07) |

---

# A · O site no computador

Página inicial, de cima para baixo (1440 px).

<a id="a01"></a>
## A01 · Topo (computador)

[![A01](A01-topo-computador.jpg)](A01-topo-computador.jpg)

- Faixa tracejada no topo.
- Cabeçalho: logo redondo + **Altas Horas** (serifa) + `BARBEARIA · OSASCO`; menu: Como marcar · Serviços · O salão · Trajetória · Onde estamos; botões **Entrar** (contorno) e **Agendar** (branco).
- Rótulo: `BARBEARIA EM OSASCO · DESDE 1997` (com traço fino depois).
- Título: **Seu horário com o Eduardo,** *garantido.*
- Texto: Escolha o serviço, veja os horários livres e pague na hora, por Pix ou cartão, com conta ou sem cadastro. Pagou, o horário é seu.
- Botões: **Agendar sem cadastro** (branco) · **Combinar pelo WhatsApp** (contorno, ícone de balão).
- Linha: ● Próximo horário livre: **terça, 15/12, às 10:00** →
- Três fatos: **Ter a sáb** / 7h às 20h · **60 min** / por atendimento · **Pix ou cartão** / confirmação na hora.
- À direita: foto da porta de vidro com os dois adesivos do logo, moldura deslocada e selo redondo `EST.` **1997** `OSASCO`.
- Faixa xadrez ao fim do bloco.

<a id="a02"></a>
## A02 · Números e frase de abertura (computador)

[![A02](A02-numeros-e-frase-computador.jpg)](A02-numeros-e-frase-computador.jpg)

- Quatro números separados por linhas finas: **1997** atendendo em Osasco · **30+** anos de ofício · **2** prêmios em 2017 · **1** cliente por vez.
- Frase em itálico serifado, centralizada: *Um cliente por vez. Hora marcada.* / *Do jeito que é desde 1997.*
- Rótulo: `BARBEARIA ALTAS HORAS · JARDIM BONANÇA`.

<a id="a03"></a>
## A03 · Como marcar (computador)

[![A03](A03-como-marcar-computador.jpg)](A03-como-marcar-computador.jpg)

- Rótulo: *01* `COMO MARCAR`.
- Título: **Três jeitos de garantir** *o seu horário*. À direita: Escolha o que for mais prático para você. Nos três, o Eduardo atende um cliente por vez.
- Três cartões lado a lado (o do meio invertido, fundo branco, com etiqueta `MAIS RÁPIDO`):
  - *i.* `COM CONTA` · **Criar conta e agendar** · Pague pelo site e acompanhe seus horários em Meus agendamentos. · botão **Criar conta ou entrar**.
  - *ii.* `SEM CADASTRO` · **Agendar sem cadastro** · Só nome, e-mail e WhatsApp. Pague pelo site e receba o link da reserva. · botão **Agendar sem cadastro** (preto).
  - *iii.* `PELO WHATSAPP` · **Combinar com o Eduardo** · Veja os horários livres do Eduardo e peça o seu na conversa. O pagamento é combinado direto com ele. · botão **Ver horários livres**.
- Quatro passos: *Primeiro* escolha o serviço · *Depois* veja os horários livres · *Em seguida* pague por Pix ou cartão · *Pronto* receba a confirmação.

<a id="a04"></a>
## A04 · Serviços (computador)

[![A04](A04-servicos-computador.jpg)](A04-servicos-computador.jpg)

- Bloco com fundo um pouco mais claro. Rótulo: *02* `SERVIÇOS`.
- Título: **Tabela de** *preços*. À direita: Todos os atendimentos têm 60 minutos, com um cliente por vez.
- Seis serviços em duas colunas, cada um com ícone redondo, nome, duração, preço em serifa e link **Agendar** sublinhado:
  - Corte clássico / social · 60 min · **R$ 45**
  - Degradê / fade / navalhado · 60 min · **R$ 55**
  - Moderno / visagismo · 60 min · tesoura · **R$ 60**
  - Barba completa / desenhada · 60 min · **R$ 30**
  - Acabamento / sobrancelha · 60 min · **R$ 20**
  - Descoloração / platinado · 60 min · química · **R$ 80**
- Faixa de espera (estado de carregamento): barra de barbeiro girando + Abrindo a agenda do Eduardo... os horários aparecem em instantes. (anotação do PDF à direita: `ESPERA ELEGANTE · SUBSTITUI AS CAIXAS CINZAS`, não vai para o site).

<a id="a05"></a>
## A05 · O salão (fotos) (computador)

[![A05](A05-o-salao-computador.jpg)](A05-o-salao-computador.jpg)

- Rótulo: *03* `O SALÃO`.
- Título: **Onde o Eduardo** *atende*. À direita: Cadeiras reformadas, um cliente por vez e o mesmo logo de 1997 na porta.
- Grade de 5 fotos (uma alta à esquerda + 2 × 2), cada uma com legenda em CAIXA ALTA no canto: `O EDUARDO E O LOGO DE 1997` · `O SALÃO REFORMADO` · `A FACHADA` · `NO DIA A DIA` · `OS PRÊMIOS DE 2017`.
- Divisor: linha fina com tesoura no centro.

<a id="a06"></a>
## A06 · Trajetória e prêmios (computador)

[![A06](A06-trajetoria-e-premios-computador.jpg)](A06-trajetoria-e-premios-computador.jpg)

- Foto do Eduardo à esquerda, legenda `EDUARDO CANDIDO · BARBEIRO DESDE 1994`.
- Rótulo: *04* `QUEM SOMOS`.
- Título: **Mais de 30 anos de** *tesoura e navalha*.
- Texto: O Eduardo Candido começou no ofício em 1994 e abriu a Altas Horas em 1997, no Jardim Bonança, em Osasco. O logo de 1997 continua na porta. Em 2017, o trabalho dele foi reconhecido duas vezes.
- Linha do tempo com 4 pontos: **1994** Começa no ofício · **1997** Abre a Altas Horas · **2017** Dois prêmios · **Hoje** Agenda on-line, 24 horas.
- Dois cartões de prêmio com miniatura: **Prêmio Barbeiros do Brasil** · 2017 · **Prêmio Master Barber** · Êxito Profissional · 2017.
- Botão redondo de play: Ouvir a trajetória.

<a id="a07"></a>
## A07 · Pagamento e onde estamos (computador)

[![A07](A07-pagamento-e-onde-estamos-computador.jpg)](A07-pagamento-e-onde-estamos-computador.jpg)

- Faixa de quatro itens com ícone: **Pix em 3 minutos** e mais tempo, se precisar · **Pagou, é seu** horário reservado na hora · **Na sua agenda** arquivo para o calendário · **Dúvida?** fale direto com o Eduardo.
- Rótulo: *05* `ONDE ESTAMOS`. Título: **Jardim Bonança,** *Osasco*.
- Cartão em duas metades: à esquerda desenho de linhas da fachada (duas portas com o logo, número 313, grade ao fundo); à direita:
  - `ENDEREÇO` Rua São Judas Tadeu, 313 / Jardim Bonança · Osasco · SP
  - `HORÁRIO` Terça a sábado 7h às 20h · Almoço 12h às 13h · Domingo e segunda fechado
  - `CONTATO` WhatsApp do Eduardo
  - Botões: **Abrir no mapa** (branco) · **Chamar no WhatsApp** (contorno).

<a id="a08"></a>
## A08 · Chamada final e rodapé (computador)

[![A08](A08-chamada-final-e-rodape-computador.jpg)](A08-chamada-final-e-rodape-computador.jpg)

- Rótulo centralizado: `SUA VEZ`.
- Título: **Marque agora.** *Leva menos de um minuto.*
- Botões: **Agendar sem cadastro** (branco) · **Criar conta ou entrar** · **Combinar pelo WhatsApp**.
- Rodapé: © Barbearia Altas Horas · Rua São Judas Tadeu, 313 · Osasco · desde 1997 | Privacidade · Meus agendamentos · Entrar.
- Faixa tracejada ao fim.

---

# B · O site no celular

A mesma página inicial em uma tela de 390 px.

<a id="b01"></a>
## B01 · Topo (celular)

[![B01](B01-topo-celular.jpg)](B01-topo-celular.jpg)

- Faixa tracejada. Cabeçalho: logo + **Altas Horas** / `BARBEARIA · OSASCO` e botão **Entrar** (sem menu).
- `BARBEARIA EM OSASCO · DESDE 1997`.
- **Seu horário com o Eduardo,** *garantido.*
- Escolha o serviço, veja os horários livres e pague na hora, por Pix ou cartão, com conta ou sem cadastro. Pagou, o horário é seu.
- Botões empilhados, largura total: **Agendar sem cadastro** (branco) · **Combinar pelo WhatsApp** (contorno, ícone).
- ● Próximo horário livre: **terça, 15/12, às 10:00** →
- Fatos em 3 colunas: **Ter a sáb** 7h às 20h · **60 min** por atendimento · **Pix ou cartão** confirmação na hora.
- Foto da porta com selo `EST.` **1997** `OSASCO` e faixa xadrez embaixo.

<a id="b02"></a>
## B02 · Números e frase (celular)

[![B02](B02-numeros-e-frase-celular.jpg)](B02-numeros-e-frase-celular.jpg)

- Números em grade 2 × 2: **1997** atendendo em Osasco · **30+** anos de ofício · **2** prêmios em 2017 · **1** cliente por vez.
- *Um cliente por vez. Hora marcada.* / *Do jeito que é desde 1997.* · `BARBEARIA ALTAS HORAS · JARDIM BONANÇA`.

<a id="b03"></a>
## B03 · Como marcar (celular)

[![B03](B03-como-marcar-celular.jpg)](B03-como-marcar-celular.jpg)

- *01* `COMO MARCAR` · **Três jeitos de garantir** *o seu horário* · Escolha o que for mais prático para você. Nos três, o Eduardo atende um cliente por vez.
- Três cartões empilhados, com os mesmos textos de A03 (i. com conta, ii. sem cadastro com etiqueta `MAIS RÁPIDO` e fundo branco, iii. pelo WhatsApp); botões de largura total.
- Passos em grade 2 × 2: *Primeiro* escolha o serviço · *Depois* veja os horários livres · *Em seguida* pague por Pix ou cartão · *Pronto* receba a confirmação.

<a id="b04"></a>
## B04 · Serviços (celular)

[![B04](B04-servicos-celular.jpg)](B04-servicos-celular.jpg)

- *02* `SERVIÇOS` · **Tabela de** *preços* · Todos os atendimentos têm 60 minutos, com um cliente por vez.
- Lista de uma coluna (sem o link Agendar), nesta ordem: Corte clássico / social 60 min **R$ 45** · Barba completa / desenhada 60 min **R$ 30** · Degradê / fade / navalhado 60 min **R$ 55** · Acabamento / sobrancelha 60 min **R$ 20** · Moderno / visagismo 60 min · tesoura **R$ 60** · Descoloração / platinado 60 min · química **R$ 80**.
- Faixa de espera: Abrindo a agenda do Eduardo... os horários aparecem em instantes.

<a id="b05"></a>
## B05 · O salão (celular)

[![B05](B05-o-salao-celular.jpg)](B05-o-salao-celular.jpg)

- *03* `O SALÃO` · **Onde o Eduardo** *atende* · Cadeiras reformadas, um cliente por vez e o mesmo logo de 1997 na porta.
- Fotos: uma larga `O EDUARDO E O LOGO DE 1997` + grade 2 × 2: `O SALÃO REFORMADO` · `A FACHADA` · `NO DIA A DIA` · `OS PRÊMIOS DE 2017`.
- Divisor com tesoura.

<a id="b06"></a>
## B06 · Trajetória (celular)

[![B06](B06-trajetoria-celular.jpg)](B06-trajetoria-celular.jpg)

- Foto do Eduardo no topo, `EDUARDO CANDIDO · BARBEIRO DESDE 1994`.
- *04* `QUEM SOMOS` · **Mais de 30 anos de** *tesoura e navalha* · mesmo texto de A06.
- Linha do tempo em 2 × 2: **1994** Começa no ofício · **1997** Abre a Altas Horas · **2017** Dois prêmios · **Hoje** Agenda on-line, 24 horas.
- Cartões empilhados: Prêmio Barbeiros do Brasil, 2017 · Prêmio Master Barber, Êxito Profissional · 2017.
- Play: Ouvir a trajetória.

<a id="b07"></a>
## B07 · Pagamento e onde estamos (celular)

[![B07](B07-pagamento-e-onde-estamos-celular.jpg)](B07-pagamento-e-onde-estamos-celular.jpg)

- Quatro itens em 2 × 2: **Pix em 3 minutos** e mais tempo, se precisar · **Pagou, é seu** horário reservado na hora · **Na sua agenda** arquivo para o calendário · **Dúvida?** fale direto com o Eduardo.
- *05* `ONDE ESTAMOS` · **Jardim Bonança,** *Osasco* · desenho da fachada e os dados de A07 empilhados; botões **Abrir no mapa** (branco) e **Chamar no WhatsApp**, largura total.
- Linha tracejada ao fim.

<a id="b08"></a>
## B08 · Final e rodapé (celular)

[![B08](B08-final-e-rodape-celular.jpg)](B08-final-e-rodape-celular.jpg)

- `SUA VEZ` · **Marque agora.** *Leva menos de um minuto.*
- Botões empilhados: **Agendar sem cadastro** (branco) · **Criar conta ou entrar** · **Combinar pelo WhatsApp**.
- Rodapé centralizado: © Barbearia Altas Horas · Rua São Judas Tadeu, 313 · Osasco · desde 1997 / Privacidade · Meus agendamentos · Entrar. Faixa tracejada.

---

# C · O agendamento no celular

Do início à confirmação, com serviço a mais, Pix, a equipe e o WhatsApp. Cada tela fica dentro de uma moldura de celular, com a faixa tracejada no topo.

<a id="c01"></a>
## C01 · Início com os 3 jeitos

[![C01](C01-inicio-com-os-3-jeitos.jpg)](C01-inicio-com-os-3-jeitos.jpg)

- Legenda: C1 Início: os três jeitos de marcar.
- Cabeçalho: **Altas Horas** · Entrar.
- Foto da porta. `OSASCO · DESDE 1997` · **Seu horário com o Eduardo,** *garantido.*
- `COMO VOCÊ QUER MARCAR?`
  - *i.* Entrar ou criar conta / e veja Meus agendamentos
  - *ii.* **Agendar sem cadastro** / só nome, e-mail e WhatsApp (selecionado, fundo branco)
  - *iii.* Combinar pelo WhatsApp / veja os horários e peça ao Eduardo
- Rodapé fixo: botão **Continuar sem cadastro**.

<a id="c02"></a>
## C02 · Horário com serviço adicional

[![C02](C02-horario-com-servico-adicional.jpg)](C02-horario-com-servico-adicional.jpg)

- Legenda: C2 Horário, com a opção de adicionar serviço.
- Cabeçalho: **Agendar** · Sem cadastro. Passos: **1 · Horário** · 2 · Pagamento · 3 · Confirmação.
- `SERVIÇO`: cartão Corte clássico / social · 60 min · R$ 45 · link **Trocar**. Botão tracejado: + Adicionar outro serviço.
- `PRÓXIMO DIA LIVRE`: ter **15** dez (selecionado, branco) · qua **16** dez · qui **17** dez · sex **18** dez.
- `HORÁRIOS DE TERÇA, 15`: ~~07:00~~ · 08:00 · 09:00 · **10:00** (selecionado, contorno forte) · 11:00 · ~~13:00~~ (riscados = indisponíveis).
- Rodapé fixo: Ter, 15/12 · 10:00 · Corte **R$ 45** · botão **Continuar**.

<a id="c03"></a>
## C03 · Adicionar outro serviço

[![C03](C03-adicionar-outro-servico.jpg)](C03-adicionar-outro-servico.jpg)

- Legenda: C3 Opcional: adicionar outro serviço no mesmo horário.
- Cabeçalho: **Adicionar serviço** · Corte.
- Some até 3 serviços. Cada um ocupa 1 hora seguida na agenda do Eduardo.
- Cartões com caixa de marcar: Corte clássico / social · escolhido · R$ 45 (marcado) · Barba completa / desenhada · +1 hora · R$ 30 (marcado) · Acabamento / sobrancelha · +1 hora · R$ 20 (vazio).
- Cartão **Quanto tempo ocupa**: Só o corte 1 h · R$ 45 · **Corte + barba ✓ 2 h · R$ 75** · + barba + sobrancelha 3 h · R$ 95.
- Linha: Não achou o corte que quer? Pergunte ao Eduardo no WhatsApp (link sublinhado, ícone de balão).
- Rodapé fixo: Total **R$ 75** · botão **Ver horários**.

<a id="c04"></a>
## C04 · Eduardo sem horário no dia e a equipe

[![C04](C04-eduardo-sem-horario-e-equipe.jpg)](C04-eduardo-sem-horario-e-equipe.jpg)

- Legenda: C4 Eduardo sem horário no dia: a equipe aparece.
- Cabeçalho **Agendar** · Sem cadastro; passo 1 · Horário ativo.
- `SÁBADO, 19 · COM O EDUARDO`.
- Caixa de aviso (contorno): **Os horários do Eduardo neste dia já estão completos** / O próximo horário disponível com ele é terça, 22/12, às 08:00.
- Botão branco: **Agendar com o Eduardo na terça, 22**.
- Divisor: `OU NO SÁBADO, COM A EQUIPE`.
- Cartões: **Rafael Teste** · Equipe Altas Horas · 09:00 · 11:00 · 15:00. **Bianca Teste** · Equipe Altas Horas · 10:00 · 14:00 · 16:00.

<a id="c05"></a>
## C05 · Dados e forma de pagamento

[![C05](C05-dados-e-forma-de-pagamento.jpg)](C05-dados-e-forma-de-pagamento.jpg)

- Legenda: C5 Dados e forma de pagamento.
- Cabeçalho **Agendar** · Sem cadastro; passo **2 · Pagamento** ativo.
- `SEUS DADOS`, com os campos `NOME` Lúcia Teste · `E-MAIL` lucia@exemplo.com · `WHATSAPP` (11) 90000-0000 · `CPF (O BANCO PEDE PARA O PIX)` ●●●.●●●.●●●-●● (mascarado).
  - **Atualização de 11/12/2026 (vale mais que a imagem):** o CPF é pedido no Pix e no cartão, porque o provedor de pagamento exige o CPF para cadastrar o cliente. O rótulo passa a ser `CPF`, com a ajuda "Pedimos o CPF só para gerar a cobrança. Não guardamos o número." (política de privacidade, item 1.4). A imagem acima continua como saiu no PDF de 07/12 e ainda mostra `CPF (O BANCO PEDE PARA O PIX)`.
- Caixa marcada: Li e aceito a política de agendamento.
- `FORMA DE PAGAMENTO`: **Pix** (selecionado) · Cartão.
- Ao gerar o Pix, o horário fica guardado por **3 minutos**.
- Rodapé fixo: Total **R$ 45** · botão **Gerar Pix**.

<a id="c06"></a>
## C06 · Pix com 3 minutos

[![C06](C06-pix-com-3-minutos.jpg)](C06-pix-com-3-minutos.jpg)

- Legenda: C6 Pix: 3 minutos para pagar.
- Cabeçalho: **Pagar com Pix** · Ter 15 · 10:00.
- `SEU HORÁRIO FICA GUARDADO POR` **02:47** e barra de progresso.
- QR Code. Recebedor **Barbearia Altas Horas** / Valor **R$ 45,00**.
- Campo com o código: `00020126580014br.gov.bcb.pix0136…`
- Rodapé: botão **Copiar código Pix** e texto: Abra o app do banco, escolha Pix copia e cola e cole o código. Confirmamos sozinhos assim que o Pix cair.

<a id="c07"></a>
## C07 · Último minuto e pedido de mais tempo

[![C07](C07-ultimo-minuto-e-mais-tempo.jpg)](C07-ultimo-minuto-e-mais-tempo.jpg)

- Legenda: C7 Último minuto: botão para pedir mais tempo.
- **Pagar com Pix** · Ter 15 · 10:00. `SEU HORÁRIO FICA GUARDADO POR` **00:28** (sublinhado) e barra quase vazia.
- Caixa (contorno): **O tempo está acabando** / Ainda não recebemos o seu Pix. Precisa de mais tempo?
- Botão contorno com ícone de cronômetro: **Mais 2 minutos**.
- Sempre que faltar 1 minuto, você pode pedir mais tempo, até 10 vezes.
- Campo do código Pix e botão **Copiar código Pix**.

<a id="c08"></a>
## C08 · Tempo esgotado

[![C08](C08-tempo-esgotado.jpg)](C08-tempo-esgotado.jpg)

- Legenda: C8 Se mesmo assim o tempo acabar.
- Fundo da tela de Pix esmaecido (`TEMPO ESGOTADO` 00:00, QR apagado) e, por cima, ícone de relógio redondo.
- **O tempo para pagar acabou** · Este Pix não vale mais e o horário foi liberado. Se ainda estiver livre, é só escolher de novo.
- Botões: **Escolher horário de novo** (branco) · **Falar com o Eduardo**.

<a id="c09"></a>
## C09 · Confirmação

[![C09](C09-confirmacao.jpg)](C09-confirmacao.jpg)

- Legenda: C9 Pagou: confirmação na hora.
- Cabeçalho: **Altas Horas** · Confirmado; passo 3 · Confirmação ativo.
- Ícone de visto num círculo. **Pagou, o horário é** *seu.*
- Terça, 15/12, às 10:00 · Corte clássico.
- Código em caixa tracejada: `K7Q-29M` (monoespaçada).
- Guarde o código. O link da reserva foi para o seu e-mail.
- Botões: **Adicionar à minha agenda** · **Falar com o Eduardo**. Rodapé fixo: **Voltar ao início**.

<a id="c10"></a>
## C10 · WhatsApp com mensagem pronta

[![C10](C10-whatsapp-com-mensagem-pronta.jpg)](C10-whatsapp-com-mensagem-pronta.jpg)

- Legenda: C10 Pelo WhatsApp: mensagem pronta.
- Cabeçalho: **Horários livres** · do Eduardo.
- Caixa: Aqui você só consulta. O horário só fica seu quando o Eduardo confirmar.
- `SERVIÇO`: Barba completa · 60 min · R$ 30 · **Trocar**.
- `QUARTA, 16`: 08:00 · **09:00** (selecionado) · ~~10:00~~ · 14:00 · 15:00 · 16:00.
- Caixa: Mensagem que vai pronta: "Olá, Eduardo! Queria marcar a barba completa na quarta, 16/12, às 09:00. Pode ser?"
- Rodapé fixo: botão branco com ícone: **Pedir este horário no WhatsApp**.

<a id="c11"></a>
## C11 · Meus agendamentos

[![C11](C11-meus-agendamentos.jpg)](C11-meus-agendamentos.jpg)

- Legenda: C11 Com conta: Meus agendamentos.
- Cabeçalho: **Meus agendamentos** · Lúcia.
- `PRÓXIMO`: cartão em destaque: **Ter, 15/12 · 10:00** com etiqueta `CONFIRMADO` · Corte clássico · R$ 45 · pago com Pix · botões **Adicionar à agenda** e **Ver reserva**.
- `HISTÓRICO`: **Sáb, 15/11 · 09:00** `ATENDIDO` · Degradê · R$ 55 · **Sáb, 18/10 · 14:00** `ATENDIDO` · Barba completa · R$ 30.
- Rodapé fixo: **Agendar de novo**.

---

# D · O agendamento no computador

O mesmo caminho, com o resumo sempre ao lado. Cada tela fica numa moldura de navegador (endereço `altashoras.app/...`), com cabeçalho do site (Altas Horas, menu, **Entrar**), passos `1 · Horário` `2 · Pagamento` `3 · Confirmação` à esquerda e o cartão `SEU AGENDAMENTO` à direita.

<a id="d01"></a>
## D01 · Agendar com serviço adicional

[![D01](D01-agendar-com-servico-adicional.jpg)](D01-agendar-com-servico-adicional.jpg)

- Legenda: D1 Agendar no computador: serviço, serviço adicional e horário. URL `altashoras.app/agendar`.
- **Escolha o serviço e o horário** · Sem cadastro: só nome, e-mail e WhatsApp no próximo passo.
- `SERVIÇOS`: Corte clássico · 1 hora · R$ 45 (marcado) · Barba completa · +1 hora · R$ 30 · adicional (marcado) · Acabamento · +1 hora · R$ 20 · adicional. Botão tracejado: + Ver todos os serviços.
- Linha tracejada; Não achou o corte que quer? Pergunte ao Eduardo no WhatsApp.
- `DIA · SÓ APARECEM HORÁRIOS COM 2 HORAS LIVRES SEGUIDAS`: ter 15 dez (selecionado) · qua 16 · qui 17 · sex 18 · sáb 19 · ter 22 · qua 23 · qui 24 dez.
- `HORÁRIOS DE TERÇA, 15`: 08:00 · **10:00** (selecionado) · 14:00 · 15:00 · 16:00 · 18:00.
- Cartão `SEU AGENDAMENTO`: Serviços Corte + barba · Duração 2 horas · Com Eduardo Candido · Dia Ter, 15/12 · 10:00 · Total **R$ 75** · botão **Continuar**. O pagamento é feito agora, por Pix ou cartão. Pagou, o horário é seu. / Dá para somar até 3 serviços. Corte + barba + sobrancelha ocupa 3 horas seguidas (R$ 95).

<a id="d02"></a>
## D02 · Eduardo sem horário e a equipe

[![D02](D02-eduardo-sem-horario-e-equipe.jpg)](D02-eduardo-sem-horario-e-equipe.jpg)

- Legenda: D2 Eduardo sem horário no dia: a equipe aparece.
- `SÁBADO, 19 · COM O EDUARDO`; fila de dias (sáb 19 selecionado).
- Caixa: **Os horários do Eduardo neste dia já estão completos** / O próximo horário disponível com ele é terça, 22/12, às 08:00.
- Botão: **Agendar com o Eduardo na terça, 22**.
- `OU NO SÁBADO, COM A EQUIPE`: linhas **Rafael Teste** / Equipe Altas Horas · 09:00 · 11:00 · 15:00; **Bianca Teste** / Equipe Altas Horas · 10:00 · 14:00 · 16:00.
- `SEU AGENDAMENTO`: Serviço Corte clássico · Duração 1 hora · Dia Sáb, 19/12 · Total **R$ 45** · Escolha um horário ao lado.

<a id="d03"></a>
## D03 · Dados e pagamento

[![D03](D03-dados-e-pagamento.jpg)](D03-dados-e-pagamento.jpg)

- Legenda: D3 Seus dados e a forma de pagamento. Passo 2 · Pagamento ativo.
- **Seus dados** · Usados só para o seu agendamento.
- Campos em duas colunas: `NOME` Lúcia Teste · `WHATSAPP` (11) 90000-0000 · `E-MAIL` lucia@exemplo.com · `CPF (O BANCO PEDE PARA O PIX)` ●●●.●●●.●●●-●●.
  - **Atualização de 11/12/2026 (vale mais que a imagem):** o CPF é pedido no Pix e no cartão, porque o provedor de pagamento exige o CPF para cadastrar o cliente. O rótulo passa a ser `CPF`, com a ajuda "Pedimos o CPF só para gerar a cobrança. Não guardamos o número." (política de privacidade, item 1.4). A imagem acima continua como saiu no PDF de 07/12 e ainda mostra `CPF (O BANCO PEDE PARA O PIX)`.
- Caixa marcada: Li e aceito a política de agendamento.
- `FORMA DE PAGAMENTO`: **Pix** (selecionado) · Cartão. Ao gerar o Pix, o horário fica guardado para você por **3 minutos**, e dá para pedir mais tempo.
- `SEU AGENDAMENTO`: Serviços Corte + barba · 2 horas · Eduardo Candido · Ter, 15/12 · 10:00 · Total **R$ 75** · botão **Gerar Pix**.

<a id="d04"></a>
## D04 · Pix com 3 minutos

[![D04](D04-pix-com-3-minutos.jpg)](D04-pix-com-3-minutos.jpg)

- Legenda: D4 Pix: 3 minutos para pagar. URL `altashoras.app/agendar/pagamento`.
- QR Code grande à esquerda; à direita `SEU HORÁRIO FICA GUARDADO POR` **02:47** e barra.
- Recebedor **Barbearia Altas Horas** · Valor **R$ 75,00**. Código `00020126580014br.gov.bcb.pix0136…`. Botão **Copiar código Pix**.
- No celular, abra o app do banco e escaneie o QR. Ou copie o código e use o Pix copia e cola.
- `SEU AGENDAMENTO` (mesmos dados) · Total **R$ 75** · Confirmamos sozinhos assim que o Pix cair.

<a id="d05"></a>
## D05 · Último minuto e mais tempo

[![D05](D05-ultimo-minuto-e-mais-tempo.jpg)](D05-ultimo-minuto-e-mais-tempo.jpg)

- Legenda: D5 Último minuto: pedir mais tempo.
- **00:28** (sublinhado), barra quase vazia.
- Caixa: **O tempo está acabando** / Ainda não recebemos o seu Pix. Precisa de mais tempo?
- Botão: **Mais 2 minutos** (ícone de cronômetro). Sempre que faltar 1 minuto, você pode pedir mais tempo, até 10 vezes.
- `SEU AGENDAMENTO`: Total **R$ 75** · botão **Copiar código Pix**.

<a id="d06"></a>
## D06 · Confirmação

[![D06](D06-confirmacao.jpg)](D06-confirmacao.jpg)

- Legenda: D6 Pagou: confirmação na hora. URL `altashoras.app/reserva`. Passo 3 · Confirmação ativo.
- Ícone de visto. **Pagou, o horário é** *seu.*
- Terça, 15/12, das 10:00 às 12:00 · Corte + barba com o Eduardo.
- Código `K7Q-29M` em caixa tracejada. Guarde o código. O link da reserva foi para o seu e-mail.
- Botões: **Adicionar à minha agenda** · **Falar com o Eduardo**.
- `SEU AGENDAMENTO`: Serviços Corte + barba · 2 horas · Eduardo Candido · Ter, 15/12 · 10:00 · Pagamento Pix · pago · Total **R$ 75** · botão **Voltar ao início**.

<a id="d07"></a>
## D07 · WhatsApp com mensagem pronta

[![D07](D07-whatsapp-com-mensagem-pronta.jpg)](D07-whatsapp-com-mensagem-pronta.jpg)

- Legenda: D7 Pelo WhatsApp: escolher e mandar a mensagem pronta. URL `altashoras.app/agendar?via=whatsapp`.
- **Horários livres do Eduardo** · Aqui você só consulta. O horário só fica seu quando o Eduardo confirmar.
- `SERVIÇO`: Barba completa · 1 hora · R$ 30 (marcado) · Corte clássico · 1 hora · R$ 45 · Degradê · 1 hora · R$ 55.
- Dias ter 15 a qui 24 (qua 16 selecionado); horários 08:00 · **09:00** (selecionado) · ~~10:00~~ · 14:00 · 15:00 · 16:00.
- Caixa: Mensagem que vai pronta: "Olá, Eduardo! Queria marcar a barba completa na quarta, 16/12, às 09:00. Pode ser?"
- `SEU AGENDAMENTO`: Serviço Barba completa · Dia Qua, 16/12 · 09:00 · Com Eduardo Candido · Total **R$ 30** · botão **Pedir no WhatsApp** · O Eduardo responde e fecha o horário com você.

<a id="d08"></a>
## D08 · Meus agendamentos

[![D08](D08-meus-agendamentos.jpg)](D08-meus-agendamentos.jpg)

- Legenda: D8 Com conta: Meus agendamentos. URL `altashoras.app/meus-agendamentos`. No cabeçalho, no lugar de Entrar, o nome **Lúcia**.
- **Meus agendamentos** · Próximos horários e histórico.
- `PRÓXIMO`: **Ter, 15/12 · 10:00 às 12:00** `CONFIRMADO` · Corte + barba · R$ 75 · pago com Pix · com o Eduardo.
- `HISTÓRICO`: Sáb, 15/11 · 09:00 `ATENDIDO` Degradê · R$ 55 · Sáb, 18/10 · 14:00 `ATENDIDO` Barba completa · R$ 30.
- Cartão `ATALHOS`: **Agendar de novo** (branco) · **Adicionar à agenda** · Para mudar um horário pago, fale com o Eduardo pelo WhatsApp.

---

# E · O painel do Eduardo no celular

A visão do administrador e o que cada barbeiro da equipe vê. Cada tela fica em moldura de celular.

<a id="e01"></a>
## E01 · Agenda de hoje

[![E01](E01-agenda-de-hoje-celular.jpg)](E01-agenda-de-hoje-celular.jpg)

- Legenda: E1 Entrar: o painel abre na agenda de hoje.
- Cabeçalho: **Altas Horas** · Painel. `TERÇA, 15 DE DEZEMBRO`.
- Três números: **7** atendimentos · **R$ 365** pagos · **2** livres.
- Filtros: **Todos** (ativo) · Eduardo · Rafael · Bianca.
- Lista por hora: 08:00 Marcos Teste · Degradê · Eduardo `PAGO` · 09:00 Cliente do Rafael · Corte · Rafael · marcado por ele `MARCADO` · 10:00 Lúcia Teste · Corte + barba (2 h) · Eduardo `PAGO` · 11:00 Ocupado · Lúcia Teste / 2ª hora · Eduardo · 13:00 Livre (apagado) · Eduardo · 14:00 João Teste · Moderno · Eduardo `PAGO`.
- Rodapé fixo: **+ Fechar horário do WhatsApp**.

<a id="e02"></a>
## E02 · Menu do painel

[![E02](E02-menu-do-painel-celular.jpg)](E02-menu-do-painel-celular.jpg)

- Legenda: E2 Menu do painel: os mesmos itens do painel de hoje.
- Cabeçalho: **Menu** · Eduardo · Dono.
- Itens com ícone: Agenda · Reserva manual (fechar horário do WhatsApp) · Pendências de pagamento `1` · Cadastros (serviços, equipe, horários) · Férias e folgas · Alcance (de onde vêm os clientes) · Novidades · Notificações · Auditoria (histórico de alterações).

<a id="e03"></a>
## E03 · Uma reserva

[![E03](E03-uma-reserva-celular.jpg)](E03-uma-reserva-celular.jpg)

- Legenda: E3 Uma reserva: atendimento feito, não compareceu ou cancelar.
- Cabeçalho: **Reserva** · 10:00. `TERÇA, 15/12 · 10:00 ÀS 12:00`.
- Cartões: **Lúcia Teste** / cliente com conta · 4º atendimento · Corte clássico + barba completa / 2 horas · com o Eduardo · **R$ 75** · Pagamento / Pix · pago às 21:14 de ontem `PAGO`.
- Botões: **Atendimento feito** (branco) · **Não compareceu** · **Cancelar pela barbearia**. Pede um motivo e libera o horário. A devolução do Pix aparece em Pendências de pagamento.
- Rodapé fixo: **Falar com a Lúcia** (ícone de balão).

<a id="e04"></a>
## E04 · Fechar horário do WhatsApp

[![E04](E04-fechar-horario-do-whatsapp-celular.jpg)](E04-fechar-horario-do-whatsapp-celular.jpg)

- Legenda: E4 Fechar horário combinado no WhatsApp: com mais de um serviço.
- Cabeçalho: **Fechar horário** · Eduardo.
- Para quem combinou pelo WhatsApp. A reserva já nasce confirmada e sem cobrança.
- `NOME DO CLIENTE (OPCIONAL)` Seu Antônio. `SERVIÇOS`: Corte clássico / social · 1 hora (marcado) · Acabamento / sobrancelha · +1 hora (marcado). Botão tracejado + Adicionar outro serviço.
- **Qua, 16 · 15:00** e **Trocar**. `OBSERVAÇÃO (OPCIONAL)` Cliente antigo, prefere tesoura.
- Rodapé fixo: Qua, 16 · 15:00 às 17:00 · **2 h** · botão **Fechar horário**.

<a id="e05"></a>
## E05 · Pendências de pagamento

[![E05](E05-pendencias-de-pagamento-celular.jpg)](E05-pendencias-de-pagamento-celular.jpg)

- Legenda: E5 Pendências de pagamento: devoluções a fazer.
- Cabeçalho: **Pendências** · Pagamento.
- Quando a barbearia cancela um horário pago, a devolução aparece aqui, com o contato de quem pagou.
- **Paulo Teste** `A DEVOLVER` · Degradê · R$ 55 · Pix · cancelado em 14/12 · botões **Registrar devolução** (branco) e **Falar com o Paulo**.
- **Ana Teste** `DEVOLVIDO` · Barba completa · R$ 30 · devolvido em 02/12.
- Faça a devolução pelo app do banco e registre aqui. Fica no histórico.

<a id="e06"></a>
## E06 · Serviços e preços

[![E06](E06-servicos-e-precos-celular.jpg)](E06-servicos-e-precos-celular.jpg)

- Legenda: E6 Serviços e preços: o Eduardo decide o cardápio.
- Cabeçalho: **Serviços** · Cadastros.
- Lista: Corte clássico / social · 1 hora · soma com outro · **R$ 45** · Degradê / fade / navalhado · 1 hora · soma com outro · **R$ 55** · Moderno / visagismo · 1 hora · **R$ 60** · Barba completa / desenhada · 1 hora · soma com outro · **R$ 30** · Acabamento / sobrancelha · 1 hora · soma com outro · **R$ 20** · Descoloração / platinado · 1 hora · soma com outro · **R$ 80**.
- Rodapé fixo: **+ Novo serviço**.

<a id="e07"></a>
## E07 · Novo serviço

[![E07](E07-novo-servico-celular.jpg)](E07-novo-servico-celular.jpg)

- Legenda: E7 Novo serviço: nome, preço e se soma com outro.
- Cabeçalho: **Novo serviço** · Serviços.
- `NOME` Pigmentação de barba · `PREÇO` R$ 35,00 · `DURAÇÃO` 1 hora ▾ · Sempre em horas cheias: 1 hora, 2 horas.
- Chave ligada: **Ativo** / aparece para o cliente agendar. Chave ligada: **Pode somar com outro serviço** / entra como +1 hora junto com corte ou barba.
- Rodapé fixo: **Salvar serviço**.

<a id="e08"></a>
## E08 · Férias e folgas

[![E08](E08-ferias-e-folgas-celular.jpg)](E08-ferias-e-folgas-celular.jpg)

- Legenda: E8 Férias e folgas: marcar dias sem atendimento.
- Cabeçalho: **Férias e folgas** · Eduardo. `JANEIRO DE 2027`.
- Calendário (D S T Q Q S S): dias 4 a 10 em branco (fechados); domingos e segundas apagados (3, 11, 17, 18, 24, 25, 31) com contorno.
- Cartão: **Férias** · 04 a 10 de janeiro · 5 dias de atendimento · etiqueta `FECHADO`.
- Nesses dias, o site não mostra horários do Eduardo.
- Rodapé fixo: **+ Marcar folga ou férias**.

<a id="e09"></a>
## E09 · Equipe

[![E09](E09-equipe-celular.jpg)](E09-equipe-celular.jpg)

- Legenda: E9 Equipe: o Eduardo no centro, a equipe ao lado.
- Cabeçalho: **Equipe** · Eduardo · Dono. `BARBEARIA ALTAS HORAS`.
- **Eduardo Candido** (inicial E em círculo branco) · Fundador · agenda principal · desde 1997 `DONO` · **Rafael Teste** · Acesso ativo · vê só a própria agenda · **Bianca Teste** · Convite enviado · vence em 47 h.
- Quando a sua agenda estiver completa, a equipe atende. Você acompanha todos os horários.
- Rodapé fixo: **Convidar profissional**.

<a id="e10"></a>
## E10 · Convite gerado

[![E10](E10-convite-gerado-celular.jpg)](E10-convite-gerado-celular.jpg)

- Legenda: E10 Convite gerado: link de uso único.
- Cabeçalho: **Convidar** · Equipe. `CONVITE PARA BIANCA TESTE`.
- QR Code; link em caixa tracejada `altashoras.app/convite#9fK2…`.
- O link vale uma vez, por 48 horas. Ele aparece só agora: copie ou envie antes de fechar. Se for parar com outra pessoa, é só cancelar e gerar outro.
- Rodapé fixo: **Enviar pelo WhatsApp** (branco) · **Copiar link**.

<a id="e11"></a>
## E11 · Profissional cria o acesso

[![E11](E11-profissional-cria-o-acesso-celular.jpg)](E11-profissional-cria-o-acesso-celular.jpg)

- Legenda: E11 O profissional abre o link e cria o acesso.
- Cabeçalho: **Criar meu acesso** · Convite.
- O Eduardo convidou você para a equipe da **Barbearia Altas Horas**.
- Campos: `NOME QUE O CLIENTE VAI VER` Bianca Teste · `WHATSAPP DE ATENDIMENTO (OPCIONAL)` (11) 90000-0001 · `E-MAIL DE ACESSO` bianca@exemplo.com · `CRIE SUA SENHA` ●●●●●●●●●●●.
- Só você conhece a sua senha. Depois, entre pelo login normal.
- Rodapé fixo: **Criar meu acesso**.

<a id="e12"></a>
## E12 · Agenda do profissional

[![E12](E12-agenda-do-profissional-celular.jpg)](E12-agenda-do-profissional-celular.jpg)

- Legenda: E12 O que o profissional vê: só a própria agenda.
- Cabeçalho: **Minha agenda** · Bianca.
- Dias: qui 17 dez · sex 18 dez · **sáb 19 dez** (selecionado) · ter 22 dez. `SÁBADO, 19`.
- **10:00 · Lúcia Teste** `PAGO` · Degradê · R$ 55 · marcado pelo site · **14:00 · Cliente da Bianca** `MARCADO` · Corte clássico · marcado por ela · **16:00** `LIVRE`.
- Você gerencia os seus clientes e horários. Preços e ajustes da casa ficam aos cuidados do Eduardo.
- Rodapé fixo: **Agendar para um cliente**.

<a id="e13"></a>
## E13 · Profissional agenda um cliente

[![E13](E13-profissional-agenda-um-cliente-celular.jpg)](E13-profissional-agenda-um-cliente-celular.jpg)

- Legenda: E13 O profissional marca um cliente, com mais de um serviço.
- Cabeçalho: **Agendar cliente** · Bianca.
- Para os seus clientes, como o Eduardo faz: dá para somar serviços.
- `NOME DO CLIENTE` Cliente da Bianca. `SERVIÇOS`: Corte clássico / social · 1 hora (marcado) · Barba completa / desenhada · +1 hora (marcado) · Acabamento / sobrancelha · +1 hora.
- **Sáb, 19 · 16:00** e **Trocar**. Até 3 serviços, 1 hora cada. Só aparecem os seus horários livres.
- Rodapé fixo: Sáb, 19 · 16:00 às 18:00 · **2 h** · botão **Agendar**.

---

# F · O painel do Eduardo no computador

A visão do Eduardo e, no fim, o barbeiro da equipe marcando um cliente. Moldura de navegador; barra lateral escura à esquerda (Altas Horas / `PAINEL`, itens com ícone, e embaixo o usuário logado).

Menu lateral do Eduardo: Agenda · Reserva manual · Pendências `1` · Cadastros · Férias e folgas · Alcance · Novidades · Notificações · Auditoria. Rodapé do menu: **Eduardo Candido** / Dono.

<a id="f01"></a>
## F01 · Agenda do dia com a equipe

[![F01](F01-agenda-do-dia-com-a-equipe-computador.jpg)](F01-agenda-do-dia-com-a-equipe-computador.jpg)

- Legenda: F1 Painel no computador: a agenda do dia, com a equipe ao lado. URL `altashoras.app/painel`.
- **Terça, 15 de dezembro** · Todos os profissionais · clique num horário para ver a reserva. Botão branco **+ Fechar horário do WhatsApp**.
- Quatro números: **11** atendimentos hoje · **R$ 615** pagos · **4** horários livres · **1** devolução pendente.
- Grade com colunas **Eduardo · Rafael · Bianca** e linhas 08:00, 09:00, 10:00, 11:00, 13:00, 14:00, 15:00. Células: Marcos Teste / Degradê · pago; Cliente do Rafael / Corte · marcado; Paulo Teste / Barba · pago; Lúcia Teste / Corte + barba · até 12:00 · pago; Ana Teste / Moderno · pago; Cliente da Bianca / Corte · marcado; Ocupado · Lúcia Teste / 2ª hora; João Teste / Moderno · pago; Rui Teste / Degradê · pago; Seu Antônio / Corte + acabamento · marcado pelo Eduardo; Carla Teste / Acabamento · pago; vazios "livre" em cinza.

<a id="f02"></a>
## F02 · Reserva aberta

[![F02](F02-reserva-aberta-computador.jpg)](F02-reserva-aberta-computador.jpg)

- Legenda: F2 Uma reserva aberta ao lado da agenda.
- **Terça, 15 de dezembro** · Eduardo. Tabela `HORA` `CLIENTE` `SERVIÇO` `SITUAÇÃO`: 08:00 Marcos Teste Degradê `PAGO` · 09:00 Paulo Teste Barba completa `PAGO` · **10:00 Lúcia Teste Corte + barba (2 h) `PAGO`** (linha selecionada) · 13:00 livre · 14:00 João Teste Moderno / visagismo `PAGO` · 15:00 Seu Antônio Corte + acabamento (2 h) `MARCADO`.
- Painel à direita: **Lúcia Teste** · `TER, 15/12 · 10:00 ÀS 12:00` · Corte clássico + barba completa (2 horas · com o Eduardo · R$ 75) · Pago com Pix (ontem, às 21:14) · Cliente com conta (4º atendimento) · **Atendimento feito** (branco) · **Não compareceu** · **Cancelar pela barbearia** · Pede um motivo e libera o horário. A devolução do Pix aparece em Pendências.

<a id="f03"></a>
## F03 · Serviços e novo serviço

[![F03](F03-servicos-e-novo-servico-computador.jpg)](F03-servicos-e-novo-servico-computador.jpg)

- Legenda: F3 Serviços e preços: o Eduardo cria um serviço novo. URL `altashoras.app/painel/cadastros` (item Cadastros ativo).
- **Serviços e preços** · O que aparece no site e na hora de marcar. Tabela `SERVIÇO` `DURAÇÃO` `PREÇO` `SOMA COM OUTRO` `ATIVO`: Corte clássico / social 1 hora R$ 45 sim sim · Degradê / fade / navalhado 1 hora R$ 55 sim sim · Moderno / visagismo 1 hora R$ 60 **não** sim · Barba completa / desenhada 1 hora R$ 30 sim sim · Acabamento / sobrancelha 1 hora R$ 20 sim sim · Descoloração / platinado 1 hora R$ 80 sim sim.
- Painel **Novo serviço**: `NOME` Pigmentação de barba · `PREÇO` R$ 35,00 · `DURAÇÃO` 1 hora ▾ · Sempre em horas cheias: 1 hora, 2 horas. · chave **Ativo** (aparece para o cliente agendar) · chave **Pode somar com outro serviço** (entra como +1 hora junto com corte ou barba) · botão **Salvar serviço**.

<a id="f04"></a>
## F04 · Pendências e fechar horário do WhatsApp

[![F04](F04-pendencias-e-fechar-horario-computador.jpg)](F04-pendencias-e-fechar-horario-computador.jpg)

- Legenda: F4 Pendências de pagamento e fechar horário do WhatsApp. URL `altashoras.app/painel/pendencias` (item Pendências ativo).
- **Pendências de pagamento** · Devoluções a fazer quando a barbearia cancela um horário pago.
- **Paulo Teste** · Degradê · R$ 55 · Pix · cancelado pela barbearia em 14/12 · botões **Registrar devolução** e **Falar com o Paulo**. **Ana Teste** · Barba completa · R$ 30 · devolvido em 02/12 `DEVOLVIDO`. Faça a devolução pelo app do banco e registre aqui. Fica no histórico.
- Painel **Fechar horário combinado no WhatsApp** · A reserva já nasce confirmada e sem cobrança. `NOME (OPCIONAL)` Seu Antônio · `SERVIÇOS` Corte clássico + acabamento · 2 horas · + Adicionar outro serviço · `DIA E HORA` Qua, 16/12 · 15:00 às 17:00 · `PROFISSIONAL` Eduardo Candido · `OBSERVAÇÃO (OPCIONAL)` Prefere tesoura · botão **Fechar horário**.

<a id="f05"></a>
## F05 · Férias e folgas

[![F05](F05-ferias-e-folgas-computador.jpg)](F05-ferias-e-folgas-computador.jpg)

- Legenda: F5 Férias e folgas: marcar dias sem atendimento. URL `altashoras.app/painel/folgas`.
- **Janeiro de 2027** · Eduardo · dias marcados em branco estão fechados. Calendário D S T Q Q S S com 4 a 10 em branco.
- Painel **Nova folga ou férias**: `DE` Seg, 04/01/2027 · `ATÉ` Dom, 10/01/2027 · `MOTIVO (SÓ VOCÊ VÊ)` Férias · botão **Marcar folga** · Nesses dias, o site não mostra os seus horários.

<a id="f06"></a>
## F06 · Equipe e convite

[![F06](F06-equipe-e-convite-computador.jpg)](F06-equipe-e-convite-computador.jpg)

- Legenda: F6 Equipe: convidar um profissional. URL `altashoras.app/painel/equipe`.
- **Equipe** · Quando a sua agenda estiver completa, a equipe atende. Você acompanha todos os horários.
- **Eduardo Candido** · Fundador · agenda principal · desde 1997 `DONO` · **Rafael Teste** · Acesso ativo · vê só a própria agenda · botão **Desligar** · **Bianca Teste** · Convite enviado · vence em 47 h · botão **Cancelar convite**.
- Painel **Convite para Bianca Teste**: QR Code · `altashoras.app/convite#9fK2…` · Vale uma vez, por 48 horas. Aparece só agora. · **Enviar pelo WhatsApp** (branco) · **Copiar link**.

<a id="f07"></a>
## F07 · Barbeiro da equipe agenda um cliente

[![F07](F07-barbeiro-da-equipe-agenda-um-cliente-computador.jpg)](F07-barbeiro-da-equipe-agenda-um-cliente-computador.jpg)

- Legenda: F7 Barbeiro da equipe no computador: marcar um cliente, somando serviços como o Eduardo. URL `altashoras.app/painel/agenda`.
- Menu lateral do barbeiro: **Minha agenda** (ativo) · + Agendar cliente. Rodapé: **Bianca Teste** / Equipe · vê só a própria agenda.
- **Minha agenda · sábado, 19** · Você marca os seus clientes aqui. O Eduardo acompanha tudo no painel dele.
- Lista com a hora num círculo: 10:00 · Lúcia Teste / Degradê · marcado pelo site · pago · 14:00 · Cliente antigo da Bianca / Corte clássico · marcado por ela · **16:00 às 18:00 · Cliente da Bianca** / Corte + barba · 2 horas · marcando agora (destacado) · 18:00 Livre.
- Painel **Agendar um cliente**: `NOME DO CLIENTE` Cliente da Bianca · `WHATSAPP (OPCIONAL)` (11) 90000-0000 · Corte clássico 1 hora ✓ · Barba completa +1 hora ✓ · Sobrancelha +1 hora · Sábado, 19 · 16:00 às 18:00 · 2 h · Até 3 serviços, 1 hora cada: corte + barba, corte + sobrancelha ou os três. Sem cobrança pelo site. · botão **Agendar**.
