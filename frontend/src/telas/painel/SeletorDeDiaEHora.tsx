"use client";
// Seletor do dia e da hora da reserva manual (PDF, E04 e F04): os próximos 14 dias e as horas cheias, em botões.
// Quem precisa de outra data usa "Outro dia ou horário" (campos de data e hora), no formulário.
import { useMemo } from "react";

const HORAS = [
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
  "20:00",
  "21:00",
];
const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function somarDias(dia: string, n: number): string {
  const [a, m, d] = dia.split("-").map(Number);
  const nova = new Date(Date.UTC(a, m - 1, d + n));
  return nova.toISOString().slice(0, 10);
}

function rotuloDoDia(dia: string): string {
  const [a, m, d] = dia.split("-").map(Number);
  return `${SEMANA[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
}

export function SeletorDeDiaEHora({
  data,
  hora,
  hoje,
  aoEscolherDia,
  aoEscolherHora,
}: {
  data: string;
  hora: string;
  hoje: string;
  aoEscolherDia: (dia: string) => void;
  aoEscolherHora: (hora: string) => void;
}) {
  const dias = useMemo(() => Array.from({ length: 14 }, (_, i) => somarDias(hoje, i)), [hoje]);
  return (
    <div className="seletor-dia-hora">
      <div role="group" aria-label="Datas próximas" className="seletor-fichas">
        {dias.map((d) => (
          <button key={d} type="button" className="ficha" aria-pressed={data === d} onClick={() => aoEscolherDia(d)}>
            {rotuloDoDia(d)}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Horas cheias" className="seletor-fichas">
        {HORAS.map((h) => (
          <button key={h} type="button" className="ficha" aria-pressed={hora === h} onClick={() => aoEscolherHora(h)}>
            {h}
          </button>
        ))}
      </div>
    </div>
  );
}
