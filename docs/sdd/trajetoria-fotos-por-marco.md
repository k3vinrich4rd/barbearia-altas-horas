# Trajetória em fotos (fotos por marco da linha do tempo)

**Status:** pedido e fotos aprovados pelo Kevin em 30/11/2026 · **Base:** `feature/ux-fluxo-f5-o-que-fazemos` (PR empilhado no F5) · **PR:** `feature/trajetoria-fotos-eduardo`

## Objetivo · Usuários · Fora do escopo
- **Objetivo:** no lugar de uma galeria solta (que saiu no F5, cenário A), a trajetória do Eduardo ganha fotos. Cada marco da linha do tempo mostra as fotos dele, e o texto de cada marco fica mais completo, sem nenhum fato novo além do que está no README e do que se vê nas fotos.
- **Usuários:** quem visita a home, no celular primeiro, inclusive quem chega pelo LinkedIn.
- **Fora do escopo:** os parágrafos de cima (`HISTORIA`). Eles continuam na v3, idênticos à narração em áudio (VZ-4); uma v4 do texto pede uma narração nova. Também ficam fora a galeria de cortes (A18, parada) e a foto do salão em "Onde estamos" (F6).

## Triagem das fotos (critério: só o Eduardo sozinho ou o salão vazio)
| Arquivo (`docs/assets/trajetoria/`) | Origem | Marco | Tratamento |
|---|---|---|---|
| `eduardo-no-salao-antigo.jpg` | enviada pelo Kevin | **sem data** (foto solta em "Quem somos") | recorte 4:5; sai a borda direita (aventais e bandeira). O Kevin contou (30/11) que é numa barbearia de um amigo, provavelmente por volta de 2017; por isso não fica em marco nenhum e o texto alternativo não diz onde |
| `eduardo-trofeus-2017.jpg` | enviada pelo Kevin | 2017 | recorte 4:5; sai o microfone |
| `eduardo-no-salao-reformado.jpg` | Facebook da Altas Horas | Hoje | recorte 4:5; fundo sem pessoas |
| `salao-reformado.jpg` | Facebook da Altas Horas | Hoje | recorte 4:5; o porta-retrato da bancada foi desfocado |
| `eduardo-parede-do-logo.jpg` | enviada pelo Kevin | Hoje | recorte 4:5 na parede xadrez com o logo |

Ficaram de fora: uma selfie de 206 px fora da barbearia, os prints de story (com texto por cima ou de outra conta), as artes com texto, todas as fotos com cliente ou aluno, e uma foto com uma marca de produto em destaque. Todas as fotos que entraram foram salvas sem EXIF.

## Telas
- O marco escolhido mostra as fotos dele logo abaixo do detalhe, na grade e no quadro que o 2017 já usava (`grade-fotos` + `foto-inteira`, a foto inteira, sem corte). Sem legenda: o texto alternativo descreve a foto. Nenhum token ou estilo novo.
- 1994 e 1997 não têm foto. 2017 tem 3 (os dois prêmios e a prateleira de troféus) e "Hoje" tem 3. A foto da moto fica solta, abaixo dos parágrafos de "Quem somos", fora da linha do tempo e sem data.
- Os textos dos marcos falam mais do Eduardo, como o Kevin pediu em 30/11: ele como sujeito de cada marco.
- `next/image` com a largura e a altura reais do arquivo e `sizes`, sem salto de layout. A foto só carrega quando o marco é aberto.

## Textos dos marcos (fonte)
- 1994: "mais de 30 anos com a tesoura na mão" (de 1994 até hoje).
- 1997: o logo de 1997 na porta (fachada e adesivos, README); o bairro (README, "barbearia de bairro").
- Hoje: instrutor formado pela Ibel Formação (README).
- 2017: a frase "Amor na ponta da tesoura!" (README); os troféus na prateleira (foto e texto alternativo da fachada).
- Hoje: forma novos barbeiros (README, Academy); a reforma recente (dado do Kevin, 30/11/2026, registrado no README); luminárias e cadeiras (o que se vê na foto).

## Dados e LGPD
- Imagem de pessoa é dado pessoal. Só entra o Eduardo, que é o dono e o assunto do site; o Kevin aprovou as fotos em 30/11/2026. **Autorização:** o Eduardo autorizou o uso das fotos no site (o Kevin informou em 01/12/2026). Continua valendo dar crédito ao fotógrafo, se alguma foto for de profissional (Lei 9.610/98).
- A trava A20 (`fotos-no-repositorio.test.ts`) ganhou as 5 fotos na lista aprovada, e a galeria continua só com o recorte do salão.

## Critérios de aceite (Dado/Quando/Então)
| # | Dado | Quando | Então | Teste |
|---|---|---|---|---|
| TF-1 | a Trajetória | a pessoa escolhe cada marco | aparecem só as fotos daquele marco, sem legenda; 1994 e 1997 não têm foto; a foto sem data aparece fora da linha do tempo; "Hoje" mostra o Eduardo no salão reformado, o salão reformado e a parede do logo | `trajetoria-fotos.test.tsx` |
| TF-2 | o marco 2017 | a pessoa abre o marco | aparecem 3 fotos (os dois prêmios e a prateleira), só com texto alternativo | `home-historia.test.tsx` |
| TF-3 | cada foto dos marcos | o teste lê o arquivo | ele existe, a largura e a altura declaradas são as reais e as fotos novas não têm EXIF | `trajetoria-fotos.test.tsx` |
| TF-4 | os textos dos marcos | o teste lê `MARCOS` | só aparecem os anos 1994, 1997 e 2017, nenhum termo proibido (HR-3), e a reforma tem fonte no README | `trajetoria-fotos.test.tsx` |
| TF-5 | o repositório | a trava A20 roda | `docs/assets` só tem imagens aprovadas; a galeria continua só com o recorte do salão | `fotos-no-repositorio.test.ts` |
