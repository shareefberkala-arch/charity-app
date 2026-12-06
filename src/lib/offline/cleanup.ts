import { clearAllOfflineData } from "@/lib/offline/db";

export async function clearOfflineStorageAndCaches(): Promise<void> {
  await clearAllOfflineData();

  if (typeof window === "undefined") return;

  try {
    if ("caches" in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    }
  } catch {
    // Ignore cache deletion errors.
  }

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      reg?.active?.postMessage({ type: "CLEAR_CACHES" });
      navigator.serviceWorker.controller?.postMessage({
        type: "CLEAR_CACHES",
      });
    }
  } catch {
    // Ignore SW messaging errors.
  }
}
