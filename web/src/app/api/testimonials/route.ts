import { isTestimonialsConfigured } from "@/config/env";
import { containsSensitiveData } from "@/lib/chat/guardrails";
import { createRateLimiter } from "@/lib/chat/rate-limit";
import { fetchApprovedTestimonials, postTestimonial, testimonialSchema } from "@/lib/testimonials-api";

// Mejor esfuerzo por instancia: 5 comentarios por visitante cada 10 minutos.
const limiter = createRateLimiter({ limit: 5, windowMs: 10 * 60 * 1000 });
const visitor = (r: Request) => r.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || r.headers.get("x-real-ip") || "unknown";

/**
 * GET: comentarios aprobados (los sirve la web app de Apps Script) + si el formulario está activo.
 * Si la web app no responde, el formulario se muestra como no disponible (nunca finge enviar).
 */
export async function GET() {
  if (!isTestimonialsConfigured()) {
    return Response.json({ enabled: false, items: [] }, { headers: { "Cache-Control": "no-store" } });
  }
  try {
    const items = await fetchApprovedTestimonials(process.env.TESTIMONIALS_API_URL!.trim());
    return Response.json({ enabled: true, items }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("testimonials fetch error", "network"); // sin datos de la persona en los registros
    return Response.json({ enabled: false, items: [] }, { headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: Request) {
  const parsed = testimonialSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const data = parsed.data;

  // Honeypot lleno = robot: se responde "ok" sin guardar nada.
  if (data.website) return Response.json({ ok: true });
  if (containsSensitiveData(data.comment)) return Response.json({ error: "sensitive" }, { status: 400 });
  if (!isTestimonialsConfigured()) return Response.json({ error: "not_configured" }, { status: 503 });
  if (!limiter.check(visitor(request))) return Response.json({ error: "rate_limited" }, { status: 429 });

  try {
    const ok = await postTestimonial(process.env.TESTIMONIALS_API_URL!.trim(), { name: data.name, comment: data.comment });
    if (!ok) {
      console.error("testimonials post error", "upstream");
      return Response.json({ error: "upstream" }, { status: 502 });
    }
    return Response.json({ ok: true });
  } catch {
    console.error("testimonials post error", "network");
    return Response.json({ error: "upstream" }, { status: 502 });
  }
}
