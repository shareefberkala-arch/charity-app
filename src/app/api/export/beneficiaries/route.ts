import ExcelJS from "exceljs";
import { NextResponse, type NextRequest } from "next/server";
import {
  applyBeneficiaryFilters,
  parseBeneficiaryFilters,
} from "@/lib/applications/filters";
import {
  loadDivisions,
  loadEnteredByScopeIds,
  loadUnits,
} from "@/lib/applications/lookups";
import {
  getCardEffectiveState,
  type CardEffectiveState,
} from "@/lib/cards/lifecycle";
import { isMfaMandatoryForRole } from "@/lib/config/security";
import { createClient } from "@/lib/supabase/server";
import type {
  Beneficiary,
  District,
  Division,
  Unit,
  UserRole,
} from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_EXPORT_ROWS = 5000;

function sanitizeSpreadsheetCell(value: unknown): string {
  const str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function formatDateCell(iso: string | null | undefined): string {
  if (!iso) return "";
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return String(iso);
  return new Date(parsed).toISOString().split("T")[0];
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [{ data: profile }, { data: aalData }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, role, is_active")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);

  if (!profile || profile.is_active === false) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const role = profile.role as UserRole;
  if (role !== "super_admin" && role !== "team_leader") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (isMfaMandatoryForRole(role) && aalData?.currentLevel !== "aal2") {
    return NextResponse.json(
      { error: "Two-step verification required" },
      { status: 403 }
    );
  }

  const rawParams: Record<string, string | undefined> = {};
  request.nextUrl.searchParams.forEach((value, key) => {
    rawParams[key] = value;
  });

  const filters = parseBeneficiaryFilters(rawParams, {
    defaultStatus: "all",
  });

  const scopeIds = await loadEnteredByScopeIds(
    supabase,
    String(profile.id),
    role
  );

  const baseQuery = supabase.from("beneficiaries").select("*");
  const filteredQuery = applyBeneficiaryFilters(
    baseQuery,
    filters,
    role,
    scopeIds
  ).limit(MAX_EXPORT_ROWS);

  const [rowsRes, districtsRes, divisionsList, unitsList] = await Promise.all([
    filteredQuery,
    supabase.from("districts").select("id, name, code"),
    loadDivisions(supabase),
    loadUnits(supabase),
  ]);

  if (rowsRes.error) {
    return NextResponse.json({ error: rowsRes.error.message }, { status: 500 });
  }

  const beneficiaries = (rowsRes.data as Beneficiary[]) ?? [];
  const districtMap = new Map<number, District>(
    ((districtsRes.data as District[]) ?? []).map((d) => [Number(d.id), d])
  );
  const divisionMap = new Map<number, Division>(
    divisionsList.map((d) => [Number(d.id), d])
  );
  const unitMap = new Map<number, Unit>(
    unitsList.map((u) => [Number(u.id), u])
  );

  const leaderIds = Array.from(
    new Set(
      beneficiaries
        .map((b) => b.team_leader_id)
        .filter((id): id is string => Boolean(id))
        .map((id) => String(id))
    )
  );

  const leaderMap = new Map<
    string,
    { full_name: string; team_code: string | null }
  >();
  if (leaderIds.length > 0) {
    const { data: leaders } = await supabase
      .from("profiles")
      .select("id, full_name, team_code")
      .in("id", leaderIds);

    for (const leader of leaders ?? []) {
      leaderMap.set(String(leader.id), {
        full_name: String(leader.full_name ?? ""),
        team_code: leader.team_code ? String(leader.team_code) : null,
      });
    }
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Beneficiaries");

  sheet.columns = [
    { header: "ID Number", key: "id_number", width: 22 },
    { header: "Name", key: "full_name", width: 26 },
    { header: "Guardian", key: "guardian_name", width: 24 },
    { header: "Gender", key: "gender", width: 12 },
    { header: "Date of Birth", key: "date_of_birth", width: 15 },
    { header: "Phone", key: "phone", width: 16 },
    { header: "Place", key: "place", width: 20 },
    { header: "District", key: "district", width: 22 },
    { header: "Division", key: "division", width: 22 },
    { header: "Unit", key: "unit", width: 22 },
    { header: "Team", key: "team", width: 22 },
    { header: "Aid Type", key: "aid_type", width: 20 },
    { header: "Status", key: "status", width: 14 },
    { header: "Card Status", key: "card_status", width: 16 },
    { header: "Card Valid Until", key: "card_valid_until", width: 16 },
    { header: "Submitted Date", key: "submitted_date", width: 16 },
    { header: "Approved Date", key: "approved_date", width: 16 },
  ];

  const CARD_STATE_EXPORT_LABELS: Record<CardEffectiveState, string> = {
    active: "Active",
    expiring_soon: "Expiring soon",
    expired: "Expired",
    cancelled: "Cancelled",
  };

  sheet.getRow(1).font = { bold: true };

  for (const b of beneficiaries) {
    const dist =
      b.district_id != null
        ? districtMap.get(Number(b.district_id)) ?? null
        : null;
    const division =
      b.division_id != null
        ? divisionMap.get(Number(b.division_id)) ?? null
        : null;
    const unit =
      b.unit_id != null ? unitMap.get(Number(b.unit_id)) ?? null : null;
    const leader = b.team_leader_id
      ? leaderMap.get(String(b.team_leader_id)) ?? null
      : null;

    const districtLabel = dist ? `${dist.name} (${dist.code})` : "";
    const divisionLabel = division ? division.name : "";
    const unitLabel = unit ? unit.name : "";
    const teamLabel = leader
      ? leader.team_code
        ? `${leader.full_name} (${leader.team_code})`
        : leader.full_name
      : "";

    const submittedRaw =
      b.status === "draft" ? "" : b.submitted_at ?? b.created_at ?? "";
    const approvedRaw =
      b.status === "approved"
        ? b.approved_at ?? b.updated_at ?? b.created_at ?? ""
        : "";
    const cardStateLabel =
      b.status === "approved"
        ? CARD_STATE_EXPORT_LABELS[
            getCardEffectiveState(b.card_status, b.card_valid_until)
          ]
        : "";
    const cardValidUntilCell =
      b.status === "approved" ? formatDateCell(b.card_valid_until) : "";

    sheet.addRow({
      id_number: sanitizeSpreadsheetCell(b.id_number ?? ""),
      full_name: sanitizeSpreadsheetCell(b.full_name ?? ""),
      guardian_name: sanitizeSpreadsheetCell(b.guardian_name ?? ""),
      gender: sanitizeSpreadsheetCell(b.gender ?? ""),
      date_of_birth: sanitizeSpreadsheetCell(b.date_of_birth ?? ""),
      phone: sanitizeSpreadsheetCell(b.phone ?? ""),
      place: sanitizeSpreadsheetCell(b.place ?? ""),
      district: sanitizeSpreadsheetCell(districtLabel),
      division: sanitizeSpreadsheetCell(divisionLabel),
      unit: sanitizeSpreadsheetCell(unitLabel),
      team: sanitizeSpreadsheetCell(teamLabel),
      aid_type: sanitizeSpreadsheetCell(b.aid_type ?? ""),
      status: sanitizeSpreadsheetCell(b.status ?? ""),
      card_status: sanitizeSpreadsheetCell(cardStateLabel),
      card_valid_until: sanitizeSpreadsheetCell(cardValidUntilCell),
      submitted_date: sanitizeSpreadsheetCell(formatDateCell(submittedRaw)),
      approved_date: sanitizeSpreadsheetCell(formatDateCell(approvedRaw)),
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const today = new Date().toISOString().split("T")[0];

  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="beneficiaries-${today}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
