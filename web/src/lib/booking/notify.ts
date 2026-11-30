import { isContactConfigured } from "@/config/env";
import { siteConfig } from "@/config/site";
import { topicLabel, type BookingInput } from "@/lib/booking/service";
import type { CreatedEvent } from "@/lib/google-calendar";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Correo a la asesora con el resumen de la cita nueva (mismas variables que el formulario de contacto). */
export function buildBookingEmail(b: BookingInput, event: CreatedEvent, from: string, to: string) {
  const when = `${b.date} ${b.time} (hora de ${siteConfig.location.city})`;
  const lines = [
    `Nueva cita agendada desde el sitio web.`,
    "",
    `Cuándo: ${when}`,
    `Nombre: ${b.name}`,
    `Teléfono: ${b.phone}`,
    ...(b.email ? [`Correo: ${b.email}`] : []),
    ...(topicLabel(b.topic) ? [`Tema de la consulta: ${topicLabel(b.topic)}`] : []),
    `Modalidad: ${b.modality === "phone" ? "Llamada telefónica" : "Videollamada por Google Meet"}`,
    ...(event.meetUrl ? [`Enlace de Meet: ${event.meetUrl}`] : []),
    ...(event.htmlLink ? [`Ver en Google Calendar: ${event.htmlLink}`] : []),
  ];
  return {
    from,
    to: [to],
    ...(b.email ? { reply_to: b.email } : {}),
    subject: `Nueva cita${topicLabel(b.topic) ? ` · ${topicLabel(b.topic)}` : ""}: ${b.name} — ${b.date} ${b.time}`,
    text: lines.join("\n"),
    html: `<p>${lines.map(esc).join("<br>")}</p>`,
  };
}

/** Avisa a la asesora por correo si el correo está configurado; si no, no hace nada (la cita ya está en su calendario). */
export async function notifyAdvisor(b: BookingInput, event: CreatedEvent): Promise<void> {
  if (!isContactConfigured()) return;
  const mail = buildBookingEmail(b, event, process.env.CONTACT_EMAIL_FROM!.trim(), process.env.CONTACT_EMAIL_TO!.trim());
  const res = await fetch(process.env.CONTACT_EMAIL_API_URL?.trim() || "https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.CONTACT_EMAIL_API_KEY!.trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify(mail),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    // El motivo lo da el servicio de correo (p. ej. «solo puedes enviar a tu propio correo»): no lleva datos de la persona.
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(`email ${res.status}${body?.message ? `: ${String(body.message).slice(0, 160)}` : ""}`);
  }
}
