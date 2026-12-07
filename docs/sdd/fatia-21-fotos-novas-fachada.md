# Fatia 21 · Fotos novas da fachada (herói e “Onde estamos”, 04/12/2026)

| | |
|---|---|
| **Status** | aprovada pelo Kevin em 04/12/2026 (19:04) · implementada e mesclada na `develop` (3159c59, PR #194) |
| **Base** | `develop` (3159c59, após o merge da fatia 21) |
| **Origem** | spec “fatia fotos novas” (Drive, 04/12/2026), critérios A1 a A7 |
| **Decisão** | D230 (A2): no desktop, a foto nova SUBSTITUI a atual (fachada-sem-tv / salao-vitrine-sem-tv) |
| **Não cobre** | fotos da trajetória; apresentação do beta |

## 1. Objetivo · Usuários · Fora do escopo
- **Objetivo:** mostrar a porta real da barbearia, com o logo e o número 313, no herói e em “Onde estamos”, para quem chega reconhecer a fachada na rua.
- **Usuários:** visitante no celular (principal) e no computador.
- **Fora do escopo:** fotos da trajetória; anúncio do beta.

## 2. Premissas
- O Eduardo autorizou as fotos (01/12/2026). O endereço (313, Rua São Judas Tadeu) é público e pode aparecer.
- Conferido com zoom: não há pessoas, rostos, crianças nem placas de carro nas duas fotos; nada foi pixelado.
- Sem desfoque: o recorte é feito no tamanho original, sem ampliar. Os originais (`fachada-frente-perto.jpg`, `fachada-rua-inteira.jpg`) ficam fora do repositório.
- Os WebP saem sem metadado nenhum (sem EXIF, GPS, XMP nem ICC), conferido com `exiftool`.

## 3. Arquivos

| Arquivo | Origem | Recorte | Medidas | Peso |
|---|---|---|---|---|
| `docs/assets/fachada-frente.webp` | `fachada-frente-perto.jpg` | 4:5, começa um pouco acima da grade branca; os dois selos e a faixa no terço de baixo, com margem; janelas de cima cortadas | 928 × 1160 | 146.014 bytes (≈143 KB) |
| `docs/assets/fachada-rua-313.webp` | `fachada-rua-inteira.jpg` | 3:4, do número 313 na parede até a calçada | 555 × 740 | 71.878 bytes (≈70 KB) · **atualizado na Fatia 22 (A2, D231): 450 × 740, 59.132 bytes, para tirar os canos da parede** |

**Desvio de largura aceito (04/12/2026):** a foto do herói tem **928 px** de largura, não os ~1080 px da spec, porque o recorte 4:5 com os dois logos inteiros só tem 928 px no original, e ampliar até 1080 borraria a foto (A1 pede “sem desfoque”).

## 4. Decisão (D230)
No desktop, a foto nova **substitui** a atual (fachada-sem-tv / salao-vitrine-sem-tv). Um comportamento só:
- o herói mostra `fachada-frente.webp` em todas as larguras, no lugar do selo do logo (que era decorativo);
- “Onde estamos” mostra `fachada-rua-313.webp` no lugar da vitrine.

Os arquivos antigos ficam no repositório (README e galeria), mas saem da home. A A7 da Fatia 16 (“o herói não tem foto”) é substituída pela A2 desta fatia.

## 5. Textos exatos (A4)

| Foto | `alt` |
|---|---|
| `fachada-frente.webp` | `Fachada da Barbearia Altas Horas, no número 313 da Rua São Judas Tadeu, com o logo nas portas de vidro.` |
| `fachada-rua-313.webp` | `Prédio da barbearia visto da rua, com o número 313 na parede.` |

## 6. Critérios de aceite

| # | Onde | Critério | Teste |
|---|---|---|---|
| A1 | Home (herói) | No celular, o herói usa a fachada de perto em 4:5, começando um pouco acima da grade branca, com os logos no terço de baixo e as janelas de cima cortadas. WebP sem ampliar, até 200 KB, sem desfoque e sem metadado. | `fotos-novas-fachada.test.tsx` · `fotos-novas-fachada.spec.ts` (360 e 1280) |
| A2 | Home (herói no computador) | A foto nova substitui fachada-sem-tv / salao-vitrine-sem-tv (D230). Um comportamento só: uma imagem no herói, sem o selo, e nenhuma das fotos antigas na home. | `fotos-novas-fachada.test.tsx` |
| A3 | Onde estamos | O prédio visto da rua entra como a foto de “Onde estamos”, em 3:4, do número 313 até a calçada. WebP até 200 KB, sem desfoque. | `fotos-novas-fachada.test.tsx` · `fotos-novas-fachada.spec.ts` (360 e 1280) · substituído pela Fatia 22 (A2): o recorte deixa de ser 3:4 para tirar os canos; o 313 e o logo da porta continuam inteiros · substituído pela Fatia 23 (A12): em “Onde estamos” a foto da rua virou a fachada desenhada |
| A4 | Herói e Onde estamos | Os `alt` são exatamente os da seção 5. | `fotos-novas-fachada.test.tsx` |
| A5 | Herói | Na foto 1 os dois selos redondos e a faixa ficam inteiros, sem corte no anel. Sem desfoque nem pixelação da fachada ou dos logos; o CSS não recorta nem filtra a imagem. | `fotos-novas-fachada.test.tsx` · `fotos-novas-fachada.spec.ts` |
| A6 | Herói e Onde estamos (celular) | A barra fixa “Agendar horário” não cobre a base das fotos novas (bounding box a 360 e 1280). Axe WCAG 2.2 AA sem violação. | `fotos-novas-fachada.spec.ts` (360 e 1280) |
| A7 | Lighthouse mobile (herói e Onde estamos) | A 360 px o LCP é o título, não a foto; a foto do herói não tem preload. A foto tem até 200 KB, e os dois `alt` vêm no HTML. | `fotos-novas-fachada.test.tsx` · `fotos-novas-fachada.spec.ts` |

## 7. Acessibilidade e desempenho
- `next/image` com `width` e `height` reais (sem CLS) e `sizes`. A foto do herói fica sem preload (sem `priority`): no celular o LCP é o título, e o preload dos 146 KB piorava o LCP em ~280 ms no Lighthouse mobile.
- A foto da rua tem largura máxima de 24rem, para aparecer inteira sem faixa vazia ao lado.
- Nada de estilo inline. Lighthouse da home sem piora no LCP em relação à `develop`.

## 8. Testes e CI
- Vitest: `frontend/src/telas/fotos-novas-fachada.test.tsx`. E2E: `frontend/e2e/fotos-novas-fachada.spec.ts`, a 360 e 1280 px.
- CI: `sh scripts/conferir-spec.sh 21 --exigir`.
