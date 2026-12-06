import type { CardStatus } from "@/types/database";

export type CardEffectiveState =
  | "active"
  | "expiring_soon"
  | "expired"
  | "cancelled";

export type CardStateFilterOption = "all" | CardEffectiveState;

export const VALID_CARD_STATE_FILTERS: ReadonlySet<string> = new Set([
  "all",
  "active",
  "expiring_soon",
  "expired",
  "cancelled",
]);

export function getTodayIsoUtc(): string {
  return new Date().toISOString().split("T")[0];
}

export function addDaysIsoUtc(days: number): string {
  const dt = new Date();
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().split("T")[0];
}

export function normalizeCardStatus(raw: unknown): CardStatus {
  return String(raw ?? "active").trim().toLowerCase() === "cancelled"
    ? "cancelled"
    : "active";
}

export function getCardEffectiveState(
  cardStatus: CardStatus | string | null | undefined,
  validUntil: string | null | undefined,
  todayIso: string = getTodayIsoUtc()
): CardEffectiveState {
  if (normalizeCardStatus(cardStatus) === "cancelled") {
    return "cancelled";
  }

  const cleanDate = String(validUntil ?? "").trim();
  if (!cleanDate) {
    return "active";
  }

  if (cleanDate < todayIso) {
    return "expired";
  }

  const thresholdDate = new Date(`${todayIso}T00:00:00.000Z`);
  thresholdDate.setUTCDate(thresholdDate.getUTCDate() + 30);
  const in30DaysIso = thresholdDate.toISOString().split("T")[0];

  if (cleanDate <= in30DaysIso) {
    return "expiring_soon";
  }

  return "active";
}
