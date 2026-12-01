import type { Localized } from "@/types/service";

/**
 * Certificaciones y licencia de la asesora, tal como las indicó ella. NO agregar nada que no haya confirmado.
 * Pendiente de confirmar con ella: el nombre exacto de cada certificación y, para «Corporations in USA», cómo desea nombrarla.
 */
export const certifications: { id: string; name: Localized }[] = [
  { id: "tax-preparer", name: { es: "Tax Preparer", en: "Tax Preparer" } },
  { id: "caa-itin", name: { es: "CAA / ITIN", en: "CAA / ITIN" } },
  { id: "corporations", name: { es: "Corporations in USA", en: "Corporations in USA" } },
];

export const insuranceLicense: Localized = {
  es: "Licencia de seguro de vida y salud",
  en: "Life and health insurance license",
};

/** Aseguradoras indicadas por la asesora (solo nombres, sin logos). */
export const insurers = ["Ambetter", "Blue Cross", "Community Health Choice", "Oscar", "UnitedHealthcare"] as const;
