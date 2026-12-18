// Sai do site na mesma aba (o checkout do cartão, A51). Fica num módulo à parte para os testes trocarem por um espião.
export function irParaForaDoSite(url: string): void {
  window.location.assign(url);
}

/** Só endereço http(s): nunca `javascript:` nem `data:` vindo de uma resposta. */
export const enderecoSeguro = (url: string | undefined | null): url is string => Boolean(url && /^https?:\/\//i.test(url));
