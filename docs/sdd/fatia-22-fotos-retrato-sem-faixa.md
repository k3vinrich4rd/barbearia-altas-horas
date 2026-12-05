# Fatia 22 · Fotos retrato preenchem a caixa (Eduardo na moto e fachada da rua)

| | |
|---|---|
| **Status** | aprovada pelo Kevin em 05/12/2026 · implementada na branch `feature/ux-foto-eduardo-moto` |
| **Base** | `develop` (e4aa508) |
| **Decisão** | D231 (melhoria de UX): a caixa segue a proporção da foto; recorte novo da fachada, sem os canos |
| **Não cobre** | recorte novo da foto do Eduardo; fotos da trajetória além da moto; o herói (fachada de perto) |

## 1. Objetivo · Usuários · Fora do escopo
- **Objetivo:** nas duas fotos verticais da home (Eduardo na moto, em "Quem somos", e a porta com o 313, em "Onde estamos"), a pessoa vê a foto preenchendo a caixa, sem faixa escura dos lados. Na fachada, os canos da parede ao lado da porta saem do enquadramento.
- **Usuários:** visitante no celular (360) e no computador (1280).
- **Fora do escopo:** recortar de novo a foto do Eduardo (ele e a moto já estão inteiros); desfocar ou escurecer o fundo dessa foto; trocar o alt da fachada.

## 2. Decisão (D231)
A melhor opção de UX, nas duas larguras, é **a caixa seguir a proporção da foto**. Recortar o Eduardo (4:5) ou a porta para um formato largo cortaria a moto, a pessoa ou o logo. A foto não é ampliada. Largura e altura reais no `next/image`, para não ter CLS.

## 3. Recorte da fachada
A foto `docs/assets/fachada-rua-313.webp` é refeita a partir de `fachada-rua-inteira.jpg` (1200 × 1600), sem ampliar, no recorte `(490, 860, 940, 1600)` → **450 × 740** (59.132 bytes). O 313 da parede e o logo da porta ficam inteiros; os canos (e a caixa e os fios da folga da parede) saem pela direita. O alt permanece o da Fatia 21 (A4): `Prédio da barbearia visto da rua, com o número 313 na parede.` Sem EXIF, GPS, XMP nem ICC. O original continua fora do repositório.

A Fatia 21 pedia 3:4 (555 × 740). O recorte que tira os canos e guarda o 313 não fecha 3:4; a proporção nova é 45:74. A A3 da Fatia 21 fica substituída pela A2 desta fatia.

A foto do Eduardo (`eduardo-no-salao-antigo.jpg`, 600 × 750) **não muda**.

## 4. Critérios de aceite

| # | Onde | Critério | Teste |
|---|---|---|---|
| A1 | Quem somos | A foto do Eduardo na moto preenche a caixa: a caixa tem a mesma proporção do arquivo (4:5), sem faixa dos lados, a 360 e a 1280. O arquivo não é recortado de novo. | `fotos-retrato-sem-faixa.test.tsx` · `fotos-retrato-sem-faixa.spec.ts` (360 e 1280) |
| A2 | Onde estamos | A fachada da rua usa o recorte novo, sem os canos, com o 313 e o logo da porta inteiros, e preenche a caixa do mesmo jeito. WebP de até 200 KB, sem metadado, sem ampliar. O alt é o da Fatia 21 (A4). | `fotos-retrato-sem-faixa.test.tsx` · `fotos-retrato-sem-faixa.spec.ts` (360 e 1280) · substituído pela Fatia 23 (A12): em “Onde estamos” a foto da rua virou a fachada desenhada; o arquivo continua conferido |
| A3 | Quem somos e Onde estamos | A barra fixa “Agendar horário” não cobre a base das duas fotos (bounding box a 360 e 1280). Axe WCAG 2.2 AA sem violação. | `fotos-retrato-sem-faixa.spec.ts` (360 e 1280) |
| A4 | As duas fotos | `next/image` com largura e altura reais (sem CLS) e `sizes`. Sem estilo inline novo. | `fotos-retrato-sem-faixa.test.tsx` · substituído pela Fatia 23 (A12): a fachada desenhada tem viewBox fixo e aspect-ratio no CSS; a foto do Eduardo segue com largura e altura reais |

## 5. Acessibilidade e desempenho
- Foto de pessoa aparece inteira (sem `object-fit: cover`).
- `prefers-reduced-motion` já zera transição e animação no site; esta fatia não acrescenta movimento.
- Lighthouse da home sem piora no LCP em relação à `develop`.

## 6. Testes e CI
- Vitest: `frontend/src/telas/fotos-retrato-sem-faixa.test.tsx`. E2E: `frontend/e2e/fotos-retrato-sem-faixa.spec.ts`, a 360 e 1280 px.
- CI: `sh scripts/conferir-spec.sh 22 --exigir`.
