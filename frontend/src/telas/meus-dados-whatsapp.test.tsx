import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { POLITICA_PRIVACIDADE } from "@/testes/dados";
import { BFF, erro, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { zerarNavegacao } from "@/testes/navegacao";
import { CLIENTE, renderizar } from "@/testes/render";
import { MinhaConta } from "./MinhaConta";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const PERFIL = {
  id: "u1",
  nome: "Cliente Teste",
  email: "c@exemplo.test",
  papeis: ["CLIENTE"],
  regiaoAutorizada: false,
};
const REDE = "A agenda não respondeu desta vez. Toque em Tentar de novo; se continuar, chame a gente no WhatsApp.";

function perfilCom(whatsapp?: string | null) {
  servidor.use(
    http.get(`${BFF}/me`, () => HttpResponse.json(whatsapp === undefined ? PERFIL : { ...PERFIL, whatsapp })),
    http.get(`${BFF}/me/consentimentos`, () => HttpResponse.json([])),
    http.get(`${BFF}/politica-privacidade`, () => HttpResponse.json(POLITICA_PRIVACIDADE)),
  );
}

beforeEach(() => zerarNavegacao());

describe("meus dados: WhatsApp da conta (D226)", () => {
  test("A16: com número, a definição WhatsApp mostra o valor na máscara; sem número (nulo ou ausente), mostra o aviso; não chama GET /me/dados", async () => {
    const dados = vi.fn();
    servidor.use(http.get(`${BFF}/me/dados`, () => (dados(), HttpResponse.json({}))));

    perfilCom("11900000001");
    let r = renderizar(<MinhaConta />, CLIENTE);
    const rotulo = await screen.findByText("WhatsApp", { selector: "dt" });
    expect(rotulo.nextElementSibling).toHaveTextContent("(11) 90000-0001");
    expect(screen.getByRole("button", { name: "Alterar WhatsApp" })).toBeInTheDocument();
    expect(screen.queryByText("Você ainda não tem um WhatsApp nesta conta.")).toBeNull();
    r.unmount();

    perfilCom("1130001234");
    r = renderizar(<MinhaConta />, CLIENTE);
    expect((await screen.findByText("WhatsApp", { selector: "dt" })).nextElementSibling).toHaveTextContent(
      "(11) 3000-1234",
    );
    r.unmount();

    for (const semNumero of [null, undefined]) {
      perfilCom(semNumero);
      r = renderizar(<MinhaConta />, CLIENTE);
      const dd = (await screen.findByText("WhatsApp", { selector: "dt" })).nextElementSibling;
      expect(dd).toHaveTextContent("Você ainda não tem um WhatsApp nesta conta.");
      expect(screen.getByRole("button", { name: "Informar WhatsApp" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Alterar WhatsApp" })).toBeNull();
      r.unmount();
    }
    expect(dados).not.toHaveBeenCalled();
  });

  test("A17: o campo é type=tel, inputMode=tel e autoComplete=tel, com a máscara até 13 dígitos; salvar manda só dígitos, mostra Salvando… no botão e na região viva e termina com WhatsApp atualizado.", async () => {
    perfilCom("11900000001");
    const corpos: unknown[] = [];
    let liberar: () => void = () => undefined;
    const espera = new Promise<void>((resolve) => (liberar = resolve));
    servidor.use(
      http.patch(`${BFF}/me`, async ({ request }) => {
        corpos.push(await request.json());
        await espera;
        return HttpResponse.json({ ...PERFIL, whatsapp: "21987654321" });
      }),
    );
    const { user } = renderizar(<MinhaConta />, CLIENTE);
    await user.click(await screen.findByRole("button", { name: "Alterar WhatsApp" }));

    const campo = screen.getByLabelText("WhatsApp", { selector: "input" });
    expect(campo).toHaveAttribute("id", "whatsapp");
    expect(campo).toHaveAttribute("type", "tel");
    expect(campo).toHaveAttribute("inputmode", "tel");
    expect(campo).toHaveAttribute("autocomplete", "tel");
    expect(campo).toHaveValue("(11) 90000-0001");
    await waitFor(() => expect(campo).toHaveFocus());

    await user.clear(campo);
    await user.type(campo, "21987654321");
    expect(campo).toHaveValue("(21) 98765-4321");
    await user.clear(campo);
    await user.type(campo, "5521987654321999");
    expect(campo).toHaveValue("+55 (21) 98765-4321"); // 13 dígitos: o contrato aceita até aí, nada é cortado antes
    await user.clear(campo);
    await user.type(campo, "(21) 98765-4321");

    await user.click(screen.getByRole("button", { name: "Salvar WhatsApp" }));
    const salvando = await screen.findByRole("button", { name: "Salvando…" });
    expect(salvando).toBeDisabled();
    expect(salvando).toHaveAttribute("aria-busy", "true");
    expect(screen.getAllByRole("status").some((r) => r.textContent === "Salvando…")).toBe(true);
    liberar();

    expect(await screen.findByText("WhatsApp atualizado.")).toBeInTheDocument();
    expect(screen.getAllByRole("status").some((r) => r.textContent === "WhatsApp atualizado.")).toBe(true);
    expect(corpos).toEqual([{ whatsapp: "21987654321" }]);
    expect(screen.getByText("WhatsApp", { selector: "dt" }).nextElementSibling).toHaveTextContent("(21) 98765-4321");
    expect(screen.queryByRole("form", { name: "Alterar WhatsApp" })).toBeNull();
    await waitFor(() => expect(screen.getByRole("button", { name: "Alterar WhatsApp" })).toHaveFocus());
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0);
  });

  test("A17: formato errado (menos de 10 dígitos) mostra o erro, com foco, aria-invalid e aria-describedby, sem chamar a API; campo vazio pede o número", async () => {
    perfilCom(null);
    const chamadas = vi.fn();
    servidor.use(http.patch(`${BFF}/me`, () => (chamadas(), HttpResponse.json(PERFIL))));
    const { user } = renderizar(<MinhaConta />, CLIENTE);
    await user.click(await screen.findByRole("button", { name: "Informar WhatsApp" }));
    const campo = screen.getByLabelText("WhatsApp", { selector: "input" });
    expect(campo).toHaveValue("");

    await user.type(campo, "119000");
    await user.click(screen.getByRole("button", { name: "Salvar WhatsApp" }));
    expect(await screen.findByText("O WhatsApp deve ter de 10 a 13 dígitos.")).toBeInTheDocument();
    expect(campo).toHaveFocus();
    expect(campo).toHaveAttribute("aria-invalid", "true");
    const descricao = document.getElementById(campo.getAttribute("aria-describedby") ?? "");
    expect(descricao).toHaveTextContent("O WhatsApp deve ter de 10 a 13 dígitos.");

    await user.clear(campo);
    await user.click(screen.getByRole("button", { name: "Salvar WhatsApp" }));
    expect(await screen.findByText("Informe o WhatsApp.")).toBeInTheDocument();
    expect(screen.queryByText("O WhatsApp deve ter de 10 a 13 dígitos.")).toBeNull();
    expect(campo).toHaveFocus();
    expect(chamadas).not.toHaveBeenCalled();
  });

  test("A17: 400 VALIDACAO_INVALIDA da API em whatsapp mostra o mesmo texto de formato (ou o de obrigatório) com foco no campo", async () => {
    perfilCom("11900000001");
    let mensagem = "deve ter de 10 a 13 dígitos";
    servidor.use(
      http.patch(`${BFF}/me`, () =>
        erro(400, "VALIDACAO_INVALIDA", { errors: [{ field: "whatsapp", message: mensagem }] }),
      ),
    );
    const { user } = renderizar(<MinhaConta />, CLIENTE);
    await user.click(await screen.findByRole("button", { name: "Alterar WhatsApp" }));
    const campo = screen.getByLabelText("WhatsApp", { selector: "input" });
    await user.click(screen.getByRole("button", { name: "Salvar WhatsApp" }));
    expect(await screen.findByText("O WhatsApp deve ter de 10 a 13 dígitos.")).toBeInTheDocument();
    expect(campo).toHaveAttribute("aria-invalid", "true");
    await waitFor(() => expect(campo).toHaveFocus());

    mensagem = "obrigatório";
    await user.click(screen.getByRole("button", { name: "Salvar WhatsApp" }));
    expect(await screen.findByText("Informe o WhatsApp.")).toBeInTheDocument();
  });

  test("A17: sem rede, mostra o texto da agenda e o Tentar de novo envia o mesmo número", async () => {
    perfilCom("11900000001");
    let tentativas = 0;
    servidor.use(
      http.patch(`${BFF}/me`, () => {
        tentativas += 1;
        if (tentativas === 1) return HttpResponse.error();
        return HttpResponse.json({ ...PERFIL, whatsapp: "11900000001" });
      }),
    );
    const { user } = renderizar(<MinhaConta />, CLIENTE);
    await user.click(await screen.findByRole("button", { name: "Alterar WhatsApp" }));
    await user.click(screen.getByRole("button", { name: "Salvar WhatsApp" }));
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent(REDE);
    await user.click(within(alerta).getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByText("WhatsApp atualizado.")).toBeInTheDocument();
    expect(tentativas).toBe(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("A17: 401 (conta expirada) pede para entrar, com o link Entrar que volta para Meus dados", async () => {
    perfilCom("11900000001");
    servidor.use(http.patch(`${BFF}/me`, () => erro(401, "NAO_AUTENTICADO")));
    const { user } = renderizar(<MinhaConta />, CLIENTE);
    await user.click(await screen.findByRole("button", { name: "Alterar WhatsApp" }));
    await user.click(screen.getByRole("button", { name: "Salvar WhatsApp" }));
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("Entre na sua conta para continuar.");
    const entrar = within(alerta).getByRole("link", { name: "Entrar" });
    expect(entrar).toHaveAttribute("href", "/entrar?voltar=%2Fminha-conta");
    // a conta continua com o número que tinha
    expect(screen.getByText("WhatsApp", { selector: "dt" }).nextElementSibling).toHaveTextContent("(11) 90000-0001");
  });

  test("A17: o contrato não tem número já usado: repetir o mesmo número é 200 e mostra o sucesso, sem aviso de duplicado", async () => {
    perfilCom("11900000001");
    servidor.use(http.patch(`${BFF}/me`, () => HttpResponse.json({ ...PERFIL, whatsapp: "11900000001" })));
    const { user } = renderizar(<MinhaConta />, CLIENTE);
    await user.click(await screen.findByRole("button", { name: "Alterar WhatsApp" }));
    await user.click(screen.getByRole("button", { name: "Salvar WhatsApp" }));
    expect(await screen.findByText("WhatsApp atualizado.")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/já usad|já cadastrad|já tem conta/i);
  });
});
