export type SavedLocation = {
  id: string;
  primary: string;
  secondary: string;
  lat: number;
  lng: number;
  savedAt: number;
  favorite?: boolean;
};

const RECENTS_KEY = "libra:recent-locations";
const FAVS_KEY = "libra:favorite-locations";
const MAX_RECENTS = 5;

function read(key: string): SavedLocation[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const arr = JSON.parse(raw) as SavedLocation[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function write(key: string, list: SavedLocation[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

const sameSpot = (a: SavedLocation, b: { id?: string; lat: number; lng: number }) =>
  (b.id && a.id === b.id) || (Math.abs(a.lat - b.lat) < 1e-5 && Math.abs(a.lng - b.lng) < 1e-5);

export function getRecentLocations(): SavedLocation[] {
  return read(RECENTS_KEY);
}

export function getFavoriteLocations(): SavedLocation[] {
  return read(FAVS_KEY);
}

/** Saves to recents unless it's already a favorite (favorites take precedence). */
export function saveRecentLocation(loc: Omit<SavedLocation, "savedAt">) {
  const favs = getFavoriteLocations();
  if (favs.some((f) => sameSpot(f, loc))) return;
  const existing = getRecentLocations().filter((l) => !sameSpot(l, loc));
  const next: SavedLocation[] = [{ ...loc, savedAt: Date.now() }, ...existing].slice(0, MAX_RECENTS);
  write(RECENTS_KEY, next);
}

export function isFavoriteLocation(loc: { id?: string; lat: number; lng: number }): boolean {
  return getFavoriteLocations().some((f) => sameSpot(f, loc));
}

export function toggleFavoriteLocation(loc: Omit<SavedLocation, "savedAt" | "favorite">): boolean {
  const favs = getFavoriteLocations();
  const exists = favs.some((f) => sameSpot(f, loc));
  if (exists) {
    write(FAVS_KEY, favs.filter((f) => !sameSpot(f, loc)));
    return false;
  }
  const next: SavedLocation[] = [{ ...loc, savedAt: Date.now(), favorite: true }, ...favs];
  write(FAVS_KEY, next);
  // Remove from recents to avoid duplicate chips.
  write(RECENTS_KEY, getRecentLocations().filter((l) => !sameSpot(l, loc)));
  return true;
}
