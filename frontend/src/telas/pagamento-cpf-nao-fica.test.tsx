import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { roteador, zerarNavegacao } from "@/testes/navegacao";
import { fixarRelogio } from "@/testes/render";
import { irParaForaDoSite } from "@/api/navegar";
import { api, cobrancaPix, espiarConsole, montar, preencher } from "@/testes/pagamento";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
vi.mock("qrcode", () => ({ default: { toDataURL: vi.fn(async () => "data:image/png;base64,QR") } }));
vi.mock("@/api/navegar", async (original) => ({
  ...(await original<typeof import("@/api/navegar")>()),
  irParaForaDoSite: vi.fn(),
}));
ligarServidor();

/** CPF sintético (Fatia 26, D-6): base de sequência óbvia de teste e os dois dígitos verificadores calculados aqui. */
function cpfDeTeste(base: string): string {
  const d = base.split("").map(Number);
  for (const peso of [10, 11]) {
    const soma = d.reduce((total, n, i) => total + n * (peso - i), 0);
    const resto = (soma * 10) % 11;
    d.push(resto === 10 ? 0 : resto);
  }
  const s = d.join("");
  return `${s.slice(0, 3)}.${s.slice(3, 6)}.${s.slice(6, 9)}-${s.slice(9)}`;
}

const CPF = cpfDeTeste("111222333");
const DIGITOS = CPF.replace(/\D/g, "");
const formas = [DIGITOS, CPF, DIGITOS.slice(0, 9)];
/** Só as formas do CPF (formatada, dígitos, 9 primeiros), sem juntar os números do texto: evita falso positivo com outros números. */
const temCpfNasFormas = (texto: string) => formas.some((f) => texto.includes(f));
const temCpf = (texto: string) => formas.some((f) => texto.includes(f) || texto.replace(/\D/g, "").includes(DIGITOS));

/** Texto de qualquer argumento (objetos viram JSON; o que não serializa cai no String), para procurar o CPF. */
function serializar(valor: unknown): string {
  if (typeof valor === "string") return valor;
  try {
    return JSON.stringify(valor, (_chave, v) => (v instanceof Error ? `${v.name}: ${v.message}` : v)) ?? String(valor);
  } catch {
    return String(valor);
  }
}

/** Decodifica o que for URL (%2E etc.) sem estourar com texto que não é URL. */
function safeDecode(texto: string): string {
  try {
    return decodeURIComponent(texto);
  } catch {
    return texto;
  }
}

beforeEach(() => {
  zerarNavegacao();
  fixarRelogio();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("o CPF não fica no navegador depois do pagamento (Fatia 26)", () => {
  test("A7: depois de gerar o pagamento (Pix ou cartão), o CPF some do campo e não fica no texto da tela, em link de WhatsApp, no armazenamento nem no console", async () => {
    const casos = [
      ["PIX", "Pix copia e cola"],
      ["CARTAO_CREDITO", "Pagar com cartão"],
    ] as const;
    for (const [metodo, sinal] of casos) {
      cleanup();
      const consoles = espiarConsole();
      let confirmado = false;
      api({ status: () => (confirmado ? "CONFIRMADO" : "AGUARDANDO_PAGAMENTO") });
      let enviado: Record<string, unknown> | undefined;
      const mascarado = `***.***.***-${DIGITOS.slice(9)}`;
      const resposta =
        metodo === "PIX"
          ? cobrancaPix({ cpfMascarado: mascarado })
          : cobrancaPix({
              metodo: "CARTAO_CREDITO",
              pix: null,
              cartao: {
                urlCheckout: "https://checkout.exemplo.test/c0000000-0000-4000-8000-000000000001",
                expiraEm: null,
              },
              cpfMascarado: mascarado,
            });
      servidor.use(
        http.post(`${BFF}/pagamentos/cobrancas`, async ({ request }) => {
          enviado = (await request.json()) as Record<string, unknown>;
          confirmado = true; // o acompanhamento seguinte vê CONFIRMADO e a tela navega (usa o roteador falso)
          return HttpResponse.json(resposta, { status: 201 });
        }),
      );
      const { user } = montar();
      await preencher(user, CPF);
      if (metodo === "CARTAO_CREDITO") await user.click(screen.getByRole("radio", { name: "Cartão" }));
      await user.click(screen.getByRole("button", { name: metodo === "PIX" ? "Gerar Pix" : "Pagar com cartão" }));
      if (metodo === "PIX") expect(await screen.findByLabelText(sinal)).toHaveValue("SIMULADO-0001-ABCDEF");
      else await vi.waitFor(() => expect(irParaForaDoSite).toHaveBeenCalled());

      // O CPF foi para a API (que repassa ao provedor de pagamento) e saiu do navegador.
      await waitFor(() => expect(enviado).toBeDefined());
      expect(enviado?.cpf === CPF).toBe(true);
      expect(enviado?.metodo).toBe(metodo);
      const campo = screen.queryByLabelText(/^CPF/) as HTMLInputElement | null;
      expect(campo === null || campo.value === "").toBe(true);
      expect(temCpf(document.body.textContent ?? "")).toBe(false);
      expect(temCpf(document.body.innerHTML)).toBe(false);
      const links = Array.from(document.querySelectorAll("a[href]")).map((a) => a.getAttribute("href") ?? "");
      expect(links.some((href) => temCpf(decodeURIComponent(href)))).toBe(false);
      expect(links.filter((href) => href.includes("wa.me")).some((href) => temCpf(decodeURIComponent(href)))).toBe(
        false,
      );
      expect(temCpf(window.location.href)).toBe(false);
      // A tela navega ao confirmar (o acompanhamento consulta a cada 3 s): prova que o mock do roteador é o usado pelo app (senão a checagem abaixo seria vazia).
      await waitFor(
        () => expect(roteador.push.mock.calls.length + roteador.replace.mock.calls.length).toBeGreaterThan(0),
        {
          timeout: 6000,
        },
      );
      // Nenhum destino de push/replace do roteador (string ou objeto) leva o CPF, em qualquer forma.
      const destinos = [...roteador.push.mock.calls, ...roteador.replace.mock.calls].map((args) =>
        serializar(args.map((a) => (typeof a === "string" ? safeDecode(a) : a))),
      );
      expect(destinos.length).toBeGreaterThan(0);
      expect(destinos.some(temCpfNasFormas)).toBe(false);
      const guardado = [
        ...Object.keys(localStorage).map((k) => k + (localStorage.getItem(k) ?? "")),
        ...Object.keys(sessionStorage).map((k) => k + (sessionStorage.getItem(k) ?? "")),
      ].join(" ");
      expect(temCpf(guardado)).toBe(false);
      expect(temCpf(document.cookie)).toBe(false);
      const escrito = consoles.flatMap((espiao) => espiao.mock.calls.flat().map(serializar)).join(" ");
      expect(temCpf(escrito)).toBe(false);
    }
  }, 30000);
});
