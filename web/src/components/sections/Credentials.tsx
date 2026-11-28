import { type Locale } from "@/config/site";
import { certifications, insuranceLicense, insurers } from "@/content/credentials";
import { getDictionary } from "@/content/ui";
import { CardBody, CardContainer, CardItem } from "@/components/ui/3d-card";
import { Container } from "@/components/ui/Container";
import { Check } from "@/components/ui/Icons";
import { SectionHeading } from "@/components/ui/SectionHeading";

/**
 * Certificaciones y licencia de la asesora, tal como las indicó ella (content/credentials.ts). Solo texto: sin logos
 * de aseguradoras ni sellos. Tarjetas con el mismo efecto 3D que el resto del sitio.
 */
export function Credentials({ locale }: { locale: Locale }) {
  const { credentials: t } = getDictionary(locale);
  const items = [
    ...certifications.map((c) => ({ id: c.id, label: t.certification, name: c.name[locale] })),
    { id: "insurance-license", label: t.license, name: insuranceLicense[locale] },
  ];
  return (
    <section id="credenciales" aria-labelledby="credenciales-title" className="view bg-white py-16 sm:py-24">
      <Container>
        <SectionHeading id="credenciales-title" eyebrow={t.eyebrow} title={t.title} text={t.text} />
        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => (
            <li key={item.id}>
              <CardContainer containerClassName="h-full" className="h-full w-full">
                <CardBody className="h-full w-full rounded-2xl border border-line bg-ivory p-7">
                  <CardItem
                    as="span"
                    translateZ={40}
                    className="flex size-12 items-center justify-center rounded-full border border-gold/40 bg-white text-gold-dark"
                    aria-hidden="true"
                  >
                    <Check width={22} height={22} />
                  </CardItem>
                  <CardItem as="p" translateZ={25} className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
                    {item.label}
                  </CardItem>
                  <CardItem as="h3" translateZ={50} className="mt-2 font-serif text-xl leading-snug text-navy">
                    {item.name}
                  </CardItem>
                </CardBody>
              </CardContainer>
            </li>
          ))}
        </ul>
        <div className="mt-12">
          <h3 className="text-sm font-semibold text-navy">{t.insurersTitle}</h3>
          <ul className="mt-4 flex flex-wrap gap-3">
            {insurers.map((name) => (
              <li key={name} translate="no" className="rounded-full border border-line bg-ivory px-4 py-2 text-sm font-medium text-navy">
                {name}
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
