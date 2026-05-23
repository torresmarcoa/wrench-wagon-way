import { useEffect, useRef, useState } from "react";

const CHECK_INTERVAL_MS = 60_000;
const VERSION_URL = "/version.json";

interface RemoteVersion {
  version: string;
  builtAt?: string;
}

export interface VersionCheckState {
  currentVersion: string;
  remoteVersion: string | null;
  updateAvailable: boolean;
  checkNow: () => Promise<void>;
}

export function useVersionCheck(): VersionCheckState {
  const currentVersion = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "dev";
  const [remoteVersion, setRemoteVersion] = useState<string | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const inFlight = useRef(false);

  const check = async () => {
    if (inFlight.current) return;
    if (currentVersion === "dev") return; // no checks in dev
    inFlight.current = true;
    try {
      const res = await fetch(`${VERSION_URL}?t=${Date.now()}`, {
        cache: "no-store",
        headers: { "cache-control": "no-cache" },
      });
      if (!res.ok) return;
      const data = (await res.json()) as RemoteVersion;
      if (data?.version && typeof data.version === "string") {
        setRemoteVersion(data.version);
        if (data.version !== currentVersion) setUpdateAvailable(true);
      }
    } catch {
      /* offline or 404 — ignore */
    } finally {
      inFlight.current = false;
    }
  };

  useEffect(() => {
    check();
    const id = window.setInterval(check, CHECK_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { currentVersion, remoteVersion, updateAvailable, checkNow: check };
}
