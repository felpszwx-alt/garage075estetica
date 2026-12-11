// Brazil (America/Sao_Paulo) has no DST: fixed UTC-3.
export const TZ_OFFSET = "-03:00";

export type Busy = { start: number; end: number };

export function toInstant(date: string, hhmm: string): number {
  return new Date(`${date}T${hhmm.slice(0, 5)}:00${TZ_OFFSET}`).getTime();
}

export function computeSlots(o: {
  date: string;
  open: string;
  close: string;
  intervalMin: number;
  durationMin: number;
  capacity: number;
  busy: Busy[];
  now: number;
  bufferMin?: number;
  blocked?: Busy[];
  pause?: Busy;
}): string[] {
  const out: string[] = [];
  const openAt = toInstant(o.date, o.open);
  const closeAt = toInstant(o.date, o.close);
  if (o.intervalMin <= 0 || o.durationMin <= 0 || o.capacity <= 0) return [];
  const step = o.intervalMin * 60000;
  const dur = o.durationMin * 60000;
  for (let t = openAt; t + dur <= closeAt; t += step) {
    if (t <= o.now) continue;
    const end = t + dur;
    const reservedEnd = end + (o.bufferMin ?? 0) * 60000;
    if (o.pause && o.pause.start < end && o.pause.end > t) continue;
    if (o.blocked?.some((b) => b.start < end && b.end > t)) continue;
    const events = o.busy.flatMap((b) => {
      const bEnd = b.end + (o.bufferMin ?? 0) * 60000;
      return b.start < reservedEnd && bEnd > t
        ? [{ t: Math.max(t, b.start), d: 1 }, { t: Math.min(reservedEnd, bEnd), d: -1 }] : [];
    }).sort((a, b) => a.t - b.t || a.d - b.d);
    let concurrent = 0, peak = 0;
    for (const e of events) { concurrent += e.d; peak = Math.max(peak, concurrent); }
    if (peak >= o.capacity) continue;
    const d = new Date(t - 3 * 3600000);
    out.push(`${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`);
  }
  return out;
}

export const STATUSES = [
  { key: "agendado", label: "Agendado" },
  { key: "aguardando", label: "Aguardando atendimento" },
  { key: "iniciado", label: "Serviço iniciado" },
  { key: "andamento", label: "Em andamento" },
  { key: "aguardando_finalizacao", label: "Aguardando finalização" },
  { key: "finalizado", label: "Finalizado" },
  { key: "entregue", label: "Entregue" },
  { key: "cancelado", label: "Cancelado" },
] as const;
export const statusLabel = (k: string) => STATUSES.find((s) => s.key === k)?.label ?? k;
export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const onlyDigits = (s: string) => s.replace(/\D/g, "");
