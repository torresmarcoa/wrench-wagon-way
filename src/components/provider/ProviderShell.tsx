import { ReactNode, useEffect } from "react";
import "./provider.css";

/**
 * ProviderShell — applies the scoped operational dark theme to a
 * provider-only route. Wrap each provider page in this so the
 * client/admin surfaces remain completely untouched.
 */
export function ProviderShell({
  children,
  fullscreen = false,
  className = "",
}: {
  children: ReactNode;
  fullscreen?: boolean;
  className?: string;
}) {
  // Make sure the browser chrome (status bar) matches the op theme on mobile.
  useEffect(() => {
    const meta =
      document.querySelector<HTMLMetaElement>('meta[name="theme-color"]') ??
      Object.assign(document.createElement("meta"), { name: "theme-color" });
    if (!meta.isConnected) document.head.appendChild(meta);
    const prev = meta.content;
    meta.content = "#f5f7fb";
    return () => {
      meta.content = prev || "";
    };
  }, []);

  return (
    <div
      className={`provider-shell ${
        fullscreen ? "fixed inset-0 overflow-hidden" : "min-h-screen"
      } ${className}`}
    >
      {children}
    </div>
  );
}
