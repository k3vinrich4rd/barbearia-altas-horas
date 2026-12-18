// Apoio dos testes do passo de dados e pagamento (/agendar/dados, 25C-2): preenche o formulário inteiro.
import { screen } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import { CPF_DE_TESTE, reserva } from "./dados";
import { cobrancaPix } from "./pagamento";
import { BFF, http, HttpResponse } from "./msw";

type Usuario = ReturnType<typeof userEvent.setup>;

/** Nome, e-mail, WhatsApp (visitante), CPF e o aceite. Com `conta`, só CPF e aceite (os dados vêm da sessão). */
export async function preencherDados(
  user: Usuario,
  opcoes: { conta?: boolean; cpf?: string; aceite?: boolean; nome?: string } = {},
) {
  if (!opcoes.conta) {
    await user.type(await screen.findByLabelText("Nome"), opcoes.nome ?? "Fulano de Tal");
    await user.type(screen.getByLabelText("E-mail"), "fulano@exemplo.test");
    await user.type(screen.getByLabelText("WhatsApp"), "(11) 90000-0001");
  }
  await user.type(await screen.findByLabelText(/^CPF/), opcoes.cpf ?? CPF_DE_TESTE);
  if (opcoes.aceite !== false) await user.click(screen.getByLabelText(/Li e aceito/));
}

/** A cobrança que a API devolve no POST /pagamentos/cobrancas (Pix, 201). */
export const cobrancaDeTeste = (extra: Record<string, unknown> = {}) =>
  http.post(`${BFF}/pagamentos/cobrancas`, () => HttpResponse.json(cobrancaPix(extra), { status: 201 }));

export const reservaDeTeste = (extra: Record<string, unknown> = {}) => reserva(extra);
