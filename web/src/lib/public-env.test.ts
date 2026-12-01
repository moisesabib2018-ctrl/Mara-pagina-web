import { describe, expect, it } from "vitest";
import { cleanEmail, cleanGoogleBookingUrl, cleanHttpsUrl, cleanPhone, cleanWhatsapp } from "./public-env";
import { buildWhatsappHref } from "./contact";

describe("limpieza de datos públicos", () => {
  it("WhatsApp: normaliza a dígitos y rechaza valores inválidos", () => {
    expect(cleanWhatsapp("+1 (555) 123-4567")).toBe("15551234567");
    expect(cleanWhatsapp("8327998805")).toBe("18327998805"); // 10 dígitos de EE. UU.: se agrega el código de país
    expect(cleanWhatsapp("(832) 799-8805")).toBe("18327998805");
    expect(cleanWhatsapp("123")).toBeNull();
    expect(cleanWhatsapp("")).toBeNull();
    expect(cleanWhatsapp(undefined)).toBeNull();
  });
  it("URLs: solo https", () => {
    expect(cleanHttpsUrl("https://instagram.com/x/")).toBe("https://instagram.com/x");
    expect(cleanHttpsUrl("http://instagram.com/x")).toBeNull();
    expect(cleanHttpsUrl("javascript:alert(1)")).toBeNull();
    expect(cleanHttpsUrl("no es url")).toBeNull();
  });
  it("página de citas de Google: solo calendar.google.com/…/appointments/schedules/… y agrega gv=true", () => {
    const base = "https://calendar.google.com/calendar/appointments/schedules/AcZssZ1abc_DEF-9";
    expect(cleanGoogleBookingUrl(base)).toBe(`${base}?gv=true`);
    expect(cleanGoogleBookingUrl(`${base}?gv=true`)).toBe(`${base}?gv=true`);
    expect(cleanGoogleBookingUrl("https://calendar.google.com/calendar/u/0/appointments/schedules/AcZss123")).toContain("gv=true");
    // acepta el código <iframe> completo que da Google
    expect(cleanGoogleBookingUrl(`<iframe src="${base}?gv=true" style="border: 0" width="100%" height="600" frameborder="0"></iframe>`)).toBe(`${base}?gv=true`);
  });
  it("página de citas de Google: rechaza otros sitios, http y direcciones que no son de citas", () => {
    expect(cleanGoogleBookingUrl("https://evil.example.com/calendar/appointments/schedules/abc")).toBeNull();
    expect(cleanGoogleBookingUrl("http://calendar.google.com/calendar/appointments/schedules/abc")).toBeNull();
    expect(cleanGoogleBookingUrl("https://calendar.google.com/calendar/u/0/r")).toBeNull();
    expect(cleanGoogleBookingUrl("<iframe src=\"https://evil.example.com/x\"></iframe>")).toBeNull();
    expect(cleanGoogleBookingUrl("")).toBeNull();
    expect(cleanGoogleBookingUrl(undefined)).toBeNull();
  });
  it("correo y teléfono", () => {
    expect(cleanEmail("a@b.co")).toBe("a@b.co");
    expect(cleanEmail("a@b")).toBeNull();
    expect(cleanPhone("(555) 123-4567")).toBe("(555) 123-4567");
    expect(cleanPhone("12")).toBeNull();
  });
  it("enlace de WhatsApp con mensaje codificado", () => {
    expect(buildWhatsappHref("15551234567", "Hola, ¿qué tal?")).toBe("https://wa.me/15551234567?text=Hola%2C%20%C2%BFqu%C3%A9%20tal%3F");
  });
});
