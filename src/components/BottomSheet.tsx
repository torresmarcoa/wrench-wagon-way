import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

/**
 * BottomSheet — native-feeling, physics-friendly, 3-snap draggable sheet.
 *
 * Design goals (Uber / Apple Maps / Life360 parity):
 *  • Pointer Events with `setPointerCapture` for buttery touch tracking.
 *  • Imperative transform updates via `requestAnimationFrame` — no React state
 *    is touched during drag, so we never trigger re-renders mid-gesture.
 *  • GPU-accelerated `translate3d` only (sheet height is constant; we never
 *    animate `height` to avoid layout thrashing and content reflow).
 *  • Velocity + position weighted snap selection with Apple's spring easing
 *    `cubic-bezier(0.32, 0.72, 0, 1)`.
 *  • Scroll/drag handoff: the inner content scrolls when the sheet is at the
 *    expanded snap and the user is scrolling within content; otherwise the
 *    gesture drags the sheet. Drag handle area always drags.
 *  • Stable mount: never unmounts on snap change, never re-mounts on resize.
 */

export type SheetSnap = "collapsed" | "medium" | "expanded";

export interface BottomSheetProps {
  /** Controlled snap. */
  snap: SheetSnap;
  onSnapChange: (s: SheetSnap) => void;
  /** Snap heights as a ratio of viewport height. */
  snapRatios?: { collapsed: number; medium: number; expanded: number };
  /**
   * Sheet container height as a ratio of viewport height.
   * Should be >= snapRatios.expanded. Sheet is then translated up/down so
   * the visible portion equals the active snap height.
   */
  maxRatio?: number;
  className?: string;
  children: ReactNode;
}

export interface BottomSheetHandle {
  setSnap: (s: SheetSnap) => void;
  /** Visible sheet height in px for the *current* snap (read on demand). */
  getCollapsedHeight: () => number;
}

const SPRING = "cubic-bezier(0.32, 0.72, 0, 1)";
const SPRING_DURATION_MS = 380;
// Velocity threshold (px/ms) above which a flick decides direction regardless
// of drag distance. Tuned to feel like iOS sheets.
const FLICK_VELOCITY = 0.55;
// Rubber-band coefficient when overdragging past the bounds.
const RUBBER = 0.55;

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

function rubberband(overshoot: number) {
  return Math.sign(overshoot) * Math.pow(Math.abs(overshoot), RUBBER) * 6;
}

export const BottomSheet = memo(
  forwardRef<BottomSheetHandle, BottomSheetProps>(function BottomSheet(
    {
      snap,
      onSnapChange,
      snapRatios = { collapsed: 0.32, medium: 0.6, expanded: 0.86 },
      maxRatio = 0.92,
      className,
      children,
    },
    ref
  ) {
    const sheetRef = useRef<HTMLDivElement | null>(null);
    const handleRef = useRef<HTMLDivElement | null>(null);
    const scrollRef = useRef<HTMLDivElement | null>(null);

    // Cache viewport-derived translateY positions. Recomputed on resize.
    const [vh, setVh] = useState(() =>
      typeof window === "undefined" ? 800 : window.innerHeight
    );
    useEffect(() => {
      let raf = 0;
      const onResize = () => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => setVh(window.innerHeight));
      };
      window.addEventListener("resize", onResize);
      window.addEventListener("orientationchange", onResize);
      return () => {
        window.removeEventListener("resize", onResize);
        window.removeEventListener("orientationchange", onResize);
        cancelAnimationFrame(raf);
      };
    }, []);

    const sizes = useMemo(() => {
      const sheetH = vh * maxRatio;
      const ty = {
        collapsed: sheetH - vh * snapRatios.collapsed,
        medium: sheetH - vh * snapRatios.medium,
        expanded: sheetH - vh * snapRatios.expanded,
      };
      return { sheetH, ty };
    }, [vh, maxRatio, snapRatios.collapsed, snapRatios.medium, snapRatios.expanded]);

    // Min/max translateY (smaller = more expanded).
    const minTY = sizes.ty.expanded;
    const maxTY = sizes.ty.collapsed;

    // Imperative drag refs — never trigger React re-renders.
    const draggingRef = useRef(false);
    const pointerIdRef = useRef<number | null>(null);
    const startYRef = useRef(0);
    const startTYRef = useRef(0);
    const currentTYRef = useRef(sizes.ty[snap]);
    const lastYRef = useRef(0);
    const lastTRef = useRef(0);
    const velocityRef = useRef(0); // px/ms
    const rafRef = useRef<number>(0);
    const pendingTYRef = useRef<number | null>(null);
    // Track scroll handoff source: "handle" always drags; "content" only drags
    // when at expanded snap with scrollTop===0 and dragging downward.
    const dragSourceRef = useRef<"handle" | "content" | null>(null);
    const allowContentDragRef = useRef(false);

    // Apply a translateY (with optional spring transition) imperatively.
    const applyTY = useCallback((ty: number, spring: boolean) => {
      const el = sheetRef.current;
      if (!el) return;
      el.style.transition = spring
        ? `transform ${SPRING_DURATION_MS}ms ${SPRING}`
        : "none";
      el.style.transform = `translate3d(0, ${ty}px, 0)`;
      currentTYRef.current = ty;
    }, []);

    // Sync sheet to the controlled snap whenever it changes externally
    // (and we are NOT mid-drag).
    useLayoutEffect(() => {
      if (draggingRef.current) return;
      applyTY(sizes.ty[snap], true);
    }, [snap, sizes.ty, applyTY]);

    // Decide snap on release based on position + velocity.
    const pickSnap = useCallback(
      (ty: number, vy: number): SheetSnap => {
        // Velocity-driven flicks override position.
        if (vy < -FLICK_VELOCITY) {
          // Flicking up — go to next more-expanded snap.
          if (ty > sizes.ty.medium) return "medium";
          return "expanded";
        }
        if (vy > FLICK_VELOCITY) {
          // Flicking down — go to next more-collapsed snap.
          if (ty < sizes.ty.medium) return "medium";
          return "collapsed";
        }
        // Otherwise pick nearest snap.
        const dC = Math.abs(ty - sizes.ty.collapsed);
        const dM = Math.abs(ty - sizes.ty.medium);
        const dE = Math.abs(ty - sizes.ty.expanded);
        if (dC <= dM && dC <= dE) return "collapsed";
        if (dE <= dM && dE <= dC) return "expanded";
        return "medium";
      },
      [sizes.ty]
    );

    const flushRaf = useCallback(() => {
      rafRef.current = 0;
      const ty = pendingTYRef.current;
      if (ty == null) return;
      pendingTYRef.current = null;
      applyTY(ty, false);
    }, [applyTY]);

    const scheduleTY = useCallback(
      (ty: number) => {
        pendingTYRef.current = ty;
        if (!rafRef.current) rafRef.current = requestAnimationFrame(flushRaf);
      },
      [flushRaf]
    );

    // ---------- Pointer handlers (shared by handle + content) ----------

    const onPointerDown = useCallback(
      (e: React.PointerEvent, source: "handle" | "content") => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        if (pointerIdRef.current !== null) return;

        // Decide whether content area is allowed to start a sheet drag.
        if (source === "content") {
          const sc = scrollRef.current;
          // Only allow content-originated drag when scrolled to top.
          // Direction (up vs down) is decided in pointermove.
          if (sc && sc.scrollTop > 0) {
            allowContentDragRef.current = false;
            return; // let native scroll handle it
          }
          allowContentDragRef.current = true;
        }

        pointerIdRef.current = e.pointerId;
        dragSourceRef.current = source;
        startYRef.current = e.clientY;
        lastYRef.current = e.clientY;
        lastTRef.current = performance.now();
        velocityRef.current = 0;
        startTYRef.current = currentTYRef.current;
        draggingRef.current = true;

        // Disable spring during drag.
        const el = sheetRef.current;
        if (el) el.style.transition = "none";

        // Pointer capture from the originating element.
        try {
          (e.target as Element).setPointerCapture?.(e.pointerId);
        } catch {
          /* noop */
        }
      },
      []
    );

    const onPointerMove = useCallback(
      (e: React.PointerEvent) => {
        if (pointerIdRef.current !== e.pointerId) return;
        if (!draggingRef.current) return;

        const dy = e.clientY - startYRef.current;

        // Content-originated drag: only consume for downward intent.
        // Upward at scrollTop=0 should still let content scroll naturally
        // ONLY if sheet is fully expanded; if not expanded, dragging up
        // should expand the sheet.
        if (dragSourceRef.current === "content") {
          const sc = scrollRef.current;
          const atTop = !sc || sc.scrollTop <= 0;
          const expanded = currentTYRef.current <= sizes.ty.expanded + 1;
          if (expanded && atTop && dy < 0) {
            // Cancel sheet drag, hand back to scroll (no-op visually).
            return;
          }
          if (!atTop) {
            // User started scrolling within content — abort sheet drag.
            draggingRef.current = false;
            pointerIdRef.current = null;
            return;
          }
        }

        let next = startTYRef.current + dy;
        if (next < minTY) next = minTY + rubberband(next - minTY);
        else if (next > maxTY) next = maxTY + rubberband(next - maxTY);

        // Velocity (low-pass): keep last sample as instantaneous estimate.
        const now = performance.now();
        const dt = Math.max(1, now - lastTRef.current);
        const vNow = (e.clientY - lastYRef.current) / dt;
        // Light smoothing: blend 70% new, 30% old.
        velocityRef.current = vNow * 0.7 + velocityRef.current * 0.3;
        lastYRef.current = e.clientY;
        lastTRef.current = now;

        scheduleTY(next);
      },
      [minTY, maxTY, sizes.ty.expanded, scheduleTY]
    );

    const onPointerEnd = useCallback(
      (e: React.PointerEvent) => {
        if (pointerIdRef.current !== e.pointerId) return;
        pointerIdRef.current = null;
        if (!draggingRef.current) {
          dragSourceRef.current = null;
          return;
        }
        draggingRef.current = false;
        dragSourceRef.current = null;

        // Flush any pending rAF before settling.
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = 0;
          if (pendingTYRef.current != null) {
            applyTY(pendingTYRef.current, false);
            pendingTYRef.current = null;
          }
        }

        const ty = clamp(currentTYRef.current, minTY, maxTY);
        const vy = velocityRef.current;
        const target = pickSnap(ty, vy);
        applyTY(sizes.ty[target], true);
        if (target !== snap) onSnapChange(target);

        try {
          (e.target as Element).releasePointerCapture?.(e.pointerId);
        } catch {
          /* noop */
        }
      },
      [applyTY, minTY, maxTY, pickSnap, sizes.ty, snap, onSnapChange]
    );

    useImperativeHandle(
      ref,
      (): BottomSheetHandle => ({
        setSnap: (s) => onSnapChange(s),
        getCollapsedHeight: () => vh * snapRatios.collapsed,
      }),
      [onSnapChange, vh, snapRatios.collapsed]
    );

    // Cleanup any pending rAF on unmount.
    useEffect(
      () => () => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
      },
      []
    );

    const isExpanded = snap === "expanded";

    return (
      <div
        ref={sheetRef}
        // Initial transform is set imperatively in useLayoutEffect; this just
        // gives the first paint a sane position before hydration runs.
        style={{
          height: sizes.sheetH,
          transform: `translate3d(0, ${sizes.ty[snap]}px, 0)`,
          willChange: "transform",
        }}
        className={cn(
          "fixed left-0 right-0 bottom-0 z-30 bg-card/94 backdrop-blur-2xl",
          "rounded-t-[28px] shadow-elevated border-t border-white/40",
          "flex flex-col motion-reduce:!transition-none",
          className
        )}
      >
        {/* Drag handle — large 44px touch zone, always drags. */}
        <div
          ref={handleRef}
          onPointerDown={(e) => onPointerDown(e, "handle")}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          role="slider"
          aria-label="Ajustar panel"
          aria-valuemin={0}
          aria-valuemax={2}
          aria-valuenow={snap === "collapsed" ? 0 : snap === "medium" ? 1 : 2}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp") {
              e.preventDefault();
              onSnapChange(snap === "collapsed" ? "medium" : "expanded");
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              onSnapChange(snap === "expanded" ? "medium" : "collapsed");
            } else if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSnapChange(snap === "expanded" ? "collapsed" : "expanded");
            }
          }}
          className="pt-3 pb-2 grid place-items-center select-none cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-electric/40 rounded-t-[28px]"
          style={{ touchAction: "none" }}
        >
          <span className="h-[5px] w-10 rounded-full bg-muted-foreground/35 transition-[width,background-color] duration-200 ease-out" />
        </div>

        {/* Content area — scroll handoff is wired here. */}
        <div
          ref={scrollRef}
          onPointerDown={(e) => onPointerDown(e, "content")}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          // touch-action: pan-y allows native vertical scrolling at the OS
          // level; our handler decides whether to convert it into a sheet
          // drag (only when scrollTop===0).
          style={{
            touchAction: isExpanded ? "pan-y" : "none",
            overscrollBehavior: "contain",
            WebkitOverflowScrolling: "touch",
          }}
          className={cn(
            "flex-1 px-4 pb-28",
            isExpanded ? "overflow-y-auto" : "overflow-hidden"
          )}
        >
          {children}
        </div>
      </div>
    );
  })
);

BottomSheet.displayName = "BottomSheet";
