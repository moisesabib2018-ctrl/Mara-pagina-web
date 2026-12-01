import { z } from "zod";
import { siteConfig } from "@/config/site";
import type { Testimonial } from "@/content/testimonials";

/**
 * Comentarios de clientes: validación y cliente de la web app de Apps Script.
 * La URL vive solo en el servidor (TESTIMONIALS_API_URL); el navegador nunca la ve.
 * La web app siempre responde HTTP 200: los errores vienen en el cuerpo JSON.
 */

export const MAX_TESTIMONIAL_COMMENT = 1000;

/** Datos del formulario de comentarios (los valida el servidor; el navegador repite las mismas reglas). */
export const testimonialSchema = z.object({
  name: z.string().trim().min(2).max(60),
  comment: z.string().trim().min(10).max(MAX_TESTIMONIAL_COMMENT),
  locale: z.enum(siteConfig.locales),
  website: z.string().max(200).optional(), // honeypot: las personas no lo ven ni lo llenan
});
export type TestimonialInput = z.infer<typeof testimonialSchema>;

export type SheetTestimonialRow = { id: string; date: string; name: string; comment: string };

/**
 * Fila de la hoja (doGet) → Testimonial. La hoja guarda un solo idioma (el que escribió la persona,
 * normalmente español): se muestra ese mismo texto en español y en inglés, sin traducir.
 */
export function sheetRowToTestimonial(row: SheetTestimonialRow): Testimonial {
  return {
    id: row.id,
    quote: { es: row.comment, en: row.comment },
    name: { es: row.name, en: row.name },
  };
}

const timeout = (ms: number) => ({ signal: AbortSignal.timeout(ms) });

/**
 * Lee los comentarios aprobados de la web app. Devuelve [] si el cuerpo no trae la forma esperada.
 * GET a /exec puede redirigir (302): fetch lo sigue solo porque sigue siendo GET.
 */
export async function fetchApprovedTestimonials(apiUrl: string): Promise<Testimonial[]> {
  const res = await fetch(apiUrl, { ...timeout(10_000), headers: { Accept: "application/json" } });
  const body = (await res.json().catch(() => null)) as { items?: unknown } | null;
  if (!body || !Array.isArray(body.items)) return [];
  const rows = body.items.filter(
    (r): r is SheetTestimonialRow =>
      typeof r === "object" &&
      r !== null &&
      typeof (r as SheetTestimonialRow).id === "string" &&
      typeof (r as SheetTestimonialRow).name === "string" &&
      typeof (r as SheetTestimonialRow).comment === "string",
  );
  return rows.map(sheetRowToTestimonial);
}

/**
 * Envía un comentario a la web app (doPost). Una web app de Apps Script ejecuta doPost en el PRIMER envío y
 * responde 302 hacia script.googleusercontent.com; ese destino solo entrega el resultado con GET (un segundo POST
 * allí falla con 405 y el comentario parecería no haberse enviado aunque ya quedó guardado). Por eso se sigue el
 * redirect a mano: 301/302/303 → GET sin cuerpo; 307/308 conservan el método. Máximo 2 saltos.
 */
export async function postTestimonial(apiUrl: string, input: { name: string; comment: string }): Promise<boolean> {
  let url = apiUrl;
  let init: RequestInit = {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(input),
  };
  for (let hop = 0; hop <= 2; hop++) {
    const res = await fetch(url, { ...init, redirect: "manual", ...timeout(10_000) });
    if (res.status === 301 || res.status === 302 || res.status === 303 || res.status === 307 || res.status === 308) {
      const location = res.headers.get("location");
      if (!location) return false;
      url = new URL(location, url).toString();
      if (res.status !== 307 && res.status !== 308) init = { method: "GET", headers: { Accept: "application/json" } };
      continue;
    }
    const body = (await res.json().catch(() => null)) as { ok?: unknown; error?: unknown } | null;
    return body?.ok === true;
  }
  return false;
}
