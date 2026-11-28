import type { Localized } from "@/types/service";

/**
 * Datos del negocio aportados por la asesora (no inventados). Textos mostrados en Contacto, preguntas frecuentes y chat.
 * Si cambian, se editan aquí y en `siteConfig` (dirección, horario en cifras, correo).
 */
export const businessInfo = {
  /** Horario de atención: lunes a viernes, 10:00 a 18:00 (las cifras para el calendario y JSON-LD están en `siteConfig.hours`). */
  hours: { es: "Lunes a viernes, de 10:00 a. m. a 6:00 p. m.", en: "Monday to Friday, 10:00 AM to 6:00 PM" } satisfies Localized,
  /** Modalidad de las citas. */
  appointments: {
    es: "En persona o en línea, en todo EE. UU. y fuera del país",
    en: "In person or online, across the U.S. and abroad",
  } satisfies Localized,
  payments: { es: "Zelle y transferencia", en: "Zelle and bank transfer" } satisfies Localized,
  /** Fundación del negocio. */
  since: 2024,
};
