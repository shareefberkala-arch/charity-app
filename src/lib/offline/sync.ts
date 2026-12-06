import { addApplicationRemarkAction } from "@/app/(app)/applications/[id]/actions";
import {
  deleteOfflineDraft,
  listOfflineDraftsForUser,
  saveOfflineDraft,
  type OfflineDraftRecord,
} from "@/lib/offline/db";
import { createClient } from "@/lib/supabase/client";

export interface SyncResultSummary {
  uploaded: number;
  failed: number;
}

let inFlightSync: Promise<SyncResultSummary> | null = null;

async function uploadSingleDraft(
  draft: OfflineDraftRecord,
  fallbackError: string
): Promise<boolean> {
  const supabase = createClient();

  let working: OfflineDraftRecord = {
    ...draft,
    syncStatus: "syncing",
    lastError: null,
    updatedAt: new Date().toISOString(),
  };
  await saveOfflineDraft(working);

  try {
    let beneficiaryId = working.uploadedBeneficiaryId
      ? String(working.uploadedBeneficiaryId)
      : null;

    if (!beneficiaryId) {
      const insertPayload: Record<string, unknown> = {
        ...working.payload,
        status: "draft",
        ...(working.isSuperAdmin
          ? { team_leader_id: working.teamLeaderId }
          : { created_by: String(working.userId) }),
      };

      const { data: inserted, error: insertError } = await supabase
        .from("beneficiaries")
        .insert(insertPayload)
        .select("id")
        .single();

      if (insertError || !inserted?.id) {
        await saveOfflineDraft({
          ...working,
          syncStatus: "failed",
          lastError: insertError?.message || fallbackError,
          updatedAt: new Date().toISOString(),
        });
        return false;
      }

      beneficiaryId = String(inserted.id);
      working = {
        ...working,
        uploadedBeneficiaryId: beneficiaryId,
        updatedAt: new Date().toISOString(),
      };
      // Persist remote ID immediately so photo-upload retries do not duplicate rows.
      await saveOfflineDraft(working, { notify: false });
    }

    if (
      working.isSuperAdmin &&
      working.entryReason?.trim() &&
      !working.entryReasonSaved
    ) {
      const remRes = await addApplicationRemarkAction({
        beneficiaryId,
        kind: "entry_reason",
        remark: working.entryReason.trim(),
      });
      if (!remRes.ok) {
        await saveOfflineDraft({
          ...working,
          syncStatus: "failed",
          lastError: remRes.error || fallbackError,
          updatedAt: new Date().toISOString(),
        });
        return false;
      }
      working = {
        ...working,
        entryReasonSaved: true,
        updatedAt: new Date().toISOString(),
      };
      await saveOfflineDraft(working, { notify: false });
    }

    if (working.photoBlob) {
      const storagePath = `${beneficiaryId}/photo.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("beneficiary-photos")
        .upload(storagePath, working.photoBlob, {
          contentType: "image/jpeg",
          upsert: true,
        });

      if (uploadError) {
        await saveOfflineDraft({
          ...working,
          syncStatus: "failed",
          lastError: uploadError.message || fallbackError,
          updatedAt: new Date().toISOString(),
        });
        return false;
      }

      const { error: pathUpdateError } = await supabase
        .from("beneficiaries")
        .update({ photo_path: storagePath })
        .eq("id", beneficiaryId);

      if (pathUpdateError) {
        await saveOfflineDraft({
          ...working,
          syncStatus: "failed",
          lastError: pathUpdateError.message || fallbackError,
          updatedAt: new Date().toISOString(),
        });
        return false;
      }
    }

    await deleteOfflineDraft(working.localId);
    return true;
  } catch (err) {
    await saveOfflineDraft({
      ...working,
      syncStatus: "failed",
      lastError: err instanceof Error ? err.message : fallbackError,
      updatedAt: new Date().toISOString(),
    });
    return false;
  }
}

export async function retrySingleOfflineDraft(
  draft: OfflineDraftRecord,
  fallbackError: string
): Promise<boolean> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return false;
  }
  return uploadSingleDraft(draft, fallbackError);
}

export function syncAllOfflineDraftsForUser(
  userId: string,
  fallbackError: string
): Promise<SyncResultSummary> {
  if (inFlightSync) {
    return inFlightSync;
  }

  inFlightSync = (async () => {
    if (
      !userId ||
      (typeof navigator !== "undefined" && !navigator.onLine)
    ) {
      return { uploaded: 0, failed: 0 };
    }

    const drafts = await listOfflineDraftsForUser(userId);
    let uploaded = 0;
    let failed = 0;

    for (const draft of drafts) {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        break;
      }
      const ok = await uploadSingleDraft(draft, fallbackError);
      if (ok) {
        uploaded++;
      } else {
        failed++;
      }
    }

    return { uploaded, failed };
  })().finally(() => {
    inFlightSync = null;
  });

  return inFlightSync;
}
