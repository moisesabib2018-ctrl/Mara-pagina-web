import type { ChatBackend } from "./respond";

/** Error de Google con su estado HTTP (para decidir si vale la pena reintentar). */
export class GeminiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "GeminiError";
  }
}
/** Fallas pasajeras típicas del plan gratis: límite de uso (429) y modelo ocupado (500/503). */
const RETRIABLE = new Set([429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Part = { text?: string; thought?: boolean };
type GeminiResponse = {
  candidates?: { content?: { parts?: Part[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
};

/** Motivos de fin que significan "el proveedor bloqueó o cortó la respuesta por seguridad". */
const BLOCKED = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION", "IMAGE_SAFETY", "OTHER"]);

/**
 * Proveedor Google (Gemini API, REST `generateContent`). La clave va en el encabezado `x-goog-api-key` (nunca en la URL).
 * El modelo se define con GEMINI_MODEL (los nombres cambian entre versiones: se copia del panel de Google AI Studio).
 */
export function geminiBackend({
  apiKey,
  model,
  fallbackModel,
  baseUrl = "https://generativelanguage.googleapis.com",
  fetchImpl = fetch,
  timeoutMs = 30_000,
  retryDelayMs = 1500,
}: {
  apiKey: string;
  model: string;
  /** Modelo de respaldo (opcional): se prueba si el principal sigue fallando por límite de uso o por estar ocupado. */
  fallbackModel?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  retryDelayMs?: number;
}): ChatBackend {
  const clean = (m: string) => encodeURIComponent(m.trim().replace(/^models\//, ""));
  type Req = Parameters<ChatBackend>[0];

  const call = async (modelId: string, { system, messages }: Req) => {
    const res = await fetchImpl(`${baseUrl.replace(/\/$/, "")}/v1beta/models/${clean(modelId)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: system }] },
        contents: messages.map((m) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.content }] })),
        // Margen amplio: algunos modelos gastan parte del tope "pensando" antes de responder.
        generationConfig: { maxOutputTokens: 2000, temperature: 0.4 },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      // Motivo que da Google (p. ej. "model not found", "API key not valid"): va solo al registro del servidor, nunca al navegador.
      let detail = "";
      try {
        detail = ((await res.json()) as { error?: { message?: string } }).error?.message ?? "";
      } catch {
        /* respuesta sin cuerpo JSON */
      }
      const message = `gemini ${res.status}${detail ? `: ${detail}` : ""}`;
      throw new GeminiError(res.status, (apiKey ? message.split(apiKey).join("***") : message).slice(0, 300));
    }

    const data = (await res.json()) as GeminiResponse;
    if (data.promptFeedback?.blockReason) return { text: "", refused: true };
    const candidate = data.candidates?.[0];
    const text = (candidate?.content?.parts ?? [])
      .filter((p) => !p.thought && typeof p.text === "string")
      .map((p) => p.text)
      .join("");
    if (!text.trim() && candidate?.finishReason && BLOCKED.has(candidate.finishReason)) return { text: "", refused: true };
    return { text };
  };

  /** Una vez más si fue una falla pasajera (tras una pausa corta). */
  const withRetry = async (modelId: string, req: Req) => {
    try {
      return await call(modelId, req);
    } catch (e) {
      if (!(e instanceof GeminiError) || !RETRIABLE.has(e.status)) throw e;
      await sleep(retryDelayMs);
      return call(modelId, req);
    }
  };

  return async (req) => {
    try {
      return await withRetry(model, req);
    } catch (e) {
      const backup = fallbackModel?.trim();
      if (backup && backup !== model.trim() && e instanceof GeminiError && RETRIABLE.has(e.status)) return withRetry(backup, req);
      throw e;
    }
  };
}
