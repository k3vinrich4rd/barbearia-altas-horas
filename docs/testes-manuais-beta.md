# Roteiro de testes manuais do beta · visitante

Passo a passo para abrir o [site publicado](https://barbearia-altas-horas.vercel.app) e percorrer o caminho de quem chega sem conta. A persona é a **Lúcia Teste**. Siga do início ao fim, na ordem. Em cada passo, a coluna **Confira** é o que a tela precisa mostrar.

| | |
|---|---|
| Para quem | alguém que vai clicar no beta, sem Docker e sem terminal |
| O que cobre | barra de acessibilidade, home (telas A01–A08 no computador e B01–B08 no celular), agendar sem cadastro, pagamento simulado, confirmação, consulta da reserva e a regra de cancelamento e remarcação |
| O que fica de fora | painel do Eduardo, senha, convite de barbeiro e qualquer chamada com `curl` (isso está no [guia de testes](guia-testes.md)) |

> [!IMPORTANT]
> O site está em **beta**. Pix e cartão são **simulados**: nenhum dinheiro sai da conta. Mesmo assim, **Simular pagamento** confirma o horário na agenda de verdade do beta. A Lúcia **não consegue cancelar nem remarcar** depois (regra R18). Escolha um horário que a barbearia possa dispensar, de preferência longe, e avise quem cuida do ambiente antes de concluir.

> [!CAUTION]
> Este arquivo não tem senha, token, string de conexão nem dado de pessoa real. Não cole credencial nenhuma aqui. Se precisar entrar no painel ou numa conta de teste, use a senha do **seu** ambiente e não a escreva neste roteiro.

## Dados da Lúcia Teste

Use só estes dados. São fictícios, no padrão do projeto (nome de teste, e-mail de exemplo, telefone óbvio).

| Campo | O que digitar |
|---|---|
| Nome | `Lúcia Teste` |
| E-mail | `lucia@exemplo.com` |
| WhatsApp | `11900000000` |
| CPF | `111.222.333-96` |

O CPF é sintético: a base `111222333` mais os dígitos verificadores, do mesmo tipo que o gerador de teste do projeto. Não é documento de ninguém. A tela pede o CPF só para gerar a cobrança, avisa que **não guarda o número** e esvazia o campo depois do envio. Não troque por um CPF real.

O e-mail `lucia@exemplo.com` não recebe mensagem. O código e o link da reserva aparecem **na própria tela** de confirmação. Copie os dois antes de sair.

O WhatsApp da barbearia não entra neste roteiro. Os botões **Combinar pelo WhatsApp**, **Chamar no WhatsApp** e **Falar com o Eduardo** abrem o aplicativo com a mensagem pronta; o número vem da agenda e a página não o escreve. Não envie a mensagem, a menos que você queira falar com a barbearia de verdade.

## Mapa

| Passo | Tela | Endereço |
|---|---|---|
| 1 | Barra de acessibilidade (em todas as páginas) | topo do site |
| 2 | Home, de cima a baixo | `/` |
| 3 | Escolha do serviço e do horário | `/agendar` |
| 4 | Seus dados e forma de pagamento | `/agendar/dados` |
| 5 | Pix simulado | `/agendar/pagamento/…` |
| 6 | Confirmação | `/agendar/confirmacao/…` |
| 7 | Consultar reserva | `/reserva` |
| 8 | Cancelar e remarcar | não existe botão |
| 9 | Horários livres pelo WhatsApp (não reserva) | `/agendar?via=whatsapp` |

No computador o resumo **Seu agendamento** fica ao lado. No celular ele fica fixo embaixo. Os três passos do agendamento pago são **1 · Horário**, **2 · Pagamento** e **3 · Confirmação**.

---

## 1. Barra de acessibilidade

A região se chama **Recursos de acessibilidade** e fica no topo, em qualquer página.

1. Abra `https://barbearia-altas-horas.vercel.app`.
2. No computador, os botões já estão visíveis. No celular, toque em **Acessibilidade** (o botão abre e fecha; o rótulo do leitor de tela muda com o estado).
3. Toque, nesta ordem, e olhe a página:
   1. **A+** (o texto visível é `A+`; o leitor de tela diz "Aumentar o tamanho do texto"). Repita até a letra parar de crescer. Os degraus são 100%, 110%, 125% e 150%.
   2. **Tema claro**. O fundo passa de preto para branco.
   3. **Alto contraste**. Texto e bordas ficam mais fortes.
   4. **Sem animação**.
4. Vá até **Agendar** no topo e volte para a home.

**Confira**

- No celular, com o painel fechado, a primeira tela não fica tomada pelos quatro botões.
- Cada opção de tema, contraste e animação fica marcada (pressionada) enquanto está ligada.
- **A−** desliga no menor tamanho e **A+** desliga no maior.
- As escolhas continuam iguais depois de trocar de página. O padrão da marca, sem nada salvo, é tema escuro e texto em 100%.
- No fim do roteiro, se quiser deixar o navegador como encontrou: **A−** até o mínimo e desligue **Tema claro**, **Alto contraste** e **Sem animação**.

## 2. A página inicial

Role a home inteira. No computador o menu do cabeçalho mostra **Como marcar**, **Serviços**, **O salão**, **Trajetória** e **Onde estamos**, mais **Entrar** e **Agendar**. No celular o cabeçalho mostra a marca e **Entrar**; **Menu** abre as seções (e **Fechar menu** recolhe).

A ordem das seções é fixa. Os códigos A01–A08 são as telas do computador (1440 px). B01–B08 são as mesmas seções no celular (390 px). O rodapé do PDF ("versão final · N/55") não aparece no site.

### A01 / B01 · Topo

**Confira**

- Rótulo **Barbearia em Osasco · desde 1997**.
- Título **Seu horário com o Eduardo,** *garantido.*
- Texto: "Escolha o serviço, veja os horários livres e pague na hora, por Pix ou cartão, com conta ou sem cadastro. Pagou, o horário é seu."
- Botão branco **Agendar sem cadastro** (vai para `/agendar`) e, se a agenda tiver WhatsApp do Eduardo, o botão de contorno **Combinar pelo WhatsApp**. Sem número vindo da agenda, esse botão não aparece.
- Três fatos: **Ter a sáb** 7h às 22h · último horário às 21h · **60 min** por atendimento · **Pix ou cartão** confirmação na hora.
- Foto da porta com o selo **Est. 1997 Osasco** e a faixa xadrez no fim do bloco.
- Não há a linha "Próximo horário livre" neste topo. O próximo horário livre aparece depois, na tela de agendar.

### A02 / B02 · Números

**Confira** os quatro números: **1997** atendendo em Osasco · **30+** anos de ofício · **2** prêmios em 2017 · **1** cliente por vez. A frase é *Um cliente por vez. Hora marcada.* / *Do jeito que é desde 1997.* O rótulo é **Barbearia Altas Horas · Jardim Bonança**.

### A03 / B03 · Como marcar

Âncora `#como-marcar`. Rótulo **01 Como marcar**. Título **Três jeitos de garantir** *o seu horário*.

| | Cartão | Botão | Para onde vai |
|---|---|---|---|
| i | **Com conta** · Criar conta e agendar | **Criar conta ou entrar** | `/entrar` |
| ii | **Sem cadastro** · Agendar sem cadastro (o cartão em destaque, o mais rápido) | **Agendar sem cadastro** | `/agendar` |
| iii | **Pelo WhatsApp** · Combinar com o Eduardo | **Ver horários livres** | `/agendar?via=whatsapp` |

O texto do cartão sem cadastro é: "Só nome, e-mail e WhatsApp. Pague pelo site e receba o link da reserva."

**Confira** também os quatro passos: *Primeiro* escolha o serviço · *Depois* veja os horários livres · *Em seguida* pague por Pix ou cartão · *Pronto* receba a confirmação.

O caminho deste roteiro é o **ii**. O **iii** fica para o [passo 9](#9-horários-livres-pelo-whatsapp-não-reserva). Não crie conta neste passeio: o passo com conta pediria uma senha, e este arquivo não traz nenhuma.

### A04 / B04 · Serviços

Âncora `#servicos`. Rótulo **02 Serviços**. Título **Tabela de** *preços*. O apoio diz que todos os atendimentos têm 60 minutos, com um cliente por vez.

Os nomes e os preços vêm da agenda. No catálogo que entrou com o beta (e que o painel pode ter alterado depois), a tabela mostra, nesta ordem:

| Serviço na agenda | Duração | Na tabela | Regra |
|---|---|---|---|
| **Cabelo** (subtítulo na tabela) | | | |
| Corte clássico / social | 60 min | R$ 45 | um corte por horário |
| Degradê / fade / navalhado | 60 min | R$ 55 | um corte por horário |
| Moderno / visagismo | 60 min | R$ 60 | um corte por horário (agora soma com os outros serviços) |
| Corte na tesoura | 60 min | R$ 60 | um corte por horário |
| Corte na máquina | 60 min | R$ 40 | um corte por horário |
| Cabeça raspada na navalha | 60 min | R$ 45 | um corte por horário |
| Corte infantil (até 12 anos) | 60 min | R$ 40 | um corte por horário |
| Desenho / risco no cabelo | 60 min | R$ 20 | soma com tudo |
| Penteado / finalização | 60 min | R$ 35 | soma com tudo |
| Penteado para evento (noivo, formatura) | 60 min | R$ 60 | soma com tudo |
| Lavagem e massagem capilar | 60 min | R$ 30 | soma com tudo |
| Acabamento / sobrancelha | 60 min | R$ 40 | soma com tudo; aparece também em Barba ("também em Barba") |
| **Barba** | | | |
| Barba completa / desenhada | 60 min | R$ 40 | uma barba principal por horário |
| Barboterapia (toalha quente) | 60 min | R$ 60 | uma barba principal por horário |
| Contorno de barba | 60 min | R$ 30 | uma barba principal por horário |
| Pigmentação de barba | 60 min | R$ 50 | soma com tudo |
| Hidratação de barba | 60 min | R$ 40 | soma com tudo |
| **Tratamentos** | | | |
| Hidratação capilar | 60 min | R$ 45 | soma com tudo |
| Pigmentação de cabelo | 60 min | R$ 50 | soma com tudo |
| Luzes / reflexo | 60 min | R$ 100 | soma com tudo |
| Descoloração / platinado | 60 min | R$ 80 | soma com tudo |
| Selagem / relaxamento | 60 min | R$ 90 | soma com tudo |

Cada linha tem o link **Agendar**, que abre `/agendar` já com aquele serviço. Enquanto a agenda responde, pode aparecer "Abrindo a agenda do Eduardo… os horários aparecem em instantes."

**Confira:** 22 linhas em três grupos (Cabelo 12, Barba 5, Tratamentos 5), cada uma com nome, 60 min e preço sem os centavos `,00`. Se a tela mostrar outro preço, vale a tela: o Eduardo muda isso no painel, sem deploy.

### A05 / B05 · O salão

Âncora `#o-salao`. Rótulo **03 O salão**. Título **Onde o Eduardo** *atende*. Fotos do salão e da fachada, sem rosto de cliente.

### A06 / B06 · Trajetória

Âncora `#quem-somos` (no menu o item se chama **Trajetória**). Rótulo **04 Quem somos**. Título **Mais de 30 anos de** *tesoura e navalha*. Linha do tempo: **1994** Começa no ofício · **1997** Abre a Altas Horas · **2017** Dois prêmios · **Hoje** Agenda on-line, 24 horas. Prêmios: **Prêmio Barbeiros do Brasil** (2017) e **Prêmio Master Barber** · Êxito Profissional (2017). O botão **Ouvir a trajetória** lê em português e, enquanto fala, passa a **Pausar**.

### A07 / B07 · Pagamento e onde estamos

Faixa de quatro itens: **Pix em 3 minutos** e mais tempo, se precisar · **Pagou, é seu** horário reservado na hora · **Na sua agenda** arquivo para o calendário · **Dúvida?** fale direto com o Eduardo.

Âncora `#onde-estamos`. Rótulo **05 Onde estamos**. Título **Jardim Bonança,** *Osasco*.

**Confira**

- Endereço: Rua São Judas Tadeu, 313 · Jardim Bonança · Osasco · SP.
- Horário: terça a sábado, 7h às 22h (último horário às 21h) · almoço 12h às 13h · domingo e segunda fechado.
- Contato: **WhatsApp do Eduardo**, sem o número escrito na página.
- **Abrir no mapa** (branco) e **Chamar no WhatsApp** (contorno). Não envie a mensagem.

### A08 / B08 · Chamada final e rodapé

Rótulo **Sua vez**. Título **Marque agora.** *Leva menos de um minuto.* Botões: **Agendar sem cadastro**, **Criar conta ou entrar**, **Combinar pelo WhatsApp**.

**Confira o rodapé:** © Barbearia Altas Horas · Rua São Judas Tadeu, 313 · Osasco · desde 1997, e os links **Consultar reserva** (`/reserva`), **Privacidade**, **Meus agendamentos** e **Entrar**. **Consultar reserva** não fica no menu do topo; fica aqui.

## 3. Serviço e horário

1. Clique em **Agendar sem cadastro** (no topo, no cartão ii ou na chamada final).
2. A página `/agendar` abre com o sobretítulo **Agenda · Eduardo Candido**, o passo **1 · Horário** marcado e o título **Escolha o serviço e o horário**. O texto logo abaixo diz: "Sem cadastro: só nome, e-mail e WhatsApp no próximo passo."
3. Em **Serviços**, marque **Corte clássico / social** (60 min · R$ 45,00). No celular, o serviço escolhido vira um cartão com **Trocar**. No computador, a lista começa com três serviços e **+ Ver todos os serviços** abre o resto. Acima da lista há as abas **Todos · Cabelo · Barba · Tratamentos** (setas, Home e End mudam de aba; o Acabamento / sobrancelha está em Cabelo e em Barba; o que você marcou continua à vista em qualquer aba).
4. Opcional, se quiser ver a soma: **+ Adicionar outro serviço**. Dá para somar até **4**. Cada um ocupa horas seguidas. Regra: **só um corte por horário** e **só um serviço de barba principal** (Barba completa, Barboterapia ou Contorno); marcado um, os outros do mesmo grupo ficam desligados com o motivo escrito. O resto soma. Corte clássico + barba completa fica 2 horas e R$ 85. Exemplo de 4 serviços: Descoloração + Corte clássico + Barba completa + Acabamento / sobrancelha = 4 horas e **R$ 205**; o 5º fica desligado. Para este roteiro, siga só com o corte.
5. Em **Próximo dia livre**, escolha um dia de terça a sábado que ainda tenha vaga. O primeiro dia com horário pode já vir marcado. Há também o botão **Próximo livre:** com o dia e a hora.
6. Em **Horários de …**, escolha uma hora cheia que esteja livre.

**Confira**

- Domingo e segunda não oferecem hora. O texto de dia fechado é "Fechado nesse dia. Veja o próximo dia com horário." e, no toque, "Fechado aos domingos e segundas."
- As horas livres são 07:00, 08:00, 09:00, 10:00 e 11:00 de manhã e, depois do almoço, 13:00, 14:00, 15:00, 16:00, 17:00, 18:00, 19:00, 20:00 e 21:00. Não existe horário :30. O último começo é 21:00 porque o expediente vai até 22h e o serviço dura 60 min. A **Noite** é 18:00, 19:00, 20:00 e 21:00.
- Os horários ficam em **Manhã**, **Tarde** e **Noite**, debaixo do nome **Eduardo Candido**, com a contagem "N horários livres". Entre o primeiro e o último horário livre, um buraco (hora ocupada) aparece como chip desligado; o leitor de tela diz "indisponível". O almoço não é um chip de 12:00: entra a faixa **Fechado · 12h às 13h**.
- Hora já passada no dia de hoje não aparece. O campo **Outro dia** escolhe uma data fora da fila. O calendário não passa da data-limite (365 dias à frente, salvo o painel tenha mudado).
- **Continuar** só habilita com serviço e horário. Desabilitado, ele é branco com borda preta tracejada e texto preto (legível), com o cursor de "não pode"; os outros botões desabilitados seguem o mesmo padrão. O resumo **Seu agendamento** mostra serviço, duração (1 hora), **Eduardo Candido**, o dia e a hora, e o total **R$ 45**.
- Se o dia do Eduardo estiver completo e houver equipe, aparece "Os horários do Eduardo neste dia já estão completos", o próximo horário dele e a faixa **Ou …, com a equipe**. Sem o dia cheio, a equipe não aparece. Para este roteiro, marque com o Eduardo.
- Se outra pessoa pegar a mesma hora no meio do caminho, a volta mostra: "Alguém pegou esse horário agorinha. Escolha outro logo abaixo."

7. Clique em **Continuar**.

## 4. Seus dados

A página é `/agendar/dados`. Passo **2 · Pagamento**. Título **Seus dados**. O apoio diz: "Usados só para o seu agendamento." Há o link **Alterar horário**.

1. Preencha com a tabela da Lúcia:
   - **Nome:** `Lúcia Teste`
   - **E-mail:** `lucia@exemplo.com`
   - **WhatsApp:** `11900000000`
   - **CPF (o banco pede para o Pix):** `111.222.333-96`
2. A ajuda do CPF diz: "Pedimos o CPF só para gerar a cobrança. Não guardamos o número." O campo formata `000.000.000-00` enquanto você digita. Onze dígitos iguais são recusados.
3. Marque **Li e aceito a política de agendamento**. O link abre `/privacidade` em outra aba. O texto da política vigente aparece embaixo da caixa. Sem a caixa, o botão continua desligado e a ajuda diz: "Marque que leu e aceita a política de agendamento."
4. Em **Forma de pagamento**, deixe **Pix** (é o caminho principal). O cartão está no [passo 10](#10-se-escolher-cartão-em-vez-de-pix).
5. Leia a nota: "Ao gerar o Pix, o horário fica guardado por **3 minutos**." O resumo repete serviço, duração, Eduardo Candido, dia, hora e total.

Se o horário estiver a mais de 30 dias, aparece **Confira a data:** com o dia por extenso e a frase "Depois de pagar, não há cancelamento nem devolução." Marque **Confirmo a data**. Sem isso o botão não segue.

**Confira** antes de enviar: não há campo de senha, não há CEP, e não há botão **Cancelar** nem **Remarcar**.

6. Clique em **Gerar Pix**. Enquanto envia, o rótulo vira **Gerando…**.

Se a agenda estiver dormindo (o beta gratuito da API adormece), pode aparecer "A agenda está acordando. Toque em Gerar Pix de novo em instantes e digite o CPF outra vez: a reserva é a mesma e o pagamento não será cobrado duas vezes." Espere e repita. Digite o CPF de novo: o campo esvazia depois de cada envio, com sucesso ou com erro.

## 5. Pagamento simulado

A página é `/agendar/pagamento/…`, ainda no passo **2 · Pagamento**. O título é **Pagar com Pix** seguido do dia e da hora.

**Confira**

- Rótulo **Seu horário fica guardado por** e um contador `mm:ss` (começa em 03:00, salvo o painel tenha mudado o prazo, que pode ir de 3 a 60 minutos). A barra esvazia junto.
- QR Code, recebedor **Barbearia Altas Horas** e valor **R$ 45,00**.
- Campo **Pix copia e cola** e o botão **Copiar código Pix**.
- A nota: "Abra o app do banco, escolha Pix copia e cola e cole o código. Confirmamos sozinhos assim que o Pix cair."
- O botão **Simular pagamento**.

Não cole o código num banco e não pague um Pix de verdade. No beta o pagamento é simulado. Clique em **Simular pagamento**.

O que você pode observar, sem precisar esperar, se quiser conhecer a tela:

- No último minuto a barra muda de forma e abre a caixa **O tempo está acabando** / "Ainda não recebemos o seu Pix. Precisa de mais tempo?" O botão **Mais 2 minutos** (o número vem da agenda; o padrão é 2 minutos) pode ser usado até 10 vezes. A linha de ajuda diz quantos pedidos restam.
- Se o tempo acabar sem pagamento, a tela esmaece, o título **O tempo para pagar acabou** aparece, e o texto diz que o Pix não vale mais e o horário foi liberado. Os botões são **Escolher horário de novo** e **Falar com o Eduardo**. Nada foi cobrado. Aí é só escolher outra hora e repetir a partir do passo 3.

**Confira** depois de simular: a página vai sozinha para a confirmação. O horário deixa de aparecer como livre para outra pessoa.

## 6. Confirmação

Endereço `/agendar/confirmacao/…`. Passo **3 · Confirmação**.

**Confira**

- Título **Pagou, o horário é** *seu.*
- A linha com o dia, a hora e **Corte clássico / social** (no computador, também "com Eduardo Candido" e o intervalo, por exemplo "das 10:00 às 11:00").
- A caixa **Código**, com **Copiar**. Esse código não é o exemplo `K7Q-29M` do desenho: o desenho usa um código fictício fixo; aqui o código é o desta reserva.
- "Guarde o código. O link da reserva foi para o seu e-mail." Como o e-mail da Lúcia é de exemplo, **copie na tela**.
- **Adicionar à minha agenda** (baixa um arquivo de calendário).
- **Falar com o Eduardo**, se houver WhatsApp na agenda. Não envie.
- Seção **Acompanhar a reserva**, com o aviso "Guarde este código: ele é a única forma de ver esta reserva." e o campo **Link para acompanhar**. O link tem a forma `/reserva#id=…&codigo=…`. Copie o link inteiro.
- Seção **E agora?**: chegar alguns minutos antes; **não há cancelamento nem remarcação pelo site**, como a Lúcia aceitou antes de pagar; se for se atrasar, avisar pelo WhatsApp (**Avisar pelo WhatsApp** / **Mandar no WhatsApp**). Não há botão de cancelar nem de remarcar.
- No cartão **Seu agendamento**: serviço, duração, Eduardo Candido, dia e hora, pagamento **Pix · pago**, total, e o botão **Voltar ao início**.

Anote ou deixe copiados o **código** e o **link**. Sem eles a Lúcia não consulta a reserva de novo: o código só aparece neste navegador, logo depois da reserva.

## 7. Consultar a reserva

1. Cole o **Link para acompanhar** na barra de endereço, ou role até o rodapé de uma página que não seja de tarefa e clique em **Consultar reserva**.
2. Se você abriu o link copiado, a página lê o número e o código, mostra a reserva e **apaga** o trecho depois do `#` do endereço (esse trecho não vai para o servidor).
3. Se entrou por **Consultar reserva** sem o link, o título é **Consultar reserva** e a dica é: "O número e o código estão na confirmação que você recebeu." Preencha **Número da reserva** (o `id` do link) e **Código da reserva** (o código copiado) e clique em **Consultar**.

**Confira**

- Título **Sua reserva**.
- Nome do serviço, "com Eduardo Candido", data e hora, preço e **Situação: Confirmado**.
- Com a reserva ainda aguardando pagamento, o botão seria **Voltar ao pagamento**. Com reserva expirada ou cancelada pela barbearia, **Escolher outro horário**. Na reserva que você acabou de pagar, nenhum dos dois.
- Não há **Cancelar** nem **Remarcar**.
- Apague um caractere do código e consulte de novo. A mensagem é **Não encontramos esta reserva.** Código errado e reserva inexistente mostram o mesmo texto.

## 8. Cancelar e remarcar

Não há esse passo no site, e o teste é confirmar a ausência.

**Confira**, na confirmação, na consulta e em **Seus dados**:

- Não existe botão nem link **Cancelar** ou **Remarcar** para a visitante.
- Antes de pagar, a caixa **Li e aceito a política de agendamento** é obrigatória. O resumo avisa: "Pagamento antecipado. Depois de pagar, não há cancelamento nem devolução."
- Em **E agora?**, a frase é: "Não há cancelamento nem remarcação pelo site, como você aceitou antes de pagar."
- A home do design final não tem mais a seção de dúvidas. A regra continua a mesma: não há cancelamento, remarcação nem devolução por desistência ou falta. Se a **barbearia** cancelar, o valor é devolvido por ela, no painel. A Lúcia não dispara isso.

Quem tem conta vê o horário em **Meus agendamentos** (`/meus-agendamentos`) e também não cancela nem remarca por lá. Há **Pagar** só enquanto o pagamento está pendente, e **Agendar de novo** para marcar outro horário. Este roteiro não cria essa conta.

## 9. Horários livres pelo WhatsApp (não reserva)

Faça este passo **antes** de gerar outro Pix, ou numa janela anônima, para não ocupar um segundo horário sem querer. Aqui nada é reservado e nada é cobrado.

1. Na home, no cartão **iii · Pelo WhatsApp**, clique em **Ver horários livres**.
2. A página é `/agendar?via=whatsapp`. Título **Horários livres do Eduardo** (o primeiro nome vem da agenda).

**Confira**

- A caixa diz: "Aqui você só consulta. O horário só fica seu quando o Eduardo confirmar."
- Não há os passos 1 · 2 · 3 nem a nota de pagamento antecipado.
- Dá para escolher serviço, dia e hora, como no passo 3.
- Com horário escolhido, o campo opcional **Seu nome** (ajuda: "O nome só vai na mensagem do WhatsApp. Não guardamos.") e o botão **Pedir este horário no WhatsApp**.
- A mensagem pronta, montada no navegador, segue este formato (o dia e a hora são os que você escolheu):

```text
Olá, Eduardo! Meu nome é Lúcia Teste.
Vi no site da Altas Horas e quero marcar:
• Serviço: Corte clássico / social (R$ 45,00 · 60 min)
• Dia: sexta, 27/11, às 07:00
Esse horário ainda está livre?
```

- Sem o nome, a primeira linha é só "Olá, Eduardo!". E-mail e telefone não entram na mensagem.
- No mesmo resumo, **Prefere pagar pelo app? Reservar este horário** volta ao fluxo dos passos 4 a 6. Não clique se você já confirmou um horário no passo 5.
- Pode abrir o WhatsApp só para ver a mensagem e fechar sem enviar.

## 10. Se escolher cartão em vez de Pix

Não faça este caminho **e** o Pix no mesmo passeio: cada um guarda um horário. Use só se estiver repetindo o roteiro no lugar do passo 4.

1. Em **Forma de pagamento**, marque **Cartão**. O rótulo do CPF passa a **CPF (o banco pede para o pagamento)**. O botão principal vira **Pagar com cartão**.
2. A nota diz que você paga na página do provedor e volta, no mesmo prazo do Pix.
3. No beta, o endereço leva a `/pagamento-simulado/…`. Título **Pagamento com cartão**. O texto diz que é o checkout simulado e que **nenhum número de cartão é pedido**.
4. O botão é **Ver a tela de confirmação (simula o pagamento aprovado)**.

**Confira:** não há campo de número, validade ou código de segurança. Depois do clique, a confirmação é a mesma do passo 6, com pagamento **Cartão · pago**.

## Se algo não bater

| O que você vê | O que fazer |
|---|---|
| "Abrindo a agenda do Eduardo…" ou "A agenda está acordando" | Espere uns segundos e toque de novo. A API do beta adormece depois de um tempo parada. |
| "Alguém pegou esse horário agorinha. Escolha outro logo abaixo." | Escolha outra hora. A primeira não é mais sua. |
| "Esse horário já passou. Escolha um horário mais para frente." | A hora ficou no passado entre a escolha e o envio. |
| "Muitas tentativas. Tente de novo daqui a X min." | O limite é por pessoa. Espere o tempo que a tela disser. Não crie várias Lúcias. |
| "Não encontramos esta reserva." | O código ou o número foi copiado incompleto. Use o link da confirmação, neste mesmo navegador. |
| O botão **Simular pagamento** não está na tela do Pix | Pare. Não pague num banco. O beta deste roteiro é o site com pagamento simulado. |
| Quer desfazer o horário confirmado | A visitante não desfaz. Quem tem o painel cancela por lá, com motivo. Não há senha de admin neste arquivo. |

Quem for repetir o mesmo fluxo pela API, com `curl` e o banco local, usa o [guia de testes](guia-testes.md) (cenário do visitante) e o [fluxo de ponta a ponta](fluxo-ponta-a-ponta.md). As telas de referência estão em `frontend/design/telas-versao-final/`.
