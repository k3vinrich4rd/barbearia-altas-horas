// Fatia 27 (D245), painel: cadastro de serviço com categorias e regra de sentido, e reserva manual com a regra e o limite 4.
import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CATALOGO_22 } from "@/testes/catalogo-22";
import { BARBEIRO } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { zerarNavegacao } from "@/testes/navegacao";
import { agendamentoAdmin, servicoAdmin } from "@/testes/painel";
import { ADMIN, fixarRelogio, renderizar } from "@/testes/render";
import { CadastroDeServicos } from "./CadastroDeServicos";
import { PainelReservaManual } from "./PainelReservaManual";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();
beforeEach(() => {
  zerarNavegacao();
  fixarRelogio("2026-12-15T10:00:00-03:00");
});
afterEach(() => vi.useRealTimers());

describe("Fatia 27, painel", () => {
  test("A292: Novo serviço tem as categorias (Cabelo, Barba, Tratamentos; nenhuma vem marcada, A298) e a Regra de sentido; o POST leva categorias e grupoExclusivo; ao editar vêm os valores do serviço", async () => {
    const posts: Record<string, unknown>[] = [];
    servidor.use(
      http.get(`${BFF}/admin/servicos`, () =>
        HttpResponse.json([servicoAdmin({ categorias: ["CABELO", "BARBA"], grupoExclusivo: "BARBA" })]),
      ),
      http.post(`${BFF}/admin/servicos`, async ({ request }) => {
        const corpo = (await request.json()) as Record<string, unknown>;
        posts.push(corpo);
        return HttpResponse.json(servicoAdmin({ id: "s9", ...corpo, ativo: true, version: 0 }), { status: 201 });
      }),
    );
    const { user } = renderizar(<CadastroDeServicos />, ADMIN);
    await screen.findByRole("table", { name: /Serviços/ });
    await user.click(screen.getByRole("button", { name: "Novo serviço" }));

    const grupo = screen.getByRole("group", { name: /Categorias/ });
    const caixas = within(grupo).getAllByRole("checkbox");
    expect(caixas.map((c) => c.closest("label")?.textContent?.trim())).toEqual(["Cabelo", "Barba", "Tratamentos"]);
    expect(within(grupo).queryByLabelText(/Rosto/)).toBeNull();
    expect(caixas.map((c) => (c as HTMLInputElement).checked)).toEqual([false, false, false]); // A298: sem padrão
    await user.click(caixas[0]);
    await user.click(caixas[2]);
    expect(
      within(screen.getByLabelText("Regra de sentido"))
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Escolha uma opção", "Soma com tudo", "É um corte (só um corte por horário)", "É barba principal (só uma por horário)"]);

    await user.type(screen.getByLabelText("Nome"), "Pigmentação de barba");
    await user.type(screen.getByLabelText("Preço (R$)"), "50");
    await user.selectOptions(screen.getByLabelText("Regra de sentido"), "BARBA");
    await user.click(screen.getByRole("button", { name: "Salvar serviço" }));
    await vi.waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({
      categorias: ["CABELO", "TRATAMENTOS"],
      grupoExclusivo: "BARBA",
      precoCentavos: 5000,
    });

    await user.click(await screen.findByRole("button", { name: "Editar Corte Degradê / Fade / Navalhado" }));
    const editando = within(screen.getByRole("group", { name: /Categorias/ })).getAllByRole("checkbox");
    expect(editando.map((c) => (c as HTMLInputElement).checked)).toEqual([true, true, false]);
    expect(screen.getByLabelText("Regra de sentido")).toHaveValue("BARBA");
  });
});

describe("A298: categoria sem padrão no Novo serviço", () => {
  test("A298: Novo serviço abre com Cabelo, Barba e Tratamentos desmarcados; salvar sem categoria mostra o aviso (role=alert, ligado ao grupo) e não envia; marcar uma libera; ao editar ficam as do serviço", async () => {
    const posts: Record<string, unknown>[] = [];
    servidor.use(
      http.get(`${BFF}/admin/servicos`, () =>
        HttpResponse.json([servicoAdmin({ categorias: ["BARBA", "TRATAMENTOS"] })]),
      ),
      http.post(`${BFF}/admin/servicos`, async ({ request }) => {
        const corpo = (await request.json()) as Record<string, unknown>;
        posts.push(corpo);
        return HttpResponse.json(servicoAdmin({ id: "s9", ...corpo, ativo: true, version: 0 }), { status: 201 });
      }),
    );
    const { user } = renderizar(<CadastroDeServicos />, ADMIN);
    await screen.findByRole("table", { name: /Serviços/ });
    await user.click(screen.getByRole("button", { name: "Novo serviço" }));
    const grupo = screen.getByRole("group", { name: /Categorias/ });
    const caixas = within(grupo).getAllByRole("checkbox");
    expect(caixas.map((c) => (c as HTMLInputElement).checked)).toEqual([false, false, false]);
    expect(caixas.every((c) => (c as HTMLInputElement).disabled === false)).toBe(true);

    await user.type(screen.getByLabelText("Nome"), "Máscara facial");
    await user.type(screen.getByLabelText("Preço (R$)"), "40");
    await user.click(screen.getByRole("button", { name: "Salvar serviço" }));
    const aviso = await within(grupo).findByRole("alert");
    expect(aviso).toHaveTextContent("Escolha ao menos uma categoria");
    expect(grupo).toHaveAttribute("aria-describedby", aviso.id);
    expect(posts).toEqual([]);

    await user.click(caixas[2]);
    expect(within(grupo).queryByRole("alert")).toBeNull();
    await user.selectOptions(screen.getByLabelText("Regra de sentido"), "NENHUM");
    await user.click(screen.getByRole("button", { name: "Salvar serviço" }));
    await vi.waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ categorias: ["TRATAMENTOS"] });

    await user.click(await screen.findByRole("button", { name: "Editar Corte Degradê / Fade / Navalhado" }));
    const editando = within(screen.getByRole("group", { name: /Categorias/ })).getAllByRole("checkbox");
    expect(editando.map((c) => (c as HTMLInputElement).checked)).toEqual([false, true, true]);
  });
});

describe("A300 e A301: botões sem valor pré-setado no Novo serviço", () => {
  test("A300: Novo serviço abre com 'Pode somar com outro serviço' desligada e 'Ativo' ligada (e travada: o serviço novo já nasce ativo); ao editar ficam os valores do serviço", async () => {
    servidor.use(
      http.get(`${BFF}/admin/servicos`, () => HttpResponse.json([servicoAdmin({ somaComOutro: true, ativo: false })])),
    );
    const { user } = renderizar(<CadastroDeServicos />, ADMIN);
    await screen.findByRole("table", { name: /Serviços/ });
    await user.click(screen.getByRole("button", { name: "Novo serviço" }));
    expect(screen.getByRole("switch", { name: /Pode somar com outro serviço/ })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: /^Ativo/ })).toBeChecked();
    await user.click(await screen.findByRole("button", { name: "Editar Corte Degradê / Fade / Navalhado" }));
    expect(screen.getByRole("switch", { name: /Pode somar com outro serviço/ })).toBeChecked();
    expect(screen.getByRole("switch", { name: /^Ativo/ })).not.toBeChecked();
  });

  test("A301: 'Regra de sentido' abre em 'Escolha uma opção'; salvar sem escolher mostra o erro no campo (aria-invalid, aria-describedby) e não envia; escolher limpa o erro; ao editar fica a regra do serviço", async () => {
    const posts: Record<string, unknown>[] = [];
    servidor.use(
      http.get(`${BFF}/admin/servicos`, () => HttpResponse.json([servicoAdmin({ grupoExclusivo: "CORTE" })])),
      http.post(`${BFF}/admin/servicos`, async ({ request }) => {
        posts.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json(servicoAdmin({ id: "s9", ...posts[0], ativo: true, version: 0 }), { status: 201 });
      }),
    );
    const { user } = renderizar(<CadastroDeServicos />, ADMIN);
    await screen.findByRole("table", { name: /Serviços/ });
    await user.click(screen.getByRole("button", { name: "Novo serviço" }));
    const regra = screen.getByLabelText("Regra de sentido");
    expect(regra).toHaveValue("");
    await user.type(screen.getByLabelText("Nome"), "Hidratação");
    await user.type(screen.getByLabelText("Preço (R$)"), "30");
    await user.click(screen.getByRole("checkbox", { name: "Cabelo" }));
    await user.click(screen.getByRole("button", { name: "Salvar serviço" }));
    expect(regra).toHaveAttribute("aria-invalid", "true");
    expect(regra).toHaveAccessibleDescription(/Escolha a regra de sentido/);
    expect(posts).toEqual([]);
    await user.selectOptions(regra, "BARBA");
    expect(regra).not.toHaveAttribute("aria-invalid");
    await user.click(screen.getByRole("button", { name: "Salvar serviço" }));
    await vi.waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ grupoExclusivo: "BARBA", somaComOutro: false });
    await user.click(await screen.findByRole("button", { name: "Editar Corte Degradê / Fade / Navalhado" }));
    expect(screen.getByLabelText("Regra de sentido")).toHaveValue("CORTE");
  });
});

describe("Fatia 27, reserva manual", () => {
  test("A293: Agendar cliente aceita até 4 serviços e segue a regra de sentido: com um corte marcado os outros cortes ficam desligados com a nota; o 5º fica desligado", async () => {
    const corpos: Record<string, unknown>[] = [];
    servidor.use(
      http.get(`${BFF}/servicos`, () => HttpResponse.json(CATALOGO_22)),
      http.get(`${BFF}/barbeiros`, () => HttpResponse.json([BARBEIRO])),
      http.get(`${BFF}/admin/minha-jornada`, () =>
        HttpResponse.json({ barbeiroId: BARBEIRO.id, nomeExibicao: BARBEIRO.nomeExibicao, intervalos: [] }),
      ),
      http.post(`${BFF}/admin/agendamentos`, async ({ request }) => {
        corpos.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json(agendamentoAdmin({ origem: "MANUAL" }), { status: 201 });
      }),
    );
    const { user } = renderizar(<PainelReservaManual />, ADMIN);
    await screen.findByRole("group", { name: "Serviços" });
    const caixa = (nome: RegExp) => screen.getByRole("checkbox", { name: nome });
    await user.click(caixa(/Corte clássico/));
    await user.click(screen.getByRole("button", { name: "+ Adicionar outro serviço" }));
    const degrade = caixa(/Degradê/);
    expect(degrade).toBeDisabled();
    expect(document.getElementById(degrade.getAttribute("aria-describedby")!)).toHaveTextContent(
      "Só um corte por horário",
    );
    await user.click(caixa(/Barba completa/));
    expect(caixa(/Barboterapia/)).toBeDisabled();
    await user.click(caixa(/Acabamento/));
    await user.click(caixa(/Descoloração/));
    expect(caixa(/Hidratação capilar/)).toBeDisabled(); // o 5º: limite de 4
    await user.type(screen.getByLabelText("Dia"), "2026-12-16");
    await user.type(screen.getByLabelText("Horário"), "15:00");
    await user.click(screen.getByRole("button", { name: "Fechar horário" }));
    await vi.waitFor(() => expect(corpos).toHaveLength(1));
    expect((corpos[0].servicoIds as string[]).length).toBe(4);
  });
});
