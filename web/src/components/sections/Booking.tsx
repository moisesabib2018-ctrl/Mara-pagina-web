import Image from "next/image";
import { siteConfig, type Locale } from "@/config/site";
import { getDictionary } from "@/content/ui";
import { getService, services } from "@/content/services";
import { BookingFlow } from "@/components/booking/BookingFlow";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

/**
 * Sección «Agenda»: el calendario propio en línea. Los demás botones «Agendar» abren este mismo calendario en una ventana.
 * Con `siteConfig.advisor.agendaPhoto`, la asesora aparece en el fondo azul (foto con degradado azul para que el texto se lea
 * y el calendario blanco quede al frente); sin ella, el fondo azul liso.
 */
export function Booking({ locale, serviceId }: { locale: Locale; serviceId?: string }) {
  const dict = getDictionary(locale);
  const photo = siteConfig.advisor.agendaPhoto;
  return (
    <section id="agenda" aria-labelledby="agenda-title" className="view relative isolate overflow-hidden bg-deep py-16 sm:py-24">
      {photo ? (
        <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-[26rem] sm:h-[30rem] lg:left-auto lg:w-[64%]">
          <Image
            src={photo.src}
            width={photo.width}
            height={photo.height}
            alt=""
            sizes="(min-width: 1024px) 64vw, 100vw"
            loading="lazy"
            className="size-full object-cover object-[74%_26%]"
          />
          {/* Tono azul + degradados: de izquierda a derecha (el título queda sobre azul liso) y hacia abajo (se funde con el fondo). */}
          <div className="absolute inset-0 bg-deep/55 sm:bg-deep/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-deep via-deep/70 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-deep to-transparent" />
        </div>
      ) : null}
      <Container className="relative">
        <SectionHeading id="agenda-title" light eyebrow={dict.booking.eyebrow} title={dict.booking.title} text={dict.booking.text} />
        <div className="mt-10 rounded-2xl bg-white p-5 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.5)] sm:p-8">
          <BookingFlow locale={locale} labels={dict.scheduler} topics={services.map((s) => ({ id: s.id, name: s.name[locale] }))} initialTopic={serviceId && getService(serviceId) ? serviceId : null} />
        </div>
      </Container>
    </section>
  );
}
