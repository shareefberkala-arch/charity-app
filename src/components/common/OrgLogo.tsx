"use client";

import { useState } from "react";
import { ORGANIZATION, getOrganizationName } from "@/config/organization";
import { useI18n } from "@/components/i18n/I18nProvider";

export function OrgLogo({
  sizeClass = "h-9 w-9",
  roundedClass = "rounded-lg",
  bgClass = "bg-white p-0.5",
}: {
  sizeClass?: string;
  iconClass?: string;
  roundedClass?: string;
  bgClass?: string;
}) {
  const { locale } = useI18n();
  const [failed, setFailed] = useState(false);
  const logoPath = ORGANIZATION.logo_path?.trim();
  const orgName = getOrganizationName(locale);

  if (!logoPath || failed) {
    return null;
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={logoPath}
      alt={orgName}
      onError={() => setFailed(true)}
      className={`${sizeClass} shrink-0 ${roundedClass} ${bgClass} object-contain`}
    />
  );
}
