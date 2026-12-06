"use client";

import { useMemo, useState } from "react";
import { Mail, Phone, UserCheck, UserPlus, Users, UserX } from "lucide-react";
import {
  createTeamUserAction,
  toggleUserActiveAction,
} from "@/app/(app)/users/actions";
import { useI18n } from "@/components/i18n/I18nProvider";
import type { District, Profile } from "@/types/database";

interface UsersManagerProps {
  isSuperAdmin: boolean;
  currentProfile: Profile;
  users: Profile[];
  districts: District[];
  leaders: Profile[];
}

export function UsersManager({
  isSuperAdmin,
  currentProfile,
  users,
  districts,
  leaders,
}: UsersManagerProps) {
  const { t } = useI18n();
  const [formRole, setFormRole] = useState<
    "team_leader" | "team_member" | null
  >(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [teamCode, setTeamCode] = useState("");
  const [leaderId, setLeaderId] = useState("");
  const [saving, setSaving] = useState(false);
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const selectedLeader = useMemo(
    () => leaders.find((l) => l.id === leaderId) ?? null,
    [leaders, leaderId]
  );

  function openForm(role: "team_leader" | "team_member") {
    setFormRole(role);
    setFullName("");
    setPhone("");
    setEmail("");
    setPassword("");
    setDistrictId(
      !isSuperAdmin && currentProfile.district_id != null
        ? String(currentProfile.district_id)
        : districts[0]?.id != null
          ? String(districts[0].id)
          : ""
    );
    setTeamCode("");
    setLeaderId(leaders[0]?.id ?? "");
    setError(null);
    setSuccess(null);
  }

  function closeForm() {
    setFormRole(null);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formRole) return;

    setError(null);
    setSuccess(null);
    setSaving(true);

    const parsedLeaderDistrictId = selectedLeader?.district_id ?? undefined;
    const effectiveRole = isSuperAdmin ? formRole : "team_member";

    const result = await createTeamUserAction({
      fullName,
      phone,
      email,
      password,
      role: effectiveRole,
      districtId:
        effectiveRole === "team_leader" ? districtId : parsedLeaderDistrictId,
      teamCode: effectiveRole === "team_leader" ? teamCode : undefined,
      leaderId:
        effectiveRole === "team_member" && isSuperAdmin ? leaderId : undefined,
    });

    setSaving(false);

    if (!result.ok) {
      setError(result.error || t.app.unexpectedError);
      return;
    }

    setSuccess(t.users.createdSuccess);
    closeForm();
  }

  async function handleToggleActive(member: Profile) {
    const nextActive = member.is_active === false;
    setError(null);
    setSuccess(null);
    setTogglingUserId(member.id);

    const result = await toggleUserActiveAction(member.id, nextActive);
    setTogglingUserId(null);

    if (!result.ok) {
      setError(result.error || t.app.unexpectedError);
      return;
    }

    setSuccess(
      nextActive ? t.users.reactivatedSuccess : t.users.deactivatedSuccess
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isSuperAdmin ? t.users.title : t.users.teamTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isSuperAdmin ? t.users.subtitleAdmin : t.users.subtitleLeader}
          </p>
        </div>

        {!formRole && (
          <div className="flex flex-wrap gap-2">
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => openForm("team_leader")}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                <UserPlus className="h-4 w-4" />
                {t.users.addLeader}
              </button>
            )}

            <button
              type="button"
              onClick={() => openForm("team_member")}
              disabled={isSuperAdmin && leaders.length === 0}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-emerald-600 bg-white px-4 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              {t.users.addMember}
            </button>
          </div>
        )}
      </div>

      {isSuperAdmin && leaders.length === 0 && !formRole && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {t.users.noLeadersAvailable}
        </div>
      )}

      {success && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {success}
        </div>
      )}

      {formRole && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <h2 className="text-base font-semibold text-slate-900">
            {formRole === "team_leader"
              ? t.users.addLeader
              : t.users.addMember}
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="user-name"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.users.fullNameLabel}
              </label>
              <input
                id="user-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t.users.fullNamePlaceholder}
                className="min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="user-phone"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.users.phoneLabel}
              </label>
              <input
                id="user-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t.users.phonePlaceholder}
                className="min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="user-email"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.users.emailLabel}
              </label>
              <input
                id="user-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.users.emailPlaceholder}
                className="min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="user-password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.users.passwordLabel}
              </label>
              <input
                id="user-password"
                type="password"
                required
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.users.passwordPlaceholder}
                className="min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
              <p className="mt-1 text-xs text-slate-500">
                {t.users.passwordHint}
              </p>
            </div>

            {isSuperAdmin && formRole === "team_leader" && (
              <>
                <div>
                  <label
                    htmlFor="user-district"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    {t.users.districtLabel}
                  </label>
                  <select
                    id="user-district"
                    required
                    value={districtId}
                    onChange={(e) => setDistrictId(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                  >
                    <option value="">{t.users.selectDistrict}</option>
                    {districts.map((d) => (
                      <option key={d.id} value={String(d.id)}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="user-team-code"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    {t.users.teamCodeLabel}
                  </label>
                  <input
                    id="user-team-code"
                    type="text"
                    required
                    value={teamCode}
                    onChange={(e) =>
                      setTeamCode(
                        e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
                      )
                    }
                    placeholder={t.users.teamCodePlaceholder}
                    className="min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base font-semibold uppercase text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    {t.users.teamCodeHint}
                  </p>
                </div>
              </>
            )}

            {isSuperAdmin && formRole === "team_member" && (
              <>
                <div>
                  <label
                    htmlFor="user-leader"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    {t.users.leaderLabel}
                  </label>
                  <select
                    id="user-leader"
                    required
                    value={leaderId}
                    onChange={(e) => setLeaderId(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                  >
                    <option value="">{t.users.selectLeader}</option>
                    {leaders.map((leader) => (
                      <option key={leader.id} value={leader.id}>
                        {leader.full_name} (
                        {leader.district?.code ?? ""}
                        {leader.team_code ? `-${leader.team_code}` : ""})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    {t.users.districtLabel}
                  </label>
                  <div className="flex min-h-12 items-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-700">
                    {selectedLeader?.district
                      ? `${selectedLeader.district.name} (${selectedLeader.district.code})`
                      : t.dashboard.notAssigned}
                  </div>
                </div>
              </>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="min-h-12 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? t.app.creating : t.app.create}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t.app.cancel}
            </button>
          </div>
        </form>
      )}

      {error && !formRole && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {users.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          {t.users.emptyState}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {users.map((member) => {
            const isActive = member.is_active !== false;
            const canToggle =
              member.id !== currentProfile.id &&
              member.role !== "super_admin" &&
              (isSuperAdmin ||
                (member.role === "team_member" &&
                  String(member.leader_id ?? "") ===
                    String(currentProfile.id)));

            return (
              <div
                key={member.id}
                className={`rounded-2xl border bg-white p-4 shadow-sm ${
                  isActive ? "border-slate-200" : "border-red-200 bg-red-50/20"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-base font-semibold text-slate-900">
                      {member.full_name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {member.district
                        ? `${member.district.name} (${member.district.code})`
                        : t.dashboard.notAssigned}
                      {member.team_code ? ` · ${member.team_code}` : ""}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {isActive ? t.users.statusActive : t.users.statusInactive}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        member.role === "super_admin"
                          ? "bg-purple-50 text-purple-700"
                          : member.role === "team_leader"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {t.roles[member.role]}
                    </span>
                  </div>
                </div>

                <div className="mt-3 space-y-1 text-xs text-slate-600">
                  {member.phone && (
                    <p className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      <span>{member.phone}</span>
                    </p>
                  )}
                  {member.email && (
                    <p className="flex items-center gap-1.5 truncate">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{member.email}</span>
                    </p>
                  )}
                  {member.leader && (
                    <p className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        {t.users.leaderLabel}: {member.leader.full_name}
                        {member.leader.team_code
                          ? ` (${member.leader.team_code})`
                          : ""}
                      </span>
                    </p>
                  )}
                </div>

                {canToggle && (
                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      disabled={togglingUserId === member.id}
                      onClick={() => handleToggleActive(member)}
                      className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition disabled:opacity-60 ${
                        isActive
                          ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      }`}
                    >
                      {isActive ? (
                        <UserX className="h-3.5 w-3.5" />
                      ) : (
                        <UserCheck className="h-3.5 w-3.5" />
                      )}
                      {togglingUserId === member.id
                        ? t.users.updatingStatus
                        : isActive
                          ? t.users.deactivateButton
                          : t.users.reactivateButton}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
