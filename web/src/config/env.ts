import { z } from "zod";
import { googleConfigFromEnv } from "@/lib/google-calendar";
import { publicEnv } from "@/lib/public-env";

/**
 * Variables de entorno del servidor. Se validan al llamar `getServerEnv()`,
 * no al importar, para que el sitio compile sin credenciales.
 * Todas son opcionales hasta que se integre cada servicio.
 */
/** Número entero positivo opcional: vacío (como deja la plantilla `.env.example`) o inválido = no definido, no un error. */
const optionalPositiveInt = z.preprocess((v) => {
  if (typeof v !== "string" || v.trim() === "") return undefined;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}, z.number().optional());

const serverSchema = z.object({
  ANTHROPIC_API_KEY: z.string().optional(),
  /** Proveedor del chat: "gemini" (Google) o "anthropic" (Claude). Si no se indica, se elige según la clave que exista. */
  CHAT_PROVIDER: z.string().optional(),
  /** Google (Gemini API): clave de Google AI Studio y nombre del modelo (se copia del panel; cambia entre versiones). */
  GEMINI_API_KEY: z.string().optional(),
  GOOGLE_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().optional(),
  /** Opcional: modelo de respaldo si el principal falla por límite de uso o por estar ocupado (429/5xx). */
  GEMINI_FALLBACK_MODEL: z.string().optional(),
  /** Opcional: dirección de la API de Google (para pruebas con un servidor falso). */
  GEMINI_BASE_URL: z.string().optional(),
  /** Modelo del chatbot. Por defecto claude-opus-5-5 (ver src/lib/chat/respond.ts). */
  ANTHROPIC_MODEL: z.string().optional(),
  /** "false" apaga el chatbot aunque exista la clave. */
  CHAT_ENABLED: z.string().optional(),
  /** Tope global de mensajes del chatbot por día (control de costo). */
  CHAT_DAILY_LIMIT: optionalPositiveInt,
  CONTACT_EMAIL_API_KEY: z.string().optional(),
  CONTACT_EMAIL_TO: z.string().optional(),
  CONTACT_EMAIL_FROM: z.string().optional(),
  /** Opcional: dirección de la API de correo (por defecto Resend). Útil para pruebas con un servidor falso. */
  CONTACT_EMAIL_API_URL: z.string().optional(),
  /** URL de la web app de Apps Script de comentarios (termina en /exec). Solo del servidor: nunca en el navegador. */
  TESTIMONIALS_API_URL: z.string().optional(),
  /** Agenda real (Google Calendar): credenciales OAuth de la asesora. Secretos: solo servidor. Ver scripts/google-calendar/README.md. */
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REFRESH_TOKEN: z.string().optional(),
  /** Agenda donde se crean las citas. Por defecto la principal ("primary"). */
  GOOGLE_CALENDAR_ID: z.string().optional(),
  /** "false" apaga la agenda real y vuelve a la vista previa. */
  BOOKING_ENABLED: z.string().optional(),
  /** Opcionales: direcciones de Google (para pruebas con un servidor falso). */
  GOOGLE_CALENDAR_API_URL: z.string().optional(),
  GOOGLE_OAUTH_TOKEN_URL: z.string().optional(),
});

export function getServerEnv() {
  return serverSchema.parse(process.env);
}

export type ChatProvider = "gemini" | "anthropic";

/**
 * Proveedor del chat según las variables de entorno (null = apagado). Google necesita clave Y modelo.
 * Con CHAT_PROVIDER se fuerza uno; sin él, gana Claude si hay clave de Claude y, si no, Google.
 */
export function chatProvider(): ChatProvider | null {
  const has = (v?: string) => Boolean(v?.trim());
  if (process.env.CHAT_ENABLED === "false") return null;
  const gemini = (has(process.env.GEMINI_API_KEY) || has(process.env.GOOGLE_API_KEY)) && has(process.env.GEMINI_MODEL);
  const claude = has(process.env.ANTHROPIC_API_KEY);
  const forced = process.env.CHAT_PROVIDER?.trim().toLowerCase();
  if (forced === "gemini") return gemini ? "gemini" : null;
  if (forced === "anthropic") return claude ? "anthropic" : null;
  return claude ? "anthropic" : gemini ? "gemini" : null;
}

/** El chatbot se activa solo si hay un proveedor configurado y sin CHAT_ENABLED=false. */
export function isChatEnabled(): boolean {
  return chatProvider() !== null;
}

/** El formulario de contacto envía correos solo si están las tres variables (clave, destinatario y remitente). */
export function isContactConfigured(): boolean {
  const ok = (v?: string) => Boolean(v?.trim());
  return ok(process.env.CONTACT_EMAIL_API_KEY) && ok(process.env.CONTACT_EMAIL_TO) && ok(process.env.CONTACT_EMAIL_FROM);
}

/** El formulario de comentarios funciona solo si está la URL de la web app de Apps Script. */
export function isTestimonialsConfigured(): boolean {
  return Boolean(process.env.TESTIMONIALS_API_URL?.trim());
}

/** La agenda es REAL solo si están las credenciales de Google; si no, queda en vista previa (nunca finge crear citas). */
export function isBookingConfigured(): boolean {
  return googleConfigFromEnv() !== null;
}

/** ¿Se puede reservar de verdad? Con el calendario propio conectado a Google o con la página de citas de Google incrustada. */
export function isBookingAvailable(): boolean {
  return isBookingConfigured() || publicEnv.googleBooking !== null;
}
