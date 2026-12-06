import type { Locale } from "@/lib/i18n";

export interface OrganizationConfig {
  name: string;
  name_ml?: string;
  name_kn?: string;
  tagline?: string;
  address?: string;
  phones?: readonly string[];
  email?: string;
  website?: string;
  registration_number?: string;
  logo_path?: string;
  card_return_note?: string;
  signatory_name?: string;
  signatory_title?: string;
  signature_image_path?: string;
}

export const ORGANIZATION: OrganizationConfig = {
  name: "Maljae Ujire",
  name_ml: "",
  name_kn: "",
  tagline: "",
  address: "",
  phones: [],
  email: "",
  website: "",
  registration_number: "",
  logo_path: "",
  card_return_note: "",
  signatory_name: "",
  signatory_title: "",
  signature_image_path: "",
};

export function getOrganizationName(locale: Locale | string = "en"): string {
  if (locale === "ml") {
    const mlName = ORGANIZATION.name_ml?.trim();
    if (mlName) return mlName;
  }
  if (locale === "kn") {
    const knName = ORGANIZATION.name_kn?.trim();
    if (knName) return knName;
  }
  return ORGANIZATION.name;
}
