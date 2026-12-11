// Guarda a cobrança recém-criada para a tela do pagamento (Fatia 25C-2): o copia e cola do Pix e o endereço do cartão só vêm
// na resposta do POST (a API não tem GET de cobrança). Fica na memória da aba e no sessionStorage da aba (some ao fechá-la),
// para recarregar /agendar/pagamento/[id] ou voltar do checkout do cartão não perder o Pix nem o link. NUNCA entra aqui o CPF
// nem o `cpfMascarado` (que traz os 2 últimos dígitos): só o que é do pagamento em si. Nada vai em URL nem em log.
import type { components } from "./schema";

type Cobranca = components["schemas"]["Cobranca"];

const PREFIXO = "altas-horas:cobranca:";
const memoria = new Map<string, Cobranca>();

/** Só os campos do pagamento; o resto (inclusive o CPF mascarado) fica de fora. */
function semDadoPessoal(c: Cobranca): Cobranca {
  const { id, reservaId, status, metodo, valorCentavos, pix, cartao } = c;
  return { id, reservaId, status, metodo, valorCentavos, pix, cartao };
}

export function guardarCobranca(reservaId: string, cobranca: Cobranca): void {
  const limpa = semDadoPessoal(cobranca);
  memoria.set(reservaId, limpa);
  try {
    sessionStorage.setItem(PREFIXO + reservaId, JSON.stringify(limpa));
  } catch {
    // armazenamento indisponível: vale a memória
  }
}

export function lerCobranca(reservaId: string): Cobranca | undefined {
  const emMemoria = memoria.get(reservaId);
  if (emMemoria) return emMemoria;
  try {
    const bruto = sessionStorage.getItem(PREFIXO + reservaId);
    return bruto ? (JSON.parse(bruto) as Cobranca) : undefined;
  } catch {
    return undefined;
  }
}

export function esquecerCobranca(reservaId: string): void {
  memoria.delete(reservaId);
  try {
    sessionStorage.removeItem(PREFIXO + reservaId);
  } catch {
    // nada a fazer
  }
}

/** Só para os testes: esvazia a memória e o sessionStorage da aba. */
export function limparCobrancasDaAba(): void {
  memoria.clear();
  try {
    sessionStorage.clear();
  } catch {
    // nada a fazer
  }
}
