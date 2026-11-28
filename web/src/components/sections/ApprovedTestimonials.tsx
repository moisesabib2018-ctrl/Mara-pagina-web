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
  labels: { pause: string; play: string; empty: string };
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

  // Dos filas: la segunda arranca desplazada para que no repitan el mismo orden.
  const half = Math.ceil(state.items.length / 2);
  const second = [...state.items.slice(half), ...state.items.slice(0, half)];
  const renderRow = (list: Testimonial[]) =>
    list.map((item) => <TestimonialCard key={item.id} item={item} locale={locale} sample={false} tag="" />);

  return (
    <div className="mt-10">
      <TestimonialsMarquee rows={[renderRow(state.items), renderRow(second)]} labels={{ pause: labels.pause, play: labels.play }} />
    </div>
  );
}
