import { t } from "@/lib/i18n";
import type { BeneficiaryStatus } from "@/types/database";

const STATUS_STYLES: Record<BeneficiaryStatus, string> = {
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  submitted: "bg-blue-50 text-blue-700 border-blue-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
  returned: "bg-amber-50 text-amber-800 border-amber-200",
};

export function StatusBadge({ status }: { status: BeneficiaryStatus }) {
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.draft;
  const label = t.applications.statuses[status] ?? status;

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style}`}
    >
      {label}
    </span>
  );
}
