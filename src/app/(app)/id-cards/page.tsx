import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/i18n";

export default async function ApprovedIdCardsPlaceholderPage() {
  await requireRole(["super_admin"]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <span className="inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
        {t.placeholders.comingSoonBadge}
      </span>
      <h1 className="mt-3 text-xl font-bold text-slate-900">
        {t.placeholders.approvedIdCardsTitle}
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        {t.placeholders.approvedIdCardsDesc}
      </p>
    </div>
  );
}
