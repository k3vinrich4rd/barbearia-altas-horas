// Formatos do painel: instante no fuso da barbearia, semana, preço em centavos e máscara do WhatsApp.
import { FUSO_PADRAO, somarDias } from "./formato";

/**
 * Dia (YYYY-MM-DD) e hora (HH:mm) na parede do fuso da barbearia viram o instante ISO-8601 com o deslocamento daquele dia
 * ("2026-11-24T15:00:00-03:00"). Nunca usa o fuso do navegador (E10).
 */
export function instanteNoFuso(dia: string, hora: string, fuso: string = FUSO_PADRAO): string {
  const [a, m, d] = dia.split("-").map(Number);
  const [h, min] = hora.split(":").map(Number);
  const palpite = new Date(Date.UTC(a, m - 1, d, h, min));
  const nome =
    new Intl.DateTimeFormat("en-US", { timeZone: fuso, timeZoneName: "longOffset" })
      .formatToParts(palpite)
      .find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const deslocamento = nome === "GMT" ? "+00:00" : nome.replace("GMT", "");
  return `${dia}T${hora}:00${deslocamento}`;
}

/** Segunda-feira da semana de um YYYY-MM-DD (a semana do painel vai de segunda a domingo). */
export function segundaDaSemana(dia: string): string {
  const [a, m, d] = dia.split("-").map(Number);
  const diaDaSemana = new Date(Date.UTC(a, m - 1, d)).getUTCDay(); // 0 = domingo
  return somarDias(dia, -((diaDaSemana + 6) % 7));
}

/** Dia da semana ISO (1 = segunda ... 7 = domingo) de um YYYY-MM-DD. */
export function diaIsoDaSemana(dia: string): number {
  const [a, m, d] = dia.split("-").map(Number);
  return ((new Date(Date.UTC(a, m - 1, d)).getUTCDay() + 6) % 7) + 1;
}

/** "Terça-feira, 24 de novembro" de um YYYY-MM-DD, sem depender do fuso do navegador. */
export function formatarDiaPorExtenso(dia: string): string {
  const [a, m, d] = dia.split("-").map(Number);
  const texto = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(Date.UTC(a, m - 1, d)));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** "24/11/2026" de um YYYY-MM-DD. */
export function formatarDiaCurto(dia: string): string {
  const [a, m, d] = dia.split("-");
  return `${d}/${m}/${a}`;
}

/**
 * Preço digitado ("55,90", "1.234,5", "55") em centavos inteiros, só com inteiros (E3: nunca float).
 * Devolve `null` para texto, zero e negativo.
 */
export function centavosDoTexto(texto: string): number | null {
  const limpo = texto.replace(/^R\$\s*/, "").trim();
  const m = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(limpo);
  if (!m) return null;
  const reais = Number(m[1].replace(/\./g, ""));
  const centavos = Number((m[2] ?? "").padEnd(2, "0"));
  const total = reais * 100 + centavos;
  return Number.isSafeInteger(total) && total > 0 ? total : null;
}

/** Os centavos como o campo de preço mostra ("5590" vira "55,90"), sem float. */
export function textoDeCentavos(centavos: number): string {
  return `${Math.trunc(centavos / 100)},${String(centavos % 100).padStart(2, "0")}`;
}

/** Só os números de um telefone. */
export const soNumeros = (texto: string) => texto.replace(/\D/g, "");

/** O contrato (1.14.0, D226) aceita de 10 a 13 dígitos: DDD + número, com o DDI opcional. */
export const WHATSAPP_MINIMO = 10;
export const WHATSAPP_MAXIMO = 13;

/** Confere só a contagem de dígitos (a API continua sendo quem decide): de 10 a 13, com ou sem máscara. */
export function whatsappComFormatoValido(texto: string): boolean {
  const n = soNumeros(texto).length;
  return n >= WHATSAPP_MINIMO && n <= WHATSAPP_MAXIMO;
}

function mascaraNacional(n: string): string {
  if (n.length <= 2) return n.length ? `(${n}` : "";
  const ddd = n.slice(0, 2);
  const resto = n.slice(2);
  const corte = resto.length > 8 ? 5 : 4;
  return resto.length <= corte ? `(${ddd}) ${resto}` : `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

/**
 * Máscara do WhatsApp enquanto digita, até os 13 dígitos do contrato: (11) 91234-5678 (celular) ou (11) 1234-5678.
 * Com mais de 11 dígitos os 2 primeiros são o DDI e a máscara os mantém: +55 (11) 91234-5678. Nada é cortado antes dos 13.
 */
export function mascararWhatsapp(texto: string): string {
  const n = soNumeros(texto).slice(0, WHATSAPP_MAXIMO);
  return n.length > 11 ? `+${n.slice(0, 2)} ${mascaraNacional(n.slice(2))}` : mascaraNacional(n);
}

/**
 * Número nacional (DDD + número, sem DDI): DDD de 11 a 99 e, depois dele, celular com 9 na frente (11 dígitos) ou fixo
 * começando de 2 a 5 (10 dígitos). Um número de fora, como 12125551234, não passa nesta conferência.
 */
function ehNacional(n: string): boolean {
  if (!/^[1-9][1-9]/.test(n)) return false;
  if (n.length === 11) return n[2] === "9";
  if (n.length === 10) return /[2-5]/.test(n[2]);
  return false;
}

/**
 * O formatador único do WhatsApp salvo (Meus dados, painel e rodapé), coerente com os 10 a 13 dígitos do contrato:
 * - nacional de 10 ou 11 dígitos: (DD) NNNN-NNNN ou (DD) NNNNN-NNNN;
 * - 12 ou 13 dígitos começando com 55: +55 (DD) NNNN-NNNN ou +55 (DD) NNNNN-NNNN;
 * - qualquer outro número de 10 a 13 dígitos: só "+" e os dígitos, sem máscara (não supõe o tamanho do DDI).
 * Fora dessa faixa devolve só os dígitos. Sem número (`null` ou `undefined`), devolve texto vazio.
 */
export function formatarWhatsapp(numero: string | null | undefined): string {
  if (numero == null) return "";
  const n = soNumeros(numero);
  if (n.length < WHATSAPP_MINIMO || n.length > WHATSAPP_MAXIMO) return n;
  if (ehNacional(n)) return mascaraNacional(n);
  if (n.length >= 12 && n.startsWith("55") && ehNacional(n.slice(2))) return `+55 ${mascaraNacional(n.slice(2))}`;
  return `+${n}`;
}
