// API falsa para a conferência de fidelidade: responde às chamadas do navegador ao BFF (`/api/**`). Dados fictícios.
export const SERVICOS = [
  ["Corte Clássico / Social", 60, 4500],
  ["Corte Degradê / Fade / Navalhado", 60, 5500],
  ["Corte Moderno / Visagismo (Tesoura)", 60, 6000],
  ["Barba Completa / Desenhada", 60, 3000],
  ["Acabamento (Pezinho) / Sobrancelha", 60, 2000],
  ["Descoloração / Platinado (química)", 60, 8000],
].map(([nome, duracaoMin, precoCentavos], i) => ({
  id: `6f1c2a8e-0000-4000-8000-00000000000${i + 1}`,
  nome,
  duracaoMin,
  precoCentavos,
  precoFormatado: `R$ ${(precoCentavos / 100).toFixed(2).replace(".", ",")}`,
  somaComOutro: i !== 2,
}));

export const DONO = { id: "b0000000-0000-4000-8000-000000000001", nomeExibicao: "Eduardo Candido", dono: true, whatsapp: "11996941689" };

const json = (corpo, status = 200) => ({ status, contentType: "application/json", body: JSON.stringify(corpo) });

const HORAS = ["08", "09", "10", "11", "12", "14"];

/** Terça a sábado; domingo e segunda fechados. */
export function disponibilidade(url, extra = {}) {
  const q = new URL(url).searchParams;
  const data = q.get("data");
  const aberto = ![0, 1].includes(new Date(`${data}T12:00:00Z`).getUTCDay());
  const lista = (q.get("servicoIds") ?? q.get("servicoId") ?? "").split(",");
  const horas = extra.horas ?? HORAS;
  return {
    data,
    fuso: "America/Sao_Paulo",
    servicoId: lista[0],
    duracaoMin: 60 * lista.length,
    equipeLiberada: false,
    barbeiros: [
      {
        barbeiroId: DONO.id,
        nomeExibicao: DONO.nomeExibicao,
        dono: true,
        horarios: aberto ? horas.map((h) => `${data}T${h}:00:00-03:00`) : [],
      },
    ],
  };
}

export const SESSAO = {
  visitante: { autenticado: false },
  cliente: { autenticado: true, usuario: { id: "u1", nome: "Lúcia Teste" }, papeis: ["CLIENTE"] },
  admin: { autenticado: true, usuario: { id: "u2", nome: "Eduardo Candido" }, papeis: ["ADMIN"] },
  barbeiro: { autenticado: true, usuario: { id: "u3", nome: "Bianca Teste" }, papeis: ["BARBEIRO"] },
};

/**
 * Liga a API falsa na página. `rotas` é um objeto { "GET /caminho": (url, req) => corpo | {status,...} }; o que não
 * estiver nele responde 404 problem+json. `sessao` escolhe quem está logado.
 */
export async function ligar(pagina, { sessao = "visitante", rotas = {} } = {}) {
  const todas = {
    "GET /sessao": () => SESSAO[sessao],
    "GET /servicos": () => SERVICOS,
    "GET /barbeiros": () => [DONO],
    "GET /disponibilidade": (url) => disponibilidade(url),
    "GET /politica-pagamento": () => ({ versao: 1, texto: "Após o pagamento antecipado de 100%, não há cancelamento, remarcação ou estorno em caso de desistência ou falta." }),
    ...rotas,
  };
  // o proxy do Next só deixa abrir as páginas protegidas com o cookie de presença (o valor não é lido pelo servidor)
  if (sessao !== "visitante") await pagina.context().addCookies([{ name: "ah_sessao", value: "1", url: pagina.context()._options?.baseURL ?? process.env.BASE ?? "http://localhost:3100" }]);
  await pagina.route("**/api/**", async (rota) => {
    const req = rota.request();
    const url = new URL(req.url());
    const caminho = url.pathname.replace(/^\/api/, "") || "/";
    const chave = `${req.method()} ${caminho}`;
    const achada = todas[chave] ?? Object.entries(todas).find(([k]) => {
      const [m, p] = k.split(" ");
      return m === req.method() && p.includes(":") && new RegExp(`^${p.replace(/:[a-z]+/g, "[^/]+")}$`).test(caminho);
    })?.[1];
    if (!achada) return rota.fulfill(json({ type: "about:blank", title: "Não encontrado", status: 404, code: "NAO_ENCONTRADO" }, 404));
    const r = await achada(req.url(), req);
    if (r && typeof r === "object" && "status" in r && "body" in r) return rota.fulfill(r);
    return rota.fulfill(json(r));
  });
}
