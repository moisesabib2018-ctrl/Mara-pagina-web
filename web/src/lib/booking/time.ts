/**
 * Horas en la zona de la oficina → instantes reales (UTC), respetando el cambio de hora de verano.
 * Se usa para comparar los horarios de las citas con los «ocupados» que devuelve Google Calendar.
 */

/** Desfase (minutos) de `zone` respecto a UTC en el instante `utcMs`. */
function offsetMinutes(zone: string, utcMs: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return (asUtc - Math.floor(utcMs / 1000) * 1000) / 60_000;
}

/** "2026-12-03" + "10:00" en `zone` → instante UTC. */
export function zonedToUtc(date: string, time: string, zone: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const first = offsetMinutes(zone, guess);
  let t = guess - first * 60_000;
  const second = offsetMinutes(zone, t);
  if (second !== first) t = guess - second * 60_000; // el día del cambio de hora
  return new Date(t);
}

/** Primer día del mes siguiente a "YYYY-MM". */
export function nextMonthStart(month: string): string {
  const idx = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)); // mes 1-based → índice del siguiente (0-based)
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}-01`;
}
