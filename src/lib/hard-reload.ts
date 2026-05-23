/**
 * Force a fully clean reload: unregister all service workers, clear Cache Storage,
 * drop our version flag, then reload the page bypassing the HTTP cache when possible.
 */
export async function hardReload(): Promise<void> {
  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
    }
  } catch {
    /* ignore */
  }
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
    }
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem("libra:app-version");
    localStorage.removeItem("libra:update-dismissed");
  } catch {
    /* ignore */
  }
  // Append a cache-busting param so the HTML itself is re-fetched fresh.
  const url = new URL(window.location.href);
  url.searchParams.set("_r", Date.now().toString(36));
  window.location.replace(url.toString());
}
