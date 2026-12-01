"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/config/site";
import type { Testimonial } from "@/content/testimonials";
import { TestimonialCard } from "./TestimonialCard";
import { TestimonialsMarquee } from "./TestimonialsMarquee";

/**
 * Comentarios aprobados desde la hoja (GET /api/testimonials): mismo carrusel de dos filas
 * que los de ejemplo, pero con comentarios reales. Sin aprobados muestra el aviso de vacío.
 */
export function ApprovedTestimonials({
  locale,
  labels,
}: {
  locale: Locale;
  labels: { pause: string; play: string; empty: string; readMore: string; readLess: string };
}) {
  const [state, setState] = useState<{ loaded: boolean; items: Testimonial[] }>({ loaded: false, items: [] });

  useEffect(() => {
    fetch("/api/testimonials", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items?: Testimonial[] }) => setState({ loaded: true, items: Array.isArray(d.items) ? d.items : [] }))
      .catch(() => setState({ loaded: true, items: [] }));
  }, []);

  if (!state.loaded) return null;
  if (state.items.length === 0) {
    return <p className="mx-auto mt-10 max-w-2xl text-center text-sm leading-relaxed text-ink-soft">{labels.empty}</p>;
  }

  const cards = state.items.map((item) => (
    <TestimonialCard key={item.id} item={item} locale={locale} sample={false} tag="" labels={{ more: labels.readMore, less: labels.readLess }} />
  ));

  return (
    <div className="mt-10">
      <TestimonialsMarquee cards={cards} labels={{ pause: labels.pause, play: labels.play }} />
    </div>
  );
}
