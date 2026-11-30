import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearTokenCache } from "@/lib/google-calendar";
import { liveAvailability } from "./config";
import { mockGoogle, testConfig } from "./mock-google";
import { bookingSchema, buildEvent, clearBusyCache, createBooking, isSlotFree, monthAvailability, type BookingInput } from "./service";

const Z = "America/Chicago";
const NOW = "2026-11-29T12:00"; // domingo
const A = liveAvailability();
const valid = { date: "2026-12-03", time: "10:00", modality: "phone", name: "Ana Pérez", phone: "(713) 555-0123", email: "", locale: "es" };
const parsed = (o: Record<string, unknown> = {}) => bookingSchema.parse({ ...valid, ...o });

beforeEach(() => {
  clearTokenCache();
  clearBusyCache();
});

describe("disponibilidad real", () => {
  it("el horario sale de siteConfig.hours: 10:00 a 17:00, cada hora (la última consulta termina 17:45)", () => {
    expect(A.firstHour).toBe(10);
    expect(A.lastHour).toBe(17);
    expect(A.stepMinutes).toBe(60);
  });
  it("un día sin eventos ofrece los 8 horarios; fines de semana y días pasados, ninguno", async () => {
    const g = mockGoogle();
    const days = await monthAvailability("2026-12", { cfg: testConfig, fetchFn: g.fetchFn, now: NOW });
    expect(days["2026-12-03"]).toEqual(["10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00"]);
    expect(days["2026-12-05"]).toBeUndefined(); // sábado
    expect(days["2026-12-06"]).toBeUndefined(); // domingo
    expect(await monthAvailability("2026-10", { cfg: testConfig, fetchFn: g.fetchFn, now: NOW })).toEqual({}); // mes pasado
  });
  it("quita los horarios que chocan con lo ocupado en el calendario (10:00–11:30 hora de Houston)", async () => {
    const g = mockGoogle([{ start: "2026-12-03T16:00:00.000Z", end: "2026-12-03T17:30:00.000Z" }]);
    const days = await monthAvailability("2026-12", { cfg: testConfig, fetchFn: g.fetchFn, now: NOW });
    expect(days["2026-12-03"]).toEqual(["12:00", "13:00", "14:00", "15:00", "16:00", "17:00"]);
  });
  it("un evento de todo el día bloquea el día completo", async () => {
    const g = mockGoogle([{ start: "2026-12-03T06:00:00.000Z", end: "2026-12-04T06:00:00.000Z" }]);
    const days = await monthAvailability("2026-12", { cfg: testConfig, fetchFn: g.fetchFn, now: NOW });
    expect(days["2026-12-03"]).toBeUndefined();
    expect(days["2026-12-04"]).toHaveLength(8);
  });
  it("un evento de 9:45 a 18:15 (hora de Houston) bloquea TODOS los horarios de ese día, pero no el siguiente", async () => {
    // 9:45–18:15 CST = 15:45Z–00:15Z del día siguiente
    const g = mockGoogle([{ start: "2026-12-01T15:45:00.000Z", end: "2026-12-02T00:15:00.000Z" }]);
    const days = await monthAvailability("2026-12", { cfg: testConfig, fetchFn: g.fetchFn, now: NOW });
    expect(days["2026-12-01"]).toBeUndefined(); // martes bloqueado: sin horarios
    expect(days["2026-12-02"]).toHaveLength(8); // miércoles libre
  });
  it("hoy respeta el aviso mínimo de 2 horas", async () => {
    const g = mockGoogle();
    const days = await monthAvailability("2026-11", { cfg: testConfig, fetchFn: g.fetchFn, now: "2026-11-30T12:30" }); // lunes 12:30
    expect(days["2026-11-30"]).toEqual(["15:00", "16:00", "17:00"]); // ≥ 14:30
  });
  it("isSlotFree: el descanso interno cuenta (un evento justo después también bloquea)", () => {
    const busy = [{ start: new Date("2026-12-03T16:50:00Z"), end: new Date("2026-12-03T17:30:00Z") }]; // 10:50–11:30 Houston
    expect(isSlotFree("2026-12-03", "10:00", busy, A, Z)).toBe(false); // el bloque 10:00–11:00 lo toca
    expect(isSlotFree("2026-12-03", "12:00", busy, A, Z)).toBe(true);
  });
  it("reutiliza la consulta a Google unos segundos (cuota)", async () => {
    const g = mockGoogle();
    await monthAvailability("2026-12", { cfg: testConfig, fetchFn: g.fetchFn, now: NOW });
    await monthAvailability("2026-12", { cfg: testConfig, fetchFn: g.fetchFn, now: NOW });
    expect(g.calls.filter((c) => c.url.endsWith("/freeBusy"))).toHaveLength(1);
  });
});

describe("validación de la reserva", () => {
  it("acepta llamada sin correo y Meet con correo", () => {
    expect(bookingSchema.safeParse(valid).success).toBe(true);
    expect(bookingSchema.safeParse({ ...valid, modality: "meet", email: "ana@ejemplo.com" }).success).toBe(true);
  });
  it("Meet exige correo válido; si se da correo en llamada, también debe ser válido", () => {
    expect(bookingSchema.safeParse({ ...valid, modality: "meet" }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...valid, modality: "meet", email: "ana@x" }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...valid, email: "mal" }).success).toBe(false);
  });
  it("rechaza teléfono, nombre y fecha inválidos y limpia caracteres de control del nombre", () => {
    expect(bookingSchema.safeParse({ ...valid, phone: "123" }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...valid, name: "A" }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...valid, date: "03/12/2026" }).success).toBe(false);
    expect(parsed({ name: "Ana\n\tPérez" }).name).toBe("Ana  Pérez");
  });
});

describe("crear la cita", () => {
  const deps = (g: ReturnType<typeof mockGoogle>, extra = {}) => ({ cfg: testConfig, fetchFn: g.fetchFn, now: NOW, ...extra });

  it("crea el evento con zona horaria de Houston, teléfono en la descripción y aviso a la asesora", async () => {
    const g = mockGoogle();
    const notify = vi.fn(async () => undefined);
    const r = await createBooking(parsed(), deps(g, { notify }));
    expect(r).toEqual({ ok: true, meet: false, meetUrl: undefined });
    const ev = g.events[0] as { summary: string; description: string; location: string; start: unknown; end: unknown };
    expect(ev.summary).toBe("Consulta (llamada) — Ana Pérez");
    expect(ev.start).toEqual({ dateTime: "2026-12-03T10:00:00", timeZone: Z });
    expect(ev.end).toEqual({ dateTime: "2026-12-03T10:45:00", timeZone: Z }); // 45 min (el descanso no se muestra)
    expect(ev.description).toContain("Teléfono: (713) 555-0123");
    expect(ev.location).toBe("Llamar al (713) 555-0123");
    expect(notify).toHaveBeenCalledOnce();
  });
  it("Meet: pide el enlace, invita al correo de la persona y devuelve el enlace", async () => {
    const g = mockGoogle();
    const r = await createBooking(parsed({ modality: "meet", email: "ana@ejemplo.com" }), deps(g));
    expect(r).toMatchObject({ ok: true, meet: true, meetUrl: "https://meet.example/abc-defg-hij" });
    const ev = g.events[0] as { attendees: unknown; conferenceData: unknown };
    expect(ev.attendees).toEqual([{ email: "ana@ejemplo.com", displayName: "Ana Pérez" }]);
    expect(ev.conferenceData).toBeDefined();
  });
  it("rechaza horarios que la página no ofrece (fin de semana, fuera de horario, pasado)", async () => {
    const g = mockGoogle();
    expect((await createBooking(parsed({ date: "2026-12-05" }), deps(g)))).toEqual({ ok: false, reason: "invalid_slot" });
    expect((await createBooking(parsed({ time: "09:00" }), deps(g)))).toEqual({ ok: false, reason: "invalid_slot" });
    expect((await createBooking(parsed({ time: "18:00" }), deps(g)))).toEqual({ ok: false, reason: "invalid_slot" });
    expect((await createBooking(parsed({ date: "2026-11-27" }), deps(g)))).toEqual({ ok: false, reason: "invalid_slot" });
    expect(g.events).toHaveLength(0);
  });
  it("revalida al reservar: si la asesora ocupó esa hora, responde slot_taken y no crea nada", async () => {
    const g = mockGoogle([{ start: "2026-12-03T16:00:00.000Z", end: "2026-12-03T16:45:00.000Z" }]);
    expect(await createBooking(parsed(), deps(g))).toEqual({ ok: false, reason: "slot_taken" });
    expect(g.events).toHaveLength(0);
  });
  it("dos personas a la vez por la misma hora: solo una se queda con la cita", async () => {
    const g = mockGoogle();
    const a = createBooking(parsed({ name: "Ana Pérez" }), deps(g));
    const b = createBooking(parsed({ name: "Beto Gómez" }), deps(g));
    const results = await Promise.all([a, b]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.reason === "slot_taken")).toHaveLength(1);
    expect(g.events).toHaveLength(1);
  });
  it("si el aviso por correo falla, la cita igual queda creada", async () => {
    const g = mockGoogle();
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const r = await createBooking(parsed(), deps(g, { notify: async () => Promise.reject(new Error("correo caído")) }));
    expect(r.ok).toBe(true);
    expect(g.events).toHaveLength(1);
    spy.mockRestore();
  });
  it("buildEvent: el tema de la consulta va en el título y en la descripción; sin tema, como antes", () => {
    const ev = buildEvent(parsed({ topic: "taxes-corporativos" }) as BookingInput, A, Z);
    expect(ev.summary).toBe("Taxes corporativos (llamada) — Ana Pérez");
    expect(ev.description).toContain("Tema de la consulta: Taxes corporativos");
    expect(buildEvent(parsed({ topic: "other" }) as BookingInput, A, Z).description).toContain("Tema de la consulta: Otra consulta");
    expect(buildEvent(parsed({}) as BookingInput, A, Z).summary).toBe("Consulta (llamada) — Ana Pérez");
  });
  it("el tema debe ser uno de los seis servicios u «other»", () => {
    expect(bookingSchema.safeParse({ ...parsed({}), topic: "inventado" }).success).toBe(false);
  });
  it("buildEvent: la descripción lleva los datos y el idioma de la página", () => {
    const ev = buildEvent(parsed({ locale: "en" }) as BookingInput, A, Z);
    expect(ev.description).toContain("Idioma de la página: inglés");
    expect(ev.meet).toBe(false);
  });
});
