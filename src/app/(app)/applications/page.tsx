import {
  AdminApplicationsList,
  type AdminApplicationListItem,
} from "@/components/applications/AdminApplicationsList";
import {
  ApplicationsList,
  type BeneficiaryListItem,
} from "@/components/applications/ApplicationsList";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type {
  Beneficiary,
  BeneficiaryStatus,
  District,
} from "@/types/database";

const PAGE_SIZE = 10;
const VALID_STATUSES: ReadonlySet<string> = new Set([
  "all",
  "draft",
  "submitted",
  "approved",
  "rejected",
  "returned",
]);

function parsePositiveInt(value: unknown): number | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    q?: string;
    district?: string;
    page?: string;
  }>;
}) {
  const { profile } = await getCurrentUserProfile();
  if (!profile) return null;

  const supabase = await createClient();

  if (profile.role === "super_admin") {
    const params = await searchParams;
    const rawStatus = String(params.status ?? "submitted").trim();
    const currentStatus = VALID_STATUSES.has(rawStatus)
      ? rawStatus
      : "submitted";

    const parsedDistrict = parsePositiveInt(params.district);
    const currentDistrict = parsedDistrict ? String(parsedDistrict) : "all";
    const currentQuery = String(params.q ?? "").trim();
    const page = parsePositiveInt(params.page) ?? 1;

    const from = (page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data: districtRows } = await supabase
      .from("districts")
      .select("id, name, code")
      .order("name", { ascending: true });

    const districts = (districtRows as District[]) ?? [];
    const districtMap = new Map<number, District>(
      districts.map((d) => [Number(d.id), d])
    );

    let query = supabase
      .from("beneficiaries")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false });

    if (currentStatus !== "all") {
      query = query.eq("status", currentStatus as BeneficiaryStatus);
    }
    if (parsedDistrict) {
      query = query.eq("district_id", parsedDistrict);
    }
    if (currentQuery) {
      const safeSearch = currentQuery.replace(/[,()%]/g, "").trim();
      if (safeSearch) {
        query = query.or(
          `full_name.ilike.%${safeSearch}%,phone.ilike.%${safeSearch}%`
        );
      }
    }

    const { data: rows, count } = await query.range(from, to);
    const beneficiaries = (rows as Beneficiary[]) ?? [];

    const photoPaths = Array.from(
      new Set(
        beneficiaries
          .map((b) => b.photo_path)
          .filter((p): p is string => Boolean(p))
      )
    );

    const signedUrlMap = new Map<string, string>();
    if (photoPaths.length > 0) {
      const { data: signedUrls } = await supabase.storage
        .from("beneficiary-photos")
        .createSignedUrls(photoPaths, 3600);

      for (const entry of signedUrls ?? []) {
        if (entry.path && entry.signedUrl) {
          signedUrlMap.set(entry.path, entry.signedUrl);
        }
      }
    }

    const profileIds = Array.from(
      new Set(
        beneficiaries
          .flatMap((b) => [b.created_by, b.team_leader_id])
          .filter((id): id is string => Boolean(id))
          .map((id) => String(id))
      )
    );

    const profileMap = new Map<
      string,
      { full_name: string; team_code: string | null }
    >();
    if (profileIds.length > 0) {
      const { data: relatedProfiles } = await supabase
        .from("profiles")
        .select("id, full_name, team_code")
        .in("id", profileIds);

      for (const p of relatedProfiles ?? []) {
        profileMap.set(String(p.id), {
          full_name: String(p.full_name ?? ""),
          team_code: p.team_code ? String(p.team_code) : null,
        });
      }
    }

    const adminItems: AdminApplicationListItem[] = beneficiaries.map((item) => {
      const dist =
        item.district_id != null
          ? districtMap.get(Number(item.district_id)) ?? null
          : null;
      const creator = item.created_by
        ? profileMap.get(String(item.created_by)) ?? null
        : null;
      const leader = item.team_leader_id
        ? profileMap.get(String(item.team_leader_id)) ?? null
        : null;

      return {
        ...item,
        signedPhotoUrl: item.photo_path
          ? signedUrlMap.get(item.photo_path) ?? null
          : null,
        districtName: dist?.name ?? null,
        districtCode: dist?.code ?? null,
        creatorName: creator?.full_name ?? null,
        teamCode: leader?.team_code ?? null,
        enteredByAdmin:
          Boolean(item.created_by) &&
          String(item.created_by) === String(profile.id),
      };
    });

    return (
      <AdminApplicationsList
        applications={adminItems}
        districts={districts}
        totalCount={count ?? 0}
        page={page}
        pageSize={PAGE_SIZE}
        currentStatus={currentStatus}
        currentDistrict={currentDistrict}
        currentQuery={currentQuery}
      />
    );
  }

  const isLeader = profile.role === "team_leader";

  const { data: rows } = await supabase
    .from("beneficiaries")
    .select("*")
    .order("created_at", { ascending: false });

  const beneficiaries = (rows as Beneficiary[]) ?? [];

  const photoPaths = Array.from(
    new Set(
      beneficiaries
        .map((b) => b.photo_path)
        .filter((p): p is string => Boolean(p))
    )
  );

  const signedUrlMap = new Map<string, string>();
  if (photoPaths.length > 0) {
    const { data: signedUrls } = await supabase.storage
      .from("beneficiary-photos")
      .createSignedUrls(photoPaths, 3600);

    for (const entry of signedUrls ?? []) {
      if (entry.path && entry.signedUrl) {
        signedUrlMap.set(entry.path, entry.signedUrl);
      }
    }
  }

  const creatorNameMap = new Map<string, string>();
  if (isLeader && beneficiaries.length > 0) {
    const creatorIds = Array.from(
      new Set(
        beneficiaries
          .map((b) => b.created_by)
          .filter((id): id is string => Boolean(id))
      )
    );

    if (creatorIds.length > 0) {
      const { data: creators } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", creatorIds);

      for (const creator of creators ?? []) {
        creatorNameMap.set(String(creator.id), String(creator.full_name));
      }
    }
  }

  const listItems: BeneficiaryListItem[] = beneficiaries.map((item) => ({
    ...item,
    signedPhotoUrl: item.photo_path
      ? signedUrlMap.get(item.photo_path) ?? null
      : null,
    creatorName: item.created_by
      ? creatorNameMap.get(String(item.created_by)) ?? null
      : null,
  }));

  return <ApplicationsList applications={listItems} isLeader={isLeader} />;
}
