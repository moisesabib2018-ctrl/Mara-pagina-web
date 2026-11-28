import { siteConfig, type Locale } from "@/config/site";
import { businessInfo } from "@/content/business";
import { getDictionary } from "@/content/ui";

/**
 * «Visítanos»: dirección, horario, modalidad de citas y formas de pago (datos de la asesora) + mini mapa.
 * El mapa es la inserción pública de Google Maps (no requiere clave) y se carga diferido (`loading="lazy"`);
 * el aviso de privacidad lo menciona. Sin dirección configurada no se muestra el mapa.
 */
export function VisitUs({ locale }: { locale: Locale }) {
  const v = getDictionary(locale).contact.visit;
  const address = siteConfig.contact.address;
  const query = address ? encodeURIComponent(address) : "";
  const rows: { label: string; value: string }[] = [
    ...(address ? [{ label: v.address, value: address }] : []),
    { label: v.hours, value: businessInfo.hours[locale] },
    { label: v.appointments, value: businessInfo.appointments[locale] },
    { label: v.payments, value: businessInfo.payments[locale] },
  ];
  return (
    <div className="mt-10">
      <h3 className="text-sm font-semibold text-navy">{v.title}</h3>
      <dl className="mt-3 space-y-3 text-sm">
        {rows.map((r) => (
          <div key={r.label}>
            <dt className="font-semibold text-navy">{r.label}</dt>
            <dd className="mt-0.5 leading-relaxed text-ink-soft">{r.value}</dd>
          </div>
        ))}
      </dl>
      {address ? (
        <>
          <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-white shadow-[0_22px_44px_-30px_rgba(4,27,60,0.35)]">
            <iframe
              title={v.mapTitle}
              src={`https://www.google.com/maps?q=${query}&hl=${locale}&z=15&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="block h-60 w-full border-0"
            />
          </div>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${query}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-gold-dark underline-offset-4 hover:underline"
          >
            {v.directions} →
          </a>
        </>
      ) : null}
    </div>
  );
}
