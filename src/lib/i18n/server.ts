import { cookies } from "next/headers";
import {
  LOCALE_COOKIE_NAME,
  getTranslations,
  normalizeLocale,
  type Locale,
  type Translations,
} from "./index";

export async function getServerLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  return normalizeLocale(raw);
}

export async function getServerTranslations(): Promise<{
  locale: Locale;
  t: Translations;
}> {
  const locale = await getServerLocale();
  return {
    locale,
    t: getTranslations(locale),
  };
}
