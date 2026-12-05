// Fatia 23C (D232): desenhos dos estados vazios da agenda e o selo da confirmação. Todos decorativos (aria-hidden), sem
// clique, estáticos e só com tokens; o sentido fica sempre no texto ao lado, que não muda. Sem efeito, timer nem
// observador: nada que sobreviva ao unmount.
import { Desenho, ESTRELA, TRACOS_DA_CADEIRA } from "./Ornamentos";

/** Dia cheio: um relógio de parede, sem horário livre. */
export function RelogioDeParede() {
  return (
    <Desenho nome="relogio-de-parede" viewBox="0 0 120 120" classe="vazio">
      <circle cx="60" cy="62" r="46" />
      <circle className="traco-borda" cx="60" cy="62" r="40" strokeDasharray="1 7" />
      <path d="M60 28v8M94 62h-8M60 96v-8M26 62h8" />
      <path className="tinta-agenda" d="M60 62V42M60 62l14 8" />
      <path d="M60 62h.01" />
      <path d="M44 12l-8-6M76 12l8-6" />
    </Desenho>
  );
}

/** Dia fechado: a cadeira de barbeiro vazia. */
export function CadeiraVazia() {
  return (
    <Desenho nome="cadeira-vazia" viewBox="0 0 160 160" classe="vazio">
      {TRACOS_DA_CADEIRA}
    </Desenho>
  );
}

/** Sem agendamentos: a agenda aberta, com os horários ainda em branco (tracejados). */
export function AgendaAberta() {
  return (
    <Desenho nome="agenda-aberta" viewBox="0 0 160 120" classe="vazio">
      <path d="M80 22c-12-8-34-10-60-6v82c26-4 48-2 60 6 12-8 34-10 60-6V16c-26-4-48-2-60 6z" />
      <path d="M80 22v82" />
      <path className="traco-borda" d="M32 38h36M32 52h36M32 66h24" />
      <rect x="92" y="34" width="36" height="12" rx="3" strokeDasharray="3 5" />
      <rect x="92" y="54" width="36" height="12" rx="3" strokeDasharray="3 5" />
      <rect x="92" y="74" width="36" height="12" rx="3" strokeDasharray="3 5" />
      <path className="tinta-agenda" d="M114 10v22l5-4 5 4V12" />
    </Desenho>
  );
}

/** Calendário com um horário marcado (visto no quadradinho do dia). */
export function CalendarioMarcado() {
  return (
    <Desenho nome="calendario-marcado" viewBox="0 0 120 120" classe="vazio">
      <rect x="16" y="24" width="88" height="80" rx="6" />
      <path d="M16 44h88M38 14v16M82 14v16" />
      <path
        className="traco-borda"
        d="M30 58h8M46 58h8M62 58h8M78 58h8M30 94h8M46 94h8M78 94h8M30 76h8M46 76h8M86 76h4"
      />
      <rect className="tinta-agenda" x="58" y="68" width="24" height="16" rx="3" strokeWidth="3" />
      <path className="tinta-agenda" d="m64 76 4 4 8-8" />
    </Desenho>
  );
}

/** Selo "horário garantido" acima do título da confirmação: dois anéis, o visto e quatro estrelas. */
export function SeloGarantido() {
  return (
    <Desenho nome="selo-garantido" viewBox="0 0 128 128" classe="selo-horario">
      <circle cx="64" cy="64" r="58" />
      <circle className="traco-borda" cx="64" cy="64" r="50" strokeDasharray="1 7" />
      <circle cx="64" cy="64" r="38" />
      <path className="tinta-destaque" d="m46 66 12 12 24-26" strokeWidth="4" />
      {[
        [64, 17],
        [64, 111],
        [16, 63],
        [112, 63],
      ].map(([x, y]) => (
        <path key={`${x}-${y}`} className="tinta-destaque" d={ESTRELA} transform={`translate(${x} ${y}) scale(1.4)`} />
      ))}
    </Desenho>
  );
}
