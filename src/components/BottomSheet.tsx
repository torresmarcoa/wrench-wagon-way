import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

export type SheetSnap = "collapsed" | "medium" | "expanded";

export interface BottomSheetProps {
  snap: SheetSnap;
  onSnapChange: (s: SheetSnap) => void;
  snapRatios?: { collapsed: number; medium: number; expanded: number };
  maxRatio?: number;
  className?: string;
  children: ReactNode;
}

export interface BottomSheetHandle {
  setSnap: (s: SheetSnap) => void;
  getCollapsedHeight: () => number;
}

type Metrics = {
  vh: number;
  sheetH: number;
  ty: Record<SheetSnap, number>;
  minTY: number;
  maxTY: number;
};

type GestureSource = "handle" | "content";
type GestureMode = "idle" | "pending" | "dragging" | "scrolling";

type GestureState = {
  mode: GestureMode;
  source: GestureSource | null;
  id: number | null;
  startY: number;
  startTY: number;
  lastY: number;
  lastT: number;
  velocity: number;
};

const SPRING = "cubic-bezier(0.32, 0.72, 0, 1)";
const SPRING_DURATION_MS = 380;
const FLICK_VELOCITY = 0.55;
const RUBBER = 0.55;
const INTENT_PX = 3;

const DEFAULT_RATIOS = { collapsed: 0.32, medium: 0.6, expanded: 0.86 };

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

function rubberband(overshoot: number) {
  return Math.sign(overshoot) * Math.pow(Math.abs(overshoot), RUBBER) * 6;
}

function isInteractiveTarget(target: EventTarget | null) {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'button, a, input, textarea, select, label, [role="button"], [role="link"], [data-bottom-sheet-drag-ignore]'
    )
  );
}

function viewportHeight() {
  if (typeof window === "undefined") return 800;
  return Math.round(window.visualViewport?.height ?? window.innerHeight ?? 800);
}

function makeMetrics(
  snapRatios: NonNullable<BottomSheetProps["snapRatios"]>,
  maxRatio: number
): Metrics {
  const vh = viewportHeight();
  const sheetH = vh * maxRatio;
  const ty = {
    collapsed: sheetH - vh * snapRatios.collapsed,
    medium: sheetH - vh * snapRatios.medium,
    expanded: sheetH - vh * snapRatios.expanded,
  };
  return { vh, sheetH, ty, minTY: ty.expanded, maxTY: ty.collapsed };
}

function getPrimaryTouch(e: TouchEvent, id: number | null) {
  if (id == null) return e.changedTouches[0] ?? e.touches[0] ?? null;
  for (let i = 0; i < e.changedTouches.length; i += 1) {
    if (e.changedTouches[i].identifier === id) return e.changedTouches[i];
  }
  for (let i = 0; i < e.touches.length; i += 1) {
    if (e.touches[i].identifier === id) return e.touches[i];
  }
  return null;
}

export const BottomSheet = memo(
  forwardRef<BottomSheetHandle, BottomSheetProps>(function BottomSheet(
    {
      snap,
      onSnapChange,
      snapRatios = DEFAULT_RATIOS,
      maxRatio = 0.92,
      className,
      children,
    },
    ref
  ) {
    const sheetRef = useRef<HTMLDivElement | null>(null);
    const handleRef = useRef<HTMLDivElement | null>(null);
    const scrollRef = useRef<HTMLDivElement | null>(null);

    const snapRef = useRef<SheetSnap>(snap);
    const onSnapChangeRef = useRef(onSnapChange);
    const ratiosRef = useRef(snapRatios);
    const maxRatioRef = useRef(maxRatio);
    const metricsRef = useRef(makeMetrics(snapRatios, maxRatio));
    const currentTYRef = useRef(metricsRef.current.ty[snap]);
    const gestureRef = useRef<GestureState>({
      mode: "idle",
      source: null,
      id: null,
      startY: 0,
      startTY: currentTYRef.current,
      lastY: 0,
      lastT: 0,
      velocity: 0,
    });

    const applyTY = useCallback((ty: number, spring: boolean) => {
      const el = sheetRef.current;
      if (!el) return;
      el.style.transition = spring ? `transform ${SPRING_DURATION_MS}ms ${SPRING}` : "none";
      el.style.transform = `translate3d(0, ${ty}px, 0)`;
      currentTYRef.current = ty;
    }, []);

    const emitMapGesture = useCallback((active: boolean) => {
      document.documentElement.classList.toggle("sheet-dragging", active);
      window.dispatchEvent(new CustomEvent("libra:bottom-sheet-gesture", { detail: { active } }));
    }, []);

    const refreshMetrics = useCallback(
      (snapToCurrent: boolean) => {
        metricsRef.current = makeMetrics(ratiosRef.current, maxRatioRef.current);
        const el = sheetRef.current;
        if (el) el.style.height = `${metricsRef.current.sheetH}px`;
        if (snapToCurrent && gestureRef.current.mode !== "dragging") {
          applyTY(metricsRef.current.ty[snapRef.current], false);
        }
      },
      [applyTY]
    );

    const beginGesture = useCallback((source: GestureSource, y: number, id: number | null) => {
      const now = performance.now();
      gestureRef.current = {
        mode: "pending",
        source,
        id,
        startY: y,
        startTY: currentTYRef.current,
        lastY: y,
        lastT: now,
        velocity: 0,
      };
      if (source === "handle") emitMapGesture(true);
    }, [emitMapGesture]);

    const beginDrag = useCallback(() => {
      const g = gestureRef.current;
      if (g.mode === "dragging") return;
      g.mode = "dragging";
      const el = sheetRef.current;
      if (el) {
        el.style.transition = "none";
        el.dataset.dragging = "true";
      }
      emitMapGesture(true);
    }, [emitMapGesture]);

    const resetGesture = useCallback(() => {
      const wasSheetOwned = gestureRef.current.mode === "dragging" || gestureRef.current.source === "handle";
      gestureRef.current = {
        mode: "idle",
        source: null,
        id: null,
        startY: 0,
        startTY: currentTYRef.current,
        lastY: 0,
        lastT: 0,
        velocity: 0,
      };
      if (sheetRef.current) delete sheetRef.current.dataset.dragging;
      if (wasSheetOwned) emitMapGesture(false);
    }, [emitMapGesture]);

    const pickSnap = useCallback((ty: number, vy: number): SheetSnap => {
      const { ty: snapTY } = metricsRef.current;
      if (vy < -FLICK_VELOCITY) return ty > snapTY.medium ? "medium" : "expanded";
      if (vy > FLICK_VELOCITY) return ty < snapTY.medium ? "medium" : "collapsed";

      const dC = Math.abs(ty - snapTY.collapsed);
      const dM = Math.abs(ty - snapTY.medium);
      const dE = Math.abs(ty - snapTY.expanded);
      if (dC <= dM && dC <= dE) return "collapsed";
      if (dE <= dM && dE <= dC) return "expanded";
      return "medium";
    }, []);

    const settle = useCallback(() => {
      const g = gestureRef.current;
      if (g.mode !== "dragging") {
        resetGesture();
        return;
      }

      const metrics = metricsRef.current;
      const ty = clamp(currentTYRef.current, metrics.minTY, metrics.maxTY);
      const target = pickSnap(ty, g.velocity);
      applyTY(metrics.ty[target], true);
      const changed = target !== snapRef.current;
      snapRef.current = target;
      resetGesture();
      if (changed) onSnapChangeRef.current(target);
    }, [applyTY, pickSnap, resetGesture]);

    const updateDrag = useCallback(
      (y: number) => {
        const g = gestureRef.current;
        const dy = y - g.startY;
        const now = performance.now();
        const dt = Math.max(1, now - g.lastT);
        const vNow = (y - g.lastY) / dt;
        g.velocity = vNow * 0.72 + g.velocity * 0.28;
        g.lastY = y;
        g.lastT = now;

        let next = g.startTY + dy;
        const { minTY, maxTY } = metricsRef.current;
        if (next < minTY) next = minTY + rubberband(next - minTY);
        else if (next > maxTY) next = maxTY + rubberband(next - maxTY);
        applyTY(next, false);
      },
      [applyTY]
    );

    const shouldStartContentDrag = useCallback((dy: number) => {
      const sc = scrollRef.current;
      const atTop = !sc || sc.scrollTop <= 0;
      if (!atTop) return false;
      const expanded = currentTYRef.current <= metricsRef.current.ty.expanded + 1;
      if (expanded && dy < 0) return false;
      return true;
    }, []);

    useLayoutEffect(() => {
      snapRef.current = snap;
      onSnapChangeRef.current = onSnapChange;
      ratiosRef.current = snapRatios;
      maxRatioRef.current = maxRatio;
      refreshMetrics(false);
      if (gestureRef.current.mode !== "dragging") applyTY(metricsRef.current.ty[snap], true);
    }, [snap, onSnapChange, snapRatios, maxRatio, refreshMetrics, applyTY]);

    useEffect(() => {
      let raf = 0;
      const onResize = () => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => refreshMetrics(true));
      };
      window.addEventListener("resize", onResize, { passive: true });
      window.addEventListener("orientationchange", onResize, { passive: true });
      window.visualViewport?.addEventListener("resize", onResize, { passive: true });
      return () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("orientationchange", onResize);
        window.visualViewport?.removeEventListener("resize", onResize);
      };
    }, [refreshMetrics]);

    useEffect(() => {
      const handle = handleRef.current;
      const content = scrollRef.current;
      if (!handle || !content) return;

      const touchStart = (source: GestureSource) => (e: TouchEvent) => {
        if (e.touches.length !== 1) return;
        if (source === "content" && isInteractiveTarget(e.target)) return;
        const touch = e.touches[0];
        if (source === "content" && content.scrollTop > 0) {
          gestureRef.current.mode = "scrolling";
          return;
        }
        beginGesture(source, touch.clientY, touch.identifier);
      };

      const touchMove = (e: TouchEvent) => {
        const g = gestureRef.current;
        if (g.mode === "idle" || g.mode === "scrolling") return;
        const touch = getPrimaryTouch(e, g.id);
        if (!touch) return;
        const dy = touch.clientY - g.startY;

        if (g.mode === "pending") {
          if (Math.abs(dy) < INTENT_PX) return;
          if (g.source === "content" && !shouldStartContentDrag(dy)) {
            resetGesture();
            return;
          }
          beginDrag();
        }

        if (gestureRef.current.mode !== "dragging") return;
        if (e.cancelable) e.preventDefault();
        if (g.source === "content" && content.scrollTop > 0) content.scrollTop = 0;
        updateDrag(touch.clientY);
      };

      const touchEnd = (e: TouchEvent) => {
        const g = gestureRef.current;
        if (g.mode === "idle" || g.mode === "scrolling") {
          resetGesture();
          return;
        }
        if (g.id != null) {
          const touch = getPrimaryTouch(e, g.id);
          if (!touch && e.touches.length > 0) return;
        }
        settle();
      };

      const mouseStart = (source: GestureSource) => (e: PointerEvent) => {
        if (e.pointerType === "touch" || e.pointerType === "pen" || e.button !== 0) return;
        if (source === "content" && isInteractiveTarget(e.target)) return;
        beginGesture(source, e.clientY, e.pointerId);
        try {
          (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
        } catch {
          /* pointer capture is best-effort */
        }
      };

      const mouseMove = (e: PointerEvent) => {
        if (e.pointerType === "touch" || e.pointerId !== gestureRef.current.id) return;
        const g = gestureRef.current;
        if (g.mode === "idle" || g.mode === "scrolling") return;
        const dy = e.clientY - g.startY;
        if (g.mode === "pending") {
          if (Math.abs(dy) < INTENT_PX) return;
          if (g.source === "content" && !shouldStartContentDrag(dy)) {
            resetGesture();
            return;
          }
          beginDrag();
        }
        if (gestureRef.current.mode !== "dragging") return;
        e.preventDefault();
        updateDrag(e.clientY);
      };

      const mouseEnd = (e: PointerEvent) => {
        if (e.pointerType === "touch" || e.pointerId !== gestureRef.current.id) return;
        settle();
        try {
          (e.currentTarget as Element).releasePointerCapture?.(e.pointerId);
        } catch {
          /* pointer capture is best-effort */
        }
      };

      const handleTouchStart = touchStart("handle");
      const contentTouchStart = touchStart("content");
      const handleMouseStart = mouseStart("handle");
      const contentMouseStart = mouseStart("content");

      handle.addEventListener("touchstart", handleTouchStart, { passive: true });
      content.addEventListener("touchstart", contentTouchStart, { passive: true });
      window.addEventListener("touchmove", touchMove, { passive: false });
      window.addEventListener("touchend", touchEnd, { passive: true });
      window.addEventListener("touchcancel", touchEnd, { passive: true });

      handle.addEventListener("pointerdown", handleMouseStart);
      content.addEventListener("pointerdown", contentMouseStart);
      window.addEventListener("pointermove", mouseMove, { passive: false });
      window.addEventListener("pointerup", mouseEnd);
      window.addEventListener("pointercancel", mouseEnd);

      return () => {
        handle.removeEventListener("touchstart", handleTouchStart);
        content.removeEventListener("touchstart", contentTouchStart);
        window.removeEventListener("touchmove", touchMove);
        window.removeEventListener("touchend", touchEnd);
        window.removeEventListener("touchcancel", touchEnd);
        handle.removeEventListener("pointerdown", handleMouseStart);
        content.removeEventListener("pointerdown", contentMouseStart);
        window.removeEventListener("pointermove", mouseMove);
        window.removeEventListener("pointerup", mouseEnd);
        window.removeEventListener("pointercancel", mouseEnd);
        resetGesture();
      };
    }, [beginDrag, beginGesture, resetGesture, settle, shouldStartContentDrag, updateDrag]);

    useImperativeHandle(
      ref,
      (): BottomSheetHandle => ({
        setSnap: (s) => onSnapChangeRef.current(s),
        getCollapsedHeight: () => metricsRef.current.vh * ratiosRef.current.collapsed,
      }),
      []
    );

    const initialMetrics = metricsRef.current;
    const isExpanded = snap === "expanded";

    return (
      <div
        ref={sheetRef}
        style={{
          height: initialMetrics.sheetH,
          transform: `translate3d(0, ${initialMetrics.ty[snap]}px, 0)`,
          willChange: "transform",
          contain: "layout paint style",
        }}
        className={cn(
          "native-bottom-sheet fixed left-0 right-0 bottom-0 z-30 surface-sheet",
          "rounded-t-[28px] border-t border-border/80 flex flex-col",
          "motion-reduce:!transition-none isolate translate-z-0",
          className
        )}
      >
        <div
          ref={handleRef}
          role="slider"
          aria-label="Ajustar panel"
          aria-valuemin={0}
          aria-valuemax={2}
          aria-valuenow={snap === "collapsed" ? 0 : snap === "medium" ? 1 : 2}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp") {
              e.preventDefault();
              onSnapChangeRef.current(snap === "collapsed" ? "medium" : "expanded");
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              onSnapChangeRef.current(snap === "expanded" ? "medium" : "collapsed");
            } else if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSnapChangeRef.current(snap === "expanded" ? "collapsed" : "expanded");
            }
          }}
          className="pt-3 pb-2 px-4 grid grid-cols-[1fr_auto_1fr] items-center select-none cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-electric/40 rounded-t-[28px]"
          style={{ touchAction: "none" }}
        >
          <span aria-hidden />
          <span className="h-[5px] w-10 rounded-full bg-muted-foreground/35" />
          <div className="justify-self-end">
            <button
              type="button"
              data-bottom-sheet-drag-ignore
              onClick={(e) => {
                e.stopPropagation();
                onSnapChangeRef.current(snap === "collapsed" ? "medium" : "collapsed");
              }}
              aria-label={snap === "collapsed" ? "Expandir panel" : "Contraer panel"}
              className="h-7 w-7 rounded-full grid place-items-center bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            >
              {snap === "collapsed" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div
          ref={scrollRef}
          style={{
            touchAction: isExpanded ? "pan-y" : "none",
            overscrollBehavior: "contain",
            WebkitOverflowScrolling: "touch",
          }}
          className={cn("flex-1 px-4 pb-28", isExpanded ? "overflow-y-auto" : "overflow-hidden")}
        >
          {children}
        </div>
      </div>
    );
  })
);

BottomSheet.displayName = "BottomSheet";
