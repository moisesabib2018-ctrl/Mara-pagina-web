import { zonedToUtc } from "@/lib/booking/time";
import type { GoogleConfig } from "@/lib/google-calendar";

/** Google Calendar SIMULADO para pruebas: token, freebusy y creación de eventos (recuerda lo creado). Solo se usa en tests. */
export function mockGoogle(initialBusy: { start: string; end: string }[] = []) {
  const busy = [...initialBusy];
  const events: Record<string, unknown>[] = [];
  const calls: { url: string; method: string; body?: unknown; auth?: string }[] = [];
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
  const fetchFn = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? (init.body.startsWith("{") ? JSON.parse(init.body) : init.body) : init?.body;
    const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
    calls.push({ url, method, body, auth });
    if (url.endsWith("/token")) return json({ access_token: "tok-" + calls.length, expires_in: 3600 });
    if (url.endsWith("/freeBusy")) {
      const { timeMin, timeMax, items } = body as { timeMin: string; timeMax: string; items: { id: string }[] };
      const hit = busy.filter((b) => b.start < timeMax && b.end > timeMin);
      return json({ calendars: { [items[0].id]: { busy: hit } } });
    }
    if (url.includes("/events")) {
      const ev = body as { start: { dateTime: string; timeZone: string }; end: { dateTime: string }; conferenceData?: unknown };
      events.push(ev);
      // el evento creado pasa a estar ocupado, igual que en Google (la hora local se convierte con su zona horaria)
      const at = (p: { dateTime: string }) => zonedToUtc(p.dateTime.slice(0, 10), p.dateTime.slice(11, 16), ev.start.timeZone).toISOString();
      busy.push({ start: at(ev.start), end: at(ev.end) });
      return json({ id: "evt-" + events.length, htmlLink: "https://calendar.example/evt", ...(ev.conferenceData ? { hangoutLink: "https://meet.example/abc-defg-hij" } : {}) });
    }
    return json({ error: { message: "not found" } }, 404);
  }) as unknown as typeof fetch;
  return { fetchFn, calls, events, busy };
}

export const testConfig: GoogleConfig = {
  clientId: "cid",
  clientSecret: "SECRET-CLIENT",
  refreshToken: "REFRESH-TOKEN",
  calendarId: "primary",
  apiUrl: "https://cal.example/v3",
  tokenUrl: "https://oauth.example/token",
};
