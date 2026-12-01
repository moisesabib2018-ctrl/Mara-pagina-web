import { siteConfig, type Locale } from "@/config/site";
import { getDictionary } from "@/content/ui";
import type { Service } from "@/types/service";

export function faqJsonLd(locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: getDictionary(locale).faq.items.map((i) => ({
      "@type": "Question",
      name: i.q,
      acceptedAnswer: { "@type": "Answer", text: i.a },
    })),
  };
}

/** Organization solo si hay URL de producción confirmada. */
export function organizationJsonLd() {
  if (!siteConfig.url) return null;
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: siteConfig.name,
    url: siteConfig.url,
    logo: `${siteConfig.url}${siteConfig.logo.src}`,
    email: siteConfig.contact.email ?? undefined,
    // Dirección y horario aportados por la asesora (siteConfig.office / siteConfig.hours).
    address: {
      "@type": "PostalAddress",
      streetAddress: siteConfig.office.street,
      addressLocality: siteConfig.office.city,
      addressRegion: siteConfig.office.region,
      postalCode: siteConfig.office.postalCode,
      addressCountry: "US",
    },
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: siteConfig.hours.open,
      closes: siteConfig.hours.close,
    },
    areaServed: { "@type": "City", name: siteConfig.location.city },
  };
}

export function serviceJsonLd(service: Service, locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name[locale],
    description: service.lead[locale],
    provider: { "@type": "Organization", name: siteConfig.name },
  };
}
