import * as React from "react";

const MOBILE_MAX = 767;
const TABLET_MAX = 1023;

export type Breakpoint = "mobile" | "tablet" | "desktop";
export type Orientation = "portrait" | "landscape";

export interface LayoutInfo {
  breakpoint: Breakpoint;
  orientation: Orientation;
  width: number;
  height: number;
  /** Tablet in landscape behaves like a desktop side-by-side; portrait keeps a bottom panel. */
  prefersSidePanel: boolean;
}

function compute(): LayoutInfo {
  if (typeof window === "undefined") {
    return { breakpoint: "mobile", orientation: "portrait", width: 0, height: 0, prefersSidePanel: false };
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  const orientation: Orientation = width >= height ? "landscape" : "portrait";
  const breakpoint: Breakpoint =
    width <= MOBILE_MAX ? "mobile" : width <= TABLET_MAX ? "tablet" : "desktop";
  const prefersSidePanel =
    breakpoint === "desktop" || (breakpoint === "tablet" && orientation === "landscape");
  return { breakpoint, orientation, width, height, prefersSidePanel };
}

export function useLayout(): LayoutInfo {
  const [info, setInfo] = React.useState<LayoutInfo>(compute);

  React.useEffect(() => {
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setInfo(compute()));
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    const mql = window.matchMedia("(orientation: landscape)");
    mql.addEventListener?.("change", update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      mql.removeEventListener?.("change", update);
    };
  }, []);

  return info;
}

export function useBreakpoint(): Breakpoint {
  return useLayout().breakpoint;
}

export const useIsMobileBp = () => useBreakpoint() === "mobile";
export const useIsTabletBp = () => useBreakpoint() === "tablet";
export const useIsDesktopBp = () => useBreakpoint() === "desktop";
