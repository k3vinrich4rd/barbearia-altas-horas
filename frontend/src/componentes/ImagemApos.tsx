"use client";
// LCP da home: a foto do herói e o logo do cabeçalho não são o maior elemento da tela (o título é) e, mesmo assim, eram pedidos
// junto com o CSS e o JS. Aqui a imagem vai no HTML (alt, srcset, width e height), mas fica `display: none` até o evento `load`
// (+ uma pausa curta): imagem preguiçosa sem caixa de layout não é baixada. Depois do primeiro quadro a classe sai e o arquivo
// é pedido. O CSS (fidelidade-site.css) segura o lugar com o mesmo tamanho, então o layout não muda (CLS zero).
import Image, { type ImageProps } from "next/image";
import { useAposCarregar } from "./useAposCarregar";

export function ImagemApos({ pausaMs = 350, className, ...imagem }: ImageProps & { pausaMs?: number }) {
  const pronta = useAposCarregar(pausaMs);
  return <Image {...imagem} className={pronta ? className : [className, "imagem-adiada"].filter(Boolean).join(" ")} />;
}
