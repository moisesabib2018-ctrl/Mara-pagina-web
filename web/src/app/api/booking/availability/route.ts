import { connection } from "next/server";
import { createRateLimiter } from "@/lib/chat/rate-limit";
import { monthAvailability } from "@/lib/booking/service";
import { googleConfigFromEnv } from "@/lib/google-calendar";

// Consultar horarios es barato (hay caché de 30 s), pero se limita para no gastar la cuota de Google: 60 por minuto.
const limiter = createRateLimiter({ limit: 60, windowMs: 60 * 1000 });
const visitor = (r: Request) => r.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || r.headers.get("x-real-ip") || "unknown";
const noStore = { "Cache-Control": "no-store" };

/** GET /api/booking/availability?month=YYYY-MM → { enabled, days: { "YYYY-MM-DD": ["10:00", …] } } */
export async function GET(request: Request) {
  await connection(); // siempre en tiempo de ejecución: depende de las variables de entorno y del calendario real, nunca del momento de compilar
  const cfg = googleConfigFromEnv();
  if (!cfg) return Response.json({ enabled: false, days: {} }, { headers: noStore });
  const month = new URL(request.url).searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return Response.json({ error: "invalid" }, { status: 400 });
  if (!limiter.check(visitor(request))) return Response.json({ error: "rate_limited" }, { status: 429 });
  try {
    return Response.json({ enabled: true, month, days: await monthAvailability(month, { cfg }) }, { headers: noStore });
  } catch (e) {
    console.error("booking availability error", e instanceof Error ? e.message.slice(0, 200) : "unknown");
    return Response.json({ error: "upstream" }, { status: 502 });
  }
}
