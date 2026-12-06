import type { Locale } from "@/lib/i18n";

export interface OrganizationConfig {
  name: string;
  full_name?: string;
  name_ml?: string;
  name_kn?: string;
  tagline?: string;
  address?: string;
  phones?: readonly string[];
  email?: string;
  website?: string;
  registration_number?: string;
  logo_path?: string;
  banner_path?: string;
  card_return_note?: string;
  signatory_name?: string;
  signatory_title?: string;
  signature_image_path?: string;
}

export const ORGANIZATION: OrganizationConfig = {
  name: "Maljae Ujire",
  full_name: "Malja'e Education & Charity Centre",
  name_ml: "",
  name_kn: "",
  tagline: "",
  address: "Malja'e City, Laila Village, Ujire Post, Belthangady Tq",
  phones: ["9741306026", "9535222861"],
  email: "",
  website: "www.maljae.com",
  registration_number: "",
  logo_path: "/logo.png",
  banner_path: "/org-banner.png",
  card_return_note: "",
  signatory_name: "",
  signatory_title: "",
  signature_image_path: "",
};

export function normalizeWebsiteUrl(website?: string | null): string | null {
  const clean = website?.trim();
  if (!clean) return null;
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://${clean}`;
}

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
