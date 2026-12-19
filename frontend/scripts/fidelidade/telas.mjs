// Lista das telas conferidas com o PDF. Cada item: id (A01...), largura, url, api(pagina), recorte opcional.
import { ligar } from "./api-falsa.mjs";
import { AGENDAR } from "./telas-agendar.mjs";
import { rotasDoPainel } from "./painel-falso.mjs";

/** Caixa (coordenadas da página) que vai do topo de `de` ao fim de `ate`; sem `de`, do topo da página. */
const entre = (de, ate) => async (p) =>
  p.evaluate(
    ([a, b]) => {
      const topo = a ? document.querySelector(a).getBoundingClientRect().top + scrollY : 0;
      const fim = document.querySelector(b).getBoundingClientRect().bottom + scrollY;
      return { x: 0, y: Math.max(0, topo), width: innerWidth, height: fim - Math.max(0, topo) };
    },
    [de, ate],
  );

const visitante = (p) => ligar(p, { sessao: "visitante" });
const home = (id, largura, de, ate) => ({ id, largura, url: "/", api: visitante, recorte: entre(de, ate) });

const SECOES = [
  [null, "#inicio"], // topo: do alto até o fim do herói
  ["#numeros", "#numeros"],
  ["#como-marcar", "#como-marcar"],
  ["#servicos", "#servicos"],
  ["#o-salao", "#o-salao"],
  ["#quem-somos", "#quem-somos"],
  ["#pagamento", "#onde-estamos"],
  ["#sua-vez", "footer"],
];

export const TELAS = [
  ...SECOES.map(([de, ate], i) => home(`A0${i + 1}`, 1440, de, ate)),
  ...SECOES.map(([de, ate], i) => home(`B0${i + 1}`, 390, de, ate)),
];

const admin = (p, extra) => ligar(p, { sessao: "admin", rotas: rotasDoPainel(extra) });
const equipe = (p, extra) => ligar(p, { sessao: "barbeiro", rotas: rotasDoPainel(extra) });
import { AGENDA_DA_BIANCA, colunasDaEquipe, coluna, EQUIPE, AGENDA_EQUIPE } from "./painel-falso.mjs";

const DIA_DO_PDF = "2026-12-15";
const equipeDoDia = (p) => admin(p, { colunas: colunasDaEquipe() });
const daBianca = (p) =>
  equipe(p, { dia: "2026-12-19", agendamentos: AGENDA_DA_BIANCA, colunas: [coluna(AGENDA_DA_BIANCA, { nome: "Bianca Teste", id: "b0000000-0000-4000-8000-000000000003" })] });
const abrirLucia = async (p) => {
  await p.getByRole("button", { name: /Lúcia Teste/ }).first().click();
  await p.waitForTimeout(500);
};
const E = (id, url, api, extra = {}) => ({ id, largura: 390, altura: 849, grupo: "E", url, api, ...extra });
const F = (id, url, api, extra = {}) => ({ id, largura: 1440, altura: 858, grupo: "F", url, api, ...extra });

/** Painel: o PDF do painel (E no celular, F no computador) tem janela própria; a conferência compara só o conteúdo dela. */
export const PAINEL = [
  E("E01", "/painel", equipeDoDia),
  E("E02", "/painel/menu", admin),
  E("E03", "/painel", equipeDoDia, { preparar: abrirLucia }),
  E("E04", "/painel/reserva-manual?barbeiroId=b0000000-0000-4000-8000-000000000001&data=2026-12-16&hora=15:00", admin, {
    preparar: async (p) => {
      await p.getByLabel(/^Nome/).fill("Seu Antônio");
      await p.getByRole("checkbox", { name: /Corte Clássico/ }).check();
      await p.getByRole("button", { name: /Adicionar outro serviço/ }).click();
      await p.getByRole("checkbox", { name: /Acabamento/ }).check();
      await p.getByLabel(/Observação/).fill("Cliente antigo, prefere tesoura");
    },
  }),
  E("E05", "/painel/pendencias", admin),
  E("E06", "/painel/cadastros", admin),
  E("E07", "/painel/cadastros", admin, { preparar: async (p) => { await p.getByRole("button", { name: /Novo serviço/ }).first().click(); await p.waitForTimeout(400); } }),
  E("E08", "/painel/folgas", admin),
  E("E09", "/painel/equipe", admin),
  E("E10", "/painel/equipe", admin, { preparar: async (p) => { await p.getByRole("button", { name: "Gerar outro convite para Bianca Teste" }).click(); await p.waitForTimeout(600); } }),
  E("E12", "/painel?data=2026-12-19", daBianca),
  E("E13", "/painel/reserva-manual?data=2026-12-19&hora=16:00", daBianca),
  F("F01", "/painel", equipeDoDia),
  F("F02", "/painel", equipeDoDia, { preparar: abrirLucia }),
  F("F03", "/painel/cadastros", admin),
  { id: "F04", largura: 1440, altura: 858, grupo: "F", url: "/painel/pendencias?data=2026-12-16&hora=15:00", api: admin, preparar: async (p) => { await p.getByLabel(/^Nome/).fill("Seu Antônio"); await p.getByRole("checkbox", { name: /Corte Clássico/ }).check(); await p.getByRole("button", { name: /Adicionar outro serviço/ }).click(); await p.getByRole("checkbox", { name: /Acabamento/ }).check(); await p.getByRole("button", { name: /Adicionar outro serviço/ }).click(); await p.getByLabel(/Observação/).fill("Prefere tesoura"); await p.evaluate(() => document.activeElement?.blur()); } },
  F("F05", "/painel/folgas", admin),
  {
    id: "F06", largura: 1440, altura: 858, grupo: "F", url: "/painel/equipe", api: admin,
    preparar: async (p) => { await p.getByRole("button", { name: "Gerar outro convite para Bianca Teste" }).click(); await p.waitForTimeout(600); },
  },
  F("F07", "/painel/agenda", daBianca),
];
TELAS.push(...PAINEL, ...AGENDAR);
