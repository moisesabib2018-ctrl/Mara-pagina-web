"use client";

import Image from "next/image";
import { useLayoutEffect, useRef, useState } from "react";
import type { Locale } from "@/config/site";
import type { Testimonial } from "@/content/testimonials";
import { cn } from "@/lib/cn";

/**
 * Tarjeta de un comentario. Los comentarios largos se muestran a 6 líneas con «Leer más» (si se pasan `labels`),
 * para que una opinión de 1000 caracteres no estire toda la fila. El texto completo siempre está en el HTML.
 */
export function TestimonialCard({
  item,
  locale,
  sample,
  tag,
  labels,
}: {
  item: Testimonial;
  locale: Locale;
  sample: boolean;
  tag: string;
  labels?: { more: string; less: string };
}) {
  const name = item.name[locale];
  const quote = item.quote[locale];
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const quoteRef = useRef<HTMLQuoteElement>(null);

  // Solo se mide con el texto recortado: si el contenido no cabe en 6 líneas, aparece el botón.
  useLayoutEffect(() => {
    const el = quoteRef.current;
    if (!el || expanded) return;
    setOverflowing(el.scrollHeight > el.clientHeight + 1);
  }, [expanded, quote]);

  return (
    <li className="w-[17.5rem] shrink-0 sm:w-[22rem]">
      <figure className="relative rounded-2xl border border-line bg-white p-6 shadow-[0_1px_2px_rgba(4,27,60,0.04)]">
        {sample ? (
          <span className="absolute right-4 top-4 rounded-full bg-gold-tint px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-gold-dark">
            {tag}
          </span>
        ) : null}
        <span className="block h-7 font-serif text-5xl leading-none text-gold" aria-hidden="true">
          “
        </span>
        <blockquote
          ref={quoteRef}
          className={cn("mt-2 text-[0.97rem] font-medium leading-relaxed text-navy", labels && !expanded && "line-clamp-6")}
        >
          {quote}
        </blockquote>
        {labels && (overflowing || expanded) ? (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
            className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-gold-dark underline-offset-4 hover:underline"
          >
            {expanded ? labels.less : labels.more}
          </button>
        ) : null}
        <figcaption className="mt-3 flex items-center gap-3">
          {item.photo ? (
            <Image src={item.photo} alt="" width={40} height={40} className="size-10 rounded-full object-cover" />
          ) : (
            <span
              className="flex size-10 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-gold-tint font-serif text-base text-gold-dark"
              aria-hidden="true"
            >
              {name.trim().charAt(0).toUpperCase()}
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-navy">{name}</span>
            {item.role ? <span className="block truncate text-sm text-ink-soft">{item.role[locale]}</span> : null}
          </span>
        </figcaption>
      </figure>
    </li>
  );
}
