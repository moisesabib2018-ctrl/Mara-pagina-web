import { siteConfig, type Locale } from "@/config/site";
import { sampleTestimonials, testimonials, type Testimonial } from "@/content/testimonials";
import { getDictionary } from "@/content/ui";
import { resolveTestimonials } from "@/lib/testimonials";
import { TestimonialForm } from "@/components/forms/TestimonialForm";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ApprovedTestimonials } from "./ApprovedTestimonials";
import { TestimonialCard } from "./TestimonialCard";
import { TestimonialsMarquee } from "./TestimonialsMarquee";

/**
 * «Personas que confiaron en nosotros»: carrusel de comentarios + formulario para dejar uno.
 * Los comentarios reales llegan de la hoja (GET /api/testimonials, solo Estado = "Aprobado") y se
 * muestran en `ApprovedTestimonials`. Los `testimonials` fijos en código (si los hubiera) ganan y
 * se muestran en el carrusel; sin ellos y con la vista previa activa (`siteConfig.testimonialsPreview`)
 * se ven tarjetas de ejemplo marcadas con un aviso visible. El formulario se muestra siempre,
 * haya o no comentarios: no depende de que existan tarjetas.
 */
export function Testimonials({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const t = dict.testimonials;
  const { items, sample } = resolveTestimonials(testimonials, sampleTestimonials, siteConfig.testimonialsPreview);

  // Dos filas: la segunda arranca desplazada para que no repitan el mismo orden.
  const half = Math.ceil(items.length / 2);
  const second = [...items.slice(half), ...items.slice(0, half)];
  const renderRow = (list: Testimonial[]) => list.map((item) => <TestimonialCard key={item.id} item={item} locale={locale} sample={sample} tag={t.sampleTag} />);

  return (
    <section id="testimonios" aria-labelledby="testimonios-title" className="view bg-ivory-200 py-16 sm:py-24">
      <Container>
        <SectionHeading id="testimonios-title" eyebrow={t.eyebrow} title={t.title} text={t.text} />
        {sample ? (
          <p className="mt-6 max-w-2xl rounded-xl border border-gold/50 bg-white px-4 py-3 text-sm leading-relaxed text-navy">{t.previewNotice}</p>
        ) : null}
      </Container>
      {items.length > 0 ? (
        <div className="mt-10">
          <TestimonialsMarquee rows={[renderRow(items), renderRow(second)]} labels={{ pause: t.pause, play: t.play }} />
        </div>
      ) : (
        <ApprovedTestimonials locale={locale} labels={{ pause: t.pause, play: t.play, empty: t.empty }} />
      )}
      <Container className="mt-14">
        <div className="mx-auto max-w-2xl">
          <h3 className="font-serif text-2xl text-navy">{t.formTitle}</h3>
          <p className="mt-2 text-base leading-relaxed text-ink-soft">{t.formText}</p>
          <div className="mt-6 rounded-2xl border border-line bg-white p-6 shadow-[0_22px_44px_-30px_rgba(4,27,60,0.35)] sm:p-8">
            <TestimonialForm locale={locale} labels={t.form} />
          </div>
        </div>
      </Container>
    </section>
  );
}
