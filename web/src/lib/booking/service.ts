import { z } from "zod";
import { siteConfig } from "@/config/site";
import { bookingTopicIds } from "@/config/service-slugs";
import { getService } from "@/content/services";
import { liveAvailability } from "@/lib/booking/config";
import { nextMonthStart, zonedToUtc } from "@/lib/booking/time";
import { nowInZone } from "@/lib/dates";
import { insertEvent, queryBusy, type BusyRange, type CreatedEvent, type GoogleConfig } from "@/lib/google-calendar";
import { endTime, isValidEmail, isValidPhone, maxBookableDate, monthKey, slotsForDate, type Availability } from "@/lib/scheduler";

/** Datos de una reserva (los valida el servidor; el navegador repite las mismas reglas). */
export const bookingSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^\d{2}:\d{2}$/),
    modality: z.enum(["phone", "meet"]),
    name: z
      .string()
      .transform((s) => s.replace(/[\u0000-\u001f\u007f]/g, " ").trim())
      .pipe(z.string().min(2).max(100)),
    phone: z.string().trim().max(25).refine(isValidPhone),
    email: z.string().trim().max(150).default(""),
    /** Tema de la consulta (uno de los seis servicios u «other»). Opcional por compatibilidad. */
    topic: z.enum(bookingTopicIds).optional(),
    locale: z.enum(siteConfig.locales),
    website: z.string().max(200).optional(), // honeypot
  })
  .superRefine((v, ctx) => {
    if ((v.modality === "meet" || v.email) && !isValidEmail(v.email)) ctx.addIssue({ code: "custom", path: ["email"], message: "email" });
  });
export type BookingInput = z.infer<typeof bookingSchema>;

export type BookingDeps = {
  cfg: GoogleConfig;
  fetchFn?: typeof fetch;
  /** "Ahora" en la zona de la oficina ("YYYY-MM-DDTHH:mm"); por defecto, el reloj real. */
  now?: string;
  availability?: Availability;
  zone?: string;
  /** Aviso a la asesora (correo); por defecto el correo configurado. Si falla, la cita igual queda creada. */
  notify?: (b: BookingInput, event: CreatedEvent) => Promise<void>;
};

// ── Horarios libres ───────────────────────────────────────────────────────────────────────────────────────
const busyCache = new Map<string, { at: number; busy: BusyRange[] }>();
const CACHE_MS = 30_000; // protege la cuota de Google: varias personas mirando el mismo mes comparten una consulta
export const clearBusyCache = () => busyCache.clear();

/** ¿La consulta que empieza a `time` choca con algo ocupado? Incluye el descanso interno: se necesita el bloque completo. */
export function isSlotFree(date: string, time: string, busy: BusyRange[], a: Availability, zone: string): boolean {
  const start = zonedToUtc(date, time, zone).getTime();
  const end = start + a.stepMinutes * 60_000;
  return !busy.some((b) => b.start.getTime() < end && b.end.getTime() > start);
}

/** Horarios disponibles de cada día del mes ("YYYY-MM"): solo días con al menos un horario. */
export async function monthAvailability(month: string, deps: BookingDeps): Promise<Record<string, string[]>> {
  const zone = deps.zone ?? siteConfig.booking.timeZone;
  const a = deps.availability ?? liveAvailability();
  const now = deps.now ?? nowInZone(zone);
  const today = now.slice(0, 10);
  if (month < monthKey(today) || month > monthKey(maxBookableDate(today, a.maxAdvanceMonths))) return {};

  const key = `${deps.cfg.calendarId}:${month}`;
  const cached = busyCache.get(key);
  let busy: BusyRange[];
  if (cached && Date.now() - cached.at < CACHE_MS) busy = cached.busy;
  else {
    busy = await queryBusy(deps.cfg, zonedToUtc(`${month}-01`, "00:00", zone), zonedToUtc(nextMonthStart(month), "00:00", zone), deps.fetchFn);
    busyCache.set(key, { at: Date.now(), busy });
  }

  const days: Record<string, string[]> = {};
  const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  for (let d = 1; d <= last; d++) {
    const date = `${month}-${String(d).padStart(2, "0")}`;
    const free = slotsForDate(date, now, a).filter((t) => isSlotFree(date, t, busy, a, zone));
    if (free.length > 0) days[date] = free;
  }
  return days;
}

// ── Reservar ──────────────────────────────────────────────────────────────────────────────────────────────
const locks = new Map<string, Promise<unknown>>();
/** Una reserva a la vez por horario dentro de esta instancia (evita que dos personas tomen la misma hora a la vez). */
function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const run = (locks.get(key) ?? Promise.resolve()).catch(() => undefined).then(fn);
  locks.set(key, run);
  return run.finally(() => {
    if (locks.get(key) === run) locks.delete(key);
  });
}

const esModality = { phone: "Llamada telefónica", meet: "Videollamada por Google Meet" } as const;

/** Evento para la agenda de la asesora (en español: es su calendario). */
/** Nombre del tema en español (lo lee la asesora); sin tema = null. */
export function topicLabel(topic: BookingInput["topic"]): string | null {
  if (!topic) return null;
  return topic === "other" ? "Otra consulta / aún no sabe" : (getService(topic)?.name.es ?? null);
}

export function buildEvent(b: BookingInput, a: Availability, zone: string) {
  const start = `${b.date}T${b.time}:00`;
  const end = `${b.date}T${endTime(b.time, a)}:00`;
  const lines = [
    `Nombre: ${b.name}`,
    `Teléfono: ${b.phone}`,
    ...(b.email ? [`Correo: ${b.email}`] : []),
    ...(topicLabel(b.topic) ? [`Tema de la consulta: ${topicLabel(b.topic)}`] : []),
    `Modalidad: ${esModality[b.modality]}`,
    `Idioma de la página: ${b.locale === "es" ? "español" : "inglés"}`,
    "",
    "Reservada desde el sitio web de Blanchard Group LLC.",
  ];
  return {
    summary: `${topicLabel(b.topic) ?? "Consulta"} (${b.modality === "phone" ? "llamada" : "Meet"}) — ${b.name}`,
    description: lines.join("\n"),
    ...(b.modality === "phone" ? { location: `Llamar al ${b.phone}` } : {}),
    start: { dateTime: start, timeZone: zone },
    end: { dateTime: end, timeZone: zone },
    ...(b.email ? { attendees: [{ email: b.email, displayName: b.name }] } : {}),
    meet: b.modality === "meet",
    requestId: crypto.randomUUID(),
  };
}

export type BookingResult =
  | { ok: true; meet: boolean; meetUrl?: string }
  | { ok: false; reason: "invalid_slot" | "slot_taken" };

export async function createBooking(input: BookingInput, deps: BookingDeps): Promise<BookingResult> {
  const zone = deps.zone ?? siteConfig.booking.timeZone;
  const a = deps.availability ?? liveAvailability();
  const now = deps.now ?? nowInZone(zone);

  // El horario debe ser uno de los que la página puede ofrecer (laborable, con aviso mínimo y dentro del rango).
  if (!slotsForDate(input.date, now, a).includes(input.time)) return { ok: false, reason: "invalid_slot" };

  return withLock(`${deps.cfg.calendarId}:${input.date}T${input.time}`, async () => {
    // Revalidación en el momento de reservar (sin caché): la asesora pudo ocupar esa hora hace un instante.
    const start = zonedToUtc(input.date, input.time, zone);
    const busy = await queryBusy(deps.cfg, start, new Date(start.getTime() + a.stepMinutes * 60_000), deps.fetchFn);
    if (!isSlotFree(input.date, input.time, busy, a, zone)) return { ok: false as const, reason: "slot_taken" as const };

    const event = await insertEvent(deps.cfg, buildEvent(input, a, zone), deps.fetchFn);
    busyCache.delete(`${deps.cfg.calendarId}:${monthKey(input.date)}`); // el mes cambió: la próxima consulta lo lee de nuevo
    try {
      await deps.notify?.(input, event);
    } catch (e) {
      console.error("booking notify error", e instanceof Error ? e.message.slice(0, 200) : "unknown"); // sin datos de la persona; la cita ya quedó creada
    }
    return { ok: true as const, meet: input.modality === "meet", meetUrl: event.meetUrl };
  });
}
