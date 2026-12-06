"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { ORGANIZATION, getOrganizationName } from "@/config/organization";
import { useI18n } from "@/components/i18n/I18nProvider";

export function OrgLogo({
  sizeClass = "h-9 w-9",
  iconClass = "h-5 w-5",
  roundedClass = "rounded-lg",
}: {
  sizeClass?: string;
  iconClass?: string;
  roundedClass?: string;
}) {
  const { locale } = useI18n();
  const [failed, setFailed] = useState(false);
  const logoPath = ORGANIZATION.logo_path?.trim();
  const orgName = getOrganizationName(locale);

  if (logoPath && !failed) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={logoPath}
        alt={orgName}
        onError={() => setFailed(true)}
        className={`${sizeClass} shrink-0 ${roundedClass} bg-white object-contain p-0.5`}
      />
    );
  }

  return (
    <div
      className={`flex ${sizeClass} shrink-0 items-center justify-center ${roundedClass} bg-emerald-600 text-white`}
    >
      <ShieldCheck className={iconClass} />
    </div>
  );
}
