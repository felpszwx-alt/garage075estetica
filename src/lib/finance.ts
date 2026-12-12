export const adjustmentAmount = (base: number, kind: string, value: number) => Math.round((kind === "percent" ? base * value / 100 : kind === "discount" ? -value : value) * 100) / 100;
export function revenue(rows: { id: string; total: number; status: string }[]) {
  const unique = new Map(rows.map((r) => [r.id, r]));
  return [...unique.values()].filter((r) => ["finalizado", "entregue"].includes(r.status)).reduce((n, r) => n + r.total, 0);
}
export function csvCell(v: string | number) {
  const s = String(v); const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}
