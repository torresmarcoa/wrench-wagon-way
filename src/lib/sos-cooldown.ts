// SOS cooldown helper — prevents accidental rapid-fire emergency requests.
const KEY = "libra:sos:lastSentAt";
export const SOS_COOLDOWN_MS = 30_000;

export function markSosSent() {
  try { localStorage.setItem(KEY, String(Date.now())); } catch {}
}

export function getSosRemainingMs(): number {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return 0;
    const elapsed = Date.now() - Number(raw);
    return Math.max(0, SOS_COOLDOWN_MS - elapsed);
  } catch { return 0; }
}
