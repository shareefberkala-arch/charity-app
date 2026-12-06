import type { Metadata, Viewport } from "next";
import {
  Noto_Sans,
  Noto_Sans_Kannada,
  Noto_Sans_Malayalam,
} from "next/font/google";
import { I18nProvider } from "@/components/i18n/I18nProvider";
import { OfflineSyncProvider } from "@/components/pwa/OfflineSyncProvider";
import { ORGANIZATION, getOrganizationName } from "@/config/organization";
import { getServerLocale, getServerTranslations } from "@/lib/i18n/server";
import "./globals.css";

const notoSans = Noto_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans",
  display: "swap",
});

const notoSansMalayalam = Noto_Sans_Malayalam({
  subsets: ["malayalam"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-malayalam",
  display: "swap",
});

const notoSansKannada = Noto_Sans_Kannada({
  subsets: ["kannada"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-kannada",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getServerTranslations();
  const orgName = getOrganizationName(locale);
  const tagline = ORGANIZATION.tagline?.trim() || t.app.tagline;
  return {
    title: orgName,
    description: tagline,
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      shortcut: ["/favicon.ico"],
      apple: [
        {
          url: "/icons/apple-touch-icon.png",
          sizes: "180x180",
          type: "image/png",
        },
      ],
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: orgName,
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#15803d",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getServerLocale();

  return (
    <html
      lang={locale}
      className={`${notoSans.variable} ${notoSansMalayalam.variable} ${notoSansKannada.variable}`}
    >
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <I18nProvider initialLocale={locale}>
          <OfflineSyncProvider>{children}</OfflineSyncProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
