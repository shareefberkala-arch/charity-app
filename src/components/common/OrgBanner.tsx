"use client";

import { useState, type ReactNode } from "react";
import { ORGANIZATION, getOrganizationName } from "@/config/organization";
import { useI18n } from "@/components/i18n/I18nProvider";

interface OrgBannerBandProps {
  className?: string;
  imgClassName?: string;
  fallback?: ReactNode;
}

export function OrgBannerBand({
  className = "rounded-2xl bg-[#072f21] px-4 py-3 sm:px-5",
  imgClassName = "mx-auto max-h-20 w-full object-contain",
  fallback = null,
}: OrgBannerBandProps) {
  const { locale } = useI18n();
  const [failed, setFailed] = useState(false);
  const bannerPath = ORGANIZATION.banner_path?.trim();
  const altText =
    ORGANIZATION.full_name?.trim() || getOrganizationName(locale);

  const canShowImage = Boolean(bannerPath) && !failed;
  if (!canShowImage && !fallback) {
    return null;
  }

  return (
    <div
      className={className}
      style={{
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
      {canShowImage ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={bannerPath}
          alt={altText}
          onError={() => setFailed(true)}
          className={imgClassName}
        />
      ) : (
        fallback
      )}
    </div>
  );
}
