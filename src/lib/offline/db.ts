import type {
  AidType,
  District,
  Division,
  TeamLeaderOption,
  Unit,
} from "@/types/database";

const OFFLINE_DB_NAME = "maljae_offline_db";
const OFFLINE_DB_VERSION = 1;
const DRAFTS_STORE = "drafts";
const LOOKUPS_STORE = "lookups";

export const OFFLINE_DRAFTS_CHANGED_EVENT = "maljae-offline-drafts-changed";

export interface OfflineDraftPayload {
  full_name: string;
  guardian_name: string | null;
  gender: string | null;
  date_of_birth: string | null;
  phone: string | null;
  address: string | null;
  place: string | null;
  division_id: number | null;
  unit_id: number | null;
  aid_type: string | null;
  notes: string | null;
}

export interface OfflineDraftRecord {
  localId: string;
  userId: string;
  isSuperAdmin: boolean;
  entryReason?: string | null;
  entryReasonSaved?: boolean;
  teamLeaderId?: string | null;
  payload: OfflineDraftPayload;
  divisionName?: string | null;
  unitName?: string | null;
  photoBlob?: Blob | null;
  uploadedBeneficiaryId?: string | null;
  syncStatus: "pending" | "syncing" | "failed";
  lastError?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CachedLookupBundle {
  userId: string;
  divisions: Division[];
  units: Unit[];
  aidTypes: AidType[];
  teamLeaders: TeamLeaderOption[];
  userDistrict: District | null;
  cachedAt: string;
}

function notifyDraftsChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OFFLINE_DRAFTS_CHANGED_EVENT));
  }
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is not available."));
      return;
    }

    const request = window.indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DRAFTS_STORE)) {
        const store = db.createObjectStore(DRAFTS_STORE, {
          keyPath: "localId",
        });
        store.createIndex("userId", "userId", { unique: false });
      }
      if (!db.objectStoreNames.contains(LOOKUPS_STORE)) {
        db.createObjectStore(LOOKUPS_STORE, { keyPath: "userId" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Failed to open IndexedDB."));
  });
}

function runTx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openOfflineDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = executor(store);

        let result: T;
        req.onsuccess = () => {
          result = req.result;
        };
        tx.oncomplete = () => {
          db.close();
          resolve(result);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error("IndexedDB transaction failed."));
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error ?? new Error("IndexedDB transaction aborted."));
        };
      })
  );
}

export async function saveOfflineDraft(
  draft: OfflineDraftRecord,
  options: { notify?: boolean } = { notify: true }
): Promise<void> {
  await runTx(DRAFTS_STORE, "readwrite", (store) => store.put(draft));
  if (options.notify !== false) {
    notifyDraftsChanged();
  }
}

export async function getOfflineDraft(
  localId: string
): Promise<OfflineDraftRecord | null> {
  try {
    const record = await runTx<OfflineDraftRecord | undefined>(
      DRAFTS_STORE,
      "readonly",
      (store) => store.get(String(localId))
    );
    return record ?? null;
  } catch {
    return null;
  }
}

export async function listOfflineDraftsForUser(
  userId: string
): Promise<OfflineDraftRecord[]> {
  if (!userId) return [];
  try {
    const db = await openOfflineDb();
    return await new Promise<OfflineDraftRecord[]>((resolve, reject) => {
      const tx = db.transaction(DRAFTS_STORE, "readonly");
      const store = tx.objectStore(DRAFTS_STORE);
      const index = store.index("userId");
      const req = index.getAll(String(userId));

      req.onsuccess = () => {
        const rows = (req.result as OfflineDraftRecord[] | undefined) ?? [];
        rows.sort((a, b) =>
          String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? ""))
        );
        resolve(rows);
      };
      req.onerror = () =>
        reject(req.error ?? new Error("Failed to read offline drafts."));
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    });
  } catch {
    return [];
  }
}

export async function deleteOfflineDraft(
  localId: string,
  options: { notify?: boolean } = { notify: true }
): Promise<void> {
  await runTx(DRAFTS_STORE, "readwrite", (store) =>
    store.delete(String(localId))
  );
  if (options.notify !== false) {
    notifyDraftsChanged();
  }
}

export async function saveCachedLookups(
  bundle: CachedLookupBundle
): Promise<void> {
  try {
    await runTx(LOOKUPS_STORE, "readwrite", (store) => store.put(bundle));
  } catch {
    // Ignore storage quota or private-mode errors cleanly.
  }
}

export async function loadCachedLookups(
  userId: string
): Promise<CachedLookupBundle | null> {
  if (!userId) return null;
  try {
    const bundle = await runTx<CachedLookupBundle | undefined>(
      LOOKUPS_STORE,
      "readonly",
      (store) => store.get(String(userId))
    );
    return bundle ?? null;
  } catch {
    return null;
  }
}

export async function clearAllOfflineData(): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return;

  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction([DRAFTS_STORE, LOOKUPS_STORE], "readwrite");
      tx.objectStore(DRAFTS_STORE).clear();
      tx.objectStore(LOOKUPS_STORE).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Continue to deleteDatabase even if opening/clearing failed.
  }

  await new Promise<void>((resolve) => {
    try {
      const delReq = window.indexedDB.deleteDatabase(OFFLINE_DB_NAME);
      delReq.onsuccess = () => resolve();
      delReq.onerror = () => resolve();
      delReq.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });

  notifyDraftsChanged();
}
