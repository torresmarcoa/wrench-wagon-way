import { memo, useEffect, useRef, useState } from "react";
import { Search, MapPin, X, Loader2, Clock, Star } from "lucide-react";
import { MAPBOX_TOKEN } from "@/lib/mapbox";
import {
  getRecentLocations,
  getFavoriteLocations,
  toggleFavoriteLocation,
  isFavoriteLocation,
  type SavedLocation,
} from "@/lib/recent-locations";
import { cn } from "@/lib/utils";

export type SearchResult = {
  id: string;
  primary: string;
  secondary: string;
  lng: number;
  lat: number;
};

interface MapSearchProps {
  proximity?: { lng: number; lat: number } | null;
  onSelect?: (r: SearchResult) => void;
  onProfileClick?: () => void;
  ProfileIcon?: React.ComponentType<{ className?: string }>;
  placeholder?: string;
  /** Seed the input with an initial value (e.g. reverse-geocoded address). */
  initialValue?: string;
}

function MapSearchImpl({
  proximity,
  onSelect,
  onProfileClick,
  ProfileIcon,
  placeholder = "Buscar ubicación del servicio",
  initialValue,
}: MapSearchProps) {
  const [query, setQuery] = useState(initialValue ?? "");
  const seededRef = useRef(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [favs, setFavs] = useState<SavedLocation[]>([]);
  const [recents, setRecents] = useState<SavedLocation[]>([]);
  useEffect(() => {
    setFavs(getFavoriteLocations());
    setRecents(getRecentLocations());
  }, [open]);

  // Seed the input when initialValue arrives async (e.g. after reverse geocode).
  useEffect(() => {
    if (initialValue && !seededRef.current && !query) {
      setQuery(initialValue);
      seededRef.current = true;
    }
  }, [initialValue, query]);

  // close on outside tap
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current) return;
      if (!wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  // debounced geocode
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setLoading(false);
      abortRef.current?.abort();
      return;
    }
    setLoading(true);
    const t = window.setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const params = new URLSearchParams({
          access_token: MAPBOX_TOKEN,
          autocomplete: "true",
          language: "es",
          limit: "6",
          country: "mx",
        });
        if (proximity) params.set("proximity", `${proximity.lng},${proximity.lat}`);
        const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json?${params}`;
        const res = await fetch(url, { signal: ctrl.signal });
        const json = await res.json();
        const feats: SearchResult[] = (json.features ?? []).map((f: any) => ({
          id: f.id,
          primary: f.text || f.place_name,
          secondary: (f.place_name || "").replace(new RegExp(`^${f.text}, ?`), ""),
          lng: f.center[0],
          lat: f.center[1],
        }));
        setResults(feats);
      } catch (e: any) {
        if (e?.name !== "AbortError") {
          console.warn("[MapSearch] geocode error", e);
          setResults([]);
        }
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query, proximity?.lng, proximity?.lat]);

  function handleSelect(r: SearchResult) {
    setQuery(r.primary);
    setOpen(false);
    onSelect?.(r);
  }

  return (
    <div ref={wrapRef} className="relative">
      <div className="flex items-center gap-2">
        <div
          className={cn(
            "flex-1 h-11 flex items-center gap-2.5 px-3.5 rounded-full bg-card/85 backdrop-blur-2xl border border-white/30 shadow-[0_4px_14px_rgba(0,0,0,0.08)] transition-all duration-200",
            open && "ring-1 ring-primary/25 bg-card/95"
          )}
        >
          <Search className="h-4 w-4 text-muted-foreground/80 shrink-0" strokeWidth={2.2} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setOpen(true)}
            placeholder={placeholder}
            aria-label="Buscar ubicación"
            className="flex-1 bg-transparent outline-none text-[14px] font-normal text-foreground placeholder:text-muted-foreground/70 placeholder:font-normal"
            autoComplete="off"
            inputMode="search"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setResults([]);
              }}
              aria-label="Limpiar"
              className="h-6 w-6 grid place-items-center rounded-full hover:bg-muted/60"
            >
              <X className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          )}
        </div>
        {ProfileIcon && (
          <button
            onClick={onProfileClick}
            aria-label="Perfil"
            className="h-11 w-11 rounded-full bg-card/85 backdrop-blur-2xl border border-white/30 shadow-[0_4px_14px_rgba(0,0,0,0.08)] grid place-items-center active:scale-95 transition-smooth"
          >
            <ProfileIcon className="h-4 w-4 text-foreground/80" />
          </button>
        )}
      </div>

      {(favs.length > 0 || recents.length > 0) && (
        <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none">
          {[...favs, ...recents].map((r) => {
            const fav = r.favorite || isFavoriteLocation(r);
            return (
              <div
                key={`${fav ? "f" : "r"}-${r.id}`}
                className="shrink-0 inline-flex items-stretch h-8 rounded-full bg-card/70 border border-border/50 overflow-hidden max-w-[220px]"
              >
                <button
                  type="button"
                  onClick={() => handleSelect({ id: r.id, primary: r.primary, secondary: r.secondary, lat: r.lat, lng: r.lng })}
                  className="inline-flex items-center gap-1.5 px-3 text-xs font-medium text-foreground hover:bg-muted/60 active:scale-95 transition-smooth min-w-0"
                  title={r.secondary ? `${r.primary}, ${r.secondary}` : r.primary}
                >
                  {fav ? (
                    <Star className="h-3 w-3 text-amber-500 fill-amber-500 shrink-0" />
                  ) : (
                    <Clock className="h-3 w-3 text-muted-foreground shrink-0" />
                  )}
                  <span className="truncate">{r.primary}</span>
                </button>
                <button
                  type="button"
                  aria-label={fav ? "Quitar de favoritos" : "Guardar como favorito"}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavoriteLocation({ id: r.id, primary: r.primary, secondary: r.secondary, lat: r.lat, lng: r.lng });
                    setFavs(getFavoriteLocations());
                    setRecents(getRecentLocations());
                  }}
                  className="px-2 grid place-items-center hover:bg-muted/60 border-l border-border/40"
                >
                  <Star className={cn("h-3 w-3", fav ? "text-amber-500 fill-amber-500" : "text-muted-foreground")} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {open && (query.trim() || loading) && (
        <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-card/95 backdrop-blur-xl border border-white/40 shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200 max-h-[60vh] overflow-y-auto">
          {loading && results.length === 0 && (
            <div className="flex items-center gap-2 px-4 py-3 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Buscando ubicaciones…
            </div>
          )}
          {!loading && results.length === 0 && query.trim() && (
            <div className="px-4 py-3 text-sm text-muted-foreground">
              No encontramos ubicaciones
            </div>
          )}
          {results.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => handleSelect(r)}
              className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-muted/60 active:bg-muted transition-colors"
            >
              <div className="h-9 w-9 rounded-full bg-primary/10 grid place-items-center shrink-0 mt-0.5">
                <MapPin className="h-4 w-4 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground truncate">
                  {r.primary}
                </p>
                {r.secondary && (
                  <p className="text-xs text-muted-foreground truncate">
                    {r.secondary}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export const MapSearch = memo(MapSearchImpl);
