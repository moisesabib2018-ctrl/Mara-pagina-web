import { type Locale } from "@/config/site";
import { certifications, insuranceLicense, insurers } from "@/content/credentials";
import { getDictionary } from "@/content/ui";
import { Check, Seal } from "@/components/ui/Icons";

/**
 * Certificaciones y licencia de la asesora, tal como las indicó ella (content/credentials.ts), justo debajo de su foto.
 * Solo texto: sin logos de aseguradoras ni sellos de terceros. El ícono es una insignia propia en los colores de la marca.
 */
export function AdvisorCredentials({ locale }: { locale: Locale }) {
  const { credentials: t } = getDictionary(locale);
  const items = [...certifications.map((c) => c.name[locale]), insuranceLicense[locale]];
  return (
    <div className="mt-5 rounded-2xl border border-line bg-white/80 p-5 shadow-[0_1px_2px_rgba(4,27,60,0.04)]">
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gold-tint text-gold-dark ring-1 ring-gold/40" aria-hidden="true">
          <Seal width={26} height={26} />
        </span>
        <h3 className="font-serif text-lg leading-tight text-navy">{t.title}</h3>
      </div>
      <ul className="mt-4 grid gap-x-5 gap-y-2 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2 text-sm font-medium leading-snug text-navy">
            <Check width={16} height={16} className="mt-0.5 shrink-0 text-gold-dark" />
            {item}
          </li>
        ))}
      </ul>
      <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-ink-soft">
        <span className="font-semibold text-navy">{t.insurersTitle}:</span>{" "}
        <span translate="no">{insurers.join(" · ")}</span>
      </p>
    </div>
  );
}
