"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronLeft, ChevronRight, ScrollText } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { formatDateTime, formatNumber } from "@/lib/i18n";
import type { AuditLogRow } from "@/types/database";

export interface AuditActorOption {
  id: string;
  full_name: string;
}

export interface AuditLogFilters {
  table: string;
  action: string;
  actor: string;
  from: string;
  to: string;
  page: number;
}

interface AuditLogsViewerProps {
  logs: AuditLogRow[];
  actorNames: Record<string, string>;
  actorOptions: AuditActorOption[];
  totalCount: number;
  pageSize: number;
  filters: AuditLogFilters;
}

const TABLE_OPTIONS = [
  "beneficiaries",
  "profiles",
  "districts",
  "aid_records",
  "divisions",
  "units",
  "aid_types",
  "application_remarks",
] as const;

const ACTION_OPTIONS = ["INSERT", "UPDATE", "DELETE"] as const;

const LONG_VALUE_THRESHOLD = 80;

function formatValue(val: unknown): string {
  if (val === null || val === undefined) return "null";
  if (typeof val === "object") {
    try {
      return JSON.stringify(val);
    } catch {
      return String(val);
    }
  }
  return String(val);
}

function CollapsibleValue({ value }: { value: unknown }) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const text = formatValue(value);
  const isLong = text.length > LONG_VALUE_THRESHOLD || text.includes("\n");

  if (!isLong) {
    return <span className="break-all font-mono text-xs">{text}</span>;
  }

  return (
    <span className="inline-flex flex-wrap items-baseline gap-1.5">
      <span className="break-all font-mono text-xs">
        {expanded ? text : `${text.slice(0, LONG_VALUE_THRESHOLD)}...`}
      </span>
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="text-[11px] font-semibold text-emerald-700 hover:underline"
      >
        {expanded ? t.auditLogs.showLess : t.auditLogs.showMore}
      </button>
    </span>
  );
}

function AuditDiffView({ log }: { log: AuditLogRow }) {
  const { t } = useI18n();
  const [showUnchanged, setShowUnchanged] = useState(false);
  const action = String(log.action ?? "").toUpperCase();
  const oldData = log.old_data ?? {};
  const newData = log.new_data ?? {};

  if (action === "INSERT") {
    const keys = Object.keys(newData);
    if (keys.length === 0) {
      return (
        <span className="text-xs text-slate-400">
          {t.auditLogs.noChangesRecorded}
        </span>
      );
    }
    return (
      <div className="space-y-1">
        {keys.map((key) => (
          <div key={key} className="text-xs">
            <span className="font-semibold text-slate-700">{key}: </span>
            <span className="text-emerald-800">
              <CollapsibleValue value={newData[key]} />
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (action === "DELETE") {
    const keys = Object.keys(oldData);
    if (keys.length === 0) {
      return (
        <span className="text-xs text-slate-400">
          {t.auditLogs.noChangesRecorded}
        </span>
      );
    }
    return (
      <div className="space-y-1">
        {keys.map((key) => (
          <div key={key} className="text-xs">
            <span className="font-semibold text-slate-700">{key}: </span>
            <span className="text-red-700">
              <CollapsibleValue value={oldData[key]} />
            </span>
          </div>
        ))}
      </div>
    );
  }

  const allKeys = Array.from(
    new Set([...Object.keys(oldData), ...Object.keys(newData)])
  );
  const changedKeys = allKeys.filter(
    (key) => formatValue(oldData[key]) !== formatValue(newData[key])
  );
  const unchangedKeys = allKeys.filter(
    (key) => formatValue(oldData[key]) === formatValue(newData[key])
  );

  return (
    <div className="space-y-1.5">
      {changedKeys.length === 0 ? (
        <span className="text-xs text-slate-400">
          {t.auditLogs.noChangesRecorded}
        </span>
      ) : (
        changedKeys.map((key) => (
          <div
            key={key}
            className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
          >
            <span className="font-semibold text-slate-800">{key}: </span>
            <span className="text-red-700 line-through">
              <CollapsibleValue value={oldData[key]} />
            </span>
            <span className="mx-1.5 text-slate-400">→</span>
            <span className="text-emerald-800">
              <CollapsibleValue value={newData[key]} />
            </span>
          </div>
        ))
      )}

      {unchangedKeys.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowUnchanged((prev) => !prev)}
            className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 hover:underline"
          >
            {showUnchanged
              ? t.auditLogs.hideUnchanged
              : `${t.auditLogs.showUnchanged} (${unchangedKeys.length})`}
          </button>

          {showUnchanged && (
            <div className="mt-1.5 space-y-1 border-l-2 border-slate-200 pl-2.5">
              {unchangedKeys.map((key) => (
                <div key={key} className="text-xs text-slate-600">
                  <span className="font-medium text-slate-700">{key}: </span>
                  <CollapsibleValue value={newData[key]} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function buildAuditQuery(filters: AuditLogFilters): string {
  const params = new URLSearchParams();
  if (filters.table && filters.table !== "all") {
    params.set("table", filters.table);
  }
  if (filters.action && filters.action !== "all") {
    params.set("action", filters.action);
  }
  if (filters.actor && filters.actor !== "all") {
    params.set("actor", filters.actor);
  }
  if (filters.from) {
    params.set("from", filters.from);
  }
  if (filters.to) {
    params.set("to", filters.to);
  }
  if (filters.page > 1) {
    params.set("page", String(filters.page));
  }
  return params.toString();
}

export function AuditLogsViewer({
  logs,
  actorNames,
  actorOptions,
  totalCount,
  pageSize,
  filters,
}: AuditLogsViewerProps) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const [fromDate, setFromDate] = useState(filters.from);
  const [toDate, setToDate] = useState(filters.to);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  function navigate(overrides: Partial<AuditLogFilters>) {
    const next: AuditLogFilters = {
      ...filters,
      from: fromDate,
      to: toDate,
      page: 1,
      ...overrides,
    };
    const qs = buildAuditQuery(next);
    router.push(qs ? `/audit-logs?${qs}` : "/audit-logs");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    navigate({ page: 1 });
  }

  function handleReset() {
    setFromDate("");
    setToDate("");
    router.push("/audit-logs");
  }

  const hasActiveFilters =
    filters.table !== "all" ||
    filters.action !== "all" ||
    filters.actor !== "all" ||
    Boolean(filters.from) ||
    Boolean(filters.to);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <ScrollText className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t.auditLogs.title}
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            {t.auditLogs.subtitle}
          </p>
        </div>
      </div>

      {/* Filters */}
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            aria-label={t.auditLogs.tableLabel}
            value={filters.table}
            onChange={(e) => navigate({ table: e.target.value, page: 1 })}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          >
            <option value="all">{t.auditLogs.allTables}</option>
            {TABLE_OPTIONS.map((tbl) => (
              <option key={tbl} value={tbl}>
                {t.auditLogs.tables[tbl]}
              </option>
            ))}
          </select>

          <select
            aria-label={t.auditLogs.actionLabel}
            value={filters.action}
            onChange={(e) => navigate({ action: e.target.value, page: 1 })}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          >
            <option value="all">{t.auditLogs.allActions}</option>
            {ACTION_OPTIONS.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>

          <select
            aria-label={t.auditLogs.actorLabel}
            value={filters.actor}
            onChange={(e) => navigate({ actor: e.target.value, page: 1 })}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          >
            <option value="all">{t.auditLogs.allActors}</option>
            {actorOptions.map((actor) => (
              <option key={actor.id} value={actor.id}>
                {actor.full_name}
              </option>
            ))}
          </select>

          <div>
            <label
              htmlFor="audit-from"
              className="mb-1 block text-[11px] font-medium text-slate-500"
            >
              {t.auditLogs.fromDateLabel}
            </label>
            <input
              id="audit-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="audit-to"
              className="mb-1 block text-[11px] font-medium text-slate-500"
            >
              {t.auditLogs.toDateLabel}
            </label>
            <input
              id="audit-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          <button
            type="submit"
            className="min-h-11 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            {t.filters.applyFilters}
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t.filters.resetFilters}
            </button>
          )}
        </div>
      </form>

      {logs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          {t.auditLogs.emptyState}
        </div>
      ) : (
        <div className="space-y-3">
          {logs.map((log) => {
            const actionUpper = String(log.action ?? "").toUpperCase();
            const actorLabel = log.actor
              ? actorNames[String(log.actor)] || String(log.actor)
              : t.auditLogs.systemActor;

            return (
              <div
                key={log.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        actionUpper === "INSERT"
                          ? "bg-emerald-50 text-emerald-700"
                          : actionUpper === "DELETE"
                            ? "bg-red-50 text-red-700"
                            : "bg-blue-50 text-blue-700"
                      }`}
                    >
                      {actionUpper}
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800">
                      {t.auditLogs.tables[
                        log.table_name as keyof typeof t.auditLogs.tables
                      ] ?? log.table_name}
                    </span>
                    {log.record_id && (
                      <span className="font-mono text-xs text-slate-500">
                        #{log.record_id}
                      </span>
                    )}
                  </div>

                  <div className="text-right text-xs text-slate-500">
                    <span className="font-medium text-slate-700">
                      {actorLabel}
                    </span>
                    {" · "}
                    <span>{formatDateTime(log.at, locale)}</span>
                  </div>
                </div>

                <div className="mt-3">
                  <AuditDiffView log={log} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {totalCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-sm text-slate-600">
            {t.adminReview.showingPage}{" "}
            <span className="font-semibold text-slate-900">
              {formatNumber(filters.page, locale)}
            </span>{" "}
            {t.adminReview.ofPages}{" "}
            <span className="font-semibold text-slate-900">
              {formatNumber(totalPages, locale)}
            </span>{" "}
            ({formatNumber(totalCount, locale)} {t.adminReview.totalRecords})
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={filters.page <= 1}
              onClick={() => navigate({ page: filters.page - 1 })}
              className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ChevronLeft className="h-4 w-4" />
              {t.adminReview.previousPage}
            </button>
            <button
              type="button"
              disabled={filters.page >= totalPages}
              onClick={() => navigate({ page: filters.page + 1 })}
              className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t.adminReview.nextPage}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
