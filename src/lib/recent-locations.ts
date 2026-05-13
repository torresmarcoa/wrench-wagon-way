export type RecentLocation = {
  id: string;
  primary: string;
  secondary: string;
  lat: number;
  lng: number;
  savedAt: number;
};

const KEY = "libra:recent-locations";
const MAX = 5;

export function getRecentLocations(): RecentLocation[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as RecentLocation[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveRecentLocation(loc: Omit<RecentLocation, "savedAt">) {
  try {
    const existing = getRecentLocations().filter(
      (l) => l.id !== loc.id && !(Math.abs(l.lat - loc.lat) < 1e-5 && Math.abs(l.lng - loc.lng) < 1e-5)
    );
    const next: RecentLocation[] = [{ ...loc, savedAt: Date.now() }, ...existing].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}
