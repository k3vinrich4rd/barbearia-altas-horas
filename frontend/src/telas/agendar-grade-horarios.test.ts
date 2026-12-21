import { describe, expect, test } from "vitest";
import { comIndisponiveis } from "./Agendar";

// Fatia 27, A295: os chips de horário. O passo da grade é o MDC das distâncias entre os livres; assim nenhum horário livre
// some quando o dia tem buracos grandes (o E2E do teclado, no CI, escolhia as 18:00 e o chip não existia).
const hora = (h: number) => `2026-12-22T${String(h).padStart(2, "0")}:00:00-03:00`;

describe("grade de horários da escolha do dia", () => {
  test("A295: 07:00, 09:00, 18:00 e 20:00 livres mostram os quatro chips, e o que falta entre eles vira indisponível", () => {
    const grade = comIndisponiveis([7, 9, 18, 20].map(hora));
    const livres = grade.filter((c) => c.livre).map((c) => c.inicio);
    expect(livres).toEqual([7, 9, 18, 20].map(hora));
    expect(grade).toHaveLength(14); // das 07 às 20, de hora em hora
    expect(grade.filter((c) => !c.livre)).toHaveLength(10);
  });

  test("A295: horários consecutivos e um único horário não mudam", () => {
    expect(comIndisponiveis([8, 9, 10].map(hora)).every((c) => c.livre)).toBe(true);
    expect(comIndisponiveis([hora(9)])).toEqual([{ inicio: hora(9), livre: true }]);
  });
});
