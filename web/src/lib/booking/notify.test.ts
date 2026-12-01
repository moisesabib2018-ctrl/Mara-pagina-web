import { afterEach, describe, expect, it, vi } from "vitest";
import { buildBookingEmail, notifyAdvisor } from "./notify";
import { bookingSchema } from "./service";

const booking = bookingSchema.parse({ date: "2026-12-03", time: "10:00", modality: "meet", name: "Ana Pérez", phone: "(713) 555-0123", email: "ana@ejemplo.com", locale: "es" });

afterEach(() => {
  vi.unstubAllGlobals();
  for (const k of ["CONTACT_EMAIL_API_KEY", "CONTACT_EMAIL_TO", "CONTACT_EMAIL_FROM"]) delete process.env[k];
});

describe("aviso de cita a la asesora", () => {
  it("el correo lleva los datos de la cita, el enlace de Meet y responde a la persona", () => {
    const m = buildBookingEmail(booking, { id: "1", meetUrl: "https://meet.google.com/abc", htmlLink: "https://calendar.example/e" }, "Web <w@x.co>", "mara@x.co");
    expect(m.to).toEqual(["mara@x.co"]);
    expect(m.reply_to).toBe("ana@ejemplo.com");
    expect(m.subject).toBe("Nueva cita: Ana Pérez — 2026-12-03 10:00");
    expect(m.text).toContain("Enlace de Meet: https://meet.google.com/abc");
  });
  it("el correo dice de qué tema es la cita", () => {
    const withTopic = bookingSchema.parse({ ...booking, topic: "seguros-de-vida" });
    const m = buildBookingEmail(withTopic, { id: "1" }, "Web <w@x.co>", "mara@x.co");
    expect(m.subject).toBe("Nueva cita · Seguros de vida: Ana Pérez — 2026-12-03 10:00");
    expect(m.text).toContain("Tema de la consulta: Seguros de vida");
  });
  it("sin correo configurado no hace nada", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    await notifyAdvisor(booking, { id: "1" });
    expect(f).not.toHaveBeenCalled();
  });
  it("si el servicio rechaza, el error incluye el estado y el motivo, pero nunca la clave", async () => {
    process.env.CONTACT_EMAIL_API_KEY = "re_SECRETA";
    process.env.CONTACT_EMAIL_TO = "mara@x.co";
    process.env.CONTACT_EMAIL_FROM = "Web <onboarding@resend.dev>";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ message: "You can only send testing emails to your own email address" }), { status: 403 })));
    const err = await notifyAdvisor(booking, { id: "1" }).catch((e: Error) => e);
    expect((err as Error).message).toContain("email 403");
    expect((err as Error).message).toContain("testing emails");
    expect((err as Error).message).not.toContain("re_SECRETA");
  });
});
