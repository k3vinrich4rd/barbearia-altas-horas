import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SessaoProvider } from "@/componentes/Sessao";
import { TEXTOS } from "@/conteudo/textos";
import { BARBEIRO, CINCO_SERVICOS } from "@/testes/dados";
import { BFF, http, HttpResponse, ligarServidor, servidor } from "@/testes/msw";
import { definirBusca, zerarNavegacao } from "@/testes/navegacao";
import { ANONIMO, CLIENTE, fixarRelogio, renderizar } from "@/testes/render";
import { Agendar, erroDoNomeNoPedido } from "./Agendar";

vi.mock("next/navigation", async () => (await import("@/testes/navegacao")).modulo);
ligarServidor();

const NUMERO = "11900000001";
const EDUARDO = { ...BARBEIRO, nomeExibicao: "Eduardo Candido", whatsapp: NUMERO };
const SERVICO = { ...CINCO_SERVICOS[0], nome: "Corte & Barba #1 ✂️", precoFormatado: "R$ 45,00", duracaoMin: 60 };
const SEXTA = "2026-11-27T07:00:00-03:00";

function api() {
  servidor.use(
    http.get(`${BFF}/servicos`, () => HttpResponse.json([SERVICO, ...CINCO_SERVICOS.slice(1)])),
    http.get(`${BFF}/barbeiros`, () => HttpResponse.json([EDUARDO])),
    http.get(`${BFF}/disponibilidade`, ({ request }) => {
      const data = new URL(request.url).searchParams.get("data");
      return HttpResponse.json({
        data,
        fuso: "America/Sao_Paulo",
        barbeiros: [
          {
            barbeiroId: EDUARDO.id,
            nomeExibicao: EDUARDO.nomeExibicao,
            horarios: data === "2026-11-27" ? [SEXTA] : [],
          },
        ],
      });
    }),
  );
}

beforeEach(() => {
  zerarNavegacao();
  definirBusca("via=whatsapp");
  fixarRelogio("2026-11-26T10:00:00-03:00");
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(() => vi.useRealTimers());

async function escolherHorario(user: ReturnType<typeof renderizar>["user"]) {
  await user.click(await screen.findByRole("radio", { name: /Corte & Barba/ }));
  // Âncora no começo: o botão "Próximo livre: sex 27/11 às 07:00" também contém "sex 27".
  await user.click(await screen.findByRole("button", { name: /^sex 27/ }));
  await user.click(await screen.findByRole("button", { name: "07:00" }));
}

const textoDoLink = (href: string) => decodeURIComponent(new URL(href).searchParams.get("text") ?? "");
const pedido = () => screen.findByRole("link", { name: "Pedir este horário no WhatsApp (abre o WhatsApp)" });

function mensagem(nome: string) {
  return TEXTOS.pedidoWhatsappMensagem({
    primeiroNome: "Eduardo",
    nomeCliente: nome,
    servico: SERVICO.nome,
    preco: SERVICO.precoFormatado,
    duracaoMin: SERVICO.duracaoMin,
    dia: "sexta",
    data: "27/11",
    hora: "07:00",
  });
}


function sentinelaUnico(prefixo = "Ymara Quedil") {
  const sufixo = Date.now()
    .toString()
    .split("")
    .map((d) => "abcdefghij"[Number(d)])
    .join("");
  return `${prefixo} ${sufixo}`;
}

async function vazarNomeNasRequisicoes(sentinela: string) {
  const vistos: string[] = [];
  const pendentes: Promise<void>[] = [];
  const listener = ({ request }: { request: Request }) => {
    pendentes.push(
      request
        .clone()
        .text()
        .catch(() => "")
        .then((corpo) => {
          const cabecos = [...request.headers.entries()].map(([k, v]) => `${k}: ${v}`).join("\n");
          vistos.push(`${request.method} ${request.url}\n${cabecos}\n${corpo}`);
        }),
    );
  };
  servidor.events.on("request:start", listener);
  return {
    async conferir() {
      await Promise.all(pendentes);
      for (const trecho of vistos) {
        expect(trecho, "requisição ao servidor não pode levar o nome").not.toContain(sentinela);
        expect(trecho).not.toContain(encodeURIComponent(sentinela));
      }
    },
    soltar() {
      servidor.events.removeListener("request:start", listener);
    },
  };
}

function escutarConsole() {
  const saidas: string[] = [];
  const espias = (["log", "info", "warn", "debug", "error"] as const).map((m) => {
    const original = console[m].bind(console);
    return vi.spyOn(console, m).mockImplementation((...args: unknown[]) => {
      saidas.push(args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" "));
      original(...args);
    });
  });
  return {
    saidas,
    soltar() {
      for (const e of espias) e.mockRestore();
    },
  };
}

async function nenhumRastroLocal(sentinela: string) {
  expect(localStorage.getItem(sentinela)).toBeNull();
  expect(JSON.stringify(localStorage)).not.toContain(sentinela);
  expect(JSON.stringify(sessionStorage)).not.toContain(sentinela);
  expect(document.cookie).not.toContain(sentinela);
  if (typeof indexedDB !== "undefined" && typeof indexedDB.databases === "function") {
    const bases = await indexedDB.databases();
    expect(JSON.stringify(bases)).not.toContain(sentinela);
  }
}

describe("nome na mensagem do WhatsApp (Fatia 20, A18)", () => {
  test("A18: a validação recusa vazio, tamanho fora de 2 a 60 e caractere estranho", () => {
    expect(erroDoNomeNoPedido("")).toBe("Informe seu nome.");
    expect(erroDoNomeNoPedido("   ")).toBe("Informe seu nome.");
    expect(erroDoNomeNoPedido("A")).toBe("O nome deve ter de 2 a 60 caracteres.");
    expect(erroDoNomeNoPedido("A".repeat(61))).toBe("O nome deve ter de 2 a 60 caracteres.");
    expect(erroDoNomeNoPedido("Ana#")).toBe("Use só letras, espaços, hífen e apóstrofo.");
    expect(erroDoNomeNoPedido("Ana 😀")).toBe("Use só letras, espaços, hífen e apóstrofo.");
    expect(erroDoNomeNoPedido("Lúcia d’Ávila-Souza")).toBeUndefined();
    expect(erroDoNomeNoPedido("  Maria  ")).toBeUndefined();
  });

  test("A18: deslogado, o campo Seu nome é obrigatório; o erro tem aria-describedby e o foco cai no campo", async () => {
    api();
    const { user } = renderizar(<Agendar />, ANONIMO);
    await escolherHorario(user);
    const campo = await screen.findByLabelText("Seu nome");
    expect(campo).toHaveAttribute("autocomplete", "name");
    expect(screen.getByText("O nome só vai na mensagem do WhatsApp. Não guardamos.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Pedir este horário no WhatsApp (abre o WhatsApp)" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Pedir este horário no WhatsApp" }));
    expect(screen.getByText("Informe seu nome.")).toBeInTheDocument();
    expect(campo).toHaveAccessibleDescription(/Informe seu nome/);
    expect(campo).toHaveAttribute("aria-invalid", "true");
    expect(campo).toHaveFocus();
    await user.type(campo, "A");
    await user.click(screen.getByRole("button", { name: "Pedir este horário no WhatsApp" }));
    expect(screen.getByText("O nome deve ter de 2 a 60 caracteres.")).toBeInTheDocument();
    expect(campo).toHaveFocus();
    await user.clear(campo);
    await user.type(campo, "Ana#");
    await user.click(screen.getByRole("button", { name: "Pedir este horário no WhatsApp" }));
    expect(screen.getByText("Use só letras, espaços, hífen e apóstrofo.")).toBeInTheDocument();
  });

  test("A18: deslogado, com Lúcia, o wa.me leva a mensagem no modelo, com encode de acento, &, # e emoji; o nome não é guardado", async () => {
    api();
    const setLocal = vi.spyOn(Storage.prototype, "setItem");
    const cookieAntes = document.cookie;
    const { user } = renderizar(<Agendar />, ANONIMO);
    await escolherHorario(user);
    await user.type(await screen.findByLabelText("Seu nome"), "Lúcia");
    const href = (await pedido()).getAttribute("href")!;
    expect(href.startsWith(`https://wa.me/55${NUMERO}?text=`)).toBe(true);
    const bruto = href.slice(href.indexOf("text=") + 5);
    const esperado = mensagem("Lúcia");
    expect(bruto).toBe(encodeURIComponent(esperado));
    expect(bruto).not.toBe(esperado);
    expect(bruto).toContain(encodeURIComponent("Lúcia"));
    expect(bruto).toContain(encodeURIComponent("&"));
    expect(bruto).toContain(encodeURIComponent("#"));
    expect(bruto).toContain(encodeURIComponent("✂️"));
    expect(textoDoLink(href)).toBe(esperado);
    expect(textoDoLink(href).split("\n")[0]).toBe("Olá, Eduardo! Meu nome é Lúcia.");
    expect(setLocal).not.toHaveBeenCalled();
    expect(sessionStorage.length).toBe(0);
    expect(localStorage.length).toBe(0);
    expect(document.cookie).toBe(cookieAntes);
    expect(href).not.toMatch(/Lúcia/);
    setLocal.mockRestore();
  });

  test("A18: logado, o nome vem de /api/sessao (no-store, same-origin), sem o campo Seu nome", async () => {
    api();
    const pedidos: Request[] = [];
    servidor.use(
      http.get(`${BFF}/sessao`, ({ request }) => {
        pedidos.push(request);
        return HttpResponse.json({
          autenticado: true,
          usuario: { id: "u1", nome: "Cliente Teste", email: "cliente@exemplo.test" },
          papeis: ["CLIENTE"],
        });
      }),
    );
    render(
      <SessaoProvider>
        <Agendar />
      </SessaoProvider>,
    );
    await waitFor(() => expect(pedidos.length).toBeGreaterThan(0));
    expect(pedidos[0].cache).toBe("no-store");
    expect(pedidos[0].credentials).toBe("same-origin");
    const user = userEvent.setup();
    await escolherHorario(user);
    expect(screen.queryByLabelText("Seu nome")).toBeNull();
    const href = (await pedido()).getAttribute("href")!;
    expect(textoDoLink(href).split("\n")[0]).toBe("Olá, Eduardo! Meu nome é Cliente Teste.");
  });

  test("A18: com sessão já conhecida, o pedido usa o nome da sessão e não pede de novo", async () => {
    api();
    const { user } = renderizar(<Agendar />, CLIENTE);
    await escolherHorario(user);
    expect(screen.queryByLabelText("Seu nome")).toBeNull();
    const href = (await pedido()).getAttribute("href")!;
    expect(textoDoLink(href)).toContain("Meu nome é Cliente Teste.");
  });

  test("A18: deslogado, o Seu nome não vai a storage, cookie, log, analytics nem a nenhuma requisição ao servidor; só aparece no href do wa.me, codificado", async () => {
    api();
    const sentinela = sentinelaUnico();
    const pedidos = await vazarNomeNasRequisicoes(sentinela);
    const cons = escutarConsole();
    try {
      const { user } = renderizar(<Agendar />, ANONIMO);
      await escolherHorario(user);
      await user.type(await screen.findByLabelText("Seu nome"), sentinela);
      const href = (await pedido()).getAttribute("href")!;
      expect(href).toContain(encodeURIComponent(sentinela));
      expect(href).not.toContain(sentinela);
      expect(textoDoLink(href)).toContain(`Meu nome é ${sentinela}.`);
      await pedidos.conferir();
      await nenhumRastroLocal(sentinela);
      expect(cons.saidas.join("\n")).not.toContain(sentinela);
    } finally {
      pedidos.soltar();
      cons.soltar();
    }
  });

  test("A18: logado, o nome da sessão não vai a storage, cookie, log, analytics nem a nenhuma requisição ao servidor; só aparece no href do wa.me, codificado", async () => {
    api();
    const sentinela = sentinelaUnico("Naira Velomo");
    const pedidos = await vazarNomeNasRequisicoes(sentinela);
    const cons = escutarConsole();
    try {
      servidor.use(
        http.get(`${BFF}/sessao`, () =>
          HttpResponse.json({
            autenticado: true,
            usuario: { id: "u1", nome: sentinela, email: "cliente@exemplo.test" },
            papeis: ["CLIENTE"],
          }),
        ),
      );
      render(
        <SessaoProvider>
          <Agendar />
        </SessaoProvider>,
      );
      const user = userEvent.setup();
      await escolherHorario(user);
      expect(screen.queryByLabelText("Seu nome")).toBeNull();
      const href = (await pedido()).getAttribute("href")!;
      expect(href).toContain(encodeURIComponent(sentinela));
      expect(href).not.toContain(sentinela);
      expect(textoDoLink(href)).toContain(`Meu nome é ${sentinela}.`);
      await pedidos.conferir();
      await nenhumRastroLocal(sentinela);
      expect(cons.saidas.join("\n")).not.toContain(sentinela);
    } finally {
      pedidos.soltar();
      cons.soltar();
    }
  });
});
