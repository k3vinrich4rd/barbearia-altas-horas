// @vitest-environment node
// Contrato 1.15.0 (D235, ADR 0016): confere no openapi.yaml o que cada critério A30 a A39 da spec da Fatia 25 pede.
// É teste do contrato, não da implementação: prova que o contrato tem o campo, o limite ou o erro de cada tela.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { parse } from "yaml";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- o contrato lido do YAML não tem tipo gerado; o teste só lê campos
type Obj = Record<string, any>;
const contrato = resolve(__dirname, "../../../docs/contrato/openapi.yaml");
const spec = parse(readFileSync(contrato, "utf8")) as Obj;
const S: Obj = spec.components.schemas;
const op = (caminho: string, metodo: string): Obj => spec.paths[caminho][metodo];
const props = (nome: string): Obj => {
  const s = S[nome];
  if (s.properties) return s.properties;
  return Object.assign(
    {},
    ...s.allOf.map((b: Obj) => ("$ref" in b ? props(b.$ref.split("/").pop()) : (b.properties ?? {}))),
  );
};
const codigos = (o: Obj, status: string): string[] => {
  const r = o.responses[status];
  const resp = r.$ref ? spec.components.responses[r.$ref.split("/").pop()] : r;
  const ex = resp.content?.["application/problem+json"]?.examples ?? {};
  return (
    Object.values(ex)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- exemplos do contrato lidos do YAML
      .map((e: any) => e.value?.code)
      .filter(Boolean)
  );
};

describe("contrato 1.15.0 · critérios da spec da Fatia 25", () => {
  test("A30: servicoIds de 1 a 3 serviços, sem repetir, nas reservas e na disponibilidade, com exatamente um entre servicoId e servicoIds", () => {
    for (const nome of ["AgendamentoRequest", "ReservaManualRequest"]) {
      const p = props(nome).servicoIds;
      expect(p.minItems, nome).toBe(1);
      expect(p.maxItems, nome).toBe(3);
      expect(p.uniqueItems, nome).toBe(true);
      expect(S[nome].oneOf, nome).toEqual([{ required: ["servicoId"] }, { required: ["servicoIds"] }]);
      expect(props(nome).servicoId.deprecated, nome).toBe(true);
    }
    const q = op("/disponibilidade", "get").parameters.find((x: Obj) => x.name === "servicoIds");
    expect(q.schema.minItems).toBe(1);
    expect(q.schema.maxItems).toBe(3);
    expect(q.schema.uniqueItems).toBe(true);
  });

  test("A31: resposta da reserva e disponibilidade com servicos[], duracaoMin e precoCentavos somados; serviço que não soma dá 422 SERVICO_NAO_SOMA", () => {
    for (const nome of ["Agendamento", "Disponibilidade"]) {
      const p = props(nome);
      expect(p.servicos, nome).toBeDefined();
      expect(p.duracaoMin, nome).toBeDefined();
      expect(p.precoCentavos, nome).toBeDefined();
    }
    expect(props("Servico").somaComOutro).toBeDefined();
    expect(props("ServicoRequest").somaComOutro).toBeDefined();
    expect(S.CodigoErro.enum).toContain("SERVICO_NAO_SOMA");
    expect(codigos(op("/disponibilidade", "get"), "422")).toContain("SERVICO_NAO_SOMA");
  });

  test("A32: equipe só com o dia do dono completo: equipeLiberada, dono e 422 EQUIPE_SO_COM_AGENDA_CHEIA só na reserva pública", () => {
    expect(props("Disponibilidade").equipeLiberada.type).toBe("boolean");
    expect(props("BarbeiroPublico").dono.type).toBe("boolean");
    expect(S.CodigoErro.enum).toContain("EQUIPE_SO_COM_AGENDA_CHEIA");
    // O exemplo do erro vive no response Erro422Equipe, usado só pelas duas reservas públicas: confere o $ref do 422 de cada operação.
    const ref422 = (o: Obj): string => o.responses["422"].$ref;
    for (const [caminho, metodo] of [
      ["/agendamentos", "post"],
      ["/agendamentos/guest", "post"],
    ]) {
      expect(ref422(op(caminho, metodo)), caminho).toBe("#/components/responses/Erro422Equipe");
      expect(codigos(op(caminho, metodo), "422"), caminho).toContain("EQUIPE_SO_COM_AGENDA_CHEIA");
    }
    for (const [caminho, metodo] of [
      ["/admin/agendamentos", "post"],
      ["/disponibilidade", "get"],
    ]) {
      expect(ref422(op(caminho, metodo)), caminho).not.toBe("#/components/responses/Erro422Equipe");
      expect(codigos(op(caminho, metodo), "422"), caminho).not.toContain("EQUIPE_SO_COM_AGENDA_CHEIA");
    }
    expect(Object.keys(spec.components.responses.Erro422.content["application/problem+json"].examples)).not.toContain(
      "equipeSoComAgendaCheia",
    );
    expect(op("/admin/agenda/dia", "get").description).toContain("não vale aqui");
  });

  test("A33: proximoHorarioDoDono na disponibilidade, data-hora ou nulo, para o botão do próximo dia do dono", () => {
    const p = props("Disponibilidade").proximoHorarioDoDono;
    expect(p).toBeDefined();
    expect(p.type).toEqual(["string", "null"]);
    expect(p.format).toBe("date-time");
    const ex = op("/disponibilidade", "get").responses["200"].content["application/json"].examples;
    expect(ex.diaDoDonoCompletoEquipeLiberada.value.proximoHorarioDoDono).toBe("2026-12-22T08:00:00-03:00");
  });

  test("A34: duração do serviço só em horas cheias, de 1 h a 2 h (multipleOf 60, de 60 a 120), no POST e no PUT", () => {
    const d = props("ServicoRequest").duracaoMin;
    expect(d.multipleOf).toBe(60);
    expect(d.minimum).toBe(60);
    expect(d.maximum).toBe(120);
    expect(S.ServicoUpdateRequest.allOf.some((b: Obj) => b.$ref === "#/components/schemas/ServicoRequest")).toBe(true);
  });

  test("A35: whatsappCliente opcional na reserva manual, com o mesmo formato do WhatsApp", () => {
    const p = props("ReservaManualRequest").whatsappCliente;
    expect(p).toBeDefined();
    expect(p.maxLength).toBe(20);
    expect(p.pattern).toBe("^[0-9()+ .-]+$");
    expect(S.ReservaManualRequest.required).not.toContain("whatsappCliente");
  });

  test("A36: pagamento {metodo, status, pagoEm} na reserva, nulo sem cobrança e sem CPF", () => {
    const p = props("Agendamento").pagamento;
    expect(p.oneOf[0]).toEqual({ type: "null" });
    expect(p.oneOf[1].$ref).toBe("#/components/schemas/PagamentoDaReserva");
    expect(S.PagamentoDaReserva.required).toEqual(["metodo", "status", "pagoEm"]);
    expect(Object.keys(S.PagamentoDaReserva.properties)).toEqual(["metodo", "status", "pagoEm"]);
    // o AgendamentoAdmin herda o Agendamento (allOf), então traz o mesmo pagamento
    expect(S.AgendamentoAdmin.allOf.some((b: Obj) => b.$ref === "#/components/schemas/Agendamento")).toBe(true);
  });

  test("A37: cliente.comConta e cliente.atendimentos na reserva do painel", () => {
    const c = props("AgendamentoAdmin").cliente.properties;
    expect(c.comConta.type).toBe("boolean");
    expect(c.atendimentos.type).toEqual(["integer", "null"]);
    expect(c.atendimentos.minimum).toBe(1);
  });

  test("A38: reserva.canceladaEm nas pendências de pagamento, data-hora ou nulo", () => {
    const r = props("CobrancaAdmin").reserva.properties.canceladaEm;
    expect(r).toBeDefined();
    expect(r.type).toEqual(["string", "null"]);
    expect(r.format).toBe("date-time");
  });

  test("A39: convite aceito com nomeExibicao (2 a 40) e whatsapp, os dois opcionais", () => {
    const p = props("ConviteAceiteRequest");
    expect(p.nomeExibicao.minLength).toBe(2);
    expect(p.nomeExibicao.maxLength).toBe(40);
    expect(p.whatsapp.pattern).toBe("^[0-9()+ .-]+$");
    expect(S.ConviteAceiteRequest.required).toEqual(["codigo", "email"]);
  });
});
