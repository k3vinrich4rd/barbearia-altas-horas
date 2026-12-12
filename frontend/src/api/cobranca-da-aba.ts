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

const METODOS = new Set(["PIX", "CARTAO_CREDITO"]);
const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** O que vem do sessionStorage é só um palpite: confere o formato e se é da reserva desta rota antes de usar. */
function formatoValido(reservaId: string, v: unknown): v is Cobranca {
  if (!ehObjeto(v)) return false;
  if (v.reservaId !== reservaId || typeof v.id !== "string" || typeof v.status !== "string") return false;
  if (typeof v.metodo !== "string" || !METODOS.has(v.metodo) || typeof v.valorCentavos !== "number") return false;
  if (v.pix != null && (!ehObjeto(v.pix) || typeof v.pix.copiaECola !== "string")) return false;
  if (v.cartao != null && (!ehObjeto(v.cartao) || typeof v.cartao.urlCheckout !== "string")) return false;
  return true;
}

export function lerCobranca(reservaId: string): Cobranca | undefined {
  const emMemoria = memoria.get(reservaId);
  if (emMemoria) return emMemoria;
  try {
    const bruto = sessionStorage.getItem(PREFIXO + reservaId);
    if (!bruto) return undefined;
    const lido: unknown = JSON.parse(bruto);
    if (formatoValido(reservaId, lido)) return lido;
    sessionStorage.removeItem(PREFIXO + reservaId); // lixo ou de outra reserva: não vale
    return undefined;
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
