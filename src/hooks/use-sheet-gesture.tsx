import * as React from "react";

export type SheetSnap = "collapsed" | "expanded";

export interface SheetGestureOptions {
  expanded: boolean;
  setExpanded: (v: boolean) => void;
  /** Sheet height when collapsed (px). */
  collapsedHeight: number;
  /** Sheet height when expanded (px). */
  expandedHeight: number;
  /** Pixels needed to flip state. Defaults to 60. */
  threshold?: number;
}

/**
 * Drag-to-expand bottom sheet gesture using Pointer Events.
 * Returns a ref to attach to the drag handle and a translateY style for the sheet.
 */
export function useSheetGesture({
  expanded,
  setExpanded,
  collapsedHeight,
  expandedHeight,
  threshold = 60,
}: SheetGestureOptions) {
  const handleRef = React.useRef<HTMLDivElement | null>(null);
  const [dragOffset, setDragOffset] = React.useState(0);
  const [dragging, setDragging] = React.useState(false);
  const startY = React.useRef(0);
  const startExpanded = React.useRef(expanded);
  const pointerId = React.useRef<number | null>(null);
  const lastVelocity = React.useRef(0);
  const lastY = React.useRef(0);
  const lastT = React.useRef(0);

  React.useEffect(() => {
    const el = handleRef.current;
    if (!el) return;

    const onDown = (e: PointerEvent) => {
      if (pointerId.current !== null) return;
      pointerId.current = e.pointerId;
      startY.current = e.clientY;
      lastY.current = e.clientY;
      lastT.current = performance.now();
      lastVelocity.current = 0;
      startExpanded.current = expanded;
      setDragging(true);
      el.setPointerCapture(e.pointerId);
    };

    const onMove = (e: PointerEvent) => {
      if (pointerId.current !== e.pointerId) return;
      const dy = e.clientY - startY.current;
      // Bound translation between the two snap heights.
      const delta = expandedHeight - collapsedHeight;
      const base = startExpanded.current ? 0 : -delta; // expanded baseline = 0; collapsed = -delta (sheet sits lower)
      // Convert: positive dy (drag down) should move sheet down (toward collapsed),
      // negative dy (drag up) should move toward expanded.
      let next = base + dy;
      if (next > 0) next = Math.min(next, 80); // tiny rubber band when dragging past collapsed
      if (next < -delta) next = -delta - Math.min(80, -delta - next); // and past expanded
      setDragOffset(next);

      const now = performance.now();
      const dt = Math.max(1, now - lastT.current);
      lastVelocity.current = (e.clientY - lastY.current) / dt; // px/ms
      lastY.current = e.clientY;
      lastT.current = now;
    };

    const finish = (e: PointerEvent) => {
      if (pointerId.current !== e.pointerId) return;
      pointerId.current = null;
      const dy = e.clientY - startY.current;
      const v = lastVelocity.current; // px/ms; >0 means down, <0 means up

      // Decide snap: combine distance threshold + flick velocity (~0.6 px/ms).
      let nextExpanded = startExpanded.current;
      if (v < -0.6) nextExpanded = true;
      else if (v > 0.6) nextExpanded = false;
      else if (Math.abs(dy) > threshold) nextExpanded = dy < 0;

      setExpanded(nextExpanded);
      setDragOffset(0);
      setDragging(false);
      try { el.releasePointerCapture(e.pointerId); } catch {}
    };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", finish);
    el.addEventListener("pointercancel", finish);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", finish);
      el.removeEventListener("pointercancel", finish);
    };
  }, [expanded, collapsedHeight, expandedHeight, threshold, setExpanded]);

  return {
    handleRef,
    dragOffset,
    dragging,
    transform: `translate3d(0, ${dragOffset}px, 0)`,
  };
}
