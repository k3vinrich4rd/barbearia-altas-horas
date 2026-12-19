// Apoio dos E2E: dados únicos por teste, escolha de horário pela própria API e conferências direto na API real.
import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { CPF_SINTETICO } from "../src/testes/cpf-sintetico";

export const API_URL = process.env.API_URL ?? "http://localhost:8080";
/** CPF sintético só de teste (vem de ../src/testes/cpf-sintetico; não é de ninguém). */

export const CPF_DE_TESTE = CPF_SINTETICO;
export const SENHA_DE_TESTE = "senha-e2e-bem-longa-2026";

let contador = 0;
export const emailUnico = (prefixo = "e2e") => `${prefixo}-${Date.now()}-${++contador}@exemplo.test`;

export interface Horario {
  servicoId: string;
  barbeiroId: string;
  dia: string;
  inicio: string;
  hora: string;
}

function somar(dias: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + dias);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** Primeiro dia (a partir de amanhã) com horário livre, escolhido pela própria API, e um horário dele (sem data fixa). */
export async function horarioLivre(
  request: APIRequestContext,
  opcoes: { ignorar?: string[]; aPartirDeDias?: number; ultimo?: boolean } = {},
): Promise<Horario> {
  const servicos = await (await request.get(`${API_URL}/servicos`)).json();
  const servicoId: string = servicos[0].id;
  for (let n = opcoes.aPartirDeDias ?? 1; n <= 28; n++) {
    const dia = somar(n);
    const r = await request.get(`${API_URL}/disponibilidade`, { params: { servicoId, data: dia } });
    if (!r.ok()) continue;
    const d = await r.json();
    const barbeiro = d.barbeiros.find((b: { horarios: string[] }) =>
      b.horarios.some((h) => !opcoes.ignorar?.includes(h)),
    );
    if (!barbeiro) continue;
    const livres: string[] = barbeiro.horarios.filter((h: string) => !opcoes.ignorar?.includes(h));
    // um horário do meio do dia, para não colidir com outros testes sempre no primeiro
    // quem cria reserva de verdade (E2E do painel) pede `ultimo` e dias mais à frente, para não tomar o horário dos outros testes
    const inicio = opcoes.ultimo ? livres[livres.length - 1] : livres[Math.floor(livres.length / 2)];
    return { servicoId, barbeiroId: barbeiro.barbeiroId, dia, inicio, hora: inicio.slice(11, 16) };
  }
  throw new Error("a API não tem nenhum horário livre nos próximos 28 dias");
}

/** A caixa do primeiro serviço da lista em /agendar: rádio no celular, caixa de marcar no computador (D01). */
export const primeiroServicoDaLista = (page: Page) => page.locator('input[name="servico"]').first();

/** Escolhe serviço, dia e horário na tela /agendar. */
export async function escolherHorario(page: Page, h: Horario) {
  await page.goto("/agendar");
  await primeiroServicoDaLista(page).click();
  await page.locator("#data").fill(h.dia);
  await page.getByRole("radio", { name: h.hora, exact: true }).first().click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click(); // o chip escolhe; o resumo fixo continua (Fatia 12C)
  await expect(page).toHaveURL(/\/agendar\/dados\?/);
}

/** Nome, e-mail e WhatsApp do visitante em /agendar/dados (25C-2: o formulário já abre, sem "Continuar sem conta"). */
export async function preencherVisitante(page: Page, dados: { nome?: string; email?: string; whatsapp?: string } = {}) {
  await page.getByLabel("Nome").fill(dados.nome ?? "Visitante de Teste");
  await page.getByLabel("E-mail").fill(dados.email ?? emailUnico("visitante"));
  await page.getByRole("textbox", { name: "WhatsApp" }).fill(dados.whatsapp ?? "11900000003");
}

/** CPF de teste e aceite; em /agendar/dados e na retomada do pagamento. Escolhe o método e clica no botão dele. */
export async function enviarPagamento(page: Page, metodo: "Pix" | "Cartão" = "Pix") {
  await page.getByLabel(/^CPF/).fill(CPF_DE_TESTE);
  await page.getByLabel(/Li e aceito/).check();
  await page.getByRole("radio", { name: metodo, exact: true }).check();
  await page.getByRole("button", { name: metodo === "Pix" ? "Gerar Pix" : "Pagar com cartão", exact: true }).click();
}

/** De /agendar/dados já preenchido: gera o Pix (reserva + cobrança num clique), simula o pagamento e espera a confirmação. */
export async function pagarComPixESimular(page: Page) {
  await enviarPagamento(page, "Pix");
  await expect(page).toHaveURL(/\/agendar\/pagamento\//);
  await expect(page.getByLabel("Pix copia e cola")).toBeVisible();
  await page.getByRole("button", { name: "Simular pagamento" }).click();
  await expect(page).toHaveURL(/\/agendar\/confirmacao\//, { timeout: 30_000 });
}

export async function cadastrarCliente(
  page: Page,
  email = emailUnico("cliente"),
  extra: { cep?: string; marketing?: boolean; nome?: string } = {},
) {
  await page.goto("/cadastro");
  await page.getByLabel("Nome").fill(extra.nome ?? "Cliente de Teste");
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("textbox", { name: "WhatsApp" }).fill("11900000001");
  await page.getByLabel("Senha").fill(SENHA_DE_TESTE);
  if (extra.cep) {
    await page.locator("#autoriza-regiao").check(); // o CEP só existe com a caixinha de região marcada (A47)
    await page.locator("#cep").fill(extra.cep);
    await page.getByLabel("Senha").focus(); // sai do campo: a busca do CEP roda ao sair
  }
  if (extra.marketing) await page.locator("#marketing").check();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/meus-agendamentos/);
  return email;
}

/** Cria uma reserva de visitante direto na API real (sem UI), para telas que precisam de uma reserva pronta. */
export async function reservaDeVisitanteNaApi(request: APIRequestContext, h: Horario) {
  const r = await request.post(`${API_URL}/agendamentos/guest`, {
    data: {
      servicoId: h.servicoId,
      barbeiroId: h.barbeiroId,
      inicio: h.inicio,
      nome: "Visitante de Teste",
      email: emailUnico("visitante"),
      whatsapp: "11900000002",
    },
  });
  expect(r.status()).toBe(201);
  return (await r.json()) as { id: string; tokenGuest: string };
}

export async function statusDaReservaGuest(request: APIRequestContext, id: string, token: string) {
  const r = await request.get(`${API_URL}/agendamentos/guest/${id}`, { headers: { "X-Guest-Token": token } });
  return (await r.json()).status as string;
}

/** Admin de teste: o da API do E2E (ADMIN_EMAIL e ADMIN_SENHA do CI) e a senha que o teste define na troca obrigatória. */
export const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? "admin-ci@exemplo.test";
export const ADMIN_SENHA_INICIAL = process.env.ADMIN_SENHA ?? "SenhaInicialDoCi-2026";
export const ADMIN_SENHA_NOVA = "SenhaNovaDoAdminE2E-2026";

async function entrarPelaTela(page: Page, email: string, senha: string) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Entrar" }).click();
}

/**
 * Entra como admin. Num banco novo a senha inicial é a do ADMIN_SENHA e a troca é obrigatória antes de qualquer tela
 * (A59); nas rodadas seguintes a senha já é a nova. Devolve se a troca aconteceu nesta rodada.
 */
export async function entrarComoAdmin(page: Page): Promise<{ trocouASenha: boolean }> {
  await entrarPelaTela(page, ADMIN_EMAIL, ADMIN_SENHA_INICIAL);
  const trocar = page.waitForURL(/\/conta\/trocar-senha/, { timeout: 10_000 }).then(
    () => true,
    () => false,
  );
  if (await trocar) {
    await expect(page.getByRole("heading", { name: "Trocar senha" })).toBeVisible();
    await page.getByLabel("Senha atual").fill(ADMIN_SENHA_INICIAL);
    await page.getByLabel("Nova senha").fill(ADMIN_SENHA_NOVA);
    await page.getByRole("button", { name: "Trocar senha" }).click();
    await expect(page).toHaveURL(/\/entrar/);
    await entrarPelaTela(page, ADMIN_EMAIL, ADMIN_SENHA_NOVA);
    await expect(page).toHaveURL(/\/painel/);
    return { trocouASenha: true };
  }
  // a senha inicial não vale mais: já foi trocada numa rodada anterior
  await entrarPelaTela(page, ADMIN_EMAIL, ADMIN_SENHA_NOVA);
  await expect(page).toHaveURL(/\/painel/);
  return { trocouASenha: false };
}

/** Reserva do visitante pela tela e paga com Pix simulado; devolve o nome usado para achá-la na agenda do painel. */
export async function reservaPagaDeVisitante(page: Page, h: Horario) {
  const nome = `Painel E2E ${Date.now()}`;
  await escolherHorario(page, h);
  await preencherVisitante(page, { nome, email: emailUnico("visitante-painel"), whatsapp: "11977776655" });
  await pagarComPixESimular(page);
  return nome;
}
