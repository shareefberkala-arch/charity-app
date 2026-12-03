import Link from "next/link";
import { ArrowRight, Shield } from "lucide-react";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { getNavItemsForRole } from "@/lib/navigation";
import { t } from "@/lib/i18n";

export default async function DashboardPage() {
  const { profile } = await getCurrentUserProfile();
  if (!profile) return null;

  const quickLinks = getNavItemsForRole(profile.role).filter(
    (item) => item.href !== "/dashboard"
  );

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-sm font-medium text-emerald-700">
          {t.dashboard.welcome}
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          {profile.full_name}
        </h1>
        <p className="mt-2 text-sm text-slate-600">{t.dashboard.phaseNote}</p>

        <dl className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3.5">
            <dt className="text-xs font-medium text-slate-500">
              {t.dashboard.roleLabel}
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {t.roles[profile.role]}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5">
            <dt className="text-xs font-medium text-slate-500">
              {t.dashboard.districtLabel}
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {profile.district
                ? `${profile.district.name} (${profile.district.code})`
                : t.dashboard.notAssigned}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5">
            <dt className="text-xs font-medium text-slate-500">
              {t.dashboard.teamCodeLabel}
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {profile.team_code || t.dashboard.notAssigned}
            </dd>
          </div>
        </dl>
      </div>

      <div>
        <h2 className="mb-3 text-base font-semibold text-slate-900">
          {t.dashboard.quickLinksTitle}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quickLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex min-h-14 items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50/40"
            >
              <span>{item.label}</span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
          ))}
          <Link
            href="/security"
            className="flex min-h-14 items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50/40"
          >
            <span className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-emerald-600" />
              {t.nav.security}
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>
        </div>
      </div>
    </div>
  );
}
