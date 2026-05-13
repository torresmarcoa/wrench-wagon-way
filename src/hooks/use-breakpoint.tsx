import * as React from "react";

const MOBILE_MAX = 767;
const TABLET_MAX = 1023;

export type Breakpoint = "mobile" | "tablet" | "desktop";

function compute(width: number): Breakpoint {
  if (width <= MOBILE_MAX) return "mobile";
  if (width <= TABLET_MAX) return "tablet";
  return "desktop";
}

export function useBreakpoint(): Breakpoint {
  const [bp, setBp] = React.useState<Breakpoint>(() =>
    typeof window === "undefined" ? "mobile" : compute(window.innerWidth)
  );

  React.useEffect(() => {
    const onResize = () => setBp(compute(window.innerWidth));
    onResize();
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, []);

  return bp;
}

export const useIsMobileBp = () => useBreakpoint() === "mobile";
export const useIsTabletBp = () => useBreakpoint() === "tablet";
export const useIsDesktopBp = () => useBreakpoint() === "desktop";
