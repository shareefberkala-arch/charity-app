import { getIntlLocale, type Locale } from "@/lib/i18n";

export function formatInrFromPaise(
  amountPaise: number | null | undefined,
  locale: Locale = "en"
): string {
  if (amountPaise == null || !Number.isFinite(Number(amountPaise))) {
    return "—";
  }
  const rupees = Number(amountPaise) / 100;
  const hasPaise = Number(amountPaise) % 100 !== 0;

  return new Intl.NumberFormat(getIntlLocale(locale), {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function paiseToRupeesInput(
  amountPaise: number | null | undefined
): string {
  if (amountPaise == null || !Number.isFinite(Number(amountPaise)) || amountPaise <= 0) {
    return "";
  }
  const rupees = Number(amountPaise) / 100;
  return Number.isInteger(rupees) ? String(rupees) : rupees.toFixed(2);
}
