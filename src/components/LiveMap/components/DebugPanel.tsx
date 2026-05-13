import type { GeoErrorInfo, LoadState, LocationFix, PermissionStateValue } from "../types";
import { isIOS, isIOSSafari, isSecureGeolocationContext } from "../utils";

interface DebugInfo {
  w: number;
  h: number;
  zIndex: string;
  resizes: number;
  lastResize: number;
  tilesLoaded: boolean;
}

interface Props {
  userCoords: LocationFix | null;
  permission: PermissionStateValue;
  locating: boolean;
  watchActive: boolean;
  lastGpsAt: number | null;
  geoError: GeoErrorInfo | null;
  loadState: LoadState;
  mapReady: boolean;
  debugInfo: DebugInfo;
  onResize: () => void;
  onRetryGps: () => void;
  onRetryMap: () => void;
  onHide: () => void;
}

export function DebugPanel({
  userCoords,
  permission,
  locating,
  watchActive,
  lastGpsAt,
  geoError,
  loadState,
  mapReady,
  debugInfo,
  onResize,
  onRetryGps,
  onRetryMap,
  onHide,
}: Props) {
  const debugLastGps = lastGpsAt ? `${Math.round((Date.now() - lastGpsAt) / 1000)}s` : "never";
  return (
    <div className="absolute left-3 top-[10.25rem] z-[60] pointer-events-auto rounded-md bg-card/95 text-card-foreground border border-border/70 text-[10px] leading-tight font-mono px-2 py-1.5 shadow-lg space-y-0.5 max-w-[72vw] backdrop-blur-xl">
      <div className="font-semibold text-primary">GPS debug</div>
      <div>lat: {userCoords ? userCoords.lat.toFixed(6) : "—"}</div>
      <div>lng: {userCoords ? userCoords.lng.toFixed(6) : "—"}</div>
      <div>accuracy: {userCoords?.accuracy != null ? `±${Math.round(userCoords.accuracy)}m` : "—"}</div>
      <div>fix ts: {userCoords?.timestamp ? new Date(userCoords.timestamp).toISOString().slice(11, 19) + "Z" : "—"}</div>
      <div>permission: {permission}</div>
      <div>gps loading: {locating ? "yes" : "no"}</div>
      <div>watch: {watchActive ? "active" : "inactive"}</div>
      <div>last gps: {debugLastGps}</div>
      <div>error: {geoError?.kind ?? "none"}</div>
      <div>secure (HTTPS): {isSecureGeolocationContext() ? "yes" : "no"}</div>
      <div>iOS: {isIOS() ? (isIOSSafari() ? "Safari" : "in-app") : "no"}</div>
      <div>supported: {typeof navigator !== "undefined" && "geolocation" in navigator ? "yes" : "no"}</div>
      <div>map: {loadState} / ready {mapReady ? "yes" : "no"}</div>
      <div>size: {debugInfo.w}×{debugInfo.h}px</div>
      <div>z-index: {debugInfo.zIndex}</div>
      <div>tiles: {debugInfo.tilesLoaded ? "loaded" : "pending"}</div>
      <div>
        resizes: {debugInfo.resizes}
        {debugInfo.lastResize ? ` (${Math.round((Date.now() - debugInfo.lastResize) / 1000)}s)` : ""}
      </div>
      {(debugInfo.w < 50 || debugInfo.h < 50) && (
        <div className="text-destructive font-semibold">container collapsed</div>
      )}
      <div className="flex gap-1 pt-1">
        <button onClick={onResize} className="px-1.5 py-0.5 rounded bg-muted hover:bg-muted/80">
          resize
        </button>
        <button onClick={onRetryGps} className="px-1.5 py-0.5 rounded bg-muted hover:bg-muted/80">
          gps
        </button>
        <button onClick={onRetryMap} className="px-1.5 py-0.5 rounded bg-muted hover:bg-muted/80">
          map
        </button>
        <button onClick={onHide} className="px-1.5 py-0.5 rounded bg-muted hover:bg-muted/80">
          hide
        </button>
      </div>
    </div>
  );
}
