import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  MAX_TESTIMONIAL_COMMENT,
  fetchApprovedTestimonials,
  postTestimonial,
  sheetRowToTestimonial,
  testimonialSchema,
} from "./testimonials-api";

describe("testimonialSchema", () => {
  const base = { name: "Ana Pérez", comment: "Me atendieron con mucha claridad.", locale: "es" as const };

  it("acepta nombre y comentario válidos", () => {
    expect(testimonialSchema.safeParse(base).success).toBe(true);
  });
  it("rechaza nombre de menos de 2 caracteres", () => {
    expect(testimonialSchema.safeParse({ ...base, name: "A" }).success).toBe(false);
  });
  it("rechaza comentario de menos de 10 caracteres", () => {
    expect(testimonialSchema.safeParse({ ...base, comment: "corto" }).success).toBe(false);
  });
  it(`rechaza comentario de más de ${MAX_TESTIMONIAL_COMMENT} caracteres`, () => {
    expect(testimonialSchema.safeParse({ ...base, comment: "x".repeat(MAX_TESTIMONIAL_COMMENT + 1) }).success).toBe(false);
  });
  it("acepta el honeypot vacío y lo conserva", () => {
    const parsed = testimonialSchema.safeParse({ ...base, website: "" });
    expect(parsed.success).toBe(true);
  });
});

describe("sheetRowToTestimonial", () => {
  it("muestra el texto de la hoja en ambos idiomas, sin traducir", () => {
    expect(sheetRowToTestimonial({ id: "2", date: "28/11/2026", name: "Ana", comment: "Muy buen servicio." })).toEqual({
      id: "2",
      quote: { es: "Muy buen servicio.", en: "Muy buen servicio." },
      name: { es: "Ana", en: "Ana" },
    });
  });
});

// Servidor falso que imita a la web app de Apps Script: el POST a /exec GUARDA el comentario y redirige con 302
// a /exec-final (como hace script.googleusercontent.com), que solo responde a GET (un POST allí da 405).
let baseUrl = "";
let lastPost: unknown = null;
let saves = 0;
const server = createServer((req, res) => {
  if (req.url === "/exec" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      lastPost = JSON.parse(body);
      saves++;
      res.writeHead(302, { location: "/exec-final" });
      res.end();
    });
    return;
  }
  if (req.url === "/exec-final") {
    if (req.method !== "GET") {
      res.writeHead(405);
      res.end("Method Not Allowed");
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  if (req.url === "/exec" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ items: [{ id: "2", date: "28/11/2026", name: "Ana", comment: "Muy buen servicio." }] }));
    return;
  }
  res.writeHead(404);
  res.end();
});
beforeAll(
  () =>
    new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
        resolve();
      });
    }),
);
afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

describe("cliente de la web app", () => {
  it("POST sigue el redirect 302 con GET: guarda UNA sola vez y confirma", async () => {
    lastPost = null;
    saves = 0;
    await expect(postTestimonial(`${baseUrl}/exec`, { name: "Ana", comment: "Muy buen servicio." })).resolves.toBe(true);
    expect(lastPost).toEqual({ name: "Ana", comment: "Muy buen servicio." });
    expect(saves).toBe(1);
  });
  it("GET devuelve solo los aprobados como Testimonial", async () => {
    await expect(fetchApprovedTestimonials(`${baseUrl}/exec`)).resolves.toEqual([
      {
        id: "2",
        quote: { es: "Muy buen servicio.", en: "Muy buen servicio." },
        name: { es: "Ana", en: "Ana" },
      },
    ]);
  });
});
