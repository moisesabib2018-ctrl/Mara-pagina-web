import Image from "next/image";
import type { Locale } from "@/config/site";
import type { Testimonial } from "@/content/testimonials";

/** Tarjeta de un comentario: misma tarjeta que el carrusel de ejemplo, sin cambios visuales. */
export function TestimonialCard({ item, locale, sample, tag }: { item: Testimonial; locale: Locale; sample: boolean; tag: string }) {
  const name = item.name[locale];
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
        <blockquote className="mt-2 text-[0.97rem] font-medium leading-relaxed text-navy">{item.quote[locale]}</blockquote>
        <figcaption className="mt-5 flex items-center gap-3">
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
