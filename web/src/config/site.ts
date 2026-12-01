import { cleanWhatsapp, publicEnv } from "@/lib/public-env";

/**
 * Datos del sitio. Solo valores confirmados por el cliente.
 * `null` = pendiente: los componentes NO deben renderizar nada para ese dato.
 * Nunca rellenar con datos de ejemplo.
 */
/** Oficina (dato aportado por la asesora). */
const office = { street: "15222 FM 2920, Ste H", city: "Tomball", region: "TX", postalCode: "77377" } as const;

export const siteConfig = {
  name: "Blanchard Group LLC",
  /** Logo original, sin modificar (JPG cuadrado 1254×1254). */
  logo: { src: "/brand/logo-blanchard-group.jpg", width: 1254, height: 1254 },
  /** URL de producción. Pendiente de dominio. Activa metadataBase, hreflang y JSON-LD. */
  url: publicEnv.siteUrl, // NEXT_PUBLIC_SITE_URL
  /** false hasta el lanzamiento: mantiene noindex. NEXT_PUBLIC_INDEXABLE=true lo activa. */
  indexable: publicEnv.indexable,
  contact: {
    // Se configuran con variables de entorno (ver .env.example). null = no se muestra.
    // Número corporativo de la asesora, (832) 799-8805 (dato aportado por el cliente). NEXT_PUBLIC_WHATSAPP, si existe, lo reemplaza.
    whatsapp: publicEnv.whatsapp ?? cleanWhatsapp("8327998805"),
    instagram: publicEnv.instagram, // NEXT_PUBLIC_INSTAGRAM_URL
    // Correo público del negocio (aportado por la asesora). NEXT_PUBLIC_CONTACT_EMAIL, si existe, lo reemplaza.
    email: publicEnv.email ?? "blanchardgllc@gmail.com",
    phone: publicEnv.phone, // NEXT_PUBLIC_PHONE
    address: `${office.street}, ${office.city}, ${office.region} ${office.postalCode}` as string | null,
  },
  /** Oficina: 15222 FM 2920, Ste H, Tomball, TX 77377 (aportada por la asesora). */
  office,
  /** Horario de atención: lunes a viernes, 10:00 a 18:00 (hora del Centro). El texto mostrado está en content/business.ts. */
  hours: { weekdays: [1, 2, 3, 4, 5], open: "10:00", close: "18:00" },
  /** Zona de servicio confirmada por el cliente (área de Houston, Texas). */
  location: {
    city: "Houston",
    region: "Texas",
    regionCode: "TX",
    inPerson: true,
    /** Fotografía de fondo de "De Houston, para Houston" (Wikimedia Commons, licencia comprobada). Cambiable por una foto propia. */
    photo: {
      src: "/images/houston-skyline.jpg",
      width: 1920,
      height: 960,
      // Licencia CC BY 4.0: exige dar crédito al autor, enlazar la licencia e indicar que se modificó (recorte y capa de color).
      credit: {
        author: "David Daniel Turner",
        license: "CC BY 4.0",
        licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Downtown_Houston,_TX_Skyline_-_2018.jpg",
      },
    } as {
      src: string;
      width: number;
      height: number;
      credit?: { author: string; license: string; licenseUrl: string; sourceUrl: string };
    } | null,
  },
  advisor: {
    name: "Mariamna Blanchard Hernandez" as string | null,
    photo: { src: "/images/mariamna-blanchard.jpg", width: 2400, height: 1600 } as { src: string; width: number; height: number } | null,
    // Texto aportado por la asesora («Sobre ti»); adaptado a la página sin agregar datos.
    /** Foto de la asesora al teléfono para el fondo azul de la sección «Agenda» (aportada por la asesora). */
    agendaPhoto: { src: "/images/mariamna-llamada.jpg", width: 1800, height: 1200 } as { src: string; width: number; height: number } | null,
    bio: {
      es: "Blanchard Group LLC, fundada por Mariamna Blanchard, surge de una vocación de servicio, del espíritu emprendedor y de la necesidad de reunir diferentes servicios profesionales en un solo lugar, brindando confianza, seguridad y atención personalizada. Desde 2024.",
      en: "Blanchard Group LLC, founded by Mariamna Blanchard, grew out of a vocation for service, an entrepreneurial spirit, and the need to bring different professional services together in one place, offering trust, security, and personalized attention. Since 2024.",
    } as { es: string; en: string } | null,
  },
  /** true mientras los textos legales (privacidad y términos) no estén revisados por un abogado: muestra un aviso. */
  legalDraft: true,
  /**
   * true mientras no haya comentarios reales de clientes (content/testimonials.ts): muestra la sección con tarjetas de
   * EJEMPLO y un aviso visible. En false desde que los comentarios llegan de la hoja (solo Estado = "Aprobado",
   * vía GET /api/testimonials); nunca inventar opiniones.
   */
  testimonialsPreview: false,
  locales: ["es", "en"] as const,
  defaultLocale: "es" as const,
  booking: {
    /**
     * "preview" = el calendario es solo una VISTA PREVIA del diseño: horarios de ejemplo, no crea citas ni envía datos
     * y muestra un aviso visible. Pasará a "live" cuando se conecte la API de Google Calendar (pendiente).
     */
    mode: "preview" as "preview" | "live",
    /**
     * Si hay una página de citas de Google (NEXT_PUBLIC_GOOGLE_BOOKING_URL), la agenda de la página la muestra incrustada
     * en lugar del calendario propio. Vacío = calendario propio (vista previa o conectado a Google Calendar).
     */
    googleEmbedUrl: publicEnv.googleBooking,
    consultationMinutes: 45,
    /** Descanso entre consultas: INTERNO, nunca se muestra al cliente (solo separa el inicio de cada horario). */
    breakMinutes: 15,
    /** Los horarios se muestran en la hora de la oficina. */
    timeZone: "America/Chicago",
    /** Hasta cuántos meses adelante se puede reservar. */
    maxAdvanceMonths: 3,
    /** Aviso mínimo antes de una cita (minutos). */
    minNoticeMinutes: 120,
    /** Horario de EJEMPLO para la vista previa, dentro del horario real (lun–vie 10:00–18:00; la última consulta empieza a las 17:00). El definitivo lo marcará la asesora en Google Calendar. */
    previewHours: { weekdays: [1, 2, 3, 4, 5], firstHour: 10, lastHour: 17 },
  },
} as const;

export type Locale = (typeof siteConfig.locales)[number];
