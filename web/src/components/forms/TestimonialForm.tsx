"use client";

import { useEffect, useId, useState } from "react";
import type { Locale } from "@/config/site";
import type { Dictionary } from "@/content/ui";
import { cn } from "@/lib/cn";
import { MAX_TESTIMONIAL_COMMENT } from "@/lib/testimonials-api";
import { ArrowRight, Check } from "@/components/ui/Icons";

type Status = "idle" | "sending" | "success" | "error" | "sensitive" | "tooMany";
type Field = "name" | "comment";

const inputClass =
  "mt-1.5 block min-h-12 w-full rounded-lg border border-navy/25 bg-white px-3.5 text-base text-navy placeholder:text-ink-soft/60 focus:border-navy aria-[invalid=true]:border-red-700";

/**
 * Formulario de comentarios: el comentario llega a la hoja de cálculo (POST /api/testimonials)
 * con Estado "Pendiente". Consulta GET /api/testimonials al cargar: si la web app aún no está
 * conectada, se ve el formulario pero el envío queda bloqueado con un aviso (nunca finge enviar).
 */
export function TestimonialForm({ locale, labels }: { locale: Locale; labels: Dictionary["testimonials"]["form"] }) {
  const uid = useId();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [values, setValues] = useState({ name: "", comment: "", website: "" });
  const [errors, setErrors] = useState<Partial<Record<Field, boolean>>>({});
  const f = labels.fields;

  useEffect(() => {
    fetch("/api/testimonials", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { enabled: false }))
      .then((d: { enabled?: boolean }) => setEnabled(Boolean(d.enabled)))
      .catch(() => setEnabled(false));
  }, []);

  const set = (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setValues((v) => ({ ...v, [k]: e.target.value }));

  function validate() {
    const e: Partial<Record<Field, boolean>> = {
      name: values.name.trim().length < 2,
      comment: values.comment.trim().length < 10,
    };
    setErrors(e);
    return !Object.values(e).some(Boolean);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!enabled || status === "sending" || !validate()) return;
    setStatus("sending");
    try {
      const res = await fetch("/api/testimonials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, locale }),
      });
      if (res.ok) {
        setStatus("success");
        setValues({ name: "", comment: "", website: "" });
        return;
      }
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus(body.error === "sensitive" ? "sensitive" : res.status === 429 ? "tooMany" : "error");
    } catch {
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div className="py-6 text-center" role="status">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-gold text-navy">
          <Check width={28} height={28} />
        </span>
        <p className="mt-4 font-serif text-2xl text-navy">{labels.success}</p>
        <button type="button" onClick={() => setStatus("idle")} className="mt-6 min-h-12 rounded-lg border border-navy/30 px-5 font-semibold text-navy transition-colors hover:border-navy hover:bg-navy-50">
          {labels.again}
        </button>
      </div>
    );
  }

  const field = (k: Field, label: string, input: React.ReactNode) => (
    <div>
      <label htmlFor={`${uid}-${k}`} className="text-sm font-medium text-navy">
        {label}
      </label>
      {input}
      {errors[k] ? (
        <p id={`${uid}-${k}-e`} className="mt-1 text-sm font-medium text-red-800">
          {labels.errors[k]}
        </p>
      ) : null}
    </div>
  );
  const aria = (k: Field) => ({ id: `${uid}-${k}`, "aria-invalid": errors[k] || undefined, "aria-describedby": errors[k] ? `${uid}-${k}-e` : undefined });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {enabled === false ? (
        <p role="status" className="rounded-lg border border-gold/60 bg-gold-tint px-4 py-3 text-sm leading-relaxed text-navy">
          {labels.unavailable}
        </p>
      ) : null}

      {field(
        "name",
        f.name,
        <input {...aria("name")} value={values.name} onChange={set("name")} autoComplete="name" maxLength={60} placeholder={f.namePlaceholder} className={inputClass} />,
      )}
      {field(
        "comment",
        f.comment,
        <textarea
          {...aria("comment")}
          value={values.comment}
          onChange={set("comment")}
          rows={5}
          maxLength={MAX_TESTIMONIAL_COMMENT}
          placeholder={f.commentPlaceholder}
          className={cn(inputClass, "min-h-32 py-3")}
        />,
      )}

      {/* Honeypot: invisible para las personas; los robots suelen llenarlo. */}
      <div className="hidden" aria-hidden="true">
        <input name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={set("website")} />
      </div>

      <p className="text-sm leading-relaxed text-ink-soft">{labels.privacy}</p>

      <button
        type="submit"
        disabled={enabled !== true || status === "sending"}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-gold px-6 font-semibold text-navy transition-colors hover:bg-gold-light disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-gold sm:w-auto"
      >
        {status === "sending" ? labels.sending : labels.submit}
        {status === "sending" ? null : <ArrowRight width={18} height={18} />}
      </button>

      <div aria-live="polite">
        {status === "error" ? <p className="text-sm font-medium text-red-800">{labels.error}</p> : null}
        {status === "sensitive" ? <p className="text-sm font-medium text-red-800">{labels.sensitive}</p> : null}
        {status === "tooMany" ? <p className="text-sm font-medium text-red-800">{labels.tooMany}</p> : null}
      </div>
    </form>
  );
}
