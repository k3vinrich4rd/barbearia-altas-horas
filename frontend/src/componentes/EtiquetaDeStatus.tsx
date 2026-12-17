// Etiqueta do status da reserva (README, "Padrões da agenda"): cada estado tem uma FORMA e uma PALAVRA.
//   confirmado: bloco sólido · concluído: bloco mais baixo com visto · aguardando: tracejado
//   não compareceu: contorno sólido de 2px com ✕ · cancelado: riscado · expirado: pontilhado com relógio
import { STATUS_DA_RESERVA } from "@/telas/status";
import { Icone, type NomeDeIcone } from "./Icone";

const ICONES: Record<string, NomeDeIcone | undefined> = {
  CONFIRMADO: "visto",
  CONCLUIDO: "visto",
  NAO_COMPARECEU: "x",
  EXPIRADO: "relogio",
};

/** `texto` troca a palavra da etiqueta sem mudar a forma (ex.: "Atendido" no histórico de Meus agendamentos, C11). */
export function EtiquetaDeStatus({ status, texto }: { status: string; texto?: string }) {
  const icone = ICONES[status];
  return (
    <span className="etiqueta" data-status={status.toLowerCase()}>
      {icone && <Icone nome={icone} />}
      {texto ?? STATUS_DA_RESERVA[status] ?? status}
    </span>
  );
}
