export type MapMarker = {
  id: string;
  lng: number;
  lat: number;
  color?: string;
  label?: string;
};

export type PermissionStateValue = "prompt" | "granted" | "denied" | "unknown";
export type LoadState = "loading" | "ready" | "failed";
export type GeoErrorKind =
  | "insecure"
  | "unsupported"
  | "denied"
  | "timeout"
  | "unavailable"
  | "unknown";

export type LocationFix = {
  lng: number;
  lat: number;
  accuracy?: number;
  timestamp: number;
};

export type GeoErrorInfo = {
  kind: GeoErrorKind;
  title: string;
  detail: string;
};

export interface LiveMapProps {
  className?: string;
  center?: [number, number];
  zoom?: number;
  markers?: MapMarker[];
  followUser?: boolean;
  autoCenterOnUser?: boolean;
  onUserLocation?: (coords: { lng: number; lat: number; accuracy?: number }) => void;
  onAddressResolved?: (address: string) => void;
  onPermissionChange?: (state: PermissionStateValue) => void;
  onManualLocationSelect?: (coords: { lng: number; lat: number }) => void;
  routeCoords?: [number, number][];
  showRecenter?: boolean;
}
