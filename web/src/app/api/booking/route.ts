import { connection } from "next/server";
import { isBookingConfigured } from "@/config/env";
import { containsSensitiveData } from "@/lib/chat/guardrails";
import { createRateLimiter } from "@/lib/chat/rate-limit";
import { notifyAdvisor } from "@/lib/booking/notify";
import { bookingSchema, createBooking } from "@/lib/booking/service";
import { googleConfigFromEnv } from "@/lib/google-calendar";

// Mejor esfuerzo por instancia: 5 reservas por visitante cada 10 minutos.
const limiter = createRateLimiter({ limit: 5, windowMs: 10 * 60 * 1000 });
const visitor = (r: Request) => r.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || r.headers.get("x-real-ip") || "unknown";
const noStore = { "Cache-Control": "no-store" };

/** Estado en tiempo de ejecución: la agenda consulta si está conectada al calendario real o si sigue en vista previa. */
export async function GET() {
  await connection();
  return Response.json({ enabled: isBookingConfigured() }, { headers: noStore });
}

/** Crea la cita en el Google Calendar de la asesora (revalida que la hora siga libre) y le avisa por correo si está configurado. */
export async function POST(request: Request) {
  const parsed = bookingSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const data = parsed.data;

  // Honeypot lleno = robot: se responde "ok" sin crear nada.
  if (data.website) return Response.json({ ok: true });
  if (containsSensitiveData(data.name)) return Response.json({ error: "sensitive" }, { status: 400 });
  const cfg = googleConfigFromEnv();
  if (!cfg) return Response.json({ error: "not_configured" }, { status: 503 });
  if (!limiter.check(visitor(request))) return Response.json({ error: "rate_limited" }, { status: 429 });

  try {
    const result = await createBooking(data, { cfg, notify: notifyAdvisor });
    if (!result.ok) return Response.json({ error: result.reason }, { status: result.reason === "slot_taken" ? 409 : 400 });
    return Response.json({ ok: true, meet: result.meet, meetUrl: result.meetUrl }, { headers: noStore });
  } catch (e) {
    console.error("booking error", e instanceof Error ? e.message.slice(0, 200) : "unknown"); // sin datos de la persona
    return Response.json({ error: "upstream" }, { status: 502 });
  }
}
