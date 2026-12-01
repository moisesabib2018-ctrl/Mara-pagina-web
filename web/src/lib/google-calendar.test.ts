import { beforeEach, describe, expect, it } from "vitest";
import { clearTokenCache, getAccessToken, googleConfigFromEnv, insertEvent, queryBusy } from "./google-calendar";
import { mockGoogle, testConfig } from "./booking/mock-google";

beforeEach(() => clearTokenCache());

describe("googleConfigFromEnv", () => {
  const base = { GOOGLE_CLIENT_ID: "a", GOOGLE_CLIENT_SECRET: "b", GOOGLE_REFRESH_TOKEN: "c" } as unknown as NodeJS.ProcessEnv;
  it("sin las tres variables no hay configuración (la agenda sigue en vista previa)", () => {
    expect(googleConfigFromEnv({} as NodeJS.ProcessEnv)).toBeNull();
    expect(googleConfigFromEnv({ ...base, GOOGLE_REFRESH_TOKEN: "  " })).toBeNull();
  });
  it("con las tres variables usa la agenda principal y las direcciones oficiales", () => {
    const cfg = googleConfigFromEnv(base)!;
    expect(cfg.calendarId).toBe("primary");
    expect(cfg.apiUrl).toBe("https://www.googleapis.com/calendar/v3");
    expect(cfg.tokenUrl).toBe("https://oauth2.googleapis.com/token");
  });
  it("BOOKING_ENABLED=false la apaga y GOOGLE_CALENDAR_ID cambia de agenda", () => {
    expect(googleConfigFromEnv({ ...base, BOOKING_ENABLED: "false" })).toBeNull();
    expect(googleConfigFromEnv({ ...base, GOOGLE_CALENDAR_ID: "citas@group.calendar.google.com" })!.calendarId).toBe("citas@group.calendar.google.com");
  });
});

describe("token y freebusy", () => {
  it("renueva el token con el refresh token y lo reutiliza", async () => {
    const g = mockGoogle();
    await getAccessToken(testConfig, g.fetchFn);
    await getAccessToken(testConfig, g.fetchFn);
    expect(g.calls.filter((c) => c.url.endsWith("/token"))).toHaveLength(1);
    const body = g.calls[0].body as URLSearchParams;
    expect(body.get("grant_type")).toBe("refresh_token");
    expect(body.get("refresh_token")).toBe("REFRESH-TOKEN");
  });
  it("devuelve los horarios ocupados como fechas", async () => {
    const g = mockGoogle([{ start: "2026-12-03T16:00:00.000Z", end: "2026-12-03T17:30:00.000Z" }]);
    const busy = await queryBusy(testConfig, new Date("2026-12-01T00:00:00Z"), new Date("2027-01-01T00:00:00Z"), g.fetchFn);
    expect(busy).toHaveLength(1);
    expect(busy[0].start.toISOString()).toBe("2026-12-03T16:00:00.000Z");
    const call = g.calls.find((c) => c.url.endsWith("/freeBusy"))!;
    expect(call.auth).toMatch(/^Bearer tok-/);
  });
  it("si Google rechaza la renovación, el error dice el motivo y nunca muestra claves", async () => {
    const fetchFn = (async () => new Response(JSON.stringify({ error: "invalid_grant", error_description: "Token REFRESH-TOKEN expired" }), { status: 400 })) as unknown as typeof fetch;
    const err = await getAccessToken(testConfig, fetchFn).catch((e: Error) => e);
    expect((err as Error).message).toContain("invalid_grant");
    expect((err as Error).message).not.toContain("REFRESH-TOKEN");
  });
  it("reintenta una vez con token nuevo si Google responde 401", async () => {
    let first = true;
    const g = mockGoogle();
    const wrapped = (async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).endsWith("/freeBusy") && first) {
        first = false;
        return new Response("{}", { status: 401 });
      }
      return g.fetchFn(url, init);
    }) as unknown as typeof fetch;
    const busy = await queryBusy(testConfig, new Date(), new Date(Date.now() + 1000), wrapped);
    expect(busy).toEqual([]);
    expect(g.calls.filter((c) => c.url.endsWith("/token"))).toHaveLength(2);
  });
});

describe("insertEvent", () => {
  const base = {
    summary: "Consulta — Ana",
    description: "x",
    start: { dateTime: "2026-12-03T10:00:00", timeZone: "America/Chicago" },
    end: { dateTime: "2026-12-03T10:45:00", timeZone: "America/Chicago" },
    requestId: "req-1",
  };
  it("con Meet pide el enlace, invita al asistente y devuelve el enlace de la videollamada", async () => {
    const g = mockGoogle();
    const created = await insertEvent(testConfig, { ...base, meet: true, attendees: [{ email: "ana@ejemplo.com" }] }, g.fetchFn);
    const call = g.calls.find((c) => c.url.includes("/events"))!;
    expect(call.url).toContain("conferenceDataVersion=1");
    expect(call.url).toContain("sendUpdates=all");
    const body = call.body as Record<string, unknown>;
    expect(body.conferenceData).toEqual({ createRequest: { requestId: "req-1", conferenceSolutionKey: { type: "hangoutsMeet" } } });
    expect(body.attendees).toEqual([{ email: "ana@ejemplo.com" }]);
    expect(created.meetUrl).toBe("https://meet.example/abc-defg-hij");
  });
  it("llamada telefónica: sin Meet", async () => {
    const g = mockGoogle();
    await insertEvent(testConfig, { ...base, meet: false, location: "Llamar al 7135550123" }, g.fetchFn);
    const body = g.calls.find((c) => c.url.includes("/events"))!.body as Record<string, unknown>;
    expect(body.conferenceData).toBeUndefined();
    expect(body.location).toBe("Llamar al 7135550123");
  });
});
