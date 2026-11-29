/**
 * Cliente mínimo de Google Calendar (REST con fetch, sin librerías): renueva el token con el refresh token de la
 * asesora, consulta sus horarios ocupados (freebusy) y crea eventos (con enlace de Google Meet si se pide).
 * Solo servidor. NUNCA registrar tokens, claves ni datos de las personas.
 */

export type GoogleConfig = {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  calendarId: string;
  apiUrl: string;
  tokenUrl: string;
};

export type BusyRange = { start: Date; end: Date };

/** Error de Google con el estado HTTP y el motivo (sin credenciales). */
export class GoogleError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "GoogleError";
  }
}

const ok = (v?: string) => Boolean(v?.trim());

/** Configuración desde variables de entorno; null si falta algo (la agenda queda en vista previa). */
export function googleConfigFromEnv(env: NodeJS.ProcessEnv = process.env): GoogleConfig | null {
  if (env.BOOKING_ENABLED === "false") return null;
  if (!ok(env.GOOGLE_CLIENT_ID) || !ok(env.GOOGLE_CLIENT_SECRET) || !ok(env.GOOGLE_REFRESH_TOKEN)) return null;
  return {
    clientId: env.GOOGLE_CLIENT_ID!.trim(),
    clientSecret: env.GOOGLE_CLIENT_SECRET!.trim(),
    refreshToken: env.GOOGLE_REFRESH_TOKEN!.trim(),
    calendarId: env.GOOGLE_CALENDAR_ID?.trim() || "primary",
    apiUrl: (env.GOOGLE_CALENDAR_API_URL?.trim() || "https://www.googleapis.com/calendar/v3").replace(/\/$/, ""),
    tokenUrl: env.GOOGLE_OAUTH_TOKEN_URL?.trim() || "https://oauth2.googleapis.com/token",
  };
}

type Fetch = typeof fetch;
const tokenCache = new Map<string, { token: string; expiresAt: number }>();
export const clearTokenCache = () => tokenCache.clear();

/** Mensaje de error de Google sin credenciales (recortado). */
async function reason(res: Response, secrets: string[]): Promise<string> {
  let text = "";
  try {
    const body = (await res.json()) as { error?: { message?: string } | string; error_description?: string };
    text = typeof body.error === "string" ? `${body.error}${body.error_description ? `: ${body.error_description}` : ""}` : (body.error?.message ?? "");
  } catch {}
  for (const s of secrets) if (s) text = text.split(s).join("***");
  return text.slice(0, 200);
}

export async function getAccessToken(cfg: GoogleConfig, fetchFn: Fetch = fetch, now = Date.now()): Promise<string> {
  const cached = tokenCache.get(cfg.refreshToken);
  if (cached && cached.expiresAt - 60_000 > now) return cached.token;
  const res = await fetchFn(cfg.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: cfg.refreshToken,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new GoogleError(res.status, `token ${res.status}: ${await reason(res, [cfg.clientSecret, cfg.refreshToken])}`);
  const body = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) throw new GoogleError(502, "token: respuesta sin access_token");
  tokenCache.set(cfg.refreshToken, { token: body.access_token, expiresAt: now + (body.expires_in ?? 3600) * 1000 });
  return body.access_token;
}

/** Llamada autenticada; si Google dice 401 renueva el token una vez y reintenta. */
async function call(cfg: GoogleConfig, path: string, init: RequestInit, fetchFn: Fetch): Promise<Response> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await getAccessToken(cfg, fetchFn);
    const res = await fetchFn(`${cfg.apiUrl}${path}`, {
      ...init,
      headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 401 && attempt === 0) {
      tokenCache.delete(cfg.refreshToken);
      continue;
    }
    return res;
  }
  throw new GoogleError(401, "no autorizado");
}

/** Horarios ocupados de la agenda entre dos instantes. Los eventos «libres» (transparentes) no cuentan. */
export async function queryBusy(cfg: GoogleConfig, timeMin: Date, timeMax: Date, fetchFn: Fetch = fetch): Promise<BusyRange[]> {
  const res = await call(
    cfg,
    "/freeBusy",
    { method: "POST", body: JSON.stringify({ timeMin: timeMin.toISOString(), timeMax: timeMax.toISOString(), items: [{ id: cfg.calendarId }] }) },
    fetchFn,
  );
  if (!res.ok) throw new GoogleError(res.status, `freebusy ${res.status}: ${await reason(res, [cfg.clientSecret, cfg.refreshToken])}`);
  const body = (await res.json()) as { calendars?: Record<string, { busy?: { start: string; end: string }[]; errors?: { reason?: string }[] }> };
  const entry = body.calendars?.[cfg.calendarId] ?? Object.values(body.calendars ?? {})[0];
  if (!entry || entry.errors?.length) throw new GoogleError(502, `freebusy: ${entry?.errors?.[0]?.reason ?? "sin datos de la agenda"}`);
  return (entry.busy ?? []).map((b) => ({ start: new Date(b.start), end: new Date(b.end) }));
}

export type NewEvent = {
  summary: string;
  description: string;
  location?: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  attendees?: { email: string; displayName?: string }[];
  /** true = crea un enlace de Google Meet. */
  meet?: boolean;
  requestId: string;
};

export type CreatedEvent = { id: string; htmlLink?: string; meetUrl?: string };

/** Crea el evento en la agenda de la asesora. `sendUpdates=all` hace que Google invite a los asistentes por correo. */
export async function insertEvent(cfg: GoogleConfig, event: NewEvent, fetchFn: Fetch = fetch): Promise<CreatedEvent> {
  const { meet, requestId, ...rest } = event;
  const body = {
    ...rest,
    guestsCanModify: false,
    reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 30 }, { method: "email", minutes: 120 }] },
    extendedProperties: { private: { source: "blanchard-web" } },
    ...(meet ? { conferenceData: { createRequest: { requestId, conferenceSolutionKey: { type: "hangoutsMeet" } } } } : {}),
  };
  const res = await call(
    cfg,
    `/calendars/${encodeURIComponent(cfg.calendarId)}/events?conferenceDataVersion=1&sendUpdates=all`,
    { method: "POST", body: JSON.stringify(body) },
    fetchFn,
  );
  if (!res.ok) throw new GoogleError(res.status, `events ${res.status}: ${await reason(res, [cfg.clientSecret, cfg.refreshToken])}`);
  const created = (await res.json()) as {
    id: string;
    htmlLink?: string;
    hangoutLink?: string;
    conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] };
  };
  const meetUrl = created.hangoutLink ?? created.conferenceData?.entryPoints?.find((e) => e.entryPointType === "video")?.uri;
  return { id: created.id, htmlLink: created.htmlLink, meetUrl };
}
